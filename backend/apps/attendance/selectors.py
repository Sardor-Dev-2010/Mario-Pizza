"""Read queries for attendance sessions and their immutable events."""

from datetime import datetime

from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    BreakRecord,
)


def get_approved_event_time(record, event_type: str) -> datetime | None:
    event = (
        record.events.filter(event_type=event_type, status=AttendanceEventStatus.APPROVED)
        .order_by("-occurred_at")
        .first()
    )
    return event.occurred_at if event else None


def get_pending_event(record, event_type: str) -> AttendanceEvent | None:
    return record.events.filter(event_type=event_type, status=AttendanceEventStatus.PENDING).first()


def get_approved_check_in(record) -> datetime | None:
    return get_approved_event_time(record, AttendanceEventType.CHECK_IN)


def get_approved_check_out(record) -> datetime | None:
    return get_approved_event_time(record, AttendanceEventType.CHECK_OUT)


def get_active_break(record) -> BreakRecord | None:
    return record.breaks.filter(end_at__isnull=True).first()


def get_breaks(record):
    return record.breaks.select_related("recorded_by").order_by("start_at")
