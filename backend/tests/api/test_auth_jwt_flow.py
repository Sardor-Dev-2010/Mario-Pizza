"""Stage 2: JWT refresh, rotation, blacklist and me endpoint tests."""

from datetime import UTC

import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User

pytestmark = pytest.mark.django_db


@pytest.fixture
def client() -> APIClient:
    return APIClient()


def _obtain_tokens(client, telegram_id: int, first_name: str, settings) -> dict:
    import base64
    import hashlib
    import hmac
    import json
    from datetime import datetime

    settings.TELEGRAM_BOT_TOKEN = "phase3-test-bot-token"

    def _encode_user_payload(payload: dict) -> str:
        return base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()

    data: dict[str, str] = {
        "auth_date": str(int(datetime.now(tz=UTC).timestamp())),
        "user": _encode_user_payload({"id": telegram_id, "first_name": first_name}),
    }
    fields = dict(data)
    check_string = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    digest = hmac.new(
        hmac.new(b"WebAppData", b"phase3-test-bot-token", hashlib.sha256).digest(),
        check_string.encode(),
        hashlib.sha256,
    ).hexdigest()
    data["hash"] = digest
    init_data = "&".join(f"{key}={data[key]}" for key, value in sorted(data.items()))
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 200
    return response.json()


def test_jwt_refresh_rotates_and_blacklists_old_token(client, settings) -> None:
    tokens = _obtain_tokens(
        client, telegram_id=616_161, first_name="Rotate Chef", settings=settings
    )
    refresh = tokens["refresh"]

    refresh_response = client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert refresh_response.status_code == 200, refresh_response.content
    rotated = refresh_response.json()
    assert rotated["access"]
    assert rotated["refresh"]
    assert rotated["refresh"] != refresh

    reuse_response = client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert reuse_response.status_code == 401


def test_jwt_logout_blacklists_refresh_token(client, settings) -> None:
    tokens = _obtain_tokens(
        client, telegram_id=616_162, first_name="Logout Chef", settings=settings
    )
    refresh = tokens["refresh"]

    logout_response = client.post("/api/v1/auth/logout/", {"refresh": refresh}, format="json")
    assert logout_response.status_code == 200, logout_response.content

    reuse_response = client.post("/api/v1/auth/refresh/", {"refresh": refresh}, format="json")
    assert reuse_response.status_code == 401


def test_jwt_me_returns_authenticated_user(client, settings) -> None:
    tokens = _obtain_tokens(client, telegram_id=616_163, first_name="Me Chef", settings=settings)
    access = tokens["access"]

    me_response = client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}")
    assert me_response.status_code == 200, me_response.content
    me_data = me_response.json()
    assert me_data["user"]["username"] == "tg_616163"
    assert me_data["branch_ids"] == []

    unauthenticated_response = client.get("/api/v1/auth/me/")
    assert unauthenticated_response.status_code == 401


def test_jwt_me_rejects_expired_access_token(client) -> None:
    user = User.objects.create_user(
        username="tg_616_164", full_name="Expired Chef", telegram_id=616_164, role="EMPLOYEE"
    )
    token = RefreshToken.for_user(user).access_token
    from datetime import timedelta

    from django.utils import timezone as django_timezone

    token.set_exp(
        from_time=django_timezone.now() - timedelta(minutes=10), lifetime=timedelta(minutes=1)
    )
    me_response = client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {token}")
    assert me_response.status_code == 401
