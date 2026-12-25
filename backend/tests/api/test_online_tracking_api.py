"""Online tracking read endpoint: manager scope, real events, employee denial."""

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
    GPSStatus,
)
from apps.branches.models import Branch
from common.utils.dates import branch_local_date

pytestmark = pytest.mark.django_db


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Online Branch")


@pytest.fixture
def employee(branch) -> User:
    return User.objects.create_user(
        username="online_emp", full_name="Online Employee", role=Role.EMPLOYEE
    )


@pytest.fixture
def owner() -> User:
    return User.objects.create_user(
        username="online_owner", full_name="Online Owner", role=Role.OWNER
    )


def _record(employee, branch, key):
    return AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=branch_local_date(branch),
        status=AttendanceRecordStatus.OPEN,
        idempotency_key=key,
    )


def test_employee_cannot_view_online_tracking(api_client, employee):
    api_client.force_authenticate(employee)
    assert api_client.get("/api/v1/attendance/online/").status_code == 403


def test_online_tracking_uses_latest_real_event(api_client, owner, employee, branch):
    record = _record(employee, branch, "online-record")
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.APPROVED,
        occurred_at=timezone.now() - timezone.timedelta(hours=2),
        gps_status=GPSStatus.VERIFIED_INSIDE,
        idempotency_key="online-event-old",
    )
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        gps_status=GPSStatus.LOCATION_REVIEW_REQUIRED,
        idempotency_key="online-event-new",
    )
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/attendance/online/")
    assert response.status_code == 200
    data = response.json()
    assert len(data["rows"]) == 1
    row = data["rows"][0]
    assert row["full_name"] == employee.full_name
    assert row["open_session"] is True
    assert row["latest_event"]["event_type"] == "CHECK_OUT"
    assert row["latest_event"]["gps_status"] == "LOCATION_REVIEW_REQUIRED"
    # Coordinates are present as nulls because this test event has no GPS point;
    # only authenticated manager+ callers receive this endpoint at all.
    assert "latitude" in row["latest_event"] and "longitude" in row["latest_event"]
    assert row["latest_event"]["latitude"] is None


def test_online_tracking_hides_other_days(api_client, owner, employee, branch):
    record = _record(employee, branch, "online-record-old-day")
    AttendanceRecord.objects.filter(pk=record.pk).update(
        work_date=branch_local_date(branch) - timezone.timedelta(days=1)
    )
    api_client.force_authenticate(owner)
    response = api_client.get("/api/v1/attendance/online/")
    assert response.status_code == 200
    assert response.json()["rows"] == []


def test_scheduled_employee_without_record_appears(api_client, owner, employee, branch):
    """A scheduled shift today shows up even before any attendance record exists."""
    from datetime import date

    from apps.scheduling.models import MonthlySchedule, Shift, ShiftStatus

    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month=date(timezone.now().year, timezone.now().month, 1),
        created_by=owner,
    )
    Shift.objects.create(
        schedule=schedule,
        employee=employee,
        start=timezone.now().replace(hour=9, minute=0, second=0, microsecond=0),
        end=timezone.now().replace(hour=18, minute=0, second=0, microsecond=0),
        status=ShiftStatus.SCHEDULED,
    )
    api_client.force_authenticate(owner)

    response = api_client.get("/api/v1/attendance/online/")

    assert response.status_code == 200
    row = next(r for r in response.data["rows"] if r["employee_id"] == str(employee.pk))
    assert row["session_status"] == "NO_RECORD"
    assert row["latest_event"] is None
