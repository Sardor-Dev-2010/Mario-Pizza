"""XLSX finance export and Telegram enqueue endpoints."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def owner() -> User:
    return User.objects.create_user(
        username="finance_export_owner", full_name="Export Owner", role=Role.OWNER
    )


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="finance_export_emp", full_name="Export Employee", role=Role.EMPLOYEE
    )


def test_employee_cannot_download_finance_xlsx(api_client, employee):
    api_client.force_authenticate(employee)
    assert api_client.get("/api/v1/analytics/finance/xlsx/").status_code == 403


def test_owner_downloads_real_xlsx(api_client, owner):
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/analytics/finance/xlsx/")
    assert response.status_code == 200
    assert response["Content-Type"] == (
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )
    assert 'filename="moliya-hisoboti.xlsx"' in response["Content-Disposition"]
    assert response.content[:2] == b"PK"


def test_xlsx_contains_real_advance_row(api_client, owner, employee):
    from io import BytesIO

    from django.utils import timezone
    from openpyxl import load_workbook

    from apps.advances.models import Advance
    from apps.branches.models import Branch
    from apps.compensation.models import CompensationAdjustment

    branch = Branch.objects.create(name="Export Test Branch")
    CompensationAdjustment.objects.create(
        employee=employee,
        branch=branch,
        adjustment_type="DEDUCTION",
        amount="1500000",
        currency="UZS",
        reason="Avans",
        reason_code="ADVANCE",
        effective_date=timezone.localdate(),
        created_by=owner,
    )
    Advance.objects.create(
        employee=employee,
        branch=branch,
        amount="1500000",
        currency="UZS",
        advance_date=timezone.localdate(),
        description="Test avansi",
        status="APPROVED",
        created_by=owner,
    )
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/analytics/finance/xlsx/")
    workbook = load_workbook(BytesIO(response.content), read_only=True)
    rows = [list(row) for row in workbook.active.iter_rows(values_only=True)]
    assert rows[0][0] == "Hisobot turi"
    assert {row[0] for row in rows[1:] if "1500000" in str(row[3])} == {"Avans", "Avans ushlanmasi"}


@pytest.mark.parametrize(
    "params", [{"date_from": "2026-02-30"}, {"date_from": "2026-11-05", "date_to": "2026-10-01"}]
)
def test_invalid_finance_period_is_rejected_before_export_or_delivery(
    api_client, owner, params, monkeypatch
):
    owner.telegram_id = 12345
    api_client.force_authenticate(owner)
    monkeypatch.setattr(
        "apps.analytics.tasks.send_finance_report_to_telegram.delay",
        lambda *args: pytest.fail("queued invalid report"),
    )
    assert api_client.get("/api/v1/analytics/finance/xlsx/", params).status_code == 400
    assert (
        api_client.post(
            "/api/v1/analytics/finance/send-telegram/", params, format="json"
        ).status_code
        == 400
    )


def test_send_report_requires_telegram_chat(api_client, owner):
    api_client.force_authenticate(owner)
    response = api_client.post("/api/v1/analytics/finance/send-telegram/", {}, format="json")
    assert response.status_code == 400


def test_send_report_enqueues_task(api_client, owner, monkeypatch):
    owner.telegram_id = 123456789
    owner.save(update_fields=["telegram_id"])
    called = {}

    def fake_delay(user_id, date_from=None, date_to=None):
        called.update(user_id=user_id, date_from=date_from, date_to=date_to)

    monkeypatch.setattr("apps.analytics.tasks.send_finance_report_to_telegram.delay", fake_delay)
    api_client.force_authenticate(owner)
    response = api_client.post(
        "/api/v1/analytics/finance/send-telegram/",
        {"date_from": "2026-12-01", "date_to": "2026-12-11"},
        format="json",
    )
    assert response.status_code == 202
    assert called["user_id"] == str(owner.pk)
    assert called["date_from"] == "2026-12-01"
