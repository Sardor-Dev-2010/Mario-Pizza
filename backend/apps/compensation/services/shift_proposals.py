"""Generate pending UZS adjustments inside the locked attendance decision."""

from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from apps.attendance.selectors import get_approved_check_in, get_approved_check_out
from apps.branches.selectors import get_active_policy
from apps.compensation.models import AdjustmentType, SalaryType
from apps.compensation.selectors import active_salary, policy_for
from apps.compensation.services.adjustments import create_adjustment, submit_adjustment

MINUTE = timedelta(minutes=1)
# Flat rate for extra-work proposals. Payroll reverses it to minutes, so changing
# it requires a matching change in payroll (kept as a documented design decision).
EXTRA_RATE = Decimal(1000)


def propose_for_shift(record, actor):
    start = get_approved_check_in(record)
    end = get_approved_check_out(record)
    if not start or not end or end <= start or record.shift.employee_id != record.employee_id:
        return
    policy = policy_for(record.branch)
    salary = active_salary(record.employee, record.branch, record.work_date)
    if (policy and policy.currency not in ("", "UZS")) or (salary and salary.currency != "UZS"):
        return
    attendance_policy = get_active_policy(record.branch, at=start)
    grace_minutes = attendance_policy.grace_period_minutes if attendance_policy else 0

    def propose(kind, code, amount, reason):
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
        )
        submit_adjustment(actor=actor, adjustment=item)

    late = (start - record.shift.start - timedelta(minutes=grace_minutes)) // MINUTE
    if late > 0 and salary:
        if salary.salary_type == SalaryType.MONTHLY:
            days = (policy.working_days_per_month if policy else None) or 27
            hours = (policy.hours_per_day if policy else None) or 8
            hourly = (salary.base_salary or Decimal(0)) / (days * hours)
        else:
            hourly = salary.hourly_rate or Decimal(0)
        amount = (hourly * late / 60).quantize(Decimal(1), rounding=ROUND_HALF_UP)
        propose(
            AdjustmentType.DEDUCTION,
            "LATE",
            amount,
            f"Kechikish · {late} daqiqa ({grace_minutes} daqiqa chegirildi)",
        )

    after = max(record.shift.end, start)
    if end > after:
        unpaid = sum(
            (
                min(pause.end_at or end, end) - max(after, pause.start_at)
                for pause in record.breaks.filter(is_paid=False, start_at__lt=end)
                if (pause.end_at or end) > after
            ),
            timedelta(),
        )
        extra = (end - after - unpaid) // MINUTE
        propose(
            AdjustmentType.BONUS,
            "EXTRA_WORK",
            extra * EXTRA_RATE,
            f"Qo‘shimcha ish · {extra} daqiqa × 1 000 so‘m",
        )
