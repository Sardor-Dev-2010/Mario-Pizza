"""Proxy check-out must never store the approver's GPS as the employee's location."""

from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import AttendanceEvent, AttendanceEventType, GPSStatus
from apps.attendance.services import (
    approve_event,
    create_attendance_record,
    submit_attendance_event,
)
from apps.branches.models import Branch

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Checkout Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(
        username="co_emp", full_name="Checkout Employee", role="EMPLOYEE"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="co_mgr", full_name="Checkout Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def open_record(employee, branch, manager):
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="co-record",
    )
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="co-in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    record.refresh_from_db()
    return record


def _checkout(client: APIClient, record, key: str):
    return client.post(
        "/api/v1/attendance/check-out/",
        {
            "attendance_id": str(record.pk),
            "latitude": "41.299500",
            "longitude": "69.240100",
            "gps_accuracy_meters": 10,
            "idempotency_key": key,
        },
        format="json",
    )


def test_manager_proxy_checkout_does_not_store_manager_gps(open_record, manager) -> None:
    client = APIClient()
    client.force_authenticate(manager)

    response = _checkout(client, open_record, "proxy-out")

    assert response.status_code == 201, response.data
    event = AttendanceEvent.objects.get(
        record=open_record, event_type=AttendanceEventType.CHECK_OUT
    )
    assert event.latitude is None
    assert event.longitude is None
    assert event.gps_accuracy_meters is None
    assert event.gps_verified is False
    assert event.gps_status == GPSStatus.LOCATION_REVIEW_REQUIRED


def test_employee_checkout_keeps_own_gps(open_record, employee) -> None:
    client = APIClient()
    client.force_authenticate(employee)

    response = _checkout(client, open_record, "own-out")

    assert response.status_code == 201, response.data
    event = AttendanceEvent.objects.get(
        record=open_record, event_type=AttendanceEventType.CHECK_OUT
    )
    assert event.latitude == Decimal("41.299500")
    assert event.longitude == Decimal("69.240100")
    assert event.gps_verified is True
