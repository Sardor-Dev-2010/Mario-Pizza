"""Salary agreement services: effective dates, validation and audit."""

from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q

from apps.accounts.models import BranchMembership, User
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.compensation.models import (
    CurrencyPolicy,
    SalaryProfile,
    SalaryStatus,
    SalaryType,
)
from apps.compensation.selectors import assert_compensation_access, policy_for
from common.exceptions.domain import ConflictError, ValidationError


def _currency(actor: User, branch: Branch, provided: str) -> str:
    policy = policy_for(branch)
    if policy and policy.currency:
        if provided and provided != policy.currency:
            raise ValidationError("Currency must match the branch compensation policy.")
        return policy.currency
    if not provided or provided not in CurrencyPolicy.values:
        raise ValidationError("Currency must be explicitly configured for this branch.")
    return provided


@transaction.atomic
def create_salary(
    *,
    actor: User,
    employee: User,
    branch: Branch,
    salary_type: str,
    base_salary=None,
    hourly_rate=None,
    currency: str = "",
    effective_from,
    effective_until=None,
) -> SalaryProfile:
    assert_compensation_access(actor, branch, level="manage")
    if not BranchMembership.objects.filter(user=employee, branch=branch, is_active=True).exists():
        raise ValidationError("Employee is not assigned to this branch.")
    if salary_type not in SalaryType.values:
        raise ValidationError("Invalid salary type.")
    if salary_type == SalaryType.MONTHLY:
        if base_salary is None or base_salary <= 0:
            raise ValidationError("Monthly salary requires a positive base salary.")
        hourly_rate = None
    else:
        if hourly_rate is None or hourly_rate <= 0:
            raise ValidationError("Hourly salary requires a positive hourly rate.")
        base_salary = None
    if effective_until is not None and effective_until <= effective_from:
        raise ValidationError("Effective until must be after effective from.")

    currency = _currency(actor, branch, currency)
    try:
        profile = SalaryProfile.objects.create(
            employee=employee,
            branch=branch,
            salary_type=salary_type,
            base_salary=base_salary,
            hourly_rate=hourly_rate,
            currency=currency,
            effective_from=effective_from,
            effective_until=effective_until,
            status=SalaryStatus.DRAFT,
            created_by=actor,
            updated_by=actor,
        )
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("A conflicting salary agreement already exists.") from exc
    record_audit_event(
        actor=actor,
        action="compensation.salary.created",
        entity_type="SalaryProfile",
        entity_id=str(profile.pk),
        payload={
            "employee_id": str(employee.pk),
            "salary_type": salary_type,
            "currency": currency,
            "effective_from": str(effective_from),
        },
        branch=branch,
    )
    return profile


@transaction.atomic
def activate_salary(*, actor: User, salary: SalaryProfile) -> SalaryProfile:
    """Activate an agreement and expire the previous active one without overwriting it."""
    assert_compensation_access(actor, salary.branch, level="manage")
    locked = SalaryProfile.objects.select_for_update().get(pk=salary.pk)
    if locked.status != SalaryStatus.DRAFT:
        raise ConflictError("Only a draft salary agreement can be activated.")
    overlapping = list(
        SalaryProfile.objects.filter(
            employee=locked.employee,
            branch=locked.branch,
            status=SalaryStatus.ACTIVE,
            effective_from__lte=locked.effective_from,
        )
        .filter(Q(effective_until__isnull=True) | Q(effective_until__gte=locked.effective_from))
        .select_for_update()
    )
    for previous in overlapping:
        # The previous agreement is expired the day before the new one starts and
        # effective_until must stay strictly after effective_from (DB constraint).
        # Same-day or next-day starts would produce an invalid range.
        if locked.effective_from <= previous.effective_from + timedelta(days=1):
            raise ConflictError(
                "New salary agreement must start at least two days after the active "
                "agreement's start date. Choose a later effective date."
            )
    for previous in overlapping:
        previous.effective_until = locked.effective_from - timedelta(days=1)
        previous.status = SalaryStatus.EXPIRED
        previous.updated_by = actor
        previous.save(update_fields=["effective_until", "status", "updated_by", "updated_at"])
        record_audit_event(
            actor=actor,
            action="compensation.salary.expired",
            entity_type="SalaryProfile",
            entity_id=str(previous.pk),
            payload={"reason": "superseded", "new_salary_id": str(locked.pk)},
            branch=locked.branch,
        )

    locked.status = SalaryStatus.ACTIVE
    locked.updated_by = actor
    locked.save(update_fields=["status", "updated_by", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.salary.activated",
        entity_type="SalaryProfile",
        entity_id=str(locked.pk),
        payload={"employee_id": str(locked.employee_id)},
        branch=locked.branch,
    )
    return locked


@transaction.atomic
def update_salary(*, actor: User, salary: SalaryProfile, **fields) -> SalaryProfile:
    """DRAFT agreements only; active history is never silently edited."""
    assert_compensation_access(actor, salary.branch, level="manage")
    locked = SalaryProfile.objects.select_for_update().get(pk=salary.pk)
    if locked.status != SalaryStatus.DRAFT:
        raise ConflictError(
            "Active or expired salary agreements cannot be edited. "
            "Create a new effective-dated record."
        )
    allowed = {"base_salary", "hourly_rate", "effective_from", "effective_until"}
    unknown = set(fields) - allowed
    if unknown:
        raise ValidationError(f"Fields cannot be updated: {', '.join(sorted(unknown))}")
    for key, value in fields.items():
        setattr(locked, key, value)
    locked.full_clean()
    locked.updated_by = actor
    locked.save()
    record_audit_event(
        actor=actor,
        action="compensation.salary.updated",
        entity_type="SalaryProfile",
        entity_id=str(locked.pk),
        payload={"fields": sorted(fields)},
        branch=locked.branch,
    )
    return locked
