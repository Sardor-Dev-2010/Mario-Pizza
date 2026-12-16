"""Attendance domain operations.

Events are append-only: approval changes the event status and records an approval row,
never the submitted coordinates or timestamps. A checkout only closes the session once
its event has been approved.
"""

from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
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
    AttendanceVerification,
    BreakRecord,
    GPSStatus,
    VerificationMethod,
    VerificationStatus,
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


_COORDINATE_QUANTUM = Decimal("0.000001")


def normalize_coordinate(value: Any) -> Decimal | None:
    """Clamp GPS to the stored Decimal(9, 6) precision.

    Browsers (and floats in general) carry binary tails such as 41.340109000000001,
    which make model validation reject the value as "more than 6 decimals". The
    stored column is 6 places, so rounding here is lossless for what is persisted.
    """
    if value is None:
        return None
    return Decimal(str(value)).quantize(_COORDINATE_QUANTUM)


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
    gps_status: str | None = None,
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

    latitude = normalize_coordinate(latitude)
    longitude = normalize_coordinate(longitude)
    if gps_status is None:
        gps_status = (
            GPSStatus.VERIFIED_INSIDE if gps_verified else GPSStatus.LOCATION_REVIEW_REQUIRED
        )
    event = AttendanceEvent(
        record=record,
        event_type=event_type,
        status=AttendanceEventStatus.PENDING,
        occurred_at=occurred_at,
        latitude=latitude,
        longitude=longitude,
        gps_accuracy_meters=gps_accuracy_meters,
        gps_verified=gps_verified,
        gps_status=gps_status,
        distance_meters=distance_meters,
        idempotency_key=idempotency_key,
    )
    try:
        event.full_clean()
        event.save()
        AttendanceVerification.objects.create(
            event=event,
            employee_id=record.employee_id,
            branch_id=record.branch_id,
            verification_status=(
                VerificationStatus.VERIFIED if gps_verified else VerificationStatus.MANUAL_REVIEW
            ),
            verification_method=VerificationMethod.GPS,
            face_verification_status="NOT_RUN",
            gps_verification_status=gps_status,
            review_reason="" if gps_verified else str(gps_status),
        )
        from apps.notifications.integrations import safe_create_notification
        from apps.notifications.models import NotificationType

        safe_create_notification(
            recipient=record.employee,
            branch=record.branch,
            type=NotificationType.VERIFICATION if gps_verified else NotificationType.MANUAL_REVIEW,
            title="Davomat tekshiruvi" if gps_verified else "Davomat tekshiruvi kerak",
            body=f"{record.work_date} {event_type} {gps_status}",
        )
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
    if approver.pk == record.employee_id:
        raise PermissionDeniedError("You cannot decide your own attendance event.")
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
        # A rejected check-out must not end the session: the employee is still
        # clocked in and has to submit a corrected check-out event. Rejecting a
        # check-in keeps the previous terminal behaviour.
        if locked_event.event_type != AttendanceEventType.CHECK_OUT:
            record.status = AttendanceRecordStatus.REJECTED
    else:
        record.status = AttendanceRecordStatus.REVIEW
    record.save(update_fields=["status", "updated_at"])

    if record.status == AttendanceRecordStatus.CLOSED and record.shift_id:
        from apps.compensation.services.shift_proposals import propose_for_shift

        propose_for_shift(record, approver)

    verification, _created = AttendanceVerification.objects.get_or_create(
        event=locked_event,
        defaults={
            "employee_id": record.employee_id,
            "branch_id": record.branch_id,
            "gps_verification_status": locked_event.gps_status,
        },
    )
    if decision == ApprovalDecision.APPROVED:
        verification.verification_status = VerificationStatus.VERIFIED
    elif decision == ApprovalDecision.REJECTED:
        verification.verification_status = VerificationStatus.LOCATION_FAILED
    else:
        verification.verification_status = VerificationStatus.MANUAL_REVIEW
    verification.reviewed_by = approver
    verification.reviewed_at = timezone.now()
    verification.review_reason = note
    verification.save(
        update_fields=[
            "verification_status",
            "reviewed_by",
            "reviewed_at",
            "review_reason",
            "updated_at",
        ]
    )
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
    from common.utils.dates import branch_local_midnight

    # A night shift starts on the work date and crosses into the NEXT local day.
    # Count only the minutes after that local midnight, in the branch timezone.
    midnight = branch_local_midnight(record.branch, record.work_date + timedelta(days=1))
    if check_out <= midnight:
        return Decimal("0.00")
    cross_start = max(check_in, midnight)
    return _minutes_between(cross_start, check_out).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )


def get_session_calculations(record: AttendanceRecord) -> dict:
    """Return session minutes + video-style daily financial breakdown when data exists."""
    scheduled_minutes = _shift_duration_minutes(record) if record.shift_id else Decimal("0.00")
    base = {
        "worked_minutes": calculate_worked_minutes(record),
        "paid_break_minutes": calculate_paid_break_minutes(record),
        "late_minutes": calculate_late_minutes(record),
        "cross_midnight_minutes": calculate_cross_midnight_hours(record),
        "scheduled_minutes": scheduled_minutes,
    }

    from apps.advances.models import Advance, AdvanceStatus
    from apps.compensation.models import (
        AdjustmentStatus,
        AdjustmentType,
        CompensationAdjustment,
        SalaryType,
    )
    from apps.compensation.selectors import active_salary, policy_for

    adjustments = list(
        CompensationAdjustment.objects.filter(
            employee_id=record.employee_id,
            branch_id=record.branch_id,
            effective_date=record.work_date,
            status=AdjustmentStatus.APPROVED,
        )
    )
    bonus_total = sum(
        (item.amount for item in adjustments if item.adjustment_type == AdjustmentType.BONUS),
        Decimal("0"),
    ).quantize(Decimal("0.01"))
    penalty_total = sum(
        (
            item.amount
            for item in adjustments
            if item.adjustment_type == AdjustmentType.DEDUCTION and item.reason_code != "ADVANCE"
        ),
        Decimal("0"),
    ).quantize(Decimal("0.01"))
    advance_given = (
        Advance.objects.filter(
            employee_id=record.employee_id,
            branch_id=record.branch_id,
            advance_date=record.work_date,
            status__in=(AdvanceStatus.APPROVED, AdvanceStatus.PAID),
        ).aggregate(total=Sum("amount"))["total"]
        or Decimal("0")
    ).quantize(Decimal("0.01"))

    daily_base = None
    policy = policy_for(record.branch)
    salary = active_salary(record.employee, record.branch, record.work_date)
    if salary is not None:
        if salary.salary_type == SalaryType.MONTHLY and salary.base_salary is not None:
            working_days = Decimal((policy.working_days_per_month if policy else 27) or 27)
            daily_base = (salary.base_salary / working_days).quantize(Decimal("0.01"))
        elif salary.salary_type == SalaryType.HOURLY and salary.hourly_rate is not None:
            hours_per_day = Decimal((policy.hours_per_day if policy else 8) or 8)
            daily_base = (salary.hourly_rate * hours_per_day).quantize(Decimal("0.01"))

    if daily_base is None:
        total = None
        remaining = None
    else:
        total = (daily_base + bonus_total - penalty_total).quantize(Decimal("0.01"))
        remaining = (total - advance_given).quantize(Decimal("0.01"))

    return {
        **base,
        "daily_base": daily_base,
        "bonus_total": bonus_total,
        "penalty_total": penalty_total,
        "advance_given": advance_given,
        "total": total,
        "remaining": remaining,
    }
