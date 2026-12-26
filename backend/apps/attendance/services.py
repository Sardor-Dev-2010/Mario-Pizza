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

from apps.accounts.models import BranchMembership, BranchRole, Role, User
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
    ExcuseRequest,
    ExcuseRequestStatus,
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
# Hard cap for manager-granted excuse minutes per day (matches the DB check).
MAX_EXCUSED_MINUTES = 240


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
    # A permission approved before the employee even checked in still counts.
    _sync_excuse_to_record(employee=employee, work_date=work_date, actor=employee)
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


AUTO_APPROVED_GPS_STATUSES = frozenset(GPSStatus.values)


def _scheduled_start_for(record: AttendanceRecord) -> datetime | None:
    """Return scheduled start datetime from Shift, or EmployeeProfile.work_start."""
    if record.shift_id and record.shift is not None:
        return record.shift.start
    profile = getattr(record.employee, "employee_profile", None)
    if profile is not None and profile.work_start is not None:
        from zoneinfo import ZoneInfo

        tz_name = getattr(record.branch, "timezone", None) or "Asia/Tashkent"
        return datetime.combine(record.work_date, profile.work_start, tzinfo=ZoneInfo(tz_name))
    return None


def _personal_event_message(
    *,
    record: AttendanceRecord,
    event: AttendanceEvent,
    gps_status: str,
    auto_approved: bool = True,
    is_courier: bool = False,
):
    """Personal Uzbek message delivered to the employee's Telegram bot."""
    first_name = (record.employee.full_name or "Xodim").split()[0]
    gps_label = (
        "Yo‘lda (yetkazuvchi)"
        if is_courier
        else GPSStatus(gps_status).label
        if gps_status in GPSStatus.values
        else gps_status
    )
    late_minutes = 0
    if event.event_type == AttendanceEventType.CHECK_IN:
        scheduled_start = _scheduled_start_for(record)
        if scheduled_start is not None:
            policy = get_active_policy(record.branch, at=event.occurred_at)
            grace = policy.grace_period_minutes if policy else 0
            late_minutes = max(
                0,
                int(((event.occurred_at - scheduled_start).total_seconds() / 60 - grace) + 0.5),
            )
    if event.event_type == AttendanceEventType.CHECK_IN:
        title = "Kechikib keldingiz" if late_minutes > 0 else "Ishga keldingiz"
        action = (
            f"bugun {late_minutes} daqiqa kech qolib ishga keldingiz"
            if late_minutes > 0
            else "bugun ishga keldingiz"
        )
    else:
        title = "Ishdan chiqdingiz"
        action = "bugun ishdan chiqdingiz"
    status_note = (
        (
            (
                "Yetkazuvchi sifatida ish avtomatik boshlandi."
                if is_courier
                else "Ish avtomatik boshlandi."
            )
            if event.event_type == AttendanceEventType.CHECK_IN
            else "Ish yakunlandi."
        )
        if auto_approved
        else "Holat tasdiqlashni kutmoqda."
    )
    body = (
        f"Hurmatli {first_name}, {action}. "
        f"{record.work_date:%d.%m.%Y} · joylashuv: {gps_label}. {status_note}"
    )
    return title, body


def _notify_reviewers_of_attendance_event(
    *,
    record: AttendanceRecord,
    event: AttendanceEvent,
    gps_status: str,
    is_courier: bool = False,
) -> None:
    """Send immediate Telegram notifications to branch managers and owners."""
    from apps.notifications.integrations import safe_create_notification
    from apps.notifications.models import NotificationPreference, NotificationType

    reviewers = {user.pk: user for user in User.objects.filter(role=Role.OWNER, is_active=True)}
    for membership in BranchMembership.objects.filter(
        branch=record.branch, is_active=True, role=BranchRole.MANAGER
    ).select_related("user"):
        reviewers.setdefault(membership.user.pk, membership.user)
    reviewers.pop(record.employee_id, None)
    if not reviewers:
        return

    disabled = set(
        NotificationPreference.objects.filter(
            user__in=reviewers.values(), channel="PUSH", is_enabled=False
        ).values_list("user_id", flat=True)
    )
    gps_label = (
        "Yo‘lda (yetkazuvchi)"
        if is_courier
        else GPSStatus(gps_status).label
        if gps_status in GPSStatus.values
        else gps_status
    )
    late_minutes = 0
    if event.event_type == AttendanceEventType.CHECK_IN:
        scheduled_start = _scheduled_start_for(record)
        if scheduled_start is not None:
            policy = get_active_policy(record.branch, at=event.occurred_at)
            grace = policy.grace_period_minutes if policy else 0
            late_minutes = max(
                0,
                int(((event.occurred_at - scheduled_start).total_seconds() / 60 - grace) + 0.5),
            )
    if event.event_type == AttendanceEventType.CHECK_IN:
        title = (
            f"{record.employee.full_name} {late_minutes} daqiqa kech qolib keldi"
            if late_minutes > 0
            else f"{record.employee.full_name} ishga keldi"
        )
    else:
        title = f"{record.employee.full_name} ishdan ketdi"
    local_time = timezone.localtime(event.occurred_at)
    body = f"{record.branch.name} · {local_time:%H:%M} · joylashuv: {gps_label}."

    for reviewer in reviewers.values():
        if reviewer.pk in disabled:
            continue
        safe_create_notification(
            recipient=reviewer,
            branch=record.branch,
            type=NotificationType.VERIFICATION,
            title=title,
            body=body,
        )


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
    caller_record = record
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
    profile = getattr(record.employee, "employee_profile", None)
    is_courier = bool(profile is not None and profile.is_courier)
    # Check-in and check-out are approved automatically unless a non-courier
    # employee is physically outside the branch geofence (requires manager review).
    auto_approved = is_courier or gps_status != GPSStatus.OUTSIDE_GEOFENCE
    try:
        event.full_clean()
        event.save()
        AttendanceVerification.objects.create(
            event=event,
            employee_id=record.employee_id,
            branch_id=record.branch_id,
            verification_status=(
                VerificationStatus.VERIFIED if auto_approved else VerificationStatus.MANUAL_REVIEW
            ),
            verification_method=VerificationMethod.GPS,
            face_verification_status="NOT_RUN",
            gps_verification_status=gps_status,
            review_reason="" if auto_approved else str(gps_status),
        )
        from apps.notifications.integrations import safe_create_notification
        from apps.notifications.models import NotificationType

        title, body = _personal_event_message(
            record=record,
            event=event,
            gps_status=gps_status,
            auto_approved=auto_approved,
            is_courier=is_courier,
        )
        safe_create_notification(
            recipient=record.employee,
            branch=record.branch,
            type=NotificationType.VERIFICATION if auto_approved else NotificationType.MANUAL_REVIEW,
            title=title,
            body=body,
        )
        _notify_reviewers_of_attendance_event(
            record=record,
            event=event,
            gps_status=gps_status,
            is_courier=is_courier,
        )
        if auto_approved:
            reason = "courier_on_road" if is_courier else "employee_check_in_out_gps_ok"
            if auto_approve_attendance_event(event=event, reason=reason):
                # The auto-approval works on locked DB rows; refresh the caller's
                # instances so API responses and in-memory callers see APPROVED/OPEN.
                event.refresh_from_db()
                record.refresh_from_db()
                caller_record.refresh_from_db()
    except (DjangoValidationError, IntegrityError) as exc:
        raise ConflictError("A pending event of this type already exists.") from exc
    return event


@transaction.atomic
def auto_approve_attendance_event(
    *, event: AttendanceEvent, reason: str = "automatic_verification"
) -> bool:
    """Approve check-in/check-out immediately without waiting for a manager.

    When location is inside the geofence, unavailable, or permission-denied,
    the employee's own event opens/closes the work session at once. Lateness
    and fine proposals are calculated at the same moment.
    """
    locked = AttendanceEvent.objects.select_for_update().select_related("record").get(pk=event.pk)
    if locked.status != AttendanceEventStatus.PENDING:
        return False
    record = AttendanceRecord.objects.select_for_update().get(pk=locked.record_id)
    locked.status = AttendanceEventStatus.APPROVED
    locked.save(update_fields=["status", "updated_at"])
    record.status = (
        AttendanceRecordStatus.OPEN
        if locked.event_type == AttendanceEventType.CHECK_IN
        else AttendanceRecordStatus.CLOSED
    )
    record.save(update_fields=["status", "updated_at"])
    AttendanceVerification.objects.filter(event=locked).update(
        verification_status=VerificationStatus.VERIFIED
    )
    record_audit_event(
        actor=record.employee,
        action="attendance.auto_approved",
        entity_type="AttendanceEvent",
        entity_id=str(locked.pk),
        payload={
            "reason": reason,
            "event_type": locked.event_type,
            "gps_status": locked.gps_status,
        },
        branch=record.branch,
    )
    from apps.compensation.services.shift_proposals import propose_for_shift, propose_late_fine

    if locked.event_type == AttendanceEventType.CHECK_IN:
        propose_late_fine(record, record.employee)
    elif record.status == AttendanceRecordStatus.CLOSED and record.shift_id:
        propose_for_shift(record, record.employee)
    return True


def _apply_excuse(*, record: AttendanceRecord, actor, minutes: int, reason: str = "") -> None:
    """Store manager-granted excuse minutes on a record (caller checked access)."""
    minutes = int(minutes)
    if minutes < 0 or minutes > MAX_EXCUSED_MINUTES:
        raise ValidationError(f"Ruxsat 0 dan {MAX_EXCUSED_MINUTES} daqiqagacha bo‘lishi mumkin.")
    reason = (reason or "").strip()
    if minutes == record.excused_minutes and reason == record.excuse_reason:
        return
    from datetime import timedelta

    record.excused_minutes = minutes
    # The permission window starts when the manager grants it. If the employee
    # arrives later than that window, the extra minutes are fined.
    record.excused_until = timezone.now() + timedelta(minutes=minutes) if minutes else None
    record.excuse_reason = reason
    record.excused_by = actor
    record.excused_at = timezone.now()
    record.save(
        update_fields=[
            "excused_minutes",
            "excused_until",
            "excuse_reason",
            "excused_by",
            "excused_at",
            "updated_at",
        ]
    )
    record_audit_event(
        actor=actor,
        action="attendance.excuse.set",
        entity_type="AttendanceRecord",
        entity_id=str(record.pk),
        payload={"excused_minutes": minutes, "reason": reason[:200]},
        branch=record.branch,
    )


def approved_excuse_minutes(employee, work_date) -> int:
    """Total approved permission minutes for one employee and day."""
    from django.db.models import Sum

    return (
        ExcuseRequest.objects.filter(
            employee=employee,
            work_date=work_date,
            status=ExcuseRequestStatus.APPROVED,
        ).aggregate(total=Sum("minutes"))["total"]
        or 0
    )


def _sync_excuse_to_record(*, employee, work_date, actor) -> AttendanceRecord | None:
    """Copy approved request minutes onto the day's record (single source for fines)."""
    record = (
        AttendanceRecord.objects.select_for_update()
        .filter(employee=employee, work_date=work_date)
        .exclude(status=AttendanceRecordStatus.REJECTED)
        .order_by("-created_at")
        .first()
    )
    if record is None:
        return None
    latest = (
        ExcuseRequest.objects.filter(
            employee=employee, work_date=work_date, status=ExcuseRequestStatus.APPROVED
        )
        .order_by("-reviewed_at")
        .first()
    )
    _apply_excuse(
        record=record,
        actor=actor,
        minutes=approved_excuse_minutes(employee, work_date),
        reason=latest.reason if latest else "",
    )
    return record


@transaction.atomic
def create_excuse_request(
    *, employee, branch, work_date, minutes: int, reason: str
) -> ExcuseRequest:
    """Employee asks a manager to excuse minutes of one work day."""
    if not BranchMembership.objects.filter(user=employee, branch=branch, is_active=True).exists():
        raise PermissionDeniedError("Employee is not assigned to this branch.")
    if work_date > timezone.localdate():
        raise ValidationError(
            "Kelajakdagi kun uchun ruxsat so‘ralmaydi; dam olish uchun so‘rov yuboring."
        )
    if minutes < 1 or minutes > MAX_EXCUSED_MINUTES:
        raise ValidationError(f"Ruxsat 1 dan {MAX_EXCUSED_MINUTES} daqiqagacha bo‘lishi mumkin.")
    reason = (reason or "").strip()
    if not reason:
        raise ValidationError("Ruxsat sababini yozing.")
    if ExcuseRequest.objects.filter(
        employee=employee,
        work_date=work_date,
        status__in=(ExcuseRequestStatus.PENDING, ExcuseRequestStatus.APPROVED),
    ).exists():
        raise ConflictError("Bu kun uchun allaqachon faol ruxsat so‘rovi bor.")
    request = ExcuseRequest.objects.create(
        employee=employee,
        branch=branch,
        work_date=work_date,
        minutes=minutes,
        reason=reason,
    )
    record_audit_event(
        actor=employee,
        action="attendance.excuse.requested",
        entity_type="ExcuseRequest",
        entity_id=str(request.pk),
        payload={"work_date": str(work_date), "minutes": minutes},
        branch=branch,
    )
    _notify_reviewers_of_excuse(request)
    return request


def _notify_reviewers_of_excuse(request: ExcuseRequest) -> None:
    """Notify branch managers and owners with inline approve/reject actions."""
    from apps.notifications.integrations import safe_create_notification
    from apps.notifications.models import NotificationPreference, NotificationType

    reviewers = {user.pk: user for user in User.objects.filter(role=Role.OWNER, is_active=True)}
    for membership in BranchMembership.objects.filter(
        branch=request.branch, is_active=True, role=BranchRole.MANAGER
    ).select_related("user"):
        reviewers.setdefault(membership.user.pk, membership.user)
    disabled = set(
        NotificationPreference.objects.filter(
            user__in=reviewers.values(), channel="PUSH", is_enabled=False
        ).values_list("user_id", flat=True)
    )
    title = "Ruxsat so‘rovi kutilmoqda"
    body = (
        f"{request.employee.full_name} · {request.work_date:%d.%m.%Y} · "
        f"{request.minutes} daqiqa: {request.reason[:160]}"
    )
    for reviewer in reviewers.values():
        if reviewer.pk in disabled:
            continue
        safe_create_notification(
            recipient=reviewer,
            branch=request.branch,
            type=NotificationType.MANUAL_REVIEW,
            title=title,
            body=body,
            action_type="EXCUSE_REQUEST",
            action_object_id=str(request.pk),
        )


@transaction.atomic
def review_excuse_request(*, request_id, actor, decision: str, note: str = "") -> ExcuseRequest:
    """Manager approves or rejects a permission request; approval waives fines."""
    request = ExcuseRequest.objects.select_for_update().filter(pk=request_id).first()
    if request is None:
        raise ValidationError("Ruxsat so‘rovi topilmadi.")
    assert_branch_access(actor, request.branch, require_manager=True)
    if request.status != ExcuseRequestStatus.PENDING:
        raise ConflictError("Faqat kutilayotgan so‘rov ko‘rib chiqiladi.")
    if actor.pk == request.employee_id:
        raise PermissionDeniedError("O‘zingizning ruxsat so‘rovingizni tasdiqlay olmaysiz.")
    if decision not in (ExcuseRequestStatus.APPROVED, ExcuseRequestStatus.REJECTED):
        raise ValidationError(f"Noto‘g‘ri qaror: {decision}")

    request.status = decision
    request.reviewed_by = actor
    request.reviewed_at = timezone.now()
    request.review_note = (note or "").strip()
    request.save(
        update_fields=["status", "reviewed_by", "reviewed_at", "review_note", "updated_at"]
    )

    if decision == ExcuseRequestStatus.APPROVED:
        record = _sync_excuse_to_record(
            employee=request.employee, work_date=request.work_date, actor=actor
        )
        if record is not None:
            from apps.compensation.services.shift_proposals import refresh_late_proposal

            refresh_late_proposal(record=record, actor=actor)

    record_audit_event(
        actor=actor,
        action=f"attendance.excuse.{decision.lower()}",
        entity_type="ExcuseRequest",
        entity_id=str(request.pk),
        payload={
            "work_date": str(request.work_date),
            "minutes": request.minutes,
            "note": note[:200],
        },
        branch=request.branch,
    )
    return request


@transaction.atomic
def cancel_excuse_request(*, request: ExcuseRequest, actor) -> ExcuseRequest:
    """The employee withdraws their own pending request."""
    request = ExcuseRequest.objects.select_for_update().get(pk=request.pk)
    if request.employee_id != actor.pk:
        raise PermissionDeniedError("Faqat o‘z so‘rovingizni bekor qila olasiz.")
    if request.status != ExcuseRequestStatus.PENDING:
        raise ConflictError("Faqat kutilayotgan so‘rov bekor qilinadi.")
    request.status = ExcuseRequestStatus.CANCELLED
    request.save(update_fields=["status", "updated_at"])
    record_audit_event(
        actor=actor,
        action="attendance.excuse.cancelled",
        entity_type="ExcuseRequest",
        entity_id=str(request.pk),
        branch=request.branch,
    )
    return request


@transaction.atomic
def approve_event(
    *,
    event: AttendanceEvent,
    approver,
    decision: str,
    note: str = "",
    excused_minutes: int | None = None,
    excuse_reason: str = "",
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
    # The fine proposal is created when a check-out is approved, so excuse
    # minutes must be stored in this transaction, before the status change.
    if decision == ApprovalDecision.APPROVED and excused_minutes is not None:
        _apply_excuse(record=record, actor=approver, minutes=excused_minutes, reason=excuse_reason)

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
    """Lateness = max(0, check-in - scheduled start - configured grace period)."""
    check_in = get_approved_check_in(record)
    scheduled_start = _scheduled_start_for(record)
    if check_in is None or scheduled_start is None:
        return Decimal("0.00")
    policy = get_active_policy(record.branch, at=check_in)
    grace_minutes = policy.grace_period_minutes if policy else 0
    late_seconds = (check_in - scheduled_start).total_seconds() - grace_minutes * 60
    return max(
        Decimal("0.00"),
        (Decimal(str(late_seconds)) / MINUTES).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
    )


def calculate_fined_late_minutes(record: AttendanceRecord) -> Decimal:
    """Late minutes that fines are calculated on.

    An approved excuse covers a time WINDOW from approval until approval +
    minutes. Arriving inside that window means no fine; arriving after it means
    every minute past the window is fined (e.g. 1 hour permission, arrived after
    1h10 → 10 minutes fined).
    """
    check_in = get_approved_check_in(record)
    if check_in is None:
        return Decimal("0.00")
    if record.excused_until is not None and record.excused_at is not None:
        # Arrival before the window ended is fully covered.
        if check_in <= record.excused_until:
            return Decimal("0.00")
        overdue = (check_in - record.excused_until).total_seconds() / 60
        return max(
            Decimal("0.00"), Decimal(str(overdue)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        )
    late = calculate_late_minutes(record)
    excused = Decimal(record.excused_minutes or 0)
    return max(Decimal("0.00"), (late - excused).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def worked_inside_shift_minutes(record: AttendanceRecord) -> Decimal:
    """Minutes worked while answering a shift late (from arrival to shift end).

    Used to price a fine for time missed while the permission request was
    pending: the employee is present, but the time was not covered by a shift.
    """
    check_in = get_approved_check_in(record)
    check_out = get_approved_check_out(record)
    if check_in is None or record.shift_id is None:
        return Decimal("0.00")
    end = check_out or timezone.now()
    if record.shift.end <= check_in or end <= check_in:
        return Decimal("0.00")
    covered_end = min(end, record.shift.end)
    return (Decimal(str((covered_end - check_in).total_seconds())) / MINUTES).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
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
        "excused_minutes": Decimal(record.excused_minutes or 0).quantize(Decimal("0.01")),
        "fined_late_minutes": calculate_fined_late_minutes(record),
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


@transaction.atomic
def auto_approve_face_verified_event(*, event: AttendanceEvent) -> bool:
    """Approve a pending event after a verified face and an unblocked location."""
    profile = getattr(event.record.employee, "employee_profile", None)
    is_courier = bool(profile is not None and profile.is_courier)
    if not is_courier and event.gps_status == GPSStatus.OUTSIDE_GEOFENCE:
        return False
    return auto_approve_attendance_event(
        event=event, reason="face_verified_and_gps_inside_or_unavailable"
    )
