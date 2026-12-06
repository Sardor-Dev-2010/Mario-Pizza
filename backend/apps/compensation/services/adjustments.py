"""Bonus/deduction adjustment services with approval and reversal workflows."""

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    PayrollPeriod,
)
from apps.compensation.selectors import assert_compensation_access, policy_for
from common.exceptions.domain import ConfigurationRequiredError, ConflictError, ValidationError


def _currency(actor: User, branch: Branch, provided: str) -> str:
    policy = policy_for(branch)
    if policy and policy.currency:
        if provided and provided != policy.currency:
            raise ValidationError("Currency must match the branch compensation policy.")
        return policy.currency
    if not provided:
        raise ConfigurationRequiredError("Currency is not configured for this branch.")
    return provided


@transaction.atomic
def create_adjustment(
    *,
    actor: User,
    employee: User,
    branch: Branch,
    adjustment_type: str,
    amount,
    currency: str = "",
    reason: str,
    effective_date,
    payroll_period: PayrollPeriod | None = None,
) -> CompensationAdjustment:
    assert_compensation_access(actor, branch, level="manage")
    if adjustment_type not in AdjustmentType.values:
        raise ValidationError("Invalid adjustment type.")
    if amount is None or amount <= 0:
        raise ValidationError("Adjustment amount must be positive.")
    if not reason or not reason.strip():
        raise ValidationError("Adjustment requires a reason.")

    currency = _currency(actor, branch, currency)
    duplicate = CompensationAdjustment.objects.filter(
        employee=employee,
        branch=branch,
        adjustment_type=adjustment_type,
        amount=amount,
        reason=reason.strip(),
        effective_date=effective_date,
        status__in=(AdjustmentStatus.DRAFT, AdjustmentStatus.PENDING, AdjustmentStatus.APPROVED),
    ).exists()
    if duplicate:
        raise ConflictError("An identical adjustment already exists for this employee and date.")

    adjustment = CompensationAdjustment.objects.create(
        employee=employee,
        branch=branch,
        adjustment_type=adjustment_type,
        amount=amount,
        currency=currency,
        reason=reason.strip(),
        effective_date=effective_date,
        payroll_period=payroll_period,
        status=AdjustmentStatus.DRAFT,
        created_by=actor,
    )
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.created",
        entity_type="CompensationAdjustment",
        entity_id=str(adjustment.pk),
        payload={"type": adjustment_type, "amount": str(amount), "currency": currency},
        branch=branch,
    )
    return adjustment


@transaction.atomic
def submit_adjustment(*, actor: User, adjustment: CompensationAdjustment) -> CompensationAdjustment:
    assert_compensation_access(actor, adjustment.branch, level="manage")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status != AdjustmentStatus.DRAFT:
        raise ConflictError("Only draft adjustments can be submitted.")
    locked.status = AdjustmentStatus.PENDING
    locked.save(update_fields=["status", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.submitted",
        entity_type="CompensationAdjustment",
        entity_id=str(locked.pk),
        branch=locked.branch,
    )
    return locked


@transaction.atomic
def approve_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, note: str = ""
) -> CompensationAdjustment:
    assert_compensation_access(actor, adjustment.branch, level="approve")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status != AdjustmentStatus.PENDING:
        raise ConflictError("Only pending adjustments can be approved.")
    if locked.created_by_id == actor.pk:
        raise ValidationError("You cannot approve your own adjustment.")
    locked.status = AdjustmentStatus.APPROVED
    locked.approved_by = actor
    locked.approved_at = timezone.now()
    locked.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.approved",
        entity_type="CompensationAdjustment",
        entity_id=str(locked.pk),
        payload={"note": note[:500]},
        branch=locked.branch,
    )
    return locked


@transaction.atomic
def reject_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, note: str = ""
) -> CompensationAdjustment:
    assert_compensation_access(actor, adjustment.branch, level="approve")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status != AdjustmentStatus.PENDING:
        raise ConflictError("Only pending adjustments can be rejected.")
    locked.status = AdjustmentStatus.REJECTED
    locked.approved_by = actor
    locked.approved_at = timezone.now()
    locked.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.rejected",
        entity_type="CompensationAdjustment",
        entity_id=str(locked.pk),
        payload={"note": note[:500]},
        branch=locked.branch,
    )
    return locked


@transaction.atomic
def reverse_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, reason: str
) -> CompensationAdjustment:
    """Create a compensating approved entry; never edit or delete the original."""
    assert_compensation_access(actor, adjustment.branch, level="approve")
    if not reason or not reason.strip():
        raise ValidationError("Reversal requires a reason.")
    original = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if original.status != AdjustmentStatus.APPROVED:
        raise ConflictError("Only approved adjustments can be reversed.")
    if original.reverses_id is not None:
        raise ConflictError("A reversal entry cannot itself be reversed.")
    if CompensationAdjustment.objects.filter(reverses=original).exists():
        raise ConflictError("This adjustment has already been reversed.")
    if original.created_by_id == actor.pk:
        raise ValidationError("You cannot reverse your own adjustment.")

    opposite = (
        AdjustmentType.DEDUCTION
        if original.adjustment_type == AdjustmentType.BONUS
        else AdjustmentType.BONUS
    )
    reversal = CompensationAdjustment.objects.create(
        employee=original.employee,
        branch=original.branch,
        adjustment_type=opposite,
        amount=original.amount,
        currency=original.currency,
        reason=f"Reversal: {reason.strip()}"[:2000],
        effective_date=original.effective_date,
        payroll_period=original.payroll_period,
        status=AdjustmentStatus.APPROVED,
        created_by=actor,
        approved_by=actor,
        approved_at=timezone.now(),
        reverses=original,
    )
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.reversed",
        entity_type="CompensationAdjustment",
        entity_id=str(original.pk),
        payload={"reversal_id": str(reversal.pk), "reason": reason[:500]},
        branch=original.branch,
    )
    return reversal
