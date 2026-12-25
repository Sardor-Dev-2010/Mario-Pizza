"""Phone + password authentication for the closed workforce system."""

import secrets
from datetime import timedelta

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import EmploymentStatus, User
from common.exceptions.domain import PermissionDeniedError, ValidationError

TEMP_TTL = timedelta(hours=72)
COMMON_PASSWORDS = {
    "password",
    "1234567890",
    "qwertyuiop",
    "admin12345",
    "mario12345",
    "worktime",
    "parol12345",
    "123456789",
    "qwerty12345",
    "password123",
}


def normalize_phone(raw: str) -> str:
    import re

    digits = re.sub(r"[^0-9]", "", raw or "")
    if digits.startswith("998") and len(digits) == 12:
        digits = digits[3:]
    if len(digits) == 9:
        return "+998" + digits
    raise ValidationError("Telefon raqami noto‘g‘ri formatda.")


def generate_temporary_password() -> str:
    """Cryptographically secure, returned to the creator exactly once."""
    return secrets.token_urlsafe(18)


def validate_new_password(value: str, confirm: str) -> None:
    if value != confirm:
        raise ValidationError("Parollar mos kelmadi.")
    if len(value) < 10:
        raise ValidationError("Parol kamida 10 belgidan iborat bo‘lishi kerak.")
    if value.lower() in COMMON_PASSWORDS:
        raise ValidationError("Juda oddiy parol. Boshqa parol tanlang.")
    try:
        validate_password(value)
    except DjangoValidationError as exc:
        raise ValidationError(" ".join(exc.messages)) from exc


@transaction.atomic
def assign_temporary_password(*, user: User) -> str:
    raw = generate_temporary_password()
    user.set_password(raw)
    user.must_change_password = True
    user.temporary_password_expires_at = timezone.now() + TEMP_TTL
    user.password_version = (user.password_version or 0) + 1
    user.save(
        update_fields=[
            "password",
            "must_change_password",
            "temporary_password_expires_at",
            "password_version",
        ]
    )
    return raw


def authenticate_password(phone_number: str, password: str) -> User:
    phone = normalize_phone(phone_number)
    user = User.objects.filter(phone=phone).select_related("employee_profile").first()
    if user is None:
        # Generic message; do not reveal enrollment.
        raise PermissionDeniedError("Telefon yoki parol noto‘g‘ri.")
    if not user.is_active or not user.check_password(password):
        raise PermissionDeniedError("Telefon yoki parol noto‘g‘ri.")
    profile = getattr(user, "employee_profile", None)
    if profile and profile.employment_status != EmploymentStatus.ACTIVE:
        raise PermissionDeniedError("Hisob faol emas.")
    if user.must_change_password:
        expiry = user.temporary_password_expires_at
        if expiry is None or expiry <= timezone.now():
            raise PermissionDeniedError("Vaqtinchalik parol muddati tugagan.")
    return user


@transaction.atomic
def complete_first_login(*, user: User, new_password: str, confirm_password: str) -> User:
    if not user.must_change_password:
        raise PermissionDeniedError("Faqat birinchi kirishda parol o‘rnatish mumkin.")
    validate_new_password(new_password, confirm_password)
    user.set_password(new_password)
    user.must_change_password = False
    user.temporary_password_expires_at = None
    user.password_version = (user.password_version or 0) + 1
    user.save(
        update_fields=[
            "password",
            "must_change_password",
            "temporary_password_expires_at",
            "password_version",
        ]
    )
    return user


@transaction.atomic
def change_password(
    *, user: User, current_password: str, new_password: str, confirm_password: str
) -> User:
    """Self-service password change for an authenticated user."""
    if not user.check_password(current_password):
        raise ValidationError("Joriy parol noto‘g‘ri.")
    if new_password == current_password:
        raise ValidationError("Yangi parol joriy paroldan farq qilishi kerak.")
    validate_new_password(new_password, confirm_password)
    user.set_password(new_password)
    user.must_change_password = False
    user.temporary_password_expires_at = None
    user.password_version = (user.password_version or 0) + 1
    user.save(
        update_fields=[
            "password",
            "must_change_password",
            "temporary_password_expires_at",
            "password_version",
        ]
    )
    return user
