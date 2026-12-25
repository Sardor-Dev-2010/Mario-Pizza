from pathlib import Path

import pytest
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.attendance.models import AttendanceRecord
from apps.branches.models import Branch
from apps.faceverification.consent import consent_sha256
from apps.faceverification.models import EnrollmentStatus, FaceEnrollment
from apps.faceverification.services import (
    delete_biometric_data,
    enroll_employee,
    grant_consent,
    has_active_consent,
    withdraw_consent,
)
from common.exceptions.domain import PermissionDeniedError

pytestmark = pytest.mark.django_db

CONSENT_PATH = Path(__file__).resolve().parents[3] / "docs/legal/BIOMETRIC_CONSENT_UZ.md"


@pytest.fixture(autouse=True)
def mock_face_adapter(settings):
    settings.FACE_VERIFICATION_ADAPTER = "mock"
    settings.FACE_VERIFICATION_ALLOW_MOCK = True


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="consent_emp", full_name="Consent Employee", role=Role.EMPLOYEE
    )


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Consent Branch", timezone="Asia/Tashkent")


def test_enrollment_requires_active_consent(settings, employee):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    assert not has_active_consent(employee)
    with pytest.raises(PermissionDeniedError):
        enroll_employee(employee=employee, frame=b"frame")

    grant_consent(employee=employee)
    assert has_active_consent(employee)

    enrollment = enroll_employee(employee=employee, frame=b"frame")
    assert enrollment.status == EnrollmentStatus.VERIFIED
    assert enrollment.consent_sha256 == consent_sha256()


def test_withdrawal_blocks_verification_and_deletes_template(settings, employee, branch):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    grant_consent(employee=employee)
    enrollment = enroll_employee(employee=employee, frame=b"frame")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="consent-attendance",
    )

    withdraw_consent(employee=employee)
    enrollment.refresh_from_db()
    assert enrollment.status == EnrollmentStatus.DISABLED
    assert enrollment.template_reference == ""
    assert not has_active_consent(employee)

    delete_biometric_data(employee=employee)
    enrollment.refresh_from_db()
    assert enrollment.template_reference == ""
    record.refresh_from_db()
    assert record.pk is not None

    # Idempotent second call.
    delete_biometric_data(employee=employee)
    assert FaceEnrollment.objects.filter(employee=employee).count() == 1


def test_consent_records_required_versioning_fields_and_audit(settings, employee):
    from apps.audit.models import AuditLog
    from apps.faceverification.models import BiometricConsent, ConsentMethod, ConsentStatus

    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    consent = grant_consent(employee=employee, consent_method=ConsentMethod.ELECTRONIC)
    consent.refresh_from_db()

    version = consent_sha256()
    assert isinstance(consent, BiometricConsent)
    assert consent.employee_id == employee.pk
    assert consent.consent_version == version
    assert consent.consent_status == ConsentStatus.GRANTED
    assert consent.consent_text_hash == version
    assert consent.consented_at is not None
    assert consent.withdrawn_at is None
    assert consent.consent_method == ConsentMethod.ELECTRONIC
    assert consent.created_at is not None
    assert consent.updated_at is not None
    assert AuditLog.objects.filter(
        actor=employee,
        action="face.consent.granted",
        entity_type="BiometricConsent",
        entity_id=str(consent.pk),
    ).exists()


def test_deletion_is_idempotent_and_preserves_attendance_and_payroll(settings, employee, branch):
    from apps.attendance.models import (
        AttendanceEvent,
        AttendanceEventStatus,
        AttendanceEventType,
    )
    from apps.audit.models import AuditLog
    from apps.compensation.models import PayrollPeriod, PayrollRecord
    from apps.faceverification.models import FaceVerificationResult, VerificationStatus

    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    grant_consent(employee=employee)
    enrollment = enroll_employee(employee=employee, frame=b"frame")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="biometric-deletion-attendance",
    )
    event = AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="biometric-deletion-event",
    )
    FaceVerificationResult.objects.create(event=event, status=VerificationStatus.VERIFIED)
    today = timezone.now().date()
    period = PayrollPeriod.objects.create(
        branch=branch,
        period_start=today.replace(day=1),
        period_end=today.replace(day=2),
        created_by=employee,
    )
    payroll = PayrollRecord.objects.create(
        payroll_period=period,
        employee=employee,
        branch=branch,
        gross_amount="123.45",
        net_amount="123.45",
        currency="UZS",
    )

    delete_biometric_data(employee=employee)
    delete_biometric_data(employee=employee)

    enrollment.refresh_from_db()
    assert enrollment.template_reference == ""
    assert enrollment.consent_sha256 == ""
    assert enrollment.status == EnrollmentStatus.DISABLED
    assert not FaceVerificationResult.objects.filter(event=event).exists()
    assert AttendanceRecord.objects.filter(pk=record.pk).exists()
    assert AttendanceEvent.objects.filter(pk=event.pk).exists()
    payroll.refresh_from_db()
    assert str(payroll.net_amount) == "123.45"
    assert AuditLog.objects.filter(action="face.data.deleted").count() >= 1


def test_consent_version_tracks_consent_text_changes(settings, employee, tmp_path):
    consent_path = tmp_path / "biometric-consent.md"
    consent_path.write_text("Rozilik matni v1", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(consent_path)

    first = grant_consent(employee=employee)
    first_version = first.consent_version
    assert first_version == consent_sha256()
    assert has_active_consent(employee)

    consent_path.write_text("Rozilik matni v2", encoding="utf-8")
    assert not has_active_consent(employee)

    second = grant_consent(employee=employee)
    assert second.consent_version != first_version
    assert second.consent_version == consent_sha256()
    assert second.consent_text_hash == second.consent_version
    assert has_active_consent(employee)


def test_enrollment_blocked_after_withdrawal(settings, employee):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    grant_consent(employee=employee)
    enroll_employee(employee=employee, frame=b"frame")
    withdraw_consent(employee=employee)

    with pytest.raises(PermissionDeniedError):
        enroll_employee(employee=employee, frame=b"another-frame")


def test_delete_removes_app_owned_temporary_artifacts_and_cache(settings, employee, tmp_path):
    from django.core.cache import cache

    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    media_root = tmp_path / "media"
    settings.MEDIA_ROOT = media_root
    artifact = media_root / "faceverification" / str(employee.pk) / "capture.jpg"
    artifact.parent.mkdir(parents=True)
    artifact.write_bytes(b"temporary raw frame")
    cache_key = f"face_template:{employee.pk}"
    cache.set(cache_key, "opaque-cache-copy", timeout=60)

    delete_biometric_data(employee=employee)

    assert not artifact.exists()
    assert cache.get(cache_key) is None
