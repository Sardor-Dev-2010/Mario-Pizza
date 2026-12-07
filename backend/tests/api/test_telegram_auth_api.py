"""Stage 1: Telegram authentication API endpoint tests."""

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime

import pytest
from rest_framework.test import APIClient

BOT_TOKEN = "phase3-test-bot-token"


def _encode_user_payload(payload: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()


def _build_init_data(
    *, user_payload: dict, auth_date: int | None = None, bot_token: str = BOT_TOKEN
) -> str:
    data: dict[str, str] = {
        "auth_date": str(auth_date or int(datetime.now(tz=UTC).timestamp())),
        "user": _encode_user_payload(user_payload),
    }
    fields = {key: value for key, value in data.items() if key != "hash"}
    check_string = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    digest = hmac.new(
        hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest(),
        check_string.encode(),
        hashlib.sha256,
    ).hexdigest()
    data["hash"] = digest
    return "&".join(f"{key}={data[key]}" for key, value in sorted(data.items()))


@pytest.fixture
def client() -> APIClient:
    return APIClient()


@pytest.mark.django_db
def test_telegram_auth_valid_returns_tokens(client, settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = "phase3-test-bot-token"
    init_data = _build_init_data(
        user_payload={"id": 424_242, "first_name": "Api Chef", "username": "apic"}
    )
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 200, response.content
    data = response.json()
    assert data["access"]
    assert data["refresh"]
    assert data["user"]["username"] == "tg_424242"
    assert data["user"]["full_name"] == "Api Chef"
    assert data["branch_ids"] == []


@pytest.mark.django_db
def test_telegram_auth_rejects_invalid_signature(client, settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = "phase3-test-bot-token"
    init_data = _build_init_data(
        user_payload={"id": 424_243, "first_name": "Bad Chef"}, bot_token="wrong-bot-token"
    )
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 401
    assert "signature" in str(response.data).lower()


@pytest.mark.django_db
def test_telegram_auth_rejects_missing_init_data(client) -> None:
    response = client.post("/api/v1/auth/telegram/", {}, format="json")
    assert response.status_code == 400


@pytest.mark.django_db
def test_telegram_auth_rejects_missing_bot_token_configuration(client, settings) -> None:
    settings.TELEGRAM_BOT_TOKEN = ""
    init_data = _build_init_data(user_payload={"id": 424_244, "first_name": "No Token Chef"})
    response = client.post("/api/v1/auth/telegram/", {"init_data": init_data}, format="json")
    assert response.status_code == 401
