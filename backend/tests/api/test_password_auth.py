"""Phase 21 (password): closed-system phone+password auth tests."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import (
    BranchMembership,
    BranchRole,
    Role,
    User,
)
from apps.accounts.services.employee import create_employee_with_temporary_password
from apps.accounts.services.password_auth import (
    assign_temporary_password,
    authenticate_password,
    normalize_phone,
    validate_new_password,
)
from apps.branches.models import Branch
from common.exceptions.domain import PermissionDeniedError, ValidationError

pytestmark = pytest.mark.django_db

PHONE = "998901234567"


@pytest.fixture
def branch():
    return Branch.objects.create(name="Pwd-Branch", timezone="Asia/Tashkent")


@pytest.fixture
def manager(branch):
    u = User.objects.create_user(username="pwd_mgr", full_name="Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(user=u, branch=branch, role=BranchRole.MANAGER, is_active=True)
    return u


def test_manager_creates_employee_with_temporary_password(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager,
        username="pwd_emp",
        full_name="Emp",
        phone=PHONE,
        branch_id=branch.pk,
        position="Pizzachi",
    )
    assert employee.role == Role.EMPLOYEE
    assert employee.phone == "+998901234567"
    assert employee.must_change_password is True
    assert employee.temporary_password_expires_at > timezone.now()
    assert raw != employee.password and len(raw) >= 16
    assert employee.check_password(raw)


def test_duplicate_phone_rejected(manager, branch):
    create_employee_with_temporary_password(
        actor=manager, username="pwd_e1", full_name="E1", phone=PHONE, branch_id=branch.pk
    )
    with pytest.raises(ValidationError):
        create_employee_with_temporary_password(
            actor=manager, username="pwd_e2", full_name="E2", phone=PHONE, branch_id=branch.pk
        )


def test_first_login_required_and_dashboard_blocked(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e3", full_name="E3", phone=PHONE, branch_id=branch.pk
    )
    client = APIClient()
    response = client.post(
        "/api/v1/auth/password/login/", {"phone_number": PHONE, "password": raw}, format="json"
    )
    assert response.status_code == 200
    assert response.data["restricted"] is True
    token = response.data["access"]
    blocked = client.get("/api/v1/tasks/", HTTP_AUTHORIZATION=f"Bearer {token}")
    assert blocked.status_code == 401


def test_first_login_change_and_permanent_login(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e4", full_name="E4", phone=PHONE, branch_id=branch.pk
    )
    client = APIClient()
    login = client.post(
        "/api/v1/auth/password/login/", {"phone_number": PHONE, "password": raw}, format="json"
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    change = client.post(
        "/api/v1/auth/password/first-login-change/",
        {"new_password": "StrongPass12345!", "confirm_password": "StrongPass12345!"},
        format="json",
    )
    assert change.status_code == 200
    assert change.data["restricted"] is False
    employee.refresh_from_db()
    assert employee.must_change_password is False
    assert not employee.check_password(raw)
    assert employee.check_password("StrongPass12345!")


def test_wrong_and_weak_password(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e5", full_name="E5", phone=PHONE, branch_id=branch.pk
    )
    with pytest.raises(PermissionDeniedError):
        authenticate_password(PHONE, "wrongpass")
    with pytest.raises(ValidationError):
        validate_new_password("password", "password")
    with pytest.raises(ValidationError):
        validate_new_password("short", "short")


def test_expired_temporary_password(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e6", full_name="E6", phone=PHONE, branch_id=branch.pk
    )
    employee.temporary_password_expires_at = timezone.now() - timezone.timedelta(seconds=1)
    employee.save(update_fields=["temporary_password_expires_at"])
    with pytest.raises(PermissionDeniedError):
        authenticate_password(PHONE, raw)


def test_inactive_employee_denied(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e7", full_name="E7", phone=PHONE, branch_id=branch.pk
    )
    employee.is_active = False
    employee.save(update_fields=["is_active"])
    with pytest.raises(PermissionDeniedError):
        authenticate_password(PHONE, raw)


def test_reset_issues_new_temporary(manager, branch):
    employee, raw = create_employee_with_temporary_password(
        actor=manager, username="pwd_e8", full_name="E8", phone=PHONE, branch_id=branch.pk
    )
    new_raw = assign_temporary_password(user=employee)
    assert new_raw != raw
    employee.refresh_from_db()
    assert employee.must_change_password is True
    assert employee.check_password(new_raw)


def test_telegram_regression_still_present():
    from apps.accounts.services.telegram_auth import TelegramAuthError, verify_telegram_init_data

    with pytest.raises(TelegramAuthError):
        verify_telegram_init_data("hash=bad", bot_token="x", max_age_seconds=300)


def test_normalize_phone():
    assert normalize_phone("998901234567") == "+998901234567"
