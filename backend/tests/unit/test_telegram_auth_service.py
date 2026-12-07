"""Stage 1: Telegram WebApp initData verification and identity resolution."""

import base64
import hashlib
import hmac
import json
import time
import urllib.parse
from datetime import UTC, datetime

import pytest

from apps.accounts.models import User
from apps.accounts.services.telegram_auth import (
    TelegramAuthError,
    TelegramAuthExpiredError,
    TelegramAuthPayloadError,
    TelegramSignatureError,
    resolve_telegram_user,
    verify_telegram_init_data,
)
from common.exceptions.domain import UserInactiveError

BOT_TOKEN = "phase3-test-bot-token"
MAX_AGE_SECONDS = 300


def _encode_user_payload(payload: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()


def _build_init_data(
    *,
    user_payload: dict,
    auth_date: int | None = None,
    bot_token: str = BOT_TOKEN,
    extra: dict[str, str] | None = None,
) -> str:
    data: dict[str, str] = {
        "auth_date": str(auth_date or int(datetime.now(tz=UTC).timestamp())),
        "user": _encode_user_payload(user_payload),
    }
    if extra:
        data.update(extra)
    fields = {key: value for key, value in data.items() if key != "hash"}
    check_string = "\n".join(f"{key}={fields[key]}" for key in sorted(fields))
    digest = hmac.new(
        hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest(),
        check_string.encode(),
        hashlib.sha256,
    ).hexdigest()
    data["hash"] = digest
    return "&".join(f"{key}={data[key]}" for key, value in sorted(data.items()))


@pytest.mark.django_db
def test_verify_telegram_init_data_accepts_valid_signature() -> None:
    user_payload = {
        "id": 987_654_321,
        "first_name": "Mario",
        "last_name": "Pizza",
        "username": "mario",
        "language_code": "en",
    }
    init_data = _build_init_data(user_payload=user_payload)
    payload = verify_telegram_init_data(
        init_data, bot_token=BOT_TOKEN, max_age_seconds=MAX_AGE_SECONDS
    )
    assert payload["telegram_id"] == 987_654_321
    assert payload["full_name"] == "Mario"
    assert payload["telegram_username"] == "mario"
    assert payload["auth_date"] > 0


@pytest.mark.django_db
def test_verify_telegram_init_data_rejects_bad_signature() -> None:
    init_data = _build_init_data(user_payload={"id": 111, "first_name": "A"})
    with pytest.raises(TelegramSignatureError):
        verify_telegram_init_data(
            init_data, bot_token="wrong-bot-token", max_age_seconds=MAX_AGE_SECONDS
        )


@pytest.mark.django_db
def test_verify_telegram_init_data_rejects_expired_auth_date() -> None:
    init_data = _build_init_data(
        user_payload={"id": 112, "first_name": "A"},
        auth_date=int(datetime.now(tz=UTC).timestamp()) - 4_000,
    )
    with pytest.raises(TelegramAuthExpiredError):
        verify_telegram_init_data(init_data, bot_token=BOT_TOKEN, max_age_seconds=MAX_AGE_SECONDS)


@pytest.mark.django_db
def test_verify_telegram_init_data_requires_user_field() -> None:
    auth_timestamp = int(datetime.now(tz=UTC).timestamp())
    check_string = f"auth_date={auth_timestamp}"
    digest = hmac.new(
        hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest(),
        check_string.encode(),
        hashlib.sha256,
    ).hexdigest()
    init_data = f"auth_date={auth_timestamp}&hash={digest}"
    with pytest.raises(TelegramAuthPayloadError):
        verify_telegram_init_data(init_data, bot_token=BOT_TOKEN, max_age_seconds=MAX_AGE_SECONDS)


@pytest.mark.django_db
def test_verify_telegram_init_data_requires_bot_token() -> None:
    init_data = _build_init_data(user_payload={"id": 113, "first_name": "A"})
    with pytest.raises(TelegramAuthError):
        verify_telegram_init_data(init_data, bot_token="", max_age_seconds=MAX_AGE_SECONDS)


@pytest.mark.django_db
def test_resolve_telegram_user_creates_deterministic_account() -> None:
    user = resolve_telegram_user(telegram_id=555, full_name="New Chef", telegram_username="newchef")
    assert user.username == "tg_555"
    assert user.telegram_id == 555
    again = resolve_telegram_user(
        telegram_id=555, full_name="New Chef", telegram_username="newchef"
    )
    assert again.pk == user.pk
    assert User.objects.filter(telegram_id=555).count() == 1


@pytest.mark.django_db
def test_resolve_telegram_user_rejects_inactive_account() -> None:
    user = User.objects.create_user(
        username="tg_556", full_name="Old Chef", telegram_id=556, role="EMPLOYEE"
    )
    user.is_active = False
    user.save()
    with pytest.raises(UserInactiveError):
        resolve_telegram_user(telegram_id=556, full_name="Old Chef")


def test_real_telegram_plain_json_user() -> None:
    """Real Telegram sends `user` as URL-encoded JSON, not base64."""
    from apps.accounts.services.telegram_auth import verify_telegram_init_data

    user = json.dumps({"id": 12345, "first_name": "Ali"}, separators=(",", ":"))
    data = {"query_id": "AAE", "user": user, "auth_date": str(int(time.time()))}
    check_string = "\n".join(f"{k}={data[k]}" for k in sorted(data))
    secret_key = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    data["hash"] = hmac.new(secret_key, check_string.encode(), hashlib.sha256).hexdigest()
    payload = urllib.parse.urlencode(data)
    result = verify_telegram_init_data(payload, bot_token=BOT_TOKEN, max_age_seconds=300)
    assert result["telegram_id"] == 12345
    assert result["full_name"] == "Ali"
