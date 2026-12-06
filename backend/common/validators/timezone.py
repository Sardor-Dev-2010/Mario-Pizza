"""Timezone validation for branch configuration."""

from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.core.exceptions import ValidationError


def validate_branch_timezone(value: str) -> None:
    if not value:
        raise ValidationError("A branch timezone is required.")
    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValidationError(f"Unknown timezone: {value}") from exc
