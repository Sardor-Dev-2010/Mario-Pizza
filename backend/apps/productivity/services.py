"""Productivity domain operations."""

from datetime import datetime

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction

from apps.branches.services import assert_manager_access
from apps.productivity.models import (
    ProductivityMetric,
    ProductivityResult,
    ProductivityResultSource,
    ProductivitySnapshot,
)
from apps.scheduling.models import Shift
from common.exceptions.domain import ConflictError, ValidationError


@transaction.atomic
def record_productivity_result(
    *,
    actor,
    metric: ProductivityMetric,
    employee,
    period_start: datetime,
    period_end: datetime,
    value,
    shift: Shift | None = None,
    source: str = ProductivityResultSource.COMPUTED,
) -> ProductivityResult:
    assert_manager_access(actor, metric.branch)
    if period_end <= period_start:
        raise ValidationError("Period end must be after period start.")
    if value < 0:
        raise ValidationError("Productivity value cannot be negative.")

    result = ProductivityResult(
        metric=metric,
        employee=employee,
        shift=shift,
        period_start=period_start,
        period_end=period_end,
        value=value,
        source=source,
    )
    try:
        result.full_clean()
        result.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("Productivity result conflicts with an existing record.") from exc
    return result


@transaction.atomic
def record_productivity_snapshot(
    *,
    actor,
    branch,
    employee,
    metric: ProductivityMetric,
    period_start: datetime,
    period_end: datetime,
    value,
) -> ProductivitySnapshot:
    assert_manager_access(actor, branch)
    if period_end <= period_start:
        raise ValidationError("Period end must be after period start.")
    if value < 0:
        raise ValidationError("Productivity value cannot be negative.")

    snapshot = ProductivitySnapshot(
        branch=branch,
        employee=employee,
        metric=metric,
        period_start=period_start,
        period_end=period_end,
        value=value,
    )
    try:
        snapshot.full_clean()
        snapshot.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("Productivity snapshot conflicts with an existing record.") from exc
    return snapshot
