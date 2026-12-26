"""Payroll period lifecycle and calculation orchestration."""

from decimal import Decimal

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.attendance.services import calculate_worked_minutes
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    PayrollPeriod,
    PayrollRecord,
    PayrollStatus,
)
from apps.compensation.selectors import (
    active_salary,
    assert_compensation_access,
    policy_for,
)
from apps.compensation.services.calculator import (
    calculate_payroll_amounts,
    calendar_days_in_period,
)
from apps.compensation.services.shift_proposals import extract_extra_work_minutes
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import NotificationType
from apps.scheduling.models import Shift
from common.exceptions.domain import (
    ConfigurationRequiredError,
    ConflictError,
    PermissionDeniedError,
    ValidationError,
)
from common.permissions.roles import is_business_owner


@transaction.atomic
def create_period(*, actor: User, branch: Branch, period_start, period_end) -> PayrollPeriod:
    assert_compensation_access(actor, branch, level="manage")
    if period_end <= period_start:
        raise ValidationError("Period end must be after period start.")
    policy = policy_for(branch)
    period = PayrollPeriod(
        branch=branch,
        period_start=period_start,
        period_end=period_end,
        status=PayrollStatus.DRAFT,
        currency=policy.currency if policy else "",
        created_by=actor,
    )
    try:
        period.full_clean()
        period.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("A payroll period already exists for this branch and range.") from exc
    record_audit_event(
        actor=actor,
        action="compensation.period.created",
        entity_type="PayrollPeriod",
        entity_id=str(period.pk),
        payload={"start": str(period_start), "end": str(period_end)},
        branch=branch,
    )
    return period


def _worked_for(employee, branch, period) -> tuple[Decimal, int]:
    from datetime import timedelta

    from apps.dayoffs.models import DayOff, DayOffStatus, DayOffType

    records = AttendanceRecord.objects.filter(
        employee=employee,
        branch=branch,
        work_date__gte=period.period_start,
        work_date__lte=period.period_end,
        status=AttendanceRecordStatus.CLOSED,
    ).prefetch_related("events", "breaks")
    total = Decimal("0")
    worked_dates = set()
    for record in records:
        total += calculate_worked_minutes(record)
        worked_dates.add(record.work_date)

    # Company-paid day offs ("Ishxona nomidan") preserve monthly salary days;
    # unpaid day offs ("O'z oyligidan") are not added and therefore prorate down.
    paid_leave_days = set()
    paid_leaves = DayOff.objects.filter(
        employee=employee,
        branch=branch,
        status=DayOffStatus.APPROVED,
        day_off_type=DayOffType.PAID_LEAVE,
        start_date__lte=period.period_end,
        end_date__gte=period.period_start,
    )
    for leave in paid_leaves:
        cur = max(leave.start_date, period.period_start)
        last = min(leave.end_date, period.period_end)
        while cur <= last:
            if cur not in worked_dates:
                paid_leave_days.add(cur)
            cur += timedelta(days=1)

    return total, len(worked_dates) + len(paid_leave_days)


def _scheduled_for(employee, branch, period) -> tuple[Decimal, int]:
    shifts = Shift.objects.filter(
        employee=employee,
        schedule__branch=branch,
        start__date__gte=period.period_start,
        start__date__lte=period.period_end,
    )
    minutes = Decimal("0")
    dates = set()
    for shift in shifts:
        minutes += Decimal(str((shift.end - shift.start).total_seconds() / 60))
        dates.add(shift.start.date())
    return minutes, len(dates)


@transaction.atomic
def calculate_period(*, actor: User, period: PayrollPeriod, force: bool = False) -> PayrollPeriod:
    """Idempotent, transactional, snapshot-preserving payroll calculation."""
    assert_compensation_access(actor, period.branch, level="manage")
    locked = PayrollPeriod.objects.select_for_update().get(pk=period.pk)
    if locked.status == PayrollStatus.CLOSED:
        raise ConflictError("Closed payroll is immutable. Reopen it explicitly first.")
    # force recalculates records, never bypasses the approval lifecycle:
    # submitted or approved figures must be withdrawn/reopened explicitly first.
    if locked.status in (PayrollStatus.APPROVED, PayrollStatus.PENDING_APPROVAL):
        raise ConflictError(
            "Submitted or approved payroll cannot be recalculated. "
            "Complete or explicitly reopen the approval lifecycle first."
        )
    existing = list(PayrollRecord.objects.filter(payroll_period=locked).select_related("employee"))
    existing_by_employee = {row.employee_id: row for row in existing}
    if existing and locked.status == PayrollStatus.CALCULATED and not force:
        return locked  # idempotent retry: return without duplicating records
    if existing and locked.status == PayrollStatus.DRAFT and not force:
        raise ConflictError("Calculation already produced records; pass force to recalculate.")

    policy = policy_for(locked.branch)
    if not policy or not policy.is_complete():
        raise ConfigurationRequiredError(
            "Branch compensation policy is missing or incomplete. Configure currency, "
            "salary type proration and rounding before calculating payroll."
        )

    if force and existing:
        # A forced recalculation replaces the figures in place. Creating a new
        # row would violate comp_one_record_per_employee_period.
        for record in PayrollRecord.objects.filter(payroll_period=locked).select_for_update():
            record.status = PayrollStatus.DRAFT
            record.save(update_fields=["status", "updated_at"])

    employees = User.objects.filter(
        branch_memberships__branch=locked.branch,
        branch_memberships__is_active=True,
        is_active=True,
    ).distinct()
    included_ids = set(employees.values_list("pk", flat=True))
    if force and existing:
        stale = [row.pk for row in existing if row.employee_id not in included_ids]
        if stale:
            PayrollRecord.objects.filter(pk__in=stale).delete()
    calendar_days = calendar_days_in_period(locked.period_start, locked.period_end)
    workers = 0

    for employee in employees:
        salary = active_salary(employee, locked.branch, locked.period_end)
        if salary is None:
            continue  # no active agreement in this branch — not part of payroll
        worked, attendance_days = _worked_for(employee, locked.branch, locked)
        scheduled, scheduled_days = _scheduled_for(employee, locked.branch, locked)
        adjustments = CompensationAdjustment.objects.filter(
            employee=employee,
            branch=locked.branch,
            status=AdjustmentStatus.APPROVED,
            effective_date__gte=locked.period_start,
            effective_date__lte=locked.period_end,
            currency=policy.currency,
        )
        bonus_total = sum(
            (item.amount for item in adjustments if item.adjustment_type == "BONUS"),
            Decimal("0"),
        )
        from apps.accounts.selectors import is_commission_staff

        commission_staff = is_commission_staff(employee)
        deduction_items = (
            []
            if commission_staff
            else [item for item in adjustments if item.adjustment_type == "DEDUCTION"]
        )
        deduction_total = sum((item.amount for item in deduction_items), Decimal("0"))
        # A pending or approved shift bonus replaces automatic overtime so the same
        # minutes are never paid twice. A rejected proposal pays overtime as usual.
        extra_rows = CompensationAdjustment.objects.filter(
            source_attendance__status=AttendanceRecordStatus.CLOSED,
            employee=employee,
            branch=locked.branch,
            reason_code="EXTRA_WORK",
            status__in=(AdjustmentStatus.APPROVED, AdjustmentStatus.PENDING),
            effective_date__range=(locked.period_start, locked.period_end),
            currency=policy.currency,
        ).values_list("amount", "reason")
        extra_minutes = extract_extra_work_minutes(extra_rows)
        figures = calculate_payroll_amounts(
            proposal_minutes=extra_minutes,
            salary=salary,
            policy=policy,
            worked_minutes=worked,
            scheduled_minutes=scheduled,
            attendance_days=attendance_days,
            calendar_days=calendar_days,
            scheduled_days=scheduled_days,
            bonus_total=bonus_total,
            deduction_total=deduction_total,
            currency=policy.currency,
        )
        figures["calculation_details"]["bonus_ids"] = [
            str(item.pk) for item in adjustments if item.adjustment_type == "BONUS"
        ]
        figures["calculation_details"]["deduction_ids"] = [str(item.pk) for item in deduction_items]
        penalty_reasons = {
            "LATE",
            "OUTSIDE",
            "EARLY_LEAVE",
            "ATTENDANCE",
            "POLICY_VIOLATION",
            "PROPERTY_DAMAGE",
            "OTHER",
        }
        penalty_total = sum(
            (
                item.amount
                for item in adjustments
                if item.adjustment_type == AdjustmentType.DEDUCTION
                and item.reason_code in penalty_reasons
            ),
            Decimal("0"),
        )
        advance_deduction_total = sum(
            (
                item.amount
                for item in adjustments
                if item.adjustment_type == AdjustmentType.DEDUCTION
                and item.reason_code == "ADVANCE"
            ),
            Decimal("0"),
        )
        other_deduction_total = max(
            Decimal("0"), deduction_total - penalty_total - advance_deduction_total
        )
        figures["calculation_details"]["penalty_total"] = str(
            penalty_total.quantize(Decimal("0.01"))
        )
        figures["calculation_details"]["advance_deduction_total"] = str(
            advance_deduction_total.quantize(Decimal("0.01"))
        )
        figures["calculation_details"]["other_deduction_total"] = str(
            other_deduction_total.quantize(Decimal("0.01"))
        )
        figures["calculation_details"]["penalty_ids"] = [
            str(item.pk)
            for item in adjustments
            if item.adjustment_type == AdjustmentType.DEDUCTION
            and item.reason_code in penalty_reasons
        ]
        figures["calculation_details"]["advance_ids"] = [
            str(item.pk)
            for item in adjustments
            if item.adjustment_type == AdjustmentType.DEDUCTION and item.reason_code == "ADVANCE"
        ]
        figures["calculation_details"]["bonus_total"] = str(bonus_total.quantize(Decimal("0.01")))
        values = {
            "branch": locked.branch,
            "salary_profile": salary,
            "worked_minutes": figures["worked_minutes"],
            "overtime_minutes": figures["overtime_minutes"],
            "bonus_total": figures["bonus_total"],
            "deduction_total": figures["deduction_total"],
            "gross_amount": figures["gross_amount"],
            "net_amount": figures["net_amount"],
            "currency": figures["currency"],
            "salary_snapshot": figures["salary_snapshot"],
            "calculation_details": figures["calculation_details"],
            "status": PayrollStatus.CALCULATED,
            "calculated_at": timezone.now(),
        }
        existing_record = existing_by_employee.get(employee.pk)
        if existing_record is not None:
            for field, value in values.items():
                setattr(existing_record, field, value)
            existing_record.save(update_fields=[*values, "updated_at"])
        else:
            PayrollRecord.objects.create(payroll_period=locked, employee=employee, **values)
        workers += 1

    locked.status = PayrollStatus.CALCULATED
    locked.currency = policy.currency
    locked.save(update_fields=["status", "currency", "updated_at"])
    for payroll_record in PayrollRecord.objects.filter(payroll_period=locked).select_related(
        "employee"
    ):
        safe_create_notification(
            recipient=payroll_record.employee,
            branch=locked.branch,
            type=NotificationType.PAYROLL,
            title="Oylik hisob hisoblandi",
            body=(
                f"Jami {payroll_record.gross_amount} {payroll_record.currency}; "
                f"Qo‘lga tegadi {payroll_record.net_amount} {payroll_record.currency}"
            ),
        )
    record_audit_event(
        actor=actor,
        action="compensation.payroll.calculated",
        entity_type="PayrollPeriod",
        entity_id=str(locked.pk),
        payload={"employees": workers, "currency": policy.currency, "version": "v1"},
        branch=locked.branch,
    )
    return locked


def _transition(
    *, actor: User, period: PayrollPeriod, expected: str, target: str, level: str
) -> PayrollPeriod:
    assert_compensation_access(actor, period.branch, level=level)
    locked = PayrollPeriod.objects.select_for_update().get(pk=period.pk)
    if locked.status != expected:
        raise ConflictError(f"Only {expected} payroll can transition to {target}.")
    locked.status = target
    if target == PayrollStatus.DRAFT:
        locked.approved_by = None
        locked.approved_at = None
        locked.closed_at = None
    if target == PayrollStatus.APPROVED:
        locked.approved_by = actor
        locked.approved_at = timezone.now()
    if target == PayrollStatus.CLOSED:
        locked.closed_at = timezone.now()
    locked.save()
    PayrollRecord.objects.filter(payroll_period=locked).update(
        status=target, updated_at=timezone.now()
    )
    record_audit_event(
        actor=actor,
        action=f"compensation.period.{target.lower()}",
        entity_type="PayrollPeriod",
        entity_id=str(locked.pk),
        payload={"from": expected, "to": target},
        branch=locked.branch,
    )
    return locked


@transaction.atomic
def submit_period(*, actor: User, period: PayrollPeriod) -> PayrollPeriod:
    if not PayrollRecord.objects.filter(payroll_period=period).exists():
        raise ConflictError("Payroll has no calculated records.")
    return _transition(
        actor=actor,
        period=period,
        expected=PayrollStatus.CALCULATED,
        target=PayrollStatus.PENDING_APPROVAL,
        level="manage",
    )


@transaction.atomic
def approve_period(*, actor: User, period: PayrollPeriod) -> PayrollPeriod:
    if period.created_by_id == actor.pk and not is_business_owner(actor):
        raise ValidationError("You cannot approve payroll you created.")
    result = _transition(
        actor=actor,
        period=period,
        expected=PayrollStatus.PENDING_APPROVAL,
        target=PayrollStatus.APPROVED,
        level="approve",
    )
    for payroll_record in PayrollRecord.objects.filter(payroll_period=result).select_related(
        "employee"
    ):
        safe_create_notification(
            recipient=payroll_record.employee,
            branch=result.branch,
            type=NotificationType.PAYROLL,
            title="Oylik tasdiqlandi",
            body=f"Qo‘lga tegadi {payroll_record.net_amount} {payroll_record.currency}",
        )
    return result


@transaction.atomic
def close_period(*, actor: User, period: PayrollPeriod) -> PayrollPeriod:
    if not is_business_owner(actor):
        raise PermissionDeniedError("Only administrators can close payroll.")
    return _transition(
        actor=actor,
        period=period,
        expected=PayrollStatus.APPROVED,
        target=PayrollStatus.CLOSED,
        level="admin",
    )


@transaction.atomic
def reopen_period(*, actor: User, period: PayrollPeriod) -> PayrollPeriod:
    if not is_business_owner(actor):
        raise PermissionDeniedError("Only administrators can reopen payroll.")
    expected = (
        PayrollStatus.PENDING_APPROVAL
        if period.status == PayrollStatus.PENDING_APPROVAL
        else PayrollStatus.CLOSED
    )
    return _transition(
        actor=actor,
        period=period,
        expected=expected,
        target=PayrollStatus.DRAFT,
        level="admin",
    )
