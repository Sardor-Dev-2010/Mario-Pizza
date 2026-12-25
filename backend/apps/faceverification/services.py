"""Consent-gated enrollment and verification. No raw face image is persisted."""

import hashlib
import hmac
import logging
import shutil
from pathlib import Path

from django.conf import settings
from django.core.cache import cache
from django.core.files.storage import default_storage
from django.db import transaction
from django.utils import timezone

from apps.attendance.models import AttendanceVerification
from apps.audit.services import record_audit_event
from apps.faceverification.adapters import get_face_adapter
from apps.faceverification.consent import consent_sha256, load_consent_text
from apps.faceverification.models import (
    BiometricConsent,
    ConsentMethod,
    ConsentStatus,
    EnrollmentStatus,
    FaceEnrollment,
    FaceVerificationResult,
    LivenessStatus,
    VerificationStatus,
)
from common.exceptions.domain import ConfigurationRequiredError, PermissionDeniedError

logger = logging.getLogger(__name__)


def _template_reference(frame: bytes) -> str:
    return hmac.new(settings.SECRET_KEY.encode("utf-8"), frame, hashlib.sha256).hexdigest()


def has_active_consent(employee) -> bool:
    consent = BiometricConsent.objects.filter(
        employee=employee, consent_status=ConsentStatus.GRANTED
    ).first()
    if consent is None:
        return False
    try:
        current_version = consent_sha256()
    except Exception:  # noqa: BLE001 - consent checks always fail closed
        return False
    return bool(
        consent.consent_version == current_version
        and consent.consent_text_hash == current_version
        and consent.consented_at is not None
    )


def count_active_consents(employee_ids) -> int:
    """Count employees with active consent in one query (monitoring views)."""
    try:
        current_version = consent_sha256()
    except Exception:  # noqa: BLE001 - consent checks always fail closed
        return 0
    return (
        BiometricConsent.objects.filter(
            employee_id__in=employee_ids,
            consent_status=ConsentStatus.GRANTED,
            consent_version=current_version,
            consent_text_hash=current_version,
            consented_at__isnull=False,
        )
        .values("employee_id")
        .distinct()
        .count()
    )


def grant_consent(
    *, employee, consent_method: str = ConsentMethod.ELECTRONIC, actor=None
) -> BiometricConsent:
    version = consent_sha256()
    consent, _created = BiometricConsent.objects.update_or_create(
        employee=employee,
        defaults={
            "consent_version": version,
            "consent_status": ConsentStatus.GRANTED,
            "consent_text_hash": version,
            "consented_at": timezone.now(),
            "withdrawn_at": None,
            "consent_method": consent_method,
        },
    )
    record_audit_event(
        actor=actor or employee,
        action="face.consent.granted",
        entity_type="BiometricConsent",
        entity_id=str(consent.pk),
        payload={"version": version, "method": consent_method},
    )
    return consent


@transaction.atomic
def withdraw_consent(*, employee, actor=None) -> BiometricConsent:
    now = timezone.now()
    consent = BiometricConsent.objects.filter(employee=employee).first()
    previous_version = consent.consent_version if consent else ""
    if consent is None:
        consent = BiometricConsent.objects.create(
            employee=employee,
            consent_version="",
            consent_status=ConsentStatus.WITHDRAWN,
            consent_text_hash="",
            consented_at=None,
            withdrawn_at=now,
            consent_method=ConsentMethod.ELECTRONIC,
        )
    else:
        consent.consent_status = ConsentStatus.WITHDRAWN
        consent.withdrawn_at = now
        consent.save(update_fields=["consent_status", "withdrawn_at", "updated_at"])

    FaceEnrollment.objects.filter(employee=employee).update(
        status=EnrollmentStatus.DISABLED, revoked_at=now
    )
    record_audit_event(
        actor=actor or employee,
        action="face.consent.withdrawn",
        entity_type="BiometricConsent",
        entity_id=str(consent.pk),
        payload={"version": previous_version},
    )
    delete_biometric_data(employee=employee, actor=actor or employee)
    return consent


def _delete_object_storage_prefix(prefix: str) -> None:
    """Remove app-owned object-storage copies below an employee-scoped prefix."""
    try:
        directories, files = default_storage.listdir(prefix)
    except FileNotFoundError:
        return
    except NotImplementedError:
        return

    prefix = prefix.rstrip("/")
    for name in files:
        try:
            default_storage.delete(f"{prefix}/{name}")
        except FileNotFoundError:
            pass
    for directory in directories:
        _delete_object_storage_prefix(f"{prefix}/{directory}")


def _delete_local_artifacts(employee) -> None:
    """Remove app-owned temporary/artifact directories; raw check-in frames are not persisted."""
    employee_key = str(employee.pk)
    roots: list[Path] = []
    media_root = getattr(settings, "MEDIA_ROOT", None)
    if media_root:
        media_path = Path(media_root)
        roots.extend(
            [
                media_path / "faceverification" / employee_key,
                media_path / "face_tmp" / employee_key,
                media_path / "face-temp" / employee_key,
            ]
        )
    temporary_root = getattr(settings, "BIOMETRIC_TEMP_DIR", None)
    if temporary_root:
        roots.append(Path(temporary_root) / employee_key)

    for root in roots:
        try:
            if root.is_dir():
                shutil.rmtree(root)
            elif root.is_file():
                root.unlink()
        except FileNotFoundError:
            pass


def _invalidate_biometric_caches(employee) -> None:
    employee_key = str(employee.pk)
    keys = [
        f"face:{employee_key}",
        f"face:{employee_key}:template",
        f"face_template:{employee_key}",
        f"face_verification:{employee_key}",
        f"faceverification:{employee_key}",
        f"faceverification:{employee_key}:template",
        f"biometric:{employee_key}",
        f"biometric_template:{employee_key}",
    ]
    cache.delete_many(keys)


def _delete_object_storage_artifacts(employee) -> None:
    employee_key = str(employee.pk)
    for prefix in (
        f"faceverification/{employee_key}",
        f"face_tmp/{employee_key}",
        f"face-temp/{employee_key}",
        f"biometric/{employee_key}",
    ):
        _delete_object_storage_prefix(prefix)


@transaction.atomic
def delete_biometric_data(*, employee, actor=None) -> None:
    """Idempotently erase employee-scoped biometric data; never attendance/payroll."""
    enrollment = FaceEnrollment.objects.select_for_update().filter(employee=employee).first()
    template = enrollment.template_reference if enrollment else ""
    if enrollment is not None:
        enrollment.template_reference = ""
        enrollment.consent_sha256 = ""
        enrollment.enrolled_at = None
        enrollment.status = EnrollmentStatus.DISABLED
        enrollment.revoked_at = enrollment.revoked_at or timezone.now()
        enrollment.save(
            update_fields=[
                "template_reference",
                "consent_sha256",
                "enrolled_at",
                "status",
                "revoked_at",
                "updated_at",
            ]
        )

    FaceVerificationResult.objects.filter(event__record__employee=employee).delete()
    # Real provider templates live outside this database and must be erased too.
    if template and getattr(get_face_adapter(), "remote_templates", False):
        try:
            get_face_adapter().delete_template(template)
        except Exception:  # noqa: BLE001 - deletion is logged; local erase still proceeds
            logger.warning("Remote biometric template deletion failed")
    _delete_local_artifacts(employee)
    _delete_object_storage_artifacts(employee)
    _invalidate_biometric_caches(employee)

    record_audit_event(
        actor=actor or employee,
        action="face.data.deleted",
        entity_type="FaceEnrollment",
        entity_id=str(enrollment.pk if enrollment else employee.pk),
        payload={
            "scope": [
                "template_reference",
                "enrollment_artifacts",
                "temporary_images",
                "object_storage_copies",
                "replicated_or_cached_copies",
            ],
            "preserved": ["attendance", "payroll"],
            "idempotent": True,
        },
    )


def enroll_employee(*, employee, frame: bytes | None, actor=None) -> FaceEnrollment:
    load_consent_text()
    if not has_active_consent(employee):
        raise PermissionDeniedError("Active biometric consent is required.")
    adapter = get_face_adapter()
    if not adapter.available:
        raise ConfigurationRequiredError(
            "Face verification provider is not configured; biometric enrollment is disabled."
        )
    if not frame:
        raise ValueError("face frame is required")

    enrollment, _created = FaceEnrollment.objects.get_or_create(employee=employee)
    enrollment.status = EnrollmentStatus.VERIFIED
    enrollment.consent_sha256 = consent_sha256()
    enrollment.template_reference = (
        adapter.enroll(employee=employee, frame=frame)
        if getattr(adapter, "remote_templates", False)
        else _template_reference(frame)
    )
    enrollment.enrolled_at = timezone.now()
    enrollment.revoked_at = None
    enrollment.save()
    return enrollment


def verify_attendance_face(
    event, frame: bytes | None, adapter=None, liveness_verified: bool = False
) -> FaceVerificationResult:
    """Face match plus whatever liveness actually ran.

    `liveness_verified` is True only when the frame came from a completed,
    single-use liveness session; a plain photo match is never recorded as a
    passed liveness check.
    """
    # A VERIFIED decision is final and idempotent. An INCONCLUSIVE attempt can
    # be retried with a clearer photo, so remove the failed attempt first.
    existing = FaceVerificationResult.objects.filter(event=event).first()
    if existing is not None:
        if existing.status == VerificationStatus.VERIFIED:
            return existing
        existing.delete()
    adapter = adapter or get_face_adapter()
    try:
        load_consent_text()
    except Exception as exc:  # noqa: BLE001 - fail closed, safe error class only
        result = FaceVerificationResult.objects.create(
            event=event,
            status=VerificationStatus.REJECTED,
            reason=f"consent unavailable: {type(exc).__name__}",
        )
        AttendanceVerification.objects.filter(event=event).update(
            face_verification_status=result.status
        )
        return result

    if not has_active_consent(event.record.employee):
        result = FaceVerificationResult.objects.create(
            event=event,
            status=VerificationStatus.REJECTED,
            reason="consent not active",
        )
        AttendanceVerification.objects.filter(event=event).update(
            face_verification_status=result.status
        )
        return result

    enrollment = FaceEnrollment.objects.filter(employee_id=event.record.employee_id).first()
    if (
        enrollment is None
        or enrollment.status != EnrollmentStatus.VERIFIED
        or not enrollment.template_reference
        or enrollment.consent_sha256 != consent_sha256()
    ):
        result = FaceVerificationResult.objects.create(
            event=event,
            status=VerificationStatus.REJECTED,
            reason="no verified enrollment",
        )
        AttendanceVerification.objects.filter(event=event).update(
            face_verification_status=result.status
        )
        return result

    if frame and hasattr(adapter, "diagnose"):
        ok, failure_reason = adapter.diagnose(
            template_reference=enrollment.template_reference, frame=frame
        )
    else:
        ok = bool(frame) and adapter.verify(
            template_reference=enrollment.template_reference, frame=frame
        )
        failure_reason = "verification inconclusive; manager review required"
    result = FaceVerificationResult.objects.create(
        event=event,
        enrollment=enrollment,
        status=VerificationStatus.VERIFIED if ok else VerificationStatus.INCONCLUSIVE,
        liveness_status=(
            LivenessStatus.PASS if ok and liveness_verified else LivenessStatus.NOT_RUN
        ),
        reason="" if ok else failure_reason,
    )
    AttendanceVerification.objects.filter(event=event).update(
        face_verification_status=result.status
    )
    if ok:
        # A verified face together with an inside-geofence location no longer
        # waits in the manager queue; the decision is audited.
        from apps.attendance.services import auto_approve_face_verified_event

        auto_approve_face_verified_event(event=event)
    elif event.status == "APPROVED":
        # GPS auto-approved the session, but the face did not match: revoke the
        # automatic approval so a stranger cannot start work with a stolen photo.
        from apps.attendance.models import AttendanceEventStatus, AttendanceRecordStatus

        event.status = AttendanceEventStatus.PENDING
        event.save(update_fields=["status", "updated_at"])
        record = event.record
        if (
            record.status == AttendanceRecordStatus.OPEN
            and not record.events.filter(event_type="CHECK_OUT").exists()
        ):
            record.status = AttendanceRecordStatus.REVIEW
            record.save(update_fields=["status", "updated_at"])
        record_audit_event(
            actor=event.record.employee,
            action="attendance.face_verification_failed",
            entity_type="AttendanceEvent",
            entity_id=str(event.pk),
            payload={"reason": failure_reason[:200]},
            branch=record.branch,
        )
    return result
