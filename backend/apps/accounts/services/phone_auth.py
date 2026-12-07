"""Phone + OTP authentication for existing active employee accounts."""

import hashlib
import hmac
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import PhoneOTP, User
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.sms import SMSNotConfigured, get_sms_provider

OTP_TTL = timedelta(minutes=5)
RESEND_COOLDOWN = timedelta(seconds=60)
MAX_ATTEMPTS = 5
PHONE_RE = re.compile(r"^\+998\d{9}$")


class OTPError(ValidationError):
    pass


class OTPResendCooldown(OTPError):
    pass


class OTPRateLimited(OTPError):
    pass


def normalize_phone(raw: str) -> str:
    """Normalize an Uzbekistan number to E.164 (`+998XXXXXXXXX`)."""
    digits = re.sub(r"[^0-9]", "", raw or "")
    if digits.startswith("998") and len(digits) == 12:
        digits = digits[3:]
    if len(digits) == 9:
        return "+998" + digits
    raise ValidationError("Telefon raqami noto‘g‘ri formatda.")


def _lookup_user(phone: str) -> User | None:
    return (
        User.objects.filter(employee_profile__phone=phone, is_active=True)
        .select_related("employee_profile")
        .first()
    )


def _code_hash(phone: str, code: str) -> str:
    key = settings.SECRET_KEY.encode("utf-8")
    return hmac.new(key, f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


@transaction.atomic
def request_otp(phone: str) -> dict:
    """Issue a hashed OTP. Response is identical for known and unknown numbers."""
    normalized = normalize_phone(phone)
    # Resolve provider before lookup so an unconfigured provider never leaks enrollment.
    provider = get_sms_provider()
    from common.sms import UnconfiguredSMSProvider

    if isinstance(provider, UnconfiguredSMSProvider):
        raise SMSNotConfigured("SMS provider is not configured.")
    # Do not reveal enrollment: always report success.
    user = _lookup_user(normalized)
    now = timezone.now()

    recent = (
        PhoneOTP.objects.filter(phone=normalized, created_at__gte=now - RESEND_COOLDOWN)
        .order_by("-created_at")
        .first()
    )
    if recent is not None:
        raise OTPResendCooldown("Kod yuborish uchun biroz kuting.")

    if user is None:
        # No account: no OTP record is created, but the caller gets the same response.
        return {"phone": normalized, "expires_in": int(OTP_TTL.total_seconds())}

    PhoneOTP.objects.filter(phone=normalized, consumed_at__isnull=True).update(
        consumed_at=now
    )
    code = f"{secrets.randbelow(1_000_000):06d}"
    PhoneOTP.objects.create(
        phone=normalized,
        code_hash=_code_hash(normalized, code),
        expires_at=now + OTP_TTL,
    )
    try:
        provider.send(normalized, f"Mario Pizza WorkTime tasdiqlash kodi: {code}")
    except SMSNotConfigured as exc:
        # Roll back the OTP: never leave an undeliverable code active.
        raise SMSNotConfigured(str(exc)) from exc
    return {"phone": normalized, "expires_in": int(OTP_TTL.total_seconds())}


@transaction.atomic
def verify_otp(phone: str, code: str) -> User:
    """Atomically consume a valid OTP and return the existing active user."""
    normalized = normalize_phone(phone)
    if not re.fullmatch(r"\d{6}", code or ""):
        raise OTPError("Noto‘g‘ri tasdiqlash kodi.")

    record = (
        PhoneOTP.objects.select_for_update()
        .filter(phone=normalized, consumed_at__isnull=True)
        .order_by("-created_at")
        .first()
    )
    if record is None or record.expires_at <= timezone.now():
        raise OTPError("Tasdiqlash kodi muddati tugagan yoki topilmadi.")
    if record.attempts >= MAX_ATTEMPTS:
        raise OTPRateLimited("Juda ko‘p urinish. Yangi kod so‘rang.")

    record.attempts += 1
    provided = _code_hash(normalized, code)
    if not hmac.compare_digest(provided, record.code_hash):
        record.save(update_fields=["attempts", "updated_at"])
        raise OTPError("Noto‘g‘ri tasdiqlash kodi.")

    record.consumed_at = timezone.now()
    record.save(update_fields=["consumed_at", "attempts", "updated_at"])

    user = _lookup_user(normalized)
    if user is None:
        raise PermissionDeniedError("Hisob topilmadi yoki faol emas.")
    return user
