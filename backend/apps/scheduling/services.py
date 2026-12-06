"""Scheduling domain operations with transactional integrity checks."""

from datetime import date, datetime

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import BranchMembership
from apps.branches.models import Branch
from apps.branches.services import assert_manager_access
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
    ShiftTemplate,
)
from apps.scheduling.selectors import find_overlapping_shifts
from common.exceptions.domain import ConflictError, ValidationError


@transaction.atomic
def create_monthly_schedule(
    *, actor, branch: Branch, month: date, created_by=None
) -> MonthlySchedule:
    assert_manager_access(actor, branch)
    schedule = MonthlySchedule(
        branch=branch,
        month=month,
        created_by=created_by or actor,
    )
    try:
        schedule.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    schedule.save()
    return schedule


@transaction.atomic
def publish_schedule(*, actor, schedule: MonthlySchedule) -> MonthlySchedule:
    assert_manager_access(actor, schedule.branch)
    locked = MonthlySchedule.objects.select_for_update().get(pk=schedule.pk)
    if locked.status == MonthlyScheduleStatus.CLOSED:
        raise ConflictError("A closed schedule cannot be published.")
    locked.status = MonthlyScheduleStatus.PUBLISHED
    locked.published_at = locked.published_at or timezone.now()
    locked.save(update_fields=["status", "published_at", "updated_at"])
    return locked


@transaction.atomic
def create_shift(
    *,
    actor,
    schedule: MonthlySchedule,
    employee,
    start: datetime,
    end: datetime,
    template: ShiftTemplate | None = None,
    notes: str = "",
) -> Shift:
    """Create a shift while preventing overlaps under concurrent writes."""
    assert_manager_access(actor, schedule.branch)
    if schedule.status == MonthlyScheduleStatus.CLOSED:
        raise ConflictError("Shifts cannot be added to a closed schedule.")
    if end <= start:
        raise ValidationError("Shift end must be after start.")

    User = get_user_model()
    if not BranchMembership.objects.filter(
        user=employee, branch=schedule.branch, is_active=True
    ).exists():
        raise ValidationError("Employee is not assigned to this branch.")
    if template is not None and template.branch_id != schedule.branch_id:
        raise ValidationError("Template belongs to a different branch.")

    # Serialize all writes for the same employee so overlap checks cannot race.
    User.objects.select_for_update().get(pk=employee.pk)

    overlapping = find_overlapping_shifts(employee.pk, start, end)
    if overlapping.exists():
        raise ConflictError("Employee already has an overlapping shift.")

    shift = Shift(
        schedule=schedule,
        employee=employee,
        template=template,
        start=start,
        end=end,
        notes=notes,
    )
    try:
        shift.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    try:
        shift.save()
    except IntegrityError as exc:
        raise ConflictError("Employee already has an overlapping shift.") from exc
    return shift


@transaction.atomic
def cancel_shift(*, actor, shift: Shift) -> Shift:
    assert_manager_access(actor, shift.schedule.branch)
    locked = Shift.objects.select_for_update().get(pk=shift.pk)
    locked.status = ShiftStatus.CANCELLED
    locked.save(update_fields=["status", "updated_at"])
    return locked
