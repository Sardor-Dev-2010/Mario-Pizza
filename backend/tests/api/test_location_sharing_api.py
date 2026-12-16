"""Live location sharing: employee toggle, ownership, freshness and online visibility."""

from datetime import UTC, datetime, timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.branches.models import Branch
from common.utils.dates import branch_local_date

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Live Branch")


@pytest.fixture
def employee(branch) -> User:
    return User.objects.create_user(
        username="live_emp", full_name="Live Employee", role=Role.EMPLOYEE
    )


@pytest.fixture
def owner() -> User:
    return User.objects.create_user(username="live_owner", full_name="Live Owner", role=Role.OWNER)


def _record(employee, branch, key, status=AttendanceRecordStatus.OPEN):
    return AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=branch_local_date(branch),
        status=status,
        idempotency_key=key,
    )


def _share(api_client, record, payload):
    return api_client.post(f"/api/v1/attendance/{record.pk}/location/", payload, format="json")


def test_online_uses_branch_day_and_stops_showing_location_on_close(
    api_client, employee, owner, branch, monkeypatch
):
    now = datetime(2026, 12, 4, 21, tzinfo=UTC)
    monkeypatch.setattr(timezone, "now", lambda: now)
    record = _record(employee, branch, "local-night", AttendanceRecordStatus.CLOSED)
    record.last_location_at = now
    record.last_latitude, record.last_longitude = 41, 69
    record.location_sharing = True
    record.save()
    api_client.force_authenticate(owner)
    row = api_client.get("/api/v1/attendance/online/").json()["rows"][0]
    assert row["live_location"] is None
    assert row["location_sharing"] is False


def test_employee_shares_location_and_owner_sees_it(api_client, employee, owner, branch):
    record = _record(employee, branch, "live-record")
    api_client.force_authenticate(employee)
    response = _share(
        api_client,
        record,
        {"sharing": True, "latitude": "41.311081", "longitude": "69.240562", "accuracy_meters": 12},
    )
    assert response.status_code == 200
    assert response.json()["sharing"] is True
    record.refresh_from_db()
    assert record.location_sharing is True
    assert float(record.last_latitude) == pytest.approx(41.311081)

    api_client.force_authenticate(owner)
    rows = api_client.get("/api/v1/attendance/online/").json()["rows"]
    assert len(rows) == 1
    assert rows[0]["location_sharing"] is True
    assert rows[0]["live_location"]["accuracy_meters"] == 12


def test_employee_cannot_share_for_someone_else(api_client, employee, branch):
    other = User.objects.create_user(
        username="live_other", full_name="Other Employee", role=Role.EMPLOYEE
    )
    record = _record(other, branch, "live-other-record")
    api_client.force_authenticate(employee)
    response = _share(api_client, record, {"sharing": True})
    assert response.status_code == 404


def test_sharing_requires_open_session(api_client, employee, branch):
    record = _record(employee, branch, "live-closed", status=AttendanceRecordStatus.CLOSED)
    api_client.force_authenticate(employee)
    response = _share(api_client, record, {"sharing": True})
    assert response.status_code == 400


def test_turning_sharing_off_clears_location(api_client, employee, branch):
    record = _record(employee, branch, "live-off")
    api_client.force_authenticate(employee)
    _share(api_client, record, {"sharing": True, "latitude": "41.3", "longitude": "69.2"})
    response = _share(api_client, record, {"sharing": False})
    assert response.status_code == 200
    record.refresh_from_db()
    assert record.location_sharing is False
    assert record.last_latitude is None
    assert record.last_location_at is None


def test_stale_location_is_hidden_from_online(api_client, employee, owner, branch):
    record = _record(employee, branch, "live-stale")
    api_client.force_authenticate(employee)
    _share(api_client, record, {"sharing": True, "latitude": "41.3", "longitude": "69.2"})
    AttendanceRecord.objects.filter(pk=record.pk).update(
        last_location_at=timezone.now() - timedelta(minutes=20)
    )
    api_client.force_authenticate(owner)
    row = api_client.get("/api/v1/attendance/online/").json()["rows"][0]
    assert row["location_sharing"] is True
    assert row["live_location"] is None


def test_latitude_requires_longitude(api_client, employee, branch):
    record = _record(employee, branch, "live-invalid")
    api_client.force_authenticate(employee)
    response = _share(api_client, record, {"sharing": True, "latitude": "41.3"})
    assert response.status_code == 400
