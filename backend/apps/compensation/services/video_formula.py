"""Video-confirmed attendance penalty formula helpers (Decimal only).

No automatic penalty is created. Approved adjustments remain the payroll source;
these helpers let callers preview an amount under explicitly supplied policy values.
"""

from decimal import ROUND_HALF_UP, Decimal


def quantize_money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def working_minutes_per_month(
    *,
    working_days_per_month: int = 27,
    hours_per_day: int = 8,
    minutes_per_hour: int = 60,
) -> Decimal:
    if working_days_per_month <= 0 or hours_per_day <= 0 or minutes_per_hour <= 0:
        raise ValueError("Working days, hours per day and minutes per hour must be positive.")
    return Decimal(working_days_per_month * hours_per_day * minutes_per_hour)


def minute_rate(
    monthly_salary: Decimal,
    *,
    working_days_per_month: int = 27,
    hours_per_day: int = 8,
    minutes_per_hour: int = 60,
) -> Decimal:
    """Minute rate, e.g. 5_400_000 / 27 / 8 / 60 = 416.67 UZS/min."""
    return monthly_salary / working_minutes_per_month(
        working_days_per_month=working_days_per_month,
        hours_per_day=hours_per_day,
        minutes_per_hour=minutes_per_hour,
    )


def penalty_amount(
    monthly_salary: Decimal,
    penalty_minutes: int,
    *,
    working_days_per_month: int = 27,
    hours_per_day: int = 8,
    minutes_per_hour: int = 60,
) -> Decimal:
    if penalty_minutes <= 0:
        raise ValueError("Penalty minutes must be positive.")
    return quantize_money(
        minute_rate(
            monthly_salary,
            working_days_per_month=working_days_per_month,
            hours_per_day=hours_per_day,
            minutes_per_hour=minutes_per_hour,
        )
        * Decimal(penalty_minutes)
    )
