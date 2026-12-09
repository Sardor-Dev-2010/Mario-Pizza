"""Append-only compensation ledger events. No updates; corrections are new events."""

from django.utils import timezone

from apps.compensation.models import CompensationAdjustment, CompensationLedgerEntry

PENALTY_REASONS = {
    "LATE",
    "OUTSIDE",
    "EARLY_LEAVE",
    "ATTENDANCE",
    "POLICY_VIOLATION",
    "PROPERTY_DAMAGE",
    "OTHER",
}


def transaction_type_for(adjustment: CompensationAdjustment, *, reversal: bool = False) -> str:
    if reversal:
        return "REVERSAL"
    if adjustment.adjustment_type == "BONUS":
        return "BONUS"
    if adjustment.adjustment_type == "DEDUCTION":
        if adjustment.reason_code == "ADVANCE":
            return "ADVANCE"
        if adjustment.reason_code in PENALTY_REASONS:
            return "PENALTY"
        return "DEDUCTION"
    return "OTHER"


def append_adjustment_ledger(
    *,
    adjustment: CompensationAdjustment,
    event_type: str,
    actor=None,
    note: str = "",
    related_source_id=None,
    reversal: bool = False,
    transaction_type: str | None = None,
) -> CompensationLedgerEntry:
    return CompensationLedgerEntry.objects.create(
        employee=adjustment.employee,
        branch=adjustment.branch,
        transaction_type=transaction_type or transaction_type_for(adjustment, reversal=reversal),
        event_type=event_type,
        amount=adjustment.amount,
        currency=adjustment.currency,
        occurred_at=timezone.now(),
        effective_date=adjustment.effective_date,
        source_type="CompensationAdjustment",
        source_id=adjustment.pk,
        related_source_id=related_source_id,
        status=adjustment.status,
        created_by=actor or adjustment.created_by,
        approved_by=adjustment.approved_by,
        approved_at=adjustment.approved_at,
        payroll_period=adjustment.payroll_period,
        note=note[:2000],
    )


def append_advance_ledger(*, advance, event_type: str, actor=None, note: str = ""):
    """Record Advance lifecycle in the same append-only compensation ledger."""
    from apps.compensation.models import CompensationLedgerEntry

    return CompensationLedgerEntry.objects.create(
        employee=advance.employee,
        branch=advance.branch,
        transaction_type="ADVANCE",
        event_type=event_type,
        amount=advance.amount,
        currency=advance.currency,
        occurred_at=timezone.now(),
        effective_date=advance.advance_date,
        source_type="Advance",
        source_id=advance.pk,
        related_source_id=advance.payroll_adjustment_id,
        status=advance.status,
        created_by=actor or advance.created_by,
        approved_by=advance.approved_by,
        approved_at=advance.approved_at,
        payroll_period=advance.payroll_period,
        note=note[:2000],
    )
