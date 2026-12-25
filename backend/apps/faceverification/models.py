"""Enrollment and verification records. Raw face data is never stored here."""

from django.db import models

from common.models.base import BaseModel


class EnrollmentStatus(models.TextChoices):
    NOT_ENROLLED = "NOT_ENROLLED", "Not enrolled"
    PENDING = "PENDING", "Pending"
    VERIFIED = "VERIFIED", "Verified"
    REJECTED = "REJECTED", "Rejected"
    DISABLED = "DISABLED", "Disabled"


class LivenessStatus(models.TextChoices):
    PASS = "PASS", "Pass"
    FAIL = "FAIL", "Fail"
    NOT_RUN = "NOT_RUN", "Not run"


class ConsentStatus(models.TextChoices):
    GRANTED = "GRANTED", "Granted"
    WITHDRAWN = "WITHDRAWN", "Withdrawn"


class ConsentMethod(models.TextChoices):
    ELECTRONIC = "ELECTRONIC", "Electronic"
    WRITTEN = "WRITTEN", "Written"


class BiometricConsent(BaseModel):
    employee = models.OneToOneField(
        "accounts.User", on_delete=models.PROTECT, related_name="biometric_consent"
    )
    consent_version = models.CharField(max_length=64)
    consent_status = models.CharField(
        max_length=24, choices=ConsentStatus.choices, default=ConsentStatus.GRANTED
    )
    consent_text_hash = models.CharField(max_length=64)
    consented_at = models.DateTimeField(null=True, blank=True)
    withdrawn_at = models.DateTimeField(null=True, blank=True)
    consent_method = models.CharField(
        max_length=16, choices=ConsentMethod.choices, default=ConsentMethod.ELECTRONIC
    )


class VerificationStatus(models.TextChoices):
    NOT_RUN = "NOT_RUN", "Not run"
    VERIFIED = "VERIFIED", "Verified"
    INCONCLUSIVE = "INCONCLUSIVE", "Inconclusive"
    REJECTED = "REJECTED", "Rejected"


class FaceEnrollment(BaseModel):
    employee = models.OneToOneField(
        "accounts.User", on_delete=models.PROTECT, related_name="face_enrollment"
    )
    status = models.CharField(
        max_length=24, choices=EnrollmentStatus.choices, default=EnrollmentStatus.NOT_ENROLLED
    )
    consent_sha256 = models.CharField(max_length=64, blank=True)
    # Opaque provider template: AWS face IDs, or a local embedding (hex) for the
    # open-source adapter, so the column must fit a 512-float vector.
    template_reference = models.TextField(blank=True)
    enrolled_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)


class FaceVerificationResult(BaseModel):
    event = models.OneToOneField(
        "attendance.AttendanceEvent", on_delete=models.PROTECT, related_name="face_result"
    )
    enrollment = models.ForeignKey(
        FaceEnrollment, null=True, blank=True, on_delete=models.SET_NULL, related_name="results"
    )
    status = models.CharField(
        max_length=24, choices=VerificationStatus.choices, default=VerificationStatus.NOT_RUN
    )
    liveness_status = models.CharField(
        max_length=16, choices=LivenessStatus.choices, default=LivenessStatus.NOT_RUN
    )
    reason = models.TextField(blank=True)
