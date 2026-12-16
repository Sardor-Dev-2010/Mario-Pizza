import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.faceverification.models import (
    BiometricConsent,
    ConsentStatus,
    EnrollmentStatus,
    FaceEnrollment,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def owner() -> User:
    return User.objects.create_user(
        username="face_status_owner", full_name="Status Owner", role=Role.OWNER
    )


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="face_status_emp", full_name="Status Employee", role=Role.EMPLOYEE
    )


def test_face_status_requires_owner(api_client, employee):
    api_client.force_authenticate(employee)
    assert api_client.get("/api/v1/face/status/").status_code == 403


def test_face_status_requires_authentication(api_client):
    assert api_client.get("/api/v1/face/status/").status_code in (401, 403)


def test_face_status_reports_real_counts(api_client, owner, employee):
    FaceEnrollment.objects.create(
        employee=employee,
        status=EnrollmentStatus.VERIFIED,
        template_reference="hmac-template-ref",
    )
    BiometricConsent.objects.create(
        employee=employee,
        consent_version="v1",
        consent_status=ConsentStatus.GRANTED,
        consent_text_hash="v1",
    )
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/face/status/")
    assert response.status_code == 200
    data = response.json()
    assert data["service_online"] is True
    assert data["total_employees"] == 1
    assert data["enrolled_count"] == 1
    assert data["consent_granted_count"] == 1
    # Granted-but-stale consent is reported separately from active consent.
    assert data["consent_active_count"] == 0
    assert set(data["today"]) == {"NOT_RUN", "VERIFIED", "INCONCLUSIVE", "REJECTED"}
    assert data["recent"] == []
    # No raw frames or biometric templates are ever exposed.
    serialized = response.content.decode()
    assert "hmac-template-ref" not in serialized


def test_face_status_counts_active_consent(api_client, owner, employee, settings, tmp_path):
    from django.utils import timezone

    from apps.faceverification.consent import consent_sha256

    consent_path = tmp_path / "consent.txt"
    consent_path.write_text("Rozilik matni", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(consent_path)
    version = consent_sha256()
    BiometricConsent.objects.create(
        employee=employee,
        consent_version=version,
        consent_status=ConsentStatus.GRANTED,
        consent_text_hash=version,
        consented_at=timezone.now(),
    )

    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/face/status/")

    assert response.status_code == 200
    assert response.json()["consent_active_count"] == 1


def test_face_status_today_counts_are_not_duplicated_by_ordering(api_client, owner, employee):
    from django.utils import timezone

    from apps.attendance.models import (
        AttendanceEvent,
        AttendanceEventStatus,
        AttendanceEventType,
        AttendanceRecord,
    )
    from apps.branches.models import Branch
    from apps.faceverification.models import FaceVerificationResult, VerificationStatus

    branch = Branch.objects.create(name="Face Status Branch")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="face-status-record",
    )
    event = AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="face-status-event",
    )
    FaceVerificationResult.objects.create(event=event, status=VerificationStatus.VERIFIED)
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/face/status/")
    assert response.status_code == 200
    data = response.json()
    assert data["today"]["VERIFIED"] == 1
    assert data["today"]["REJECTED"] == 0
    assert data["total_results"] == 1
    assert data["recent"][0]["employee_name"] == employee.full_name
    assert data["recent"][0]["status"] == "VERIFIED"
