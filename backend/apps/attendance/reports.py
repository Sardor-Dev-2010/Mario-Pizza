"""Read-only aggregation endpoints for reports.

All figures come from backend data; the browser never computes authoritative totals.
"""

from collections import Counter, defaultdict
from datetime import date, timedelta
from uuid import UUID

from django.utils import timezone
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import BranchMembership, Role
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.attendance.selectors import get_approved_check_in
from apps.attendance.services import calculate_late_minutes, calculate_worked_minutes
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.dayoffs.models import DayOff, DayOffStatus
from apps.scheduling.models import MonthlyScheduleStatus, Shift, ShiftStatus
from common.exceptions.domain import ValidationError
from common.permissions.roles import is_business_owner
from common.utils.dates import branch_local_date


def _parse_filters(request):
    branch_id = request.query_params.get("branch_id", "").strip()
    if branch_id:
        try:
            UUID(branch_id)
        except ValueError as exc:
            raise ValidationError("Filial identifikatori noto‘g‘ri.") from exc
    date_from_raw = request.query_params.get("date_from", "").strip()
    date_to_raw = request.query_params.get("date_to", "").strip()
    today = timezone.localdate()
    try:
        date_to = date.fromisoformat(date_to_raw) if date_to_raw else today
        date_from = (
            date.fromisoformat(date_from_raw) if date_from_raw else date_to - timedelta(days=30)
        )
    except (ValueError, OverflowError) as exc:
        raise ValidationError("Sanani YYYY-MM-DD shaklida kiriting.") from exc
    if date_from > date_to:
        raise ValidationError("Boshlanish sanasi tugash sanasidan keyin bo‘lishi mumkin emas.")
    return branch_id, date_from, date_to


def _allowed_branch_ids(user):
    if is_business_owner(user):
        return None
    if user.role == Role.MANAGER:
        return get_manager_branch_ids(user)
    return get_active_branch_ids(user)


def _records(user, branch_id, date_from, date_to):
    qs = AttendanceRecord.objects.filter(work_date__gte=date_from, work_date__lte=date_to)
    allowed = _allowed_branch_ids(user)
    if allowed is not None:
        qs = qs.filter(branch_id__in=allowed)
    if branch_id:
        qs = qs.filter(branch_id=branch_id)
    return qs.select_related("employee", "branch", "shift").prefetch_related("events", "breaks")


def _team_day(user, branch_id, day, records):
    memberships = BranchMembership.objects.filter(
        is_active=True, branch__is_active=True, user__is_active=True, user__role=Role.EMPLOYEE
    )
    allowed = _allowed_branch_ids(user)
    if allowed is not None:
        memberships = memberships.filter(branch_id__in=allowed)
    if branch_id:
        memberships = memberships.filter(branch_id=branch_id)
    pairs = set(memberships.values_list("branch_id", "user_id"))
    branches = {branch for branch, _ in pairs}
    leave = set(
        DayOff.objects.filter(
            branch_id__in=branches,
            status=DayOffStatus.APPROVED,
            start_date__lte=day,
            end_date__gte=day,
        ).values_list("branch_id", "employee_id")
    )
    states = {employee: "unscheduled" for _, employee in pairs}
    for pair in pairs & leave:
        states[pair[1]] = "off"
    shifts = Shift.objects.filter(
        schedule__branch_id__in=branches,
        schedule__status=MonthlyScheduleStatus.PUBLISHED,
        status=ShiftStatus.SCHEDULED,
        start__date__gte=day - timedelta(days=day > date.min),
        start__date__lte=day + timedelta(days=day < date.max),
    ).select_related("schedule__branch")
    now = timezone.now()
    for shift in shifts:
        pair = (shift.schedule.branch_id, shift.employee_id)
        if (
            pair not in pairs
            or pair in leave
            or branch_local_date(shift.schedule.branch, shift.start) != day
        ):
            continue
        if shift.end > now:
            states[shift.employee_id] = "expected"
        elif states[shift.employee_id] != "expected":
            states[shift.employee_id] = "missing"
    minutes = 0
    late_active = 0
    late_minutes_total = 0
    for record in records:
        employee = record.employee_id
        if (record.branch_id, employee) not in pairs:
            continue
        rec_late = calculate_late_minutes(record)
        late_minutes_total += rec_late
        if record.status == AttendanceRecordStatus.OPEN:
            states[employee] = "open"
            if rec_late > 0:
                late_active += 1
        elif record.status == AttendanceRecordStatus.CLOSED:
            minutes += calculate_worked_minutes(record)
            if states[employee] not in ("open", "late"):
                states[employee] = "late" if rec_late > 0 else "on_time"
        elif record.status in (
            AttendanceRecordStatus.PENDING,
            AttendanceRecordStatus.REVIEW,
        ) and states[employee] not in ("open", "late", "on_time"):
            if get_approved_check_in(record):
                states[employee] = "open"
                if rec_late > 0:
                    late_active += 1
            elif states[employee] not in ("missing", "off"):
                states[employee] = "pending"

    counts = Counter(states.values())
    return {
        "date": day,
        "worked_minutes": minutes,
        "late_active": late_active,
        "late_total": counts.get("late", 0) + late_active,
        "late_minutes": late_minutes_total,
        **counts,
    }


class AttendanceReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("view", str, location=OpenApiParameter.QUERY, enum=["team"]),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Attendance counts grouped by date (backend-computed).",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        qs = _records(request.user, branch_id, date_from, date_to)
        if (
            request.query_params.get("view") == "team"
            and date_from == date_to
            and (is_business_owner(request.user) or request.user.role == Role.MANAGER)
        ):
            return Response(
                {
                    "rows": [_team_day(request.user, branch_id, date_from, qs)],
                    "date_from": date_from,
                    "date_to": date_to,
                }
            )
        grouped = defaultdict(
            lambda: {
                "present": 0,
                "late": 0,
                "absent": 0,
                "pending": 0,
                "open": 0,
                "worked_minutes": 0,
            }
        )
        for record in qs:
            row = grouped[record.work_date]
            if record.status == AttendanceRecordStatus.CLOSED:
                row["present"] += 1
                if calculate_late_minutes(record) > 0:
                    row["late"] += 1
            elif record.status == AttendanceRecordStatus.OPEN:
                row["open"] += 1
            elif record.status == AttendanceRecordStatus.REJECTED:
                row["absent"] += 1
            elif record.status in (AttendanceRecordStatus.PENDING, AttendanceRecordStatus.REVIEW):
                row["pending"] += 1
            row["worked_minutes"] += calculate_worked_minutes(record)
        rows = [{"date": day, **values} for day, values in sorted(grouped.items())]
        return Response({"rows": rows, "date_from": date_from, "date_to": date_to})


class LatenessReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Late minutes per employee (backend-computed).",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        qs = _records(request.user, branch_id, date_from, date_to)
        grouped = defaultdict(lambda: {"late_minutes": 0, "sessions": 0})
        names = {}
        for record in qs:
            key = str(record.employee_id)
            names[key] = record.employee.full_name
            grouped[key]["late_minutes"] += calculate_late_minutes(record)
            grouped[key]["sessions"] += 1
        rows = [
            {
                "employee_id": key,
                "employee_name": names[key],
                "late_minutes": value["late_minutes"],
                "sessions": value["sessions"],
            }
            for key, value in sorted(grouped.items(), key=lambda item: -item[1]["late_minutes"])
        ]
        return Response({"rows": rows})


class WorkedTimeReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Worked minutes per employee (backend-computed).",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        qs = _records(request.user, branch_id, date_from, date_to)
        grouped = defaultdict(lambda: {"worked_minutes": 0, "sessions": 0})
        names = {}
        for record in qs:
            key = str(record.employee_id)
            names[key] = record.employee.full_name
            grouped[key]["worked_minutes"] += calculate_worked_minutes(record)
            grouped[key]["sessions"] += 1
        rows = [
            {
                "employee_id": key,
                "employee_name": names[key],
                "worked_minutes": value["worked_minutes"],
                "sessions": value["sessions"],
            }
            for key, value in sorted(grouped.items(), key=lambda item: -item[1]["worked_minutes"])
        ]
        return Response({"rows": rows})


class ShiftCoverageReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Scheduled shifts vs checked-in sessions per date.",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        # UTC days on either side can overlap the requested branch-local dates.
        qs = Shift.objects.filter(
            status=ShiftStatus.SCHEDULED,
            start__date__gte=date_from - timedelta(days=date_from > date.min),
            start__date__lte=date_to + timedelta(days=date_to < date.max),
        )
        allowed = _allowed_branch_ids(request.user)
        if allowed is not None:
            qs = qs.filter(schedule__branch_id__in=allowed)
        if branch_id:
            qs = qs.filter(schedule__branch_id=branch_id)
        shifts = qs.select_related("schedule__branch")
        records = AttendanceRecord.objects.filter(
            branch_id__in=qs.values("schedule__branch_id"),
            work_date__gte=date_from,
            work_date__lte=date_to,
            status__in=(
                AttendanceRecordStatus.PENDING,
                AttendanceRecordStatus.OPEN,
                AttendanceRecordStatus.CLOSED,
                AttendanceRecordStatus.REVIEW,
            ),
        ).values_list("branch_id", "employee_id", "work_date", "shift_id")
        checked_in = {(branch, employee, day, shift) for branch, employee, day, shift in records}
        grouped = defaultdict(lambda: {"scheduled": 0, "checked_in": 0})
        for shift in shifts:
            day = branch_local_date(shift.schedule.branch, shift.start)
            if not date_from <= day <= date_to:
                continue
            key = str(day)
            grouped[key]["scheduled"] += 1
            # An unlinked check-in can cover only one shift that day.
            for shift_id in (shift.pk, None):
                match = (shift.schedule.branch_id, shift.employee_id, day, shift_id)
                if match in checked_in:
                    checked_in.remove(match)
                    grouped[key]["checked_in"] += 1
                    break
        rows = [{"date": key, **value} for key, value in sorted(grouped.items())]
        return Response({"rows": rows})


class ProductivityReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Productivity results grouped by metric and employee.",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        from apps.productivity.models import ProductivityResult

        qs = ProductivityResult.objects.filter(
            period_start__date__gte=date_from, period_start__date__lte=date_to
        ).select_related("metric", "employee")
        allowed = _allowed_branch_ids(request.user)
        if allowed is not None:
            qs = qs.filter(metric__branch_id__in=allowed)
        if branch_id:
            qs = qs.filter(metric__branch_id=branch_id)
        rows = [
            {
                "metric_code": result.metric.code,
                "metric_name": result.metric.name,
                "employee_name": result.employee.full_name,
                "value": result.value,
                "period_start": result.period_start,
                "period_end": result.period_end,
            }
            for result in qs.order_by("-period_start")[:500]
        ]
        return Response({"rows": rows})
