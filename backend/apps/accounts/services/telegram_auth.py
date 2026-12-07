"""Telegram WebApp initData verification and Telegram identity resolution."""

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime
from typing import Any
from urllib.parse import parse_qsl

from django.utils import timezone

from apps.accounts.models import User
from common.exceptions.domain import UserInactiveError


class TelegramAuthError(Exception):
    """Base error for Telegram WebApp authentication failures."""


class TelegramSignatureError(TelegramAuthError):
    """Raised when the initData hash does not verify against the bot token."""


class TelegramAuthExpiredError(TelegramAuthError):
    """Raised when Telegram authentication data is older than the allowed window."""


class TelegramAuthPayloadError(TelegramAuthError):
    """Raised when required Telegram identity fields are missing or malformed."""


def _decode_user_payload(raw: str) -> dict[str, Any]:
    """Decode the Telegram ``user`` field.

    Real Telegram sends it as URL-encoded JSON (``parse_qsl`` already unquoted it),
    so JSON is parsed directly. Base64 is kept as a compatibility fallback only.
    """
    try:
        data = json.loads(raw)
    except (ValueError, TypeError):
        try:
            padding = "=" * (-len(raw) % 4)
            decoded = base64.urlsafe_b64decode(raw + padding).decode("utf-8")
            data = json.loads(decoded)
        except (ValueError, TypeError, UnicodeDecodeError) as exc:
            raise TelegramAuthPayloadError("Telegram user payload is malformed.") from exc
    if not isinstance(data, dict):
        raise TelegramAuthPayloadError("Telegram user payload must be a JSON object.")
    return data


def verify_telegram_init_data(
    init_data: str, *, bot_token: str, max_age_seconds: int
) -> dict[str, Any]:
    """Verify a Telegram WebApp ``initData`` value with the official HMAC-SHA256 scheme.

    Official Telegram WebApp scheme: the check string is all fields (except ``hash``),
    sorted by key and joined with ``&`` as ``key=value``. The signing key is derived as
    ``HMAC-SHA256(b"WebAppData", bot_token)`` and the signature is
    ``HMAC-SHA256(secret_key, check_string)``. Never use the raw bot token as the HMAC key.
    Comparison is constant-time and ``auth_date`` must be within ``max_age_seconds``.
    """
    if not bot_token:
        raise TelegramAuthError("Telegram bot token is not configured.")
    if not init_data:
        raise TelegramAuthError("Telegram initData is required.")

    data: dict[str, str] = {}
    for key, value in parse_qsl(init_data, keep_blank_values=True):
        if key in data:
            raise TelegramAuthError("Telegram initData contains duplicate fields.")
        data[key] = value

    provided_hash = data.pop("hash", "")
    if not data or not provided_hash:
        raise TelegramAuthError("Telegram initData is malformed.")

    # Official Telegram: fields sorted alphabetically, joined by LINE FEED (0x0A).
    check_string = "\n".join(f"{key}={data[key]}" for key in sorted(data))
    # Telegram derives a secret key from the bot token (official WebApps validation).
    secret_key = hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()
    expected_hash = hmac.new(secret_key, check_string.encode("utf-8"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_hash, provided_hash.lower()):
        raise TelegramSignatureError("Telegram initData signature mismatch.")

    auth_date_raw = data.get("auth_date")
    if not auth_date_raw:
        raise TelegramAuthPayloadError("Telegram auth_date is required.")
    try:
        auth_timestamp = int(auth_date_raw)
    except (TypeError, ValueError) as exc:
        raise TelegramAuthPayloadError("Telegram auth_date is invalid.") from exc

    auth_age_seconds = (
        timezone.now() - datetime.fromtimestamp(auth_timestamp, tz=UTC)
    ).total_seconds()
    if auth_age_seconds < 0 or auth_age_seconds > max_age_seconds:
        raise TelegramAuthExpiredError("Telegram authentication data is expired.")

    user_raw = data.get("user")
    if not user_raw:
        raise TelegramAuthPayloadError("Telegram user field is required.")
    user_data = _decode_user_payload(user_raw)
    telegram_id = user_data.get("id")
    if not isinstance(telegram_id, int) or telegram_id <= 0:
        raise TelegramAuthPayloadError("Telegram user id is invalid.")

    full_name = str(user_data.get("first_name") or user_data.get("username") or f"tg_{telegram_id}")
    telegram_username = str(user_data.get("username") or "")
    return {
        "telegram_id": telegram_id,
        "full_name": full_name,
        "telegram_username": telegram_username,
        "auth_date": auth_timestamp,
    }


def resolve_telegram_user(
    *,
    telegram_id: int,
    full_name: str,
    telegram_username: str = "",
) -> User:
    """Resolve (or create) the Telegram identity and return the active user."""
    user = User.objects.filter(telegram_id=telegram_id).first()
    if user is None:
        return User.objects.create_telegram_user(
            telegram_id=telegram_id,
            full_name=full_name,
            telegram_username=telegram_username,
        )
    if not user.is_active:
        raise UserInactiveError("Telegram account is deactivated.")
    return user
