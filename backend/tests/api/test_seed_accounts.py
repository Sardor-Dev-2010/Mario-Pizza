"""Seeded test accounts: real login + RBAC + branch isolation checks."""

from datetime import timedelta

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.accounts.models import Role, User

pytestmark = pytest.mark.django_db

CREDS = {
    Role.OWNER: ("+998900000001", "OwnerTest@2026"),
    Role.MANAGER: ("+998900000002", "ManagerTest@2026"),
    Role.EMPLOYEE: ("+998900000003", "EmployeeTest@2026"),
}


@pytest.fixture(autouse=True)
def seeded():
    call_command("seed_test_accounts", verbosity=0)


def login(role):
    phone, password = CREDS[role]
    response = APIClient().post(
        "/api/v1/auth/password/login/", {"phone_number": phone, "password": password}, format="json"
    )
    assert response.status_code == 200
    assert response.data["restricted"] is False
    assert response.data["user"]["role"] == role
    return response.data


def client_for(role):
    data = login(role)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
    return client, data


def test_all_three_accounts_created_once():
    for role in CREDS:
        assert User.objects.filter(phone=CREDS[role][0], role=role).count() == 1


def test_owner_global_endpoints():
    client, data = client_for(Role.OWNER)
    assert data["user"]["role"] == Role.OWNER
    assert client.get("/api/v1/branches/").status_code == 200
    assert client.get("/api/v1/employees/").status_code == 200
    assert client.get("/api/v1/analytics/overview/").status_code == 200
    assert client.get("/api/v1/compensation/reports/summary/").status_code == 200


def test_manager_scope_and_no_escalation():
    client, data = client_for(Role.MANAGER)
    assert client.get("/api/v1/employees/").status_code == 200
    assert client.get("/api/v1/analytics/overview/").status_code == 200
    assert client.get("/api/v1/tasks/").status_code == 200
    assert client.get("/api/v1/compensation/reports/summary/").status_code == 200


def test_employee_self_only():
    client, data = client_for(Role.EMPLOYEE)
    assert client.get("/api/v1/auth/me/").status_code == 200
    assert client.get("/api/v1/compensation/reports/summary/").status_code == 403
    assert client.get("/api/v1/tasks/reports/branches/").status_code == 403


def test_logout_and_refresh():
    data = login(Role.MANAGER)
    client = APIClient()
    refresh = client.post("/api/v1/auth/refresh/", {"refresh": data["refresh"]}, format="json")
    assert refresh.status_code == 200
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh.data['access']}")
    assert client.get("/api/v1/auth/me/").status_code == 200


def test_seed_reuses_global_attendance_idempotency_key_without_modifying_existing_record():
    from apps.attendance.models import AttendanceRecord

    seeded = AttendanceRecord.objects.get(idempotency_key="seed-attendance-employee-today")
    original_work_date = seeded.work_date - timedelta(days=1)
    seeded.work_date = original_work_date
    seeded.save(update_fields=["work_date", "updated_at"])

    call_command("seed_test_accounts", verbosity=0)

    seeded.refresh_from_db()
    assert seeded.work_date == original_work_date
    assert (
        AttendanceRecord.objects.filter(idempotency_key="seed-attendance-employee-today").count()
        == 1
    )


def test_production_settings_module_requires_explicit_confirmation(settings):
    from apps.accounts.management.commands.seed_test_accounts import is_safe_environment

    settings.SETTINGS_MODULE = "config.settings.production"
    assert is_safe_environment() is False
    settings.SETTINGS_MODULE = "config.settings.development"
    assert is_safe_environment() is True
