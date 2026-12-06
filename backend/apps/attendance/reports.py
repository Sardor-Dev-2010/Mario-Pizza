"""Read-only aggregation endpoints for reports.

All figures come from backend data; the browser never computes authoritative totals.
"""

from collections import defaultdict
from datetime import date, timedelta

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.attendance.services import calculate_late_minutes, calculate_worked_minutes
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.scheduling.models import Shift
from common.permissions.roles import is_business_owner


def _parse_filters(request):
    branch_id = request.query_params.get("branch_id", "").strip()
    date_from_raw = request.query_params.get("date_from", "").strip()
    date_to_raw = request.query_params.get("date_to", "").strip()
    today = date.today()
    date_from = date.fromisoformat(date_from_raw) if date_from_raw else today - timedelta(days=30)
    date_to = date.fromisoformat(date_to_raw) if date_to_raw else today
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


class AttendanceReportView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(
        parameters=[
            OpenApiParameter("branch_id", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_from", str, location=OpenApiParameter.QUERY),
            OpenApiParameter("date_to", str, location=OpenApiParameter.QUERY),
        ],
        responses={200: None},
        description="Attendance counts grouped by date (backend-computed).",
    )
    def get(self, request):
        branch_id, date_from, date_to = _parse_filters(request)
        qs = _records(request.user, branch_id, date_from, date_to)
        grouped = defaultdict(
            lambda: {"present": 0, "late": 0, "absent": 0, "pending": 0, "worked_minutes": 0}
        )
        for record in qs:
            row = grouped[record.work_date]
            if record.status == AttendanceRecordStatus.CLOSED:
                row["present"] += 1
                if calculate_late_minutes(record) > 0:
                    row["late"] += 1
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
        qs = Shift.objects.filter(start__date__gte=date_from, start__date__lte=date_to)
        allowed = _allowed_branch_ids(request.user)
        if allowed is not None:
            qs = qs.filter(schedule__branch_id__in=allowed)
        if branch_id:
            qs = qs.filter(schedule__branch_id=branch_id)
        shifts = list(qs.select_related("schedule__branch"))
        checked_in = set(
            AttendanceRecord.objects.filter(
                work_date__gte=date_from,
                work_date__lte=date_to,
                status__in=(
                    AttendanceRecordStatus.PENDING,
                    AttendanceRecordStatus.OPEN,
                    AttendanceRecordStatus.CLOSED,
                    AttendanceRecordStatus.REVIEW,
                ),
            ).values_list("employee_id", "work_date")
        )
        grouped = defaultdict(lambda: {"scheduled": 0, "checked_in": 0})
        for shift in shifts:
            key = str(shift.start.date())
            grouped[key]["scheduled"] += 1
            if (shift.employee_id, shift.start.date()) in checked_in:
                grouped[key]["checked_in"] += 1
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
