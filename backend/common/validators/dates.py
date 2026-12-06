"""Calendar validators shared by scheduling and productivity."""

from datetime import date

from django.core.exceptions import ValidationError


def validate_month_start(value: date) -> None:
    if value.day != 1:
        raise ValidationError("A monthly period must use the first day of the month.")
