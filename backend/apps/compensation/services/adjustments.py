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
    PayrollStatus,
)
from apps.compensation.selectors import assert_compensation_access, policy_for
from apps.compensation.services.ledger import append_adjustment_ledger
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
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
    reason_code: str = "",
    source_attendance=None,
    payroll_period: PayrollPeriod | None = None,
    auto: bool = False,
) -> CompensationAdjustment:
    if auto:
        # System-calculated proposals (automatic check-in/out lateness): the
        # employee is recorded as the source of the event, not as an approver.
        if not actor.is_active:
            raise ValidationError("Inactive account cannot trigger automatic adjustments.")
    else:
        assert_compensation_access(actor, branch, level="manage")
    if adjustment_type not in AdjustmentType.values:
        raise ValidationError("Invalid adjustment type.")
    if amount is None or amount <= 0:
        raise ValidationError("Adjustment amount must be positive.")
    if not reason or not reason.strip():
        raise ValidationError("Adjustment requires a reason.")
    from apps.accounts.selectors import is_commission_staff

    if adjustment_type == AdjustmentType.DEDUCTION and is_commission_staff(employee):
        raise ValidationError("Foizli xodimdan maosh ushlab qolish mumkin emas.")
    profile = getattr(employee, "employee_profile", None)
    if (
        adjustment_type == AdjustmentType.DEDUCTION
        and reason_code.strip() == "OUTSIDE"
        and profile is not None
        and profile.is_courier
    ):
        raise ValidationError("Yetkazuvchi xodimga hududdan tashqari jarima yozilmaydi.")

    currency = _currency(actor, branch, currency)
    duplicate = CompensationAdjustment.objects.filter(
        employee=employee,
        branch=branch,
        adjustment_type=adjustment_type,
        amount=amount,
        reason=reason.strip(),
        reason_code=reason_code.strip()[:32],
        source_attendance=source_attendance,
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
        reason_code=reason_code.strip()[:32],
        effective_date=effective_date,
        payroll_period=payroll_period,
        source_attendance=source_attendance,
        status=AdjustmentStatus.DRAFT,
        created_by=actor,
    )
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.created",
        entity_type="CompensationAdjustment",
        entity_id=str(adjustment.pk),
        payload={
            "type": adjustment_type,
            "amount": str(amount),
            "currency": currency,
            "auto": auto,
        },
        branch=branch,
    )
    append_adjustment_ledger(adjustment=adjustment, event_type="CREATED", actor=actor)
    if source_attendance is not None:
        return adjustment  # The immediate submission sends the pending notification.
    safe_create_notification(
        recipient=adjustment.employee,
        branch=adjustment.branch,
        type=NotificationType.BONUS
        if adjustment.adjustment_type == AdjustmentType.BONUS
        else NotificationType.PENALTY,
        title="Bonus yaratildi"
        if adjustment.adjustment_type == AdjustmentType.BONUS
        else "Jarima yaratildi",
        body=f"{adjustment.amount} {adjustment.currency}",
    )
    return adjustment


@transaction.atomic
def submit_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, auto: bool = False
) -> CompensationAdjustment:
    if auto:
        if not actor.is_active:
            raise ValidationError("Inactive account cannot trigger automatic adjustments.")
    else:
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
    append_adjustment_ledger(adjustment=locked, event_type="PENDING", actor=actor)
    is_bonus = locked.adjustment_type == AdjustmentType.BONUS
    safe_create_notification(
        recipient=locked.employee,
        branch=locked.branch,
        type=NotificationType.BONUS if is_bonus else NotificationType.PENALTY,
        title="Bonus tekshiruvga yuborildi" if is_bonus else "Jarima tekshiruvga yuborildi",
        body=f"{locked.amount} {locked.currency}",
    )
    return locked


@transaction.atomic
def approve_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, note: str = "", auto: bool = False
) -> CompensationAdjustment:
    if auto:
        if not actor.is_active:
            raise ValidationError("Inactive account cannot trigger automatic adjustments.")
    else:
        assert_compensation_access(actor, adjustment.branch, level="approve")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status != AdjustmentStatus.PENDING:
        raise ConflictError("Only pending adjustments can be approved.")
    if not auto and locked.created_by_id == actor.pk:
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
    append_adjustment_ledger(adjustment=locked, event_type="APPROVED", actor=actor, note=note)
    safe_create_notification(
        recipient=locked.employee,
        branch=locked.branch,
        type=NotificationType.BONUS
        if locked.adjustment_type == AdjustmentType.BONUS
        else NotificationType.PENALTY,
        title="Bonus tasdiqlandi"
        if locked.adjustment_type == AdjustmentType.BONUS
        else "Jarima tasdiqlandi",
        body=f"{locked.amount} {locked.currency}",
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
    append_adjustment_ledger(adjustment=locked, event_type="REJECTED", actor=actor, note=note)
    safe_create_notification(
        recipient=locked.employee,
        branch=locked.branch,
        type=NotificationType.BONUS
        if locked.adjustment_type == AdjustmentType.BONUS
        else NotificationType.PENALTY,
        title="Bonus rad etildi"
        if locked.adjustment_type == AdjustmentType.BONUS
        else "Jarima rad etildi",
        body=note or "Tekshiruv natijasi",
    )
    return locked


@transaction.atomic
def cancel_adjustment(
    *, actor: User, adjustment: CompensationAdjustment, note: str = ""
) -> CompensationAdjustment:
    """Cancel an unpaid adjustment; paid entries require a correction/reversal, never deletion."""
    assert_compensation_access(actor, adjustment.branch, level="manage")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status == AdjustmentStatus.CANCELLED:
        return locked
    if locked.status == AdjustmentStatus.PAID:
        raise ConflictError("Paid adjustments cannot be cancelled; create a correction.")
    if locked.status == AdjustmentStatus.REJECTED:
        raise ConflictError("Rejected adjustments are already closed.")
    if locked.status not in (
        AdjustmentStatus.DRAFT,
        AdjustmentStatus.PENDING,
        AdjustmentStatus.APPROVED,
    ):
        raise ConflictError("Only unpaid adjustments can be cancelled.")

    locked.status = AdjustmentStatus.CANCELLED
    locked.save(update_fields=["status", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.cancelled",
        entity_type="CompensationAdjustment",
        entity_id=str(locked.pk),
        payload={"note": note[:500]},
        branch=locked.branch,
    )
    append_adjustment_ledger(adjustment=locked, event_type="CANCELLED", actor=actor, note=note)
    is_bonus = locked.adjustment_type == AdjustmentType.BONUS
    safe_create_notification(
        recipient=locked.employee,
        branch=locked.branch,
        type=NotificationType.BONUS if is_bonus else NotificationType.PENALTY,
        title="Bonus bekor qilindi" if is_bonus else "Jarima bekor qilindi",
        body=f"{locked.amount} {locked.currency}",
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
        reason_code=original.reason_code,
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
    append_adjustment_ledger(
        adjustment=reversal,
        event_type="REVERSED",
        actor=actor,
        note=reason,
        related_source_id=original.pk,
        reversal=True,
    )
    safe_create_notification(
        recipient=original.employee,
        branch=original.branch,
        type=NotificationType.BONUS
        if original.adjustment_type == AdjustmentType.BONUS
        else NotificationType.PENALTY,
        title="Moliyaviy yozuv qaytarildi",
        body=reason[:1000],
    )
    return reversal


@transaction.atomic
def mark_adjustment_paid(
    *, actor: User, adjustment: CompensationAdjustment, note: str = ""
) -> CompensationAdjustment:
    """Mark an approved adjustment PAID safely.

    Payroll-linked adjustments require an already CLOSED period, because payroll
    was counted while it was APPROVED. Non-payroll adjustments represent a
    separately paid item. No adjustment is edited except its status; audit +
    ledger entries are append-only.
    """
    assert_compensation_access(actor, adjustment.branch, level="approve")
    locked = CompensationAdjustment.objects.select_for_update().get(pk=adjustment.pk)
    if locked.status != AdjustmentStatus.APPROVED:
        raise ConflictError("Only approved adjustments can be marked paid.")

    period = None
    if locked.payroll_period_id:
        period = (
            PayrollPeriod.objects.select_for_update().filter(pk=locked.payroll_period_id).first()
        )
        if period is None:
            raise ConflictError("Linked payroll period no longer exists.")
        if period.status != PayrollStatus.CLOSED:
            raise ConflictError(
                "Payroll-linked adjustments can be marked paid only after payroll period is closed."
            )

    locked.status = AdjustmentStatus.PAID
    locked.save(update_fields=["status", "updated_at"])
    record_audit_event(
        actor=actor,
        action="compensation.adjustment.paid",
        entity_type="CompensationAdjustment",
        entity_id=str(locked.pk),
        payload={"note": note[:500], "payroll_period_id": str(locked.payroll_period_id or "")},
        branch=locked.branch,
    )
    append_adjustment_ledger(adjustment=locked, event_type="PAID", actor=actor, note=note)
    safe_create_notification(
        recipient=locked.employee,
        branch=locked.branch,
        type=NotificationType.BONUS
        if locked.adjustment_type == AdjustmentType.BONUS
        else NotificationType.PENALTY,
        title="Moliyaviy yozuv to'langan",
        body=f"{locked.amount} {locked.currency}",
    )
    return locked
