"""Phase 5.2 security tests: throttling, JWT, RBAC/IDOR, Telegram initData."""

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
)
from apps.branches.models import Branch

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def clear_throttle_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Security Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(
        username="sec_emp", full_name="Security Employee", role="EMPLOYEE"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(
        username="sec_mgr", full_name="Security Manager", role="MANAGER"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


def _init_data(*, telegram_id: int, bot_token: str, age_seconds: int = 0) -> str:
    payload = {"id": telegram_id, "first_name": "Secure User", "username": "secure"}
    user_raw = base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()
    data = {
        "auth_date": str(int(datetime.now(tz=UTC).timestamp()) - age_seconds),
        "user": user_raw,
    }
    secret_key = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    digest = hmac.new(
        secret_key,
        "\n".join(f"{key}={data[key]}" for key in sorted(data)).encode(),
        hashlib.sha256,
    ).hexdigest()
    data["hash"] = digest
    return "&".join(f"{key}={data[key]}" for key in sorted(data))


def test_telegram_auth_throttles_repeated_attempts(settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = "security-test-token"
    client = APIClient()
    init_data = _init_data(telegram_id=700001, bot_token="wrong-token")
    for _ in range(20):
        assert (
            client.post(
                "/api/v1/auth/telegram/", {"init_data": init_data}, format="json"
            ).status_code
            == 401
        )
    assert (
        client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json").status_code
        == 429
    )


def test_refresh_endpoint_is_throttled() -> None:
    client = APIClient()
    for _ in range(30):
        assert (
            client.post(
                "/api/v1/auth/refresh/", {"refresh": "invalid-token"}, format="json"
            ).status_code
            == 401
        )
    assert (
        client.post(
            "/api/v1/auth/refresh/", {"refresh": "invalid-token"}, format="json"
        ).status_code
        == 429
    )


def test_expired_access_token_is_rejected(employee) -> None:
    token = RefreshToken.for_user(employee).access_token
    token.set_exp(from_time=timezone.now() - timedelta(minutes=10), lifetime=timedelta(minutes=1))
    client = APIClient()
    response = client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {token}")
    assert response.status_code == 401


def test_invalid_telegram_signature_is_rejected(settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = "correct-token"
    client = APIClient()
    init_data = _init_data(telegram_id=700002, bot_token="wrong-token")
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 401
    assert "signature" in str(response.data).lower()
    assert "correct-token" not in str(response.data)


def test_expired_telegram_payload_is_rejected(settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = "correct-token"
    client = APIClient()
    init_data = _init_data(telegram_id=700003, bot_token="correct-token", age_seconds=4000)
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 401
    assert "expired" in str(response.data).lower()


def test_employee_cannot_approve_event(employee, branch) -> None:
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="sec-record-1",
    )
    event = AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="sec-event-1",
    )
    client = APIClient()
    client.force_authenticate(user=employee)
    response = client.post(
        f"/api/v1/attendance/events/{event.id}/approve/", {"decision": "APPROVED"}, format="json"
    )
    assert response.status_code == 403


def test_manager_of_other_branch_cannot_approve(manager, employee, branch) -> None:
    other = Branch.objects.create(name="Unauthorized Branch", timezone="Asia/Tashkent")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=other,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="sec-record-2",
    )
    event = AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="sec-event-2",
    )
    client = APIClient()
    client.force_authenticate(user=manager)
    response = client.post(
        f"/api/v1/attendance/events/{event.id}/approve/", {"decision": "APPROVED"}, format="json"
    )
    assert response.status_code == 403


def test_inactive_membership_denies_manager_access(manager, branch) -> None:
    BranchMembership.objects.filter(user=manager, branch=branch).update(is_active=False)
    client = APIClient()
    client.force_authenticate(user=manager)
    assert client.get("/api/v1/attendance/events/pending/").status_code == 403


def test_unauthenticated_request_is_rejected(branch) -> None:
    client = APIClient()
    assert client.get("/api/v1/attendance/records/").status_code == 401
    assert client.get(f"/api/v1/branches/{branch.id}/").status_code == 401
