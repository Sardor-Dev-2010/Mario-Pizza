"""Consent-gated enrollment and verification. No raw face image is persisted."""

import hashlib
import hmac

from django.conf import settings
from django.utils import timezone

from apps.attendance.models import AttendanceVerification
from apps.faceverification.adapters import MockFaceAdapter
from apps.faceverification.consent import consent_sha256, load_consent_text
from apps.faceverification.models import (
    EnrollmentStatus,
    FaceEnrollment,
    FaceVerificationResult,
    LivenessStatus,
    VerificationStatus,
)


def _template_reference(frame: bytes) -> str:
    return hmac.new(settings.SECRET_KEY.encode("utf-8"), frame, hashlib.sha256).hexdigest()


def enroll_employee(*, employee, frame: bytes | None) -> FaceEnrollment:
    load_consent_text()
    if not frame:
        raise ValueError("face frame is required")

    enrollment, _created = FaceEnrollment.objects.get_or_create(employee=employee)
    enrollment.status = EnrollmentStatus.VERIFIED
    enrollment.consent_sha256 = consent_sha256()
    enrollment.template_reference = _template_reference(frame)
    enrollment.enrolled_at = timezone.now()
    enrollment.revoked_at = None
    enrollment.save()
    return enrollment


def verify_attendance_face(event, frame: bytes | None, adapter=None) -> FaceVerificationResult:
    adapter = adapter or MockFaceAdapter()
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

    enrollment = FaceEnrollment.objects.filter(employee_id=event.record.employee_id).first()
    if (
        enrollment is None
        or enrollment.status != EnrollmentStatus.VERIFIED
        or not enrollment.template_reference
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

    ok = bool(frame) and adapter.verify(
        template_reference=enrollment.template_reference, frame=frame
    )
    result = FaceVerificationResult.objects.create(
        event=event,
        enrollment=enrollment,
        status=VerificationStatus.VERIFIED if ok else VerificationStatus.INCONCLUSIVE,
        liveness_status=LivenessStatus.PASS if ok else LivenessStatus.NOT_RUN,
        reason="" if ok else "verification inconclusive; manager review required",
    )
    AttendanceVerification.objects.filter(event=event).update(
        face_verification_status=result.status
    )
    return result
