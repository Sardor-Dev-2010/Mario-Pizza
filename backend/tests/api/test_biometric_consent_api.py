from pathlib import Path

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.faceverification.models import ConsentStatus, FaceEnrollment

pytestmark = pytest.mark.django_db

CONSENT_PATH = Path(__file__).resolve().parents[3] / "docs/legal/BIOMETRIC_CONSENT_UZ.md"


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="biometric_api_emp", full_name="Biometric API Employee", role=Role.EMPLOYEE
    )


@pytest.fixture
def api_client(employee: User) -> APIClient:
    client = APIClient()
    client.force_authenticate(employee)
    return client


def test_employee_reads_consent_text_retention_refusal_and_manual_fallback(api_client, settings):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    response = api_client.get("/api/v1/face/consent/")

    assert response.status_code == 200
    data = response.data
    assert data["consent_status"] == "NOT_GIVEN"
    assert "MARIO PIZZA WORKTIME" in data["consent_text"]
    assert "Men biometrik ma’lumotlarimni" in data["consent_text"]
    assert "Biometrik shablon faqat xodimni identifikatsiya" in data["retention_text"]
    assert "Rozilikni qaytarib olish" in data["refusal_text"]
    assert "muqobil" in data["manual_fallback"].lower()
    assert data["consented_at"] is None
    assert data["withdrawn_at"] is None
    assert data["consent_version"] == ""
    assert data["consent_method"] == ""


def test_missing_consent_text_returns_configuration_error_not_500(api_client, settings):
    settings.FACE_CONSENT_TEXT_PATH = ""

    response = api_client.get("/api/v1/face/consent/")

    assert response.status_code == 409
    assert "not configured" in response.data["detail"]


def test_consent_requires_explicit_true_checkbox(api_client, settings):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    rejected = api_client.post("/api/v1/face/consent/", {"consent_given": False}, format="json")
    assert rejected.status_code == 400
    assert not FaceEnrollment.objects.exists()

    accepted = api_client.post("/api/v1/face/consent/", {"consent_given": True}, format="json")
    assert accepted.status_code == 200
    assert accepted.data["consent_status"] == ConsentStatus.GRANTED
    assert accepted.data["consent_version"]
    assert accepted.data["consent_version"] == accepted.data["consent_text_hash"]
    assert accepted.data["consented_at"]
    assert accepted.data["withdrawn_at"] is None
    assert accepted.data["consent_method"] == "ELECTRONIC"


def test_withdrawal_endpoint_deletes_template_and_blocks_enrollment(api_client, employee, settings):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    api_client.post("/api/v1/face/consent/", {"consent_given": True}, format="json")
    FaceEnrollment.objects.create(
        employee=employee, status="VERIFIED", template_reference="opaque-reference"
    )

    response = api_client.post("/api/v1/face/consent/withdraw/", {}, format="json")

    assert response.status_code == 200
    assert response.data["consent_status"] == ConsentStatus.WITHDRAWN
    assert response.data["withdrawn_at"]
    assert response.data["has_template"] is False
    enrollment = FaceEnrollment.objects.get(employee=employee)
    assert enrollment.template_reference == ""
    assert enrollment.status == "DISABLED"


def test_consent_endpoint_requires_authentication(settings):
    settings.FACE_CONSENT_TEXT_PATH = str(CONSENT_PATH)
    response = APIClient().get("/api/v1/face/consent/")
    assert response.status_code in {401, 403}
