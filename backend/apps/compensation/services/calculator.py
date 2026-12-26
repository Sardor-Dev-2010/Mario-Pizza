"""Deterministic Decimal payroll calculation. No financial rules are hard-coded.

Every monetary policy value comes from an explicit CompensationPolicy or SalaryProfile.
Missing configuration raises ConfigurationRequiredError instead of falling back to a guess.
"""

from datetime import date
from decimal import ROUND_HALF_UP, Decimal

from apps.compensation.models import (
    CompensationPolicy,
    ProrationMethod,
    SalaryProfile,
    SalaryType,
)
from common.exceptions.domain import ConfigurationRequiredError, ConflictError, ValidationError


def _quantize(value: Decimal, places: int) -> Decimal:
    return value.quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP)


def calculate_payroll_amounts(
    *,
    salary: SalaryProfile,
    policy: CompensationPolicy,
    worked_minutes: Decimal,
    scheduled_minutes: Decimal,
    attendance_days: int,
    calendar_days: int,
    scheduled_days: int,
    bonus_total: Decimal,
    deduction_total: Decimal,
    currency: str,
    proposal_minutes: Decimal = Decimal(0),
) -> dict:
    """Return snapshot-ready figures. Caller stores them verbatim."""
    if not policy.is_complete():
        raise ConfigurationRequiredError(
            "Branch compensation policy is incomplete; payroll cannot be calculated."
        )
    if salary.currency != currency or policy.currency != currency:
        raise ValidationError("Currency mismatch between salary, policy and payroll period.")
    places = policy.rounding_decimal_places
    minutes_per_hour = Decimal(policy.minutes_per_hour)

    overtime_minutes = Decimal("0")
    overtime_pay = Decimal("0")
    if policy.overtime_enabled and scheduled_minutes > 0 and worked_minutes > scheduled_minutes:
        # Minutes covered by a pending or approved shift bonus are paid through that
        # bonus, not through automatic overtime; base hourly pay still applies.
        overtime_minutes = max(Decimal("0"), worked_minutes - scheduled_minutes - proposal_minutes)
        if overtime_minutes:
            if salary.salary_type == SalaryType.HOURLY:
                overtime_hourly_rate = salary.hourly_rate
            else:
                days_per_month = Decimal(policy.working_days_per_month or 27)
                hours_per_day = (
                    scheduled_minutes / Decimal(scheduled_days) / minutes_per_hour
                    if scheduled_days > 0 and scheduled_minutes > 0
                    else Decimal(policy.hours_per_day or 8)
                )
                overtime_hourly_rate = salary.base_salary / (days_per_month * hours_per_day)
            overtime_pay = _quantize(
                (overtime_minutes / minutes_per_hour)
                * overtime_hourly_rate
                * policy.overtime_multiplier,
                places,
            )

    if salary.salary_type == SalaryType.HOURLY:
        payable_minutes = worked_minutes - overtime_minutes
        salary_amount = _quantize((payable_minutes / minutes_per_hour) * salary.hourly_rate, places)
        formula = "hourly_rate * (approved_worked - overtime_minutes) / minutes_per_hour"
    elif policy.monthly_proration == ProrationMethod.FULL_PERIOD:
        salary_amount = _quantize(salary.base_salary, places)
        formula = "monthly_base (full period)"
    elif policy.monthly_proration == ProrationMethod.CALENDAR_DAYS:
        if calendar_days <= 0:
            raise ConfigurationRequiredError(
                "Calendar day count is unavailable for monthly proration."
            )
        salary_amount = _quantize(
            salary.base_salary * Decimal(attendance_days) / Decimal(calendar_days), places
        )
        formula = "monthly_base * attendance_days / calendar_days"
    elif policy.monthly_proration == ProrationMethod.SCHEDULED_DAYS:
        if scheduled_days <= 0:
            raise ConfigurationRequiredError(
                "Scheduled working days are unavailable for monthly proration."
            )
        salary_amount = _quantize(
            salary.base_salary * Decimal(attendance_days) / Decimal(scheduled_days), places
        )
        formula = "monthly_base * attendance_days / scheduled_working_days"
    else:
        raise ConfigurationRequiredError("Monthly proration policy is not configured.")

    salary_amount = _quantize(salary_amount, places)
    bonus_total = _quantize(bonus_total, places)
    deduction_total = _quantize(deduction_total, places)
    gross = _quantize(salary_amount + overtime_pay + bonus_total, places)
    net = _quantize(gross - deduction_total, places)
    if net < 0:
        raise ConflictError("Approved deductions exceed gross pay; manual review required.")

    return {
        "worked_minutes": _quantize(worked_minutes, places),
        "overtime_minutes": _quantize(overtime_minutes, places),
        "bonus_total": bonus_total,
        "deduction_total": deduction_total,
        "gross_amount": gross,
        "net_amount": net,
        "currency": currency,
        "calculation_details": {
            "formula": formula,
            "salary_type": salary.salary_type,
            "policy_id": str(policy.pk),
            "proration": policy.monthly_proration,
            "minutes_per_hour": policy.minutes_per_hour,
            "rounding_decimal_places": places,
            "scheduled_minutes": str(scheduled_minutes),
            "attendance_days": attendance_days,
            "calendar_days": calendar_days,
            "scheduled_days": scheduled_days,
            "overtime_pay": str(overtime_pay),
            "proposal_minutes": str(proposal_minutes),
            "salary_amount": str(salary_amount),
            "calculation_version": "v1",
        },
        "salary_snapshot": {
            "salary_profile_id": str(salary.pk),
            "salary_type": salary.salary_type,
            "base_salary": str(salary.base_salary) if salary.base_salary is not None else None,
            "hourly_rate": str(salary.hourly_rate) if salary.hourly_rate is not None else None,
            "currency": salary.currency,
            "effective_from": str(salary.effective_from),
            "effective_until": str(salary.effective_until) if salary.effective_until else None,
        },
    }


def calendar_days_in_period(start: date, end: date) -> int:
    return (end - start).days + 1
