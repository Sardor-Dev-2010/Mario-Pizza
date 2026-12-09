"""Read-only analytics for Department, DayOff and Advance (Phase 22).

Every figure comes from the domain models through DB aggregation. Payroll
deductions shown here are ONLY advances that carry a `payroll_adjustment` link;
an unlinked (cash) advance is never presented as a payroll deduction.
"""

from collections import defaultdict
from datetime import date
from decimal import Decimal

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate

from apps.accounts.models import EmployeeProfile, Role
from apps.accounts.services.employee_metrics import calculate_employee_overview
from apps.advances.models import Advance, AdvanceStatus
from apps.attendance.models import (
    AttendanceRecord,
    AttendanceRecordStatus,
    AttendanceVerification,
    GPSStatus,
    VerificationStatus,
)
from apps.dayoffs.models import DayOff, DayOffStatus, DayOffType
from apps.departments.models import Department
from apps.tasks.models import TaskAssignment, TaskStatus
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def _require_scope(user) -> None:
    if not (is_business_owner(user) or user.role == Role.MANAGER):
        raise PermissionDeniedError("Analytics are available to managers and owners only.")


def _money(value) -> str:
    return str(Decimal(value or 0).quantize(Decimal("0.01")))


def departments(user, start: date, end: date, branch_ids: set) -> dict:
    _require_scope(user)
    departments_qs = Department.objects.filter(is_active=True).filter(
        Q(branch_id__in=branch_ids) | Q(branch__isnull=True)
    )
    profiles = (
        EmployeeProfile.objects.filter(
            user__branch_memberships__branch_id__in=branch_ids,
            user__branch_memberships__is_active=True,
        )
        .distinct()
        .select_related("department", "user")
    )

    by_department = defaultdict(list)
    for profile in profiles:
        if profile.department_id is not None:
            by_department[profile.department_id].append(profile.user_id)

    attendance_counts = {
        row["employee_id"]: row["count"]
        for row in AttendanceRecord.objects.filter(
            branch_id__in=branch_ids,
            work_date__gte=start,
            work_date__lte=end,
            status=AttendanceRecordStatus.CLOSED,
        )
        .values("employee_id")
        .annotate(count=Count("id"))
    }

    task_rows = {
        row["employee_department"]: row
        for row in TaskAssignment.objects.filter(
            task__branch_id__in=branch_ids,
            task__created_at__date__gte=start,
            task__created_at__date__lte=end,
        )
        .exclude(employee__employee_profile__department_id=None)
        .values(employee_department=F("employee__employee_profile__department_id"))
        .annotate(
            total=Count("id"),
            completed=Count("id", filter=Q(status=TaskStatus.COMPLETED)),
        )
    }

    rows = []
    total_employees = 0
    for department in departments_qs:
        employee_ids = by_department.get(department.pk, [])
        total_employees += len(employee_ids)
        hours = Decimal("0.00")
        for employee_id in employee_ids:
            metrics = calculate_employee_overview(employee_id, start, end, branch_ids=branch_ids)
            hours += Decimal(metrics["worked_hours"])
        attendance = sum(attendance_counts.get(employee_id, 0) for employee_id in employee_ids)
        tasks = task_rows.get(department.pk, {"total": 0, "completed": 0})
        rate = (
            round(Decimal(tasks["completed"]) / Decimal(tasks["total"]) * 100, 2)
            if tasks["total"]
            else None
        )
        rows.append(
            {
                "id": str(department.pk),
                "name": department.name,
                "branch_name": department.branch.name if department.branch_id else "Umumiy",
                "employee_count": len(employee_ids),
                "attendance_records": attendance,
                "worked_hours": str(hours.quantize(Decimal("0.01"))),
                "task_total": tasks["total"],
                "task_completed": tasks["completed"],
                "task_completion_rate": float(rate) if rate is not None else None,
            }
        )
    rows.sort(key=lambda row: (-row["employee_count"], row["name"]))

    verifications = AttendanceVerification.objects.filter(
        event__record__branch_id__in=branch_ids,
        event__occurred_at__date__gte=start,
        event__occurred_at__date__lte=end,
    )
    attendance_trend = [
        {"date": row["day"], "count": row["count"]}
        for row in AttendanceRecord.objects.filter(
            branch_id__in=branch_ids,
            work_date__gte=start,
            work_date__lte=end,
            status=AttendanceRecordStatus.CLOSED,
        )
        .annotate(day=TruncDate("work_date"))
        .values("day")
        .annotate(count=Count("id"))
        .order_by("day")
    ]
    return {
        "rows": rows,
        "total_departments": len(rows),
        "total_employees": total_employees,
        "face_verified": verifications.filter(face_verification_status="VERIFIED").count(),
        "gps_verified": verifications.filter(
            gps_verification_status=GPSStatus.VERIFIED_INSIDE
        ).count(),
        "manual_review": verifications.filter(
            verification_status=VerificationStatus.MANUAL_REVIEW
        ).count(),
        "attendance_trend": attendance_trend,
        "date_from": start,
        "date_to": end,
    }


def day_offs(user, start: date, end: date, branch_ids: set) -> dict:
    _require_scope(user)
    qs = DayOff.objects.filter(
        branch_id__in=branch_ids,
        start_date__lte=end,
        end_date__gte=start,
    )
    status_agg = {
        row["status"]: row
        for row in qs.values("status").annotate(
            count=Count("id"), employees=Count("employee", distinct=True)
        )
    }
    type_agg = {
        row["day_off_type"]: row
        for row in qs.values("day_off_type").annotate(
            count=Count("id"), employees=Count("employee", distinct=True)
        )
    }
    durations = list(qs.values_list("status", "start_date", "end_date"))
    days_by_status = defaultdict(int)
    for status, day_start, day_end in durations:
        days_by_status[status] += max(0, (day_end - day_start).days + 1)
    trend = [
        {"date": row["day"], "count": row["count"]}
        for row in qs.annotate(day=TruncDate("start_date"))
        .values("day")
        .annotate(count=Count("id"))
        .order_by("day")
    ]
    status_rows = [
        {
            "key": status,
            "count": status_agg.get(status, {}).get("count", 0),
            "days": days_by_status.get(status, 0),
            "employees": status_agg.get(status, {}).get("employees", 0),
        }
        for status in DayOffStatus.values
    ]
    type_rows = [
        {
            "key": day_type,
            "label": dict(DayOffType.choices).get(day_type, day_type),
            "count": type_agg.get(day_type, {}).get("count", 0),
            "employees": type_agg.get(day_type, {}).get("employees", 0),
        }
        for day_type in DayOffType.values
    ]
    return {
        "status_rows": status_rows,
        "type_rows": type_rows,
        "trend": trend,
        "total_requests": len(durations),
        "total_days": sum(days_by_status.values()),
        "approved_days": days_by_status.get(DayOffStatus.APPROVED, 0),
        "pending_days": days_by_status.get(DayOffStatus.PENDING, 0),
        "employee_count": qs.values("employee").distinct().count(),
        "date_from": start,
        "date_to": end,
    }


def advances(user, start: date, end: date, branch_ids: set) -> dict:
    _require_scope(user)
    qs = Advance.objects.filter(
        branch_id__in=branch_ids,
        advance_date__gte=start,
        advance_date__lte=end,
    )
    status_agg = {
        row["status"]: row
        for row in qs.values("status").annotate(
            count=Count("id"),
            total=Sum("amount"),
            employees=Count("employee", distinct=True),
        )
    }
    status_rows = [
        {
            "key": status,
            "count": status_agg.get(status, {}).get("count", 0),
            "total": _money(status_agg.get(status, {}).get("total")),
            "employees": status_agg.get(status, {}).get("employees", 0),
        }
        for status in AdvanceStatus.values
    ]
    branch_rows = [
        {"key": row["branch__name"], "count": row["count"], "total": _money(row["total"])}
        for row in qs.values("branch__name").annotate(count=Count("id"), total=Sum("amount"))
    ]
    department_rows = [
        {
            "key": row["department__name"] or "Bo'limsiz",
            "count": row["count"],
            "total": _money(row["total"]),
        }
        for row in qs.values("department__name").annotate(count=Count("id"), total=Sum("amount"))
    ]
    # Only payroll-linked (PAID) advances are deductions. Cash payouts are reported separately.
    linked = qs.filter(payroll_adjustment__isnull=False)
    cash = qs.filter(status=AdvanceStatus.PAID, payroll_adjustment__isnull=True)
    period_rows = [
        {
            "key": f"{row['payroll_period__period_start']} — {row['payroll_period__period_end']}",
            "count": row["count"],
            "total": _money(row["total"]),
        }
        for row in linked.values(
            "payroll_period__period_start", "payroll_period__period_end"
        ).annotate(count=Count("id"), total=Sum("amount"))
    ]
    trend = [
        {"date": row["day"], "count": row["count"], "total": _money(row["total"])}
        for row in qs.annotate(day=TruncDate("advance_date"))
        .values("day")
        .annotate(count=Count("id"), total=Sum("amount"))
        .order_by("day")
    ]
    total = qs.aggregate(total=Sum("amount"))["total"]
    return {
        "status_rows": status_rows,
        "branch_rows": branch_rows,
        "department_rows": department_rows,
        "period_rows": period_rows,
        "trend": trend,
        "total_advances": qs.count(),
        "total_amount": _money(total),
        "payroll_linked_count": linked.count(),
        "payroll_deduction_total": _money(linked.aggregate(total=Sum("amount"))["total"]),
        "cash_paid_count": cash.count(),
        "cash_paid_total": _money(cash.aggregate(total=Sum("amount"))["total"]),
        "employee_count": qs.values("employee").distinct().count(),
        "date_from": start,
        "date_to": end,
    }
