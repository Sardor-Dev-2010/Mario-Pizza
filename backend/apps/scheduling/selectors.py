"""Reusable schedule read queries."""

import uuid
from datetime import datetime

from django.db.models import QuerySet

from apps.scheduling.models import MonthlyScheduleStatus, Shift, ShiftStatus


def find_overlapping_shifts(
    employee_id: uuid.UUID,
    start: datetime,
    end: datetime,
    *,
    exclude_pk: uuid.UUID | None = None,
) -> QuerySet[Shift]:
    queryset = Shift.objects.filter(
        employee_id=employee_id,
        status=ShiftStatus.SCHEDULED,
        start__lt=end,
        end__gt=start,
    )
    if exclude_pk is not None:
        queryset = queryset.exclude(pk=exclude_pk)
    return queryset


def get_shifts_for_employee(employee_id: uuid.UUID, start: datetime, end: datetime):
    return (
        Shift.objects.filter(
            employee_id=employee_id,
            status=ShiftStatus.SCHEDULED,
            start__lt=end,
            end__gt=start,
        )
        .select_related("schedule", "schedule__branch")
        .order_by("start")
    )


def get_published_shifts(employee_id: uuid.UUID, start: datetime, end: datetime):
    return get_shifts_for_employee(employee_id, start, end).filter(
        schedule__status=MonthlyScheduleStatus.PUBLISHED
    )
