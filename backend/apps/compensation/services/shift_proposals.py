"""Generate pending UZS adjustments inside the locked attendance decision."""

import re
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from apps.attendance.selectors import get_approved_check_in, get_approved_check_out
from apps.attendance.services import calculate_fined_late_minutes, calculate_worked_minutes
from apps.branches.selectors import get_active_policy
from apps.compensation.models import AdjustmentType, SalaryType
from apps.compensation.selectors import active_salary, penalty_rule_for, policy_for
from apps.compensation.services.adjustments import (
    approve_adjustment,
    create_adjustment,
    submit_adjustment,
)

MINUTE = timedelta(minutes=1)
# Flat rate for extra-work proposals. Payroll reverses it to minutes, so changing
# it requires a matching change in payroll (kept as a documented design decision).
EXTRA_RATE = Decimal(1000)


def _scheduled_hours_for(record, policy) -> Decimal:
    """Actual scheduled shift hours for that day, falling back to profile or policy."""
    if getattr(record, "shift_id", None) and record.shift and record.shift.end > record.shift.start:
        seconds = Decimal(str((record.shift.end - record.shift.start).total_seconds()))
        hours = seconds / Decimal(3600)
        if hours > 0:
            return hours
    profile = getattr(record.employee, "employee_profile", None)
    if profile and profile.work_start and profile.work_end:
        start_min = profile.work_start.hour * 60 + profile.work_start.minute
        end_min = profile.work_end.hour * 60 + profile.work_end.minute
        diff_min = end_min - start_min
        if diff_min <= 0:
            diff_min += 24 * 60
        if diff_min > 0:
            return Decimal(diff_min) / Decimal(60)
    return Decimal((policy.hours_per_day if policy else None) or 8)


def hourly_rate_for(record) -> Decimal | None:
    """Salary- and shift-hours-derived hourly rate, or None when no active agreement exists."""
    policy = policy_for(record.branch)
    salary = active_salary(record.employee, record.branch, record.work_date)
    if salary is None:
        return None
    if salary.salary_type == SalaryType.MONTHLY:
        days = Decimal((policy.working_days_per_month if policy else None) or 27)
        hours = _scheduled_hours_for(record, policy)
        return (salary.base_salary or Decimal(0)) / (days * hours)
    return salary.hourly_rate or Decimal(0)


def late_fine_amount(record, late_minutes: int) -> Decimal | None:
    """Price late minutes: boss-configured LATE rule first, else own salary & shift hours."""
    rule = penalty_rule_for(record.branch, "LATE")
    if rule is not None:
        if rule.per_minute_amount is not None:
            return (rule.per_minute_amount * Decimal(late_minutes)).quantize(Decimal("0.01"))
        if rule.fixed_amount is not None:
            return rule.fixed_amount.quantize(Decimal("0.01"))
    hourly = hourly_rate_for(record)
    if hourly is None:
        return None
    return (hourly * Decimal(late_minutes) / Decimal(60)).quantize(
        Decimal(1), rounding=ROUND_HALF_UP
    )


def propose_late_fine(record, actor) -> None:
    """Create the LATE deduction immediately after an auto-approved check-in."""
    from apps.accounts.selectors import is_commission_staff

    if is_commission_staff(record.employee):
        return
    if record.proposals.filter(reason_code="LATE").exists():
        return
    late = int(calculate_fined_late_minutes(record))
    amount = late_fine_amount(record, late) if late > 0 else None
    if amount is not None and amount > 0:
        item = create_adjustment(
            actor=actor,
            employee=record.employee,
            branch=record.branch,
            amount=amount,
            currency="UZS",
            adjustment_type=AdjustmentType.DEDUCTION,
            reason_code="LATE",
            reason=f"Kechikish · {late} daqiqa (avtomatik hisoblandi)",
            effective_date=record.work_date,
            source_attendance=record,
            auto=True,
        )
        submit_adjustment(actor=actor, adjustment=item, auto=True)
        approve_adjustment(
            actor=actor,
            adjustment=item,
            note="Kechikish jarimasi avtomatik qo‘llandi",
            auto=True,
        )


def _scheduled_end_for(record):
    """Return scheduled end datetime from Shift, or EmployeeProfile.work_end."""
    if getattr(record, "shift_id", None) and record.shift is not None:
        return record.shift.end
    profile = getattr(record.employee, "employee_profile", None)
    if profile is not None and profile.work_end is not None:
        from datetime import datetime
        from zoneinfo import ZoneInfo

        tz_name = getattr(record.branch, "timezone", None) or "Asia/Tashkent"
        tz = ZoneInfo(tz_name)
        end_date = record.work_date
        if profile.work_start is not None and profile.work_end <= profile.work_start:
            end_date = end_date + timedelta(days=1)
        return datetime.combine(end_date, profile.work_end, tzinfo=tz)
    return None


def propose_for_shift(record, actor):
    start = get_approved_check_in(record)
    end = get_approved_check_out(record)
    if not start or not end or end <= start:
        return
    if record.shift_id and record.shift.employee_id != record.employee_id:
        return
    policy = policy_for(record.branch)
    salary = active_salary(record.employee, record.branch, record.work_date)
    if (policy and policy.currency not in ("", "UZS")) or (salary and salary.currency != "UZS"):
        return
    attendance_policy = get_active_policy(record.branch, at=start)
    grace_minutes = attendance_policy.grace_period_minutes if attendance_policy else 0

    def propose(kind, code, amount, reason):
        from apps.accounts.selectors import is_commission_staff

        if kind == AdjustmentType.DEDUCTION and is_commission_staff(record.employee):
            return  # waiters on revenue share have no salary deductions
        if amount <= 0 or record.proposals.filter(reason_code=code).exists():
            return
        item = create_adjustment(
            actor=actor,
            employee=record.employee,
            branch=record.branch,
            amount=amount,
            currency="UZS",
            adjustment_type=kind,
            reason_code=code,
            reason=reason,
            effective_date=record.work_date,
            source_attendance=record,
            auto=True,
        )
        submit_adjustment(actor=actor, adjustment=item, auto=True)
        approve_adjustment(
            actor=actor,
            adjustment=item,
            note=(
                "Dvoynoy ish haqi avtomatik qo‘llandi"
                if kind == AdjustmentType.BONUS
                else "Kechikish jarimasi avtomatik qo‘llandi"
            ),
            auto=True,
        )

    # Single source of truth: the fined minutes already account for the
    # permission window (arrival inside it = 0, after it = overdue minutes).
    late = int(calculate_fined_late_minutes(record))
    amount = late_fine_amount(record, late) if late > 0 else None
    if amount is not None and amount > 0:
        excused = record.excused_minutes or 0
        propose(
            AdjustmentType.DEDUCTION,
            "LATE",
            amount,
            f"Kechikish · {late} daqiqa ({grace_minutes} daqiqa chegirildi"
            + (f", {excused} daqiqa ruxsat berilgan" if excused else "")
            + ")",
        )

    scheduled_end = _scheduled_end_for(record)
    after = max(scheduled_end, start) if scheduled_end else None
    extra = 0
    if after is not None and end > after:
        unpaid = sum(
            (
                min(pause.end_at or end, end) - max(after, pause.start_at)
                for pause in record.breaks.filter(is_paid=False, start_at__lt=end)
                if (pause.end_at or end) > after
            ),
            timedelta(),
        )
        extra = int((end - after - unpaid) // MINUTE)
    elif scheduled_end is None:
        scheduled_mins = _scheduled_hours_for(record, policy) * Decimal(60)
        worked_mins = calculate_worked_minutes(record)
        if worked_mins > scheduled_mins:
            extra = int(worked_mins - scheduled_mins)

    if extra > 0:
        hourly = hourly_rate_for(record)
        multiplier = (
            policy.overtime_multiplier
            if policy and policy.overtime_enabled and policy.overtime_multiplier
            else Decimal("2")
        )
        if hourly is not None and hourly > 0:
            overtime_amount = (hourly * multiplier * Decimal(extra) / Decimal(60)).quantize(
                Decimal(1), rounding=ROUND_HALF_UP
            )
            overtime_reason = f"Dvoynoy ish ({multiplier:g}x) · {extra} daqiqa"
        else:
            overtime_amount = extra * EXTRA_RATE
            overtime_reason = f"Qo‘shimcha ish · {extra} daqiqa × 1 000 so‘m"
        propose(
            AdjustmentType.BONUS,
            "EXTRA_WORK",
            overtime_amount,
            overtime_reason,
        )


def extract_extra_work_minutes(adjustments) -> Decimal:
    """Recover overtime minutes from EXTRA_WORK adjustments without assuming a flat rate."""
    total = Decimal(0)
    for amount, reason in adjustments:
        match = re.search(r"(\d+)\s*daqiqa", reason or "")
        if match:
            total += Decimal(match.group(1))
        elif amount:
            total += Decimal(amount) / EXTRA_RATE
    return total


def refresh_late_proposal(*, record, actor) -> None:
    """Re-price (or cancel) a not-yet-final LATE deduction after an excuse change.

    Approved or paid money is never rewritten; the caller must handle those
    through the normal correction flow.
    """
    from django.db import transaction

    from apps.audit.services import record_audit_event
    from apps.compensation.models import AdjustmentStatus, CompensationAdjustment
    from apps.compensation.services.adjustments import cancel_adjustment
    from apps.compensation.services.ledger import append_adjustment_ledger

    with transaction.atomic():
        adjustment = (
            CompensationAdjustment.objects.select_for_update()
            .filter(source_attendance=record, reason_code="LATE")
            .first()
        )
        if adjustment is None or adjustment.status not in (
            AdjustmentStatus.DRAFT,
            AdjustmentStatus.PENDING,
            AdjustmentStatus.APPROVED,
        ):
            return
        if adjustment.payroll_period_id and adjustment.payroll_period.status != "DRAFT":
            return
        late = int(calculate_fined_late_minutes(record))
        amount = late_fine_amount(record, late)
        if amount is None:
            return
        if amount <= 0:
            cancel_adjustment(actor=actor, adjustment=adjustment, note="Ruxsat tasdiqlandi")
            return
        previous = adjustment.amount
        adjustment.amount = amount
        adjustment.reason = f"Kechikish · {late} daqiqa (ruxsat qayta hisoblandi)"
        adjustment.save(update_fields=["amount", "reason", "updated_at"])
        append_adjustment_ledger(
            adjustment=adjustment,
            event_type="REPRICED",
            actor=actor,
            note=f"{previous} -> {amount}",
        )
        record_audit_event(
            actor=actor,
            action="compensation.adjustment.repriced",
            entity_type="CompensationAdjustment",
            entity_id=str(adjustment.pk),
            payload={"from": str(previous), "to": str(amount), "reason": "excuse approved"},
            branch=adjustment.branch,
        )
