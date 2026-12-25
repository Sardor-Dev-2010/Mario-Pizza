"""Read selectors for compensation with strict branch scoping."""

from datetime import date

from django.db.models import Q, QuerySet

from apps.accounts.models import Role, User
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from apps.compensation.models import (
    CompensationAdjustment,
    CompensationPolicy,
    PayrollPeriod,
    PayrollRecord,
    PenaltyRule,
    SalaryProfile,
    SalaryStatus,
)
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner


def assert_compensation_access(actor: User, branch, *, level: str = "view") -> None:
    """level: view | manage | approve | admin. Backend is the authority."""
    if not actor.is_active:
        raise PermissionDeniedError("Inactive account cannot access compensation.")
    if is_business_owner(actor):
        return
    if level == "admin":
        raise PermissionDeniedError("Administrator access required.")
    manager_branches = get_manager_branch_ids(actor)
    if actor.role == Role.MANAGER and branch.pk in manager_branches:
        if level in ("view", "manage", "approve"):
            return
    if level == "view" and branch.pk in get_active_branch_ids(actor):
        return
    raise PermissionDeniedError("No compensation access to this branch.")


def penalty_rule_for(branch, reason_code: str) -> PenaltyRule | None:
    """The branch's active fine template for a reason, if configured."""
    return PenaltyRule.objects.filter(
        branch=branch, reason_code=reason_code, is_active=True
    ).first()


def visible_salaries(user: User) -> QuerySet[SalaryProfile]:
    qs = SalaryProfile.objects.select_related("employee", "branch", "created_by")
    if is_business_owner(user):
        return qs
    if user.role == Role.MANAGER:
        return qs.filter(branch_id__in=get_manager_branch_ids(user))
    return qs.filter(employee=user)


def visible_adjustments(user: User) -> QuerySet[CompensationAdjustment]:
    qs = CompensationAdjustment.objects.select_related(
        "employee", "branch", "created_by", "approved_by"
    )
    if is_business_owner(user):
        return qs
    if user.role == Role.MANAGER:
        return qs.filter(branch_id__in=get_manager_branch_ids(user))
    return qs.filter(employee=user)


def visible_periods(user: User) -> QuerySet[PayrollPeriod]:
    qs = PayrollPeriod.objects.select_related("branch", "created_by", "approved_by").order_by(
        "-period_start", "-created_at"
    )
    if is_business_owner(user):
        return qs
    if user.role == Role.MANAGER:
        return qs.filter(branch_id__in=get_manager_branch_ids(user))
    return qs.none()


def visible_records(user: User) -> QuerySet[PayrollRecord]:
    qs = PayrollRecord.objects.select_related(
        "employee", "branch", "payroll_period", "salary_profile"
    )
    if is_business_owner(user):
        return qs
    if user.role == Role.MANAGER:
        return qs.filter(branch_id__in=get_manager_branch_ids(user))
    return qs.filter(employee=user)


def policy_for(branch):
    return CompensationPolicy.objects.filter(branch=branch, is_active=True).first()


def active_salary(employee, branch, on_date: date) -> SalaryProfile | None:
    return (
        SalaryProfile.objects.filter(
            employee=employee,
            branch=branch,
            status=SalaryStatus.ACTIVE,
            effective_from__lte=on_date,
        )
        .filter(Q(effective_until__isnull=True) | Q(effective_until__gte=on_date))
        .select_related("branch", "employee")
        .order_by("-effective_from", "-created_at")
        .first()
    )
