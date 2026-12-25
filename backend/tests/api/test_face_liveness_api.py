"""Liveness session API: consent-gated, owner-scoped, fail-closed."""

import base64
import sys
import uuid
from unittest.mock import MagicMock

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.attendance.models import AttendanceEvent, AttendanceRecord, AttendanceRecordStatus
from apps.branches.models import Branch
from apps.faceverification.services import grant_consent

pytestmark = pytest.mark.django_db


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def employee():
    return User.objects.create_user(
        username="live_emp", full_name="Live Employee", role=Role.EMPLOYEE
    )


def test_liveness_session_requires_consent(api, employee, settings, monkeypatch):
    monkeypatch.setitem(sys.modules, "boto3", MagicMock())
    client = MagicMock()
    client.create_face_liveness_session.return_value = {
        "SessionId": "s-1",
        "AuthorizationToken": "token-1",
    }
    monkeypatch.setattr("apps.faceverification.rekognition._client", lambda: client)
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = "c"
    settings.FACE_REKOGNITION_REGION = "ap-south-1"
    api.force_authenticate(employee)
    assert api.post("/api/v1/face/liveness/session/").status_code == 403

    grant_consent(employee=employee)
    response = api.post("/api/v1/face/liveness/session/")
    assert response.status_code == 200
    assert response.data["session_id"] and response.data["authorization_token"]
    assert response.data["region"]


def test_liveness_result_is_owner_scoped(api, employee, settings, monkeypatch):
    monkeypatch.setitem(sys.modules, "boto3", MagicMock())
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = "c"
    settings.FACE_REKOGNITION_REGION = "ap-south-1"
    grant_consent(employee=employee)
    sid = str(uuid.uuid4())
    cache.set(f"face:liveness:owner:{sid}", str(employee.pk), timeout=60)

    other = User.objects.create_user(username="live_other", full_name="Other", role=Role.EMPLOYEE)
    api.force_authenticate(other)
    assert (
        api.post("/api/v1/face/liveness/result/", {"session_id": sid}, format="json").status_code
        == 403
    )

    client = MagicMock()
    client.get_face_liveness_session_results.return_value = {
        "LivenessDecision": "REAL",
        "SelfieImage": {"Bytes": base64.b64encode(b"selfie").decode()},
    }
    monkeypatch.setattr("apps.faceverification.rekognition._client", lambda: client)
    api.force_authenticate(employee)
    response = api.post("/api/v1/face/liveness/result/", {"session_id": sid}, format="json")
    assert response.status_code == 200 and response.data["real"] is True
    assert cache.get(f"face:liveness:frame:{sid}") == b"selfie"


def test_liveness_credentials_are_session_scoped(api, employee, settings, monkeypatch):
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = "c"
    settings.FACE_REKOGNITION_REGION = "ap-south-1"
    settings.FACE_LIVENESS_ROLE_ARN = "arn:aws:iam::123456789012:role/face-liveness"
    grant_consent(employee=employee)
    sid = str(uuid.uuid4())
    cache.set(f"face:liveness:owner:{sid}", str(employee.pk), timeout=60)

    other = User.objects.create_user(username="cred_other", full_name="Other", role=Role.EMPLOYEE)
    api.force_authenticate(other)
    assert (
        api.post(
            "/api/v1/face/liveness/credentials/", {"session_id": sid}, format="json"
        ).status_code
        == 403
    )

    sts = MagicMock()
    sts.assume_role.return_value = {
        "Credentials": {
            "AccessKeyId": "AK",
            "SecretAccessKey": "SK",
            "SessionToken": "ST",
            "Expiration": "2026-12-17T03:00:00Z",
        }
    }
    fake_boto3 = MagicMock()
    fake_boto3.client.return_value = sts
    monkeypatch.setitem(sys.modules, "boto3", fake_boto3)
    api.force_authenticate(employee)
    response = api.post("/api/v1/face/liveness/credentials/", {"session_id": sid}, format="json")
    assert response.status_code == 200 and response.data["access_key_id"] == "AK"
    policy = sts.assume_role.call_args.kwargs["Policy"]
    assert "rekognition:StartFaceLivenessSession" in policy
    assert "Condition" not in policy  # AWS defines no session condition key
    settings.FACE_LIVENESS_EXTERNAL_ID = "external-123"
    api.post("/api/v1/face/liveness/credentials/", {"session_id": sid}, format="json")
    assert sts.assume_role.call_args.kwargs["ExternalId"] == "external-123"


def test_liveness_verify_is_owner_scoped_and_single_use(api, employee, settings) -> None:
    settings.FACE_VERIFICATION_ADAPTER = "unavailable"
    grant_consent(employee=employee)
    branch = Branch.objects.create(name="Live-Branch", timezone="Asia/Tashkent")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-17",
        status=AttendanceRecordStatus.OPEN,
        idempotency_key=str(uuid.uuid4()),
    )
    event = AttendanceEvent.objects.create(
        record=record,
        event_type="CHECK_IN",
        occurred_at="2026-12-17T09:00:00Z",
        idempotency_key=str(uuid.uuid4()),
    )
    sid = str(uuid.uuid4())
    api.force_authenticate(employee)
    cache.set(f"face:liveness:owner:{sid}", str(employee.pk), timeout=60)
    cache.set(f"face:liveness:consumed:{sid}", True, timeout=60)
    cache.set(f"face:liveness:frame:{sid}", b"selfie", timeout=60)

    other = User.objects.create_user(username="verify_other", full_name="Other", role=Role.EMPLOYEE)
    api.force_authenticate(other)
    response = api.post(
        "/api/v1/face/verify/",
        {"event_id": str(event.pk), "liveness_session_id": sid},
        format="json",
    )
    assert response.status_code == 403
    assert cache.get(f"face:liveness:frame:{sid}") == b"selfie"

    api.force_authenticate(employee)
    assert (
        api.post(
            "/api/v1/face/verify/",
            {"event_id": str(event.pk), "liveness_session_id": sid},
            format="json",
        ).status_code
        != 403
    )
    assert cache.get(f"face:liveness:frame:{sid}") is None
    # Replay is denied even though the consumed frame and owner key were erased.
    assert (
        api.post(
            "/api/v1/face/verify/",
            {"event_id": str(event.pk), "liveness_session_id": sid},
            format="json",
        ).status_code
        == 403
    )


def test_liveness_fails_closed_without_provider(api, employee, settings):
    settings.FACE_VERIFICATION_ADAPTER = "rekognition"
    settings.FACE_REKOGNITION_COLLECTION_ID = ""
    settings.FACE_REKOGNITION_REGION = ""
    grant_consent(employee=employee)
    api.force_authenticate(employee)
    assert api.post("/api/v1/face/liveness/session/").status_code == 409
