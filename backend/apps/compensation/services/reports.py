"""Read-only compensation reports using database aggregation only."""

from django.db.models import Count, Sum

from apps.accounts.models import Role, User
from apps.compensation.models import PayrollRecord
from apps.compensation.selectors import get_manager_branch_ids
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def _scoped_records(user: User, branch_id: str | None = None):
    if is_business_owner(user):
        qs = PayrollRecord.objects.all()
    elif user.role == Role.MANAGER:
        qs = PayrollRecord.objects.filter(branch_id__in=get_manager_branch_ids(user))
    else:
        raise PermissionDeniedError("Employees cannot access aggregate compensation reports.")
    if branch_id:
        qs = qs.filter(branch_id=branch_id)
    return qs


def summary_report(user: User, params: dict) -> dict:
    qs = _scoped_records(user, params.get("branch_id"))
    if params.get("date_from"):
        qs = qs.filter(payroll_period__period_start__gte=params["date_from"])
    if params.get("date_to"):
        qs = qs.filter(payroll_period__period_end__lte=params["date_to"])
    totals = qs.aggregate(
        records=Count("id"),
        employees=Count("employee", distinct=True),
        gross=Sum("gross_amount"),
        bonuses=Sum("bonus_total"),
        deductions=Sum("deduction_total"),
        net=Sum("net_amount"),
    )
    by_status = list(
        qs.values("payroll_period__status")
        .annotate(count=Count("id"), net=Sum("net_amount"))
        .order_by("payroll_period__status")
    )
    return {
        "totals": {
            "records": totals["records"] or 0,
            "employees": totals["employees"] or 0,
            "gross_amount": totals["gross"] or 0,
            "bonus_total": totals["bonuses"] or 0,
            "deduction_total": totals["deductions"] or 0,
            "net_amount": totals["net"] or 0,
        },
        "by_status": by_status,
    }


def branch_report(user: User, params: dict) -> dict:
    qs = _scoped_records(user, params.get("branch_id"))
    rows = list(
        qs.values("branch_id", "branch__name")
        .annotate(
            employees=Count("employee", distinct=True),
            gross=Sum("gross_amount"),
            deductions=Sum("deduction_total"),
            net=Sum("net_amount"),
        )
        .order_by("branch__name")
    )
    return {"rows": rows}


def payroll_report(user: User, params: dict) -> dict:
    qs = _scoped_records(user, params.get("branch_id"))
    if params.get("period_id"):
        qs = qs.filter(payroll_period_id=params["period_id"])
    rows = list(
        qs.values(
            "payroll_period_id",
            "payroll_period__period_start",
            "payroll_period__period_end",
            "payroll_period__status",
            "branch__name",
        )
        .annotate(
            employees=Count("employee", distinct=True),
            gross=Sum("gross_amount"),
            deductions=Sum("deduction_total"),
            net=Sum("net_amount"),
        )
        .order_by("-payroll_period__period_start")
    )
    return {"rows": rows}
