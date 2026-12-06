"""Attendance domain operations.

Events are append-only: approval changes the event status and records an approval row,
never the submitted coordinates or timestamps. A checkout only closes the session once
its event has been approved.
"""

from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone

from apps.accounts.models import BranchMembership
from apps.attendance.models import (
    ApprovalDecision,
    AttendanceApproval,
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
    BreakRecord,
)
from apps.attendance.selectors import (
    get_active_break,
    get_approved_check_in,
    get_approved_check_out,
)
from apps.audit.services import record_audit_event
from apps.branches.selectors import get_active_policy
from apps.branches.services import assert_branch_access
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError

MINUTES = Decimal("60")


def _minutes_between(start: datetime, end: datetime) -> Decimal:
    return (Decimal(str((end - start).total_seconds())) / MINUTES).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def _shift_duration_minutes(record: AttendanceRecord) -> Decimal:
    """Total scheduled minutes for a shift, handling cross-midnight."""
    if record.shift_id is None:
        return Decimal("0.00")
    shift = record.shift
    return _minutes_between(shift.start, shift.end)


@transaction.atomic
def create_attendance_record(
    *,
    employee,
    branch,
    work_date: date,
    idempotency_key: str,
    shift=None,
) -> AttendanceRecord:
    if not BranchMembership.objects.filter(user=employee, branch=branch, is_active=True).exists():
        raise PermissionDeniedError("Employee is not assigned to this branch.")
    if shift is not None and shift.schedule.branch_id != branch.pk:
        raise ValidationError("Shift belongs to a different branch.")

    existing = AttendanceRecord.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if (existing.employee_id, existing.branch_id, existing.work_date) != (
            employee.pk,
            branch.pk,
            work_date,
        ):
            raise ConflictError("Idempotency key was used by a different request.")
        return existing

    record = AttendanceRecord(
        employee=employee,
        branch=branch,
        work_date=work_date,
        shift=shift,
        idempotency_key=idempotency_key,
    )
    try:
        record.full_clean()
        record.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("An active attendance record already exists.") from exc
    return record


@transaction.atomic
def submit_attendance_event(
    *,
    record: AttendanceRecord,
    event_type: str,
    occurred_at: datetime,
    idempotency_key: str,
    latitude: Any = None,
    longitude: Any = None,
    gps_accuracy_meters: int | None = None,
    gps_verified: bool = False,
    distance_meters: Decimal | None = None,
) -> AttendanceEvent:
    record = AttendanceRecord.objects.select_for_update().get(pk=record.pk)
    if event_type not in AttendanceEventType.values:
        raise ValidationError(f"Invalid event type: {event_type}")

    existing = AttendanceEvent.objects.filter(idempotency_key=idempotency_key).first()
    if existing:
        if existing.record_id != record.pk or existing.event_type != event_type:
            raise ConflictError("Idempotency key was used by a different request.")
        return existing

    if event_type == AttendanceEventType.CHECK_IN:
        if record.status not in (
            AttendanceRecordStatus.PENDING,
            AttendanceRecordStatus.REVIEW,
        ):
            raise ConflictError("Check-in is not allowed for this session state.")
        if get_approved_check_in(record) is not None:
            raise ConflictError("An approved check-in already exists.")
    elif record.status != AttendanceRecordStatus.OPEN:
        raise ConflictError("Check-out requires an open session.")

    event = AttendanceEvent(
        record=record,
        event_type=event_type,
        status=AttendanceEventStatus.PENDING,
        occurred_at=occurred_at,
        latitude=latitude,
        longitude=longitude,
        gps_accuracy_meters=gps_accuracy_meters,
        gps_verified=gps_verified,
        distance_meters=distance_meters,
        idempotency_key=idempotency_key,
    )
    try:
        event.full_clean()
        event.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("A pending event of this type already exists.") from exc
    return event


@transaction.atomic
def approve_event(
    *, event: AttendanceEvent, approver, decision: str, note: str = ""
) -> AttendanceApproval:
    assert_branch_access(approver, event.record.branch, require_manager=True)
    locked_event = AttendanceEvent.objects.select_for_update().get(pk=event.pk)
    record = AttendanceRecord.objects.select_for_update().get(pk=event.record_id)
    if locked_event.status != AttendanceEventStatus.PENDING:
        raise ConflictError("Only a pending event can be decided.")
    if decision not in ApprovalDecision.values:
        raise ValidationError(f"Invalid decision: {decision}")

    approval = AttendanceApproval.objects.create(
        event=locked_event, approver=approver, decision=decision, note=note
    )
    locked_event.status = (
        AttendanceEventStatus.APPROVED
        if decision == ApprovalDecision.APPROVED
        else (
            AttendanceEventStatus.REJECTED
            if decision == ApprovalDecision.REJECTED
            else AttendanceEventStatus.PENDING
        )
    )
    locked_event.save(update_fields=["status", "updated_at"])

    if decision == ApprovalDecision.APPROVED:
        record.status = (
            AttendanceRecordStatus.OPEN
            if locked_event.event_type == AttendanceEventType.CHECK_IN
            else AttendanceRecordStatus.CLOSED
        )
    elif decision == ApprovalDecision.REJECTED:
        record.status = AttendanceRecordStatus.REJECTED
    else:
        record.status = AttendanceRecordStatus.REVIEW
    record.save(update_fields=["status", "updated_at"])
    record_audit_event(
        actor=approver,
        action=f"attendance.event.{decision.lower()}",
        entity_type="AttendanceEvent",
        entity_id=str(locked_event.pk),
        payload={"record_id": str(record.pk), "decision": decision, "note": note},
        branch=record.branch,
    )
    return approval


@transaction.atomic
def record_break(
    *,
    attendance: AttendanceRecord,
    start_at: datetime,
    end_at: datetime | None,
    is_paid: bool,
    recorded_by,
    notes: str = "",
) -> BreakRecord:
    assert_branch_access(recorded_by, attendance.branch, require_manager=True)
    attendance = AttendanceRecord.objects.select_for_update().get(pk=attendance.pk)
    if attendance.status != AttendanceRecordStatus.OPEN:
        raise ConflictError("Breaks require an open attendance session.")

    check_in = get_approved_check_in(attendance)
    check_out = get_approved_check_out(attendance)
    if check_in is None:
        raise ValidationError("An approved check-in is required before recording a break.")
    session_end = check_out or timezone.now()
    effective_end = end_at or session_end
    if end_at is not None and end_at <= start_at:
        raise ValidationError("Break end must be after start.")
    if start_at < check_in or effective_end > session_end:
        raise ValidationError("Break must be inside the work session.")

    active_break = get_active_break(attendance)
    if active_break is not None:
        # A retried request with the same parameters must not create a second break.
        if (
            active_break.start_at == start_at
            and active_break.recorded_by_id == recorded_by.pk
            and active_break.notes == notes
        ):
            return active_break
        raise ConflictError("An active break already exists for this session.")

    overlapping = attendance.breaks.filter(
        start_at__lt=effective_end,
    ).filter(Q(end_at__isnull=True) | Q(end_at__gt=start_at))
    if overlapping.exists():
        raise ConflictError("Break overlaps an existing break.")

    break_record = BreakRecord(
        attendance=attendance,
        start_at=start_at,
        end_at=end_at,
        is_paid=is_paid,
        recorded_by=recorded_by,
        notes=notes,
    )
    try:
        break_record.full_clean()
        break_record.save()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("Break conflicts with an existing break.") from exc
    record_audit_event(
        actor=recorded_by,
        action="attendance.break.started",
        entity_type="BreakRecord",
        entity_id=str(break_record.pk),
        payload={
            "attendance_id": str(attendance.pk),
            "start_at": start_at.isoformat(),
            "is_paid": is_paid,
            "notes": notes,
        },
        branch=attendance.branch,
    )
    return break_record


@transaction.atomic
def finish_break(*, break_record: BreakRecord, end_at: datetime, actor) -> BreakRecord:
    assert_branch_access(actor, break_record.attendance.branch, require_manager=True)
    locked = BreakRecord.objects.select_for_update().get(pk=break_record.pk)
    if locked.end_at is not None:
        raise ConflictError("Break is already closed.")
    if end_at <= locked.start_at:
        raise ValidationError("Break end must be after start.")
    locked.end_at = end_at
    locked.full_clean()
    locked.save(update_fields=["end_at", "updated_at"])
    record_audit_event(
        actor=actor,
        action="attendance.break.finished",
        entity_type="BreakRecord",
        entity_id=str(locked.pk),
        payload={"end_at": end_at.isoformat(), "attendance_id": str(locked.attendance_id)},
        branch=locked.attendance.branch,
    )
    return locked


def calculate_worked_minutes(record: AttendanceRecord) -> Decimal:
    """Approved check-out minus approved check-in minus unpaid breaks."""
    check_in = get_approved_check_in(record)
    check_out = get_approved_check_out(record)
    if check_in is None or check_out is None:
        return Decimal("0.00")
    total = _minutes_between(check_in, check_out)
    unpaid = Decimal("0.00")
    for break_record in record.breaks.filter(is_paid=False, start_at__lt=check_out):
        end = break_record.end_at or check_out
        if end > check_in:
            unpaid += _minutes_between(max(break_record.start_at, check_in), min(end, check_out))
    return (total - unpaid).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_paid_break_minutes(record: AttendanceRecord) -> Decimal:
    """Sum of paid break minutes within the session."""
    check_in = get_approved_check_in(record)
    check_out = get_approved_check_out(record)
    if check_in is None or check_out is None:
        return Decimal("0.00")
    paid = Decimal("0.00")
    for break_record in record.breaks.filter(is_paid=True, start_at__lt=check_out):
        end = break_record.end_at or check_out
        if end > check_in:
            paid += _minutes_between(max(break_record.start_at, check_in), min(end, check_out))
    return paid.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_late_minutes(record: AttendanceRecord) -> Decimal:
    """Lateness = max(0, check-in - shift start - configured grace period)."""
    check_in = get_approved_check_in(record)
    if check_in is None or record.shift_id is None:
        return Decimal("0.00")
    policy = get_active_policy(record.branch, at=check_in)
    grace_minutes = policy.grace_period_minutes if policy else 0
    late_seconds = (check_in - record.shift.start).total_seconds() - grace_minutes * 60
    return max(
        Decimal("0.00"),
        (Decimal(str(late_seconds)) / MINUTES).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
    )


def calculate_cross_midnight_hours(record: AttendanceRecord) -> Decimal:
    """Hours worked after midnight for shifts that cross midnight."""
    check_in = get_approved_check_in(record)
    check_out = get_approved_check_out(record)
    if check_in is None or check_out is None or record.shift_id is None:
        return Decimal("0.00")
    shift = record.shift
    if not getattr(shift.template, "crosses_midnight", False):
        return Decimal("0.00")
    # Midnight boundary on the work date
    midnight = datetime.combine(record.work_date, datetime.min.time()).replace(tzinfo=timezone.UTC)
    # Only count time after midnight
    if check_out <= midnight:
        return Decimal("0.00")
    cross_start = max(check_in, midnight)
    return _minutes_between(cross_start, check_out).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def get_session_calculations(record: AttendanceRecord) -> dict:
    """Return all calculations for a closed session."""
    return {
        "worked_minutes": calculate_worked_minutes(record),
        "paid_break_minutes": calculate_paid_break_minutes(record),
        "late_minutes": calculate_late_minutes(record),
        "cross_midnight_minutes": calculate_cross_midnight_hours(record),
        "scheduled_minutes": (
            _shift_duration_minutes(record) if record.shift_id else Decimal("0.00")
        ),
    }
