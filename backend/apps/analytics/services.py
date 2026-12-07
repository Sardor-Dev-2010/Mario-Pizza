"""Read-only analytics query services.

Rule: every KPI reuses existing domain selectors/services. No second attendance,
payroll or productivity calculation engine exists here. All figures are DB-aggregated.
"""

from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Avg, Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.accounts.models import BranchMembership, EmployeeProfile, Role, User
from apps.attendance.models import AttendanceEvent, AttendanceRecord, AttendanceRecordStatus
from apps.branches.models import Branch
from apps.compensation.models import PayrollPeriod, PayrollRecord
from apps.productivity.models import ProductivityResult, ProductivitySnapshot
from apps.tasks.models import Task, TaskStatus
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def parse_period(params: dict) -> tuple[date, date]:
    today = timezone.localdate()
    raw_from = (params.get("date_from") or "").strip()
    raw_to = (params.get("date_to") or "").strip()
    try:
        start = date.fromisoformat(raw_from) if raw_from else today - timedelta(days=30)
    except ValueError:
        start = today - timedelta(days=30)
    try:
        end = date.fromisoformat(raw_to) if raw_to else today
    except ValueError:
        end = today
    if end < start:
        start, end = end, start
    if (end - start).days > 366:
        raise PermissionDeniedError("Analytics date range cannot exceed one year.")
    return start, end


def scoped_branch_ids(user: User, requested: str | None = None) -> set:
    from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids

    if is_business_owner(user):
        ids = set(Branch.objects.values_list("id", flat=True))
    elif user.role == Role.MANAGER:
        ids = get_manager_branch_ids(user)
    else:
        ids = get_active_branch_ids(user)
    if requested:
        from uuid import UUID

        try:
            wanted = UUID(requested)
        except ValueError as exc:
            raise PermissionDeniedError("Invalid branch identifier.") from exc
        if wanted not in ids:
            raise PermissionDeniedError("No analytics access to this branch.")
        return {wanted}
    return ids


def _employee_scope(user: User):
    return is_business_owner(user) or user.role == Role.MANAGER


def workforce(user: User, start: date, end: date, branch_ids: set) -> dict:
    memberships = BranchMembership.objects.filter(branch_id__in=branch_ids, is_active=True)
    employees = User.objects.filter(
        branch_memberships__branch_id__in=branch_ids, branch_memberships__is_active=True
    ).distinct()
    total = employees.count()
    active = employees.filter(is_active=True).count()
    profiles = EmployeeProfile.objects.filter(user__in=employees)
    status_rows = list(
        profiles.values("employment_status")
        .annotate(count=Count("id"))
        .order_by("employment_status")
    )
    joined = profiles.filter(hire_date__gte=start, hire_date__lte=end).count()
    return {
        "total_employees": total,
        "active_employees": active,
        "inactive_employees": total - active,
        "active_memberships": memberships.count(),
        "new_hires": joined,
        "by_employment_status": status_rows,
        "departures": None,  # no reliable termination date exists
        "date_from": start,
        "date_to": end,
    }


def attendance(user: User, start: date, end: date, branch_ids: set) -> dict:
    qs = AttendanceRecord.objects.filter(
        work_date__gte=start,
        work_date__lte=end,
        branch_id__in=branch_ids,
    )
    rows = list(
        qs.values("status")
        .annotate(
            count=Count("id"),
            employees=Count("employee", distinct=True),
        )
        .order_by("status")
    )
    approved_events = AttendanceEvent.objects.filter(
        record__branch_id__in=branch_ids,
        record__work_date__gte=start,
        record__work_date__lte=end,
        status="APPROVED",
    ).aggregate(
        check_ins=Count("id", filter=Q(event_type="CHECK_IN")),
        check_outs=Count("id", filter=Q(event_type="CHECK_OUT")),
        gps_verified=Count("id", filter=Q(gps_verified=True)),
    )
    closed = next(
        (row["count"] for row in rows if row["status"] == AttendanceRecordStatus.CLOSED), 0
    )
    rejected = next(
        (row["count"] for row in rows if row["status"] == AttendanceRecordStatus.REJECTED), 0
    )
    denominator = closed + rejected
    return {
        "status_rows": rows,
        "approved_check_ins": approved_events["check_ins"],
        "approved_check_outs": approved_events["check_outs"],
        "gps_verified_events": approved_events["gps_verified"],
        "approval_rate": round(closed / denominator * 100, 2) if denominator else None,
        "date_from": start,
        "date_to": end,
    }


def productivity(user: User, start: date, end: date, branch_ids: set) -> dict:
    results = ProductivityResult.objects.filter(
        period_start__date__gte=start,
        period_start__date__lte=end,
        metric__branch_id__in=branch_ids,
    )
    rows = list(
        results.values("metric__code", "metric__name")
        .annotate(
            records=Count("id"),
            employees=Count("employee", distinct=True),
            average_value=Avg("value"),
            total_value=Sum("value"),
        )
        .order_by("metric__code")
    )
    snapshots = ProductivitySnapshot.objects.filter(
        period_start__date__gte=start,
        period_start__date__lte=end,
        branch_id__in=branch_ids,
    ).count()
    return {
        "metric_rows": rows,
        "snapshot_count": snapshots,
        "source": "existing ProductivityResult/Snapshot",
        "date_from": start,
        "date_to": end,
    }


def tasks(user: User, start: date, end: date, branch_ids: set) -> dict:
    scope = Task.objects.filter(branch_id__in=branch_ids)
    qs = scope.filter(
        created_at__date__gte=start,
        created_at__date__lte=end,
    )
    rows = list(qs.values("status").annotate(count=Count("id")).order_by("status"))
    counts = {row["status"]: row["count"] for row in rows}
    completed = counts.get(TaskStatus.COMPLETED, 0)
    eligible = sum(
        counts.get(status, 0)
        for status in (
            TaskStatus.OPEN,
            TaskStatus.IN_PROGRESS,
            TaskStatus.SUBMITTED,
            TaskStatus.REJECTED,
            TaskStatus.COMPLETED,
        )
    )
    on_time = qs.filter(status=TaskStatus.COMPLETED, completed_at__lte=F("due_at")).count()
    overdue = scope.filter(
        due_at__lt=timezone.now(),
        status__in=(
            TaskStatus.OPEN,
            TaskStatus.IN_PROGRESS,
            TaskStatus.SUBMITTED,
            TaskStatus.REJECTED,
        ),
    ).count()
    durations = qs.filter(status=TaskStatus.COMPLETED, completed_at__isnull=False).aggregate(
        avg=Avg(F("completed_at") - F("created_at"))
    )
    return {
        "status_rows": rows,
        "completion_rate": round(completed / eligible * 100, 2) if eligible else None,
        "on_time_rate": round(on_time / completed * 100, 2) if completed else None,
        "overdue_tasks": overdue,
        "average_completion": durations["avg"],
        "eligible_definition": (
            "OPEN+IN_PROGRESS+SUBMITTED+REJECTED+COMPLETED (DRAFT/CANCELLED excluded)"
        ),
        "date_from": start,
        "date_to": end,
    }


def compensation(user: User, start: date, end: date, branch_ids: set) -> dict:
    if not _employee_scope(user) or user.role == Role.EMPLOYEE:
        raise PermissionDeniedError(
            "Aggregate compensation analytics require manager or admin access."
        )
    periods = PayrollPeriod.objects.filter(
        branch_id__in=branch_ids,
        period_start__gte=start,
        period_end__lte=end,
    )
    rows = list(periods.values("status").annotate(count=Count("id")).order_by("status"))
    records = PayrollRecord.objects.filter(
        payroll_period__in=periods,
        payroll_period__status__in=("APPROVED", "CLOSED"),
    ).aggregate(
        employees=Count("employee", distinct=True),
        gross=Sum("gross_amount"),
        net=Sum("net_amount"),
        bonuses=Sum("bonus_total"),
        deductions=Sum("deduction_total"),
    )
    return {"period_status_rows": rows, **records, "date_from": start, "date_to": end}


def branch_comparison(user: User, start: date, end: date, branch_ids: set) -> dict:
    from apps.attendance.services import calculate_late_minutes, calculate_worked_minutes

    branches = Branch.objects.filter(id__in=branch_ids).order_by("name")
    result = []
    for branch in branches:
        records = list(
            AttendanceRecord.objects.filter(branch=branch, work_date__gte=start, work_date__lte=end)
            .select_related("shift")
            .prefetch_related("events", "breaks")
        )
        present = sum(1 for record in records if record.status == AttendanceRecordStatus.CLOSED)
        rejected = sum(1 for record in records if record.status == AttendanceRecordStatus.REJECTED)
        late = sum(
            1
            for record in records
            if record.status == AttendanceRecordStatus.CLOSED and calculate_late_minutes(record) > 0
        )
        worked = sum(
            (calculate_worked_minutes(record) for record in records), start=Decimal("0.00")
        )
        worked_hours = (worked / 60).quantize(Decimal("0.01"))
        attendance_rate = (
            round(present / (present + rejected) * 100, 2) if present + rejected else None
        )
        tasks = Task.objects.filter(
            branch=branch, created_at__date__gte=start, created_at__date__lte=end
        )
        item = {
            "branch_id": str(branch.id),
            "branch_name": branch.name,
            "employees": User.objects.filter(
                branch_memberships__branch=branch, branch_memberships__is_active=True
            )
            .distinct()
            .count(),
            "attendance_records": len(records),
            "present": present,
            "late": late,
            "absent": rejected,
            "attendance_rate": attendance_rate,
            "worked_minutes": str(worked.quantize(Decimal("0.01"))),
            "worked_hours": str(worked_hours),
            "tasks": tasks.count(),
            "task_completed": tasks.filter(status=TaskStatus.COMPLETED).count(),
        }
        result.append(item)
    return {"rows": result, "date_from": start, "date_to": end}


def trends(user: User, start: date, end: date, branch_ids: set, metric: str = "attendance") -> dict:
    model = {
        "attendance": AttendanceRecord,
        "tasks": Task,
        "productivity": ProductivityResult,
    }.get(metric)
    if model is None:
        raise PermissionDeniedError("Unsupported trend metric.")
    qs = model.objects.all()
    if metric == "attendance":
        qs = qs.filter(branch_id__in=branch_ids, work_date__gte=start, work_date__lte=end)
        field = "work_date"
    elif metric == "tasks":
        qs = qs.filter(
            branch_id__in=branch_ids, created_at__date__gte=start, created_at__date__lte=end
        )
        field = "created_at__date"
    else:
        qs = qs.filter(
            metric__branch_id__in=branch_ids,
            period_start__date__gte=start,
            period_start__date__lte=end,
        )
        field = "period_start__date"
    rows = list(
        qs.annotate(day=TruncDate(field)).values("day").annotate(value=Count("id")).order_by("day")
    )
    return {"metric": metric, "rows": rows, "date_from": start, "date_to": end}


def employee_detail(user: User, employee: User, start: date, end: date, branch_ids: set) -> dict:
    from apps.accounts.services.employee_metrics import calculate_employee_overview

    if not (
        user.pk == employee.pk
        or is_business_owner(user)
        or (
            user.role == Role.MANAGER
            and employee.branch_memberships.filter(
                branch_id__in=branch_ids, is_active=True
            ).exists()
        )
    ):
        raise PermissionDeniedError("No analytics access to this employee.")
    metrics = calculate_employee_overview(employee.pk, start, end, branch_ids=branch_ids)
    return {
        "employee_id": str(employee.pk),
        "full_name": employee.full_name,
        **metrics,
        "task_total": Task.objects.filter(
            assignments__employee=employee,
            branch_id__in=branch_ids,
            created_at__date__gte=start,
            created_at__date__lte=end,
        ).count(),
        "task_completed": Task.objects.filter(
            assignments__employee=employee,
            branch_id__in=branch_ids,
            status=TaskStatus.COMPLETED,
            created_at__date__gte=start,
            created_at__date__lte=end,
        ).count(),
    }


def overview(user: User, start: date, end: date, branch_ids: set) -> dict:
    wb = workforce(user, start, end, branch_ids)
    at = attendance(user, start, end, branch_ids)
    tk = tasks(user, start, end, branch_ids)
    return {
        "employees": wb["total_employees"],
        "active_employees": wb["active_employees"],
        "attendance_records": sum(row["count"] for row in at["status_rows"]),
        "approval_rate": at["approval_rate"],
        "tasks": sum(row["count"] for row in tk["status_rows"]),
        "completion_rate": tk["completion_rate"],
        "overdue_tasks": tk["overdue_tasks"],
        "date_from": start,
        "date_to": end,
    }
