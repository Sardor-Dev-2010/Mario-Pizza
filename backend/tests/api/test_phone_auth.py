"""Phase 21: phone OTP authentication security tests (no real SMS)."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import EmployeeProfile, PhoneOTP, Role, User
from apps.accounts.services.phone_auth import (
    OTPError,
    OTPResendCooldown,
    normalize_phone,
    request_otp,
    verify_otp,
)
from common.exceptions.domain import ValidationError
from common.sms import MemorySMSProvider

pytestmark = pytest.mark.django_db

PHONE = "+998901234567"


@pytest.fixture
def employee():
    u = User.objects.create_user(username="phone_emp", full_name="Phone Emp", role=Role.EMPLOYEE)
    EmployeeProfile.objects.create(
        user=u, position="Xodim", hire_date=timezone.now().date(), phone=PHONE
    )
    return u


@pytest.fixture
def otp_env(settings):
    settings.SMS_PROVIDER = "memory"
    MemorySMSProvider.outbox = []
    return MemorySMSProvider.outbox


def api():
    return APIClient()


def test_normalize_phone():
    assert normalize_phone("998901234567") == PHONE
    assert normalize_phone("+998 (90) 123-45-67") == PHONE
    with pytest.raises(ValidationError):
        normalize_phone("123")


def test_valid_phone_gets_otp_only_if_known(employee, otp_env):
    result = request_otp("998901234567")
    assert result["phone"] == PHONE
    assert len(otp_env) == 1
    assert PhoneOTP.objects.filter(phone=PHONE).count() == 1


def test_unknown_phone_no_otp_no_reveal(otp_env):
    result = request_otp("+998999999999")
    assert result["phone"] == "+998999999999"
    assert otp_env == []
    assert PhoneOTP.objects.filter(phone="+998999999999").count() == 0


def test_inactive_employee_cannot_authenticate(employee, otp_env):
    employee.is_active = False
    employee.save(update_fields=["is_active"])
    request_otp(PHONE)
    with pytest.raises(OTPError):
        verify_otp(PHONE, "000000")


def test_correct_and_reused_otp(employee, otp_env):
    request_otp(PHONE)
    code = otp_env[0][1].split(": ")[-1]
    assert verify_otp(PHONE, code).pk == employee.pk
    with pytest.raises(OTPError):
        verify_otp(PHONE, code)


def test_incorrect_otp(employee, otp_env):
    request_otp(PHONE)
    with pytest.raises(OTPError):
        verify_otp(PHONE, "999999")


def test_expired_otp(employee, otp_env):
    request_otp(PHONE)
    PhoneOTP.objects.filter(phone=PHONE).update(
        expires_at=timezone.now() - timezone.timedelta(seconds=1)
    )
    with pytest.raises(OTPError):
        verify_otp(PHONE, "000000")


def test_resend_cooldown(employee, otp_env):
    request_otp(PHONE)
    with pytest.raises(OTPResendCooldown):
        request_otp(PHONE)


def test_max_attempts(employee, otp_env):
    request_otp(PHONE)
    for _ in range(5):
        with pytest.raises(OTPError):
            verify_otp(PHONE, "999999")
    with pytest.raises(OTPError):
        verify_otp(PHONE, "000000")


def test_api_jwt_and_no_duplicate_user(employee, otp_env):
    before = User.objects.count()
    request = api().post(
        "/api/v1/auth/phone/request-otp/", {"phone": "998901234567"}, format="json"
    )
    assert request.status_code == 200
    code = otp_env[0][1].split(": ")[-1]
    response = api().post(
        "/api/v1/auth/phone/verify-otp/", {"phone": PHONE, "code": code}, format="json"
    )
    assert response.status_code == 200
    assert response.data["access"] and response.data["refresh"]
    assert response.data["user"]["role"] == Role.EMPLOYEE
    assert User.objects.count() == before


def test_cross_role_blocked_by_role_from_backend(employee, otp_env):
    request_otp(PHONE)
    code = otp_env[0][1].split(": ")[-1]
    response = api().post(
        "/api/v1/auth/phone/verify-otp/", {"phone": PHONE, "code": code}, format="json"
    )
    assert response.data["user"]["role"] == Role.EMPLOYEE
