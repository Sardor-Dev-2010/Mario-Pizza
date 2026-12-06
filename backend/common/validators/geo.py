"""Validators for geospatial input. Used by model validation and services."""

from django.core.exceptions import ValidationError


def validate_latitude(value: object) -> None:
    if value is None:
        return
    lat = float(value)  # type: ignore[arg-type]
    if not -90 <= lat <= 90:
        raise ValidationError("Latitude must be between -90 and 90.")


def validate_longitude(value: object) -> None:
    if value is None:
        return
    lon = float(value)  # type: ignore[arg-type]
    if not -180 <= lon <= 180:
        raise ValidationError("Longitude must be between -180 and 180.")


def validate_positive_meters(value: object) -> None:
    if value is None:
        return
    if int(value) <= 0:  # type: ignore[arg-type]
        raise ValidationError("Distance must be greater than zero.")
