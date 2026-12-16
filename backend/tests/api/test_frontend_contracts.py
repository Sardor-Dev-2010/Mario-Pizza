"""Phase 4 frontend-integration API contract tests."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
)
from apps.branches.models import Branch
from apps.notifications.models import Notification
from apps.productivity.models import ProductivityMetric
from apps.scheduling.models import MonthlySchedule, MonthlyScheduleStatus, Shift, ShiftStatus

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="API Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(username="api_emp", full_name="API Employee", role="EMPLOYEE")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="api_mgr", full_name="API Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def client(employee) -> APIClient:
    api = APIClient()
    api.force_authenticate(user=employee)
    return api


def test_me_returns_user_and_branch_ids(client, branch) -> None:
    response = client.get("/api/v1/auth/me/")
    assert response.status_code == 200
    assert response.data["user"]["username"] == "api_emp"
    assert str(branch.id) in [str(value) for value in response.data["branch_ids"]]


def test_employee_list_is_scope_limited(client) -> None:
    response = client.get("/api/v1/auth/employees/")
    assert response.status_code == 200
    rows = response.data["results"] if isinstance(response.data, dict) else response.data
    assert [row["id"] for row in rows] == [str(client.handler._force_user.pk)]


def test_branch_list_returns_member_branch(client, branch) -> None:
    response = client.get("/api/v1/branches/")
    assert response.status_code == 200
    rows = response.data["results"] if isinstance(response.data, dict) else response.data
    assert [row["id"] for row in rows] == [str(branch.id)]


def test_branch_detail_hides_unauthorized_branch(client, branch) -> None:
    other = Branch.objects.create(name="Other Branch", timezone="Asia/Tashkent")
    assert client.get(f"/api/v1/branches/{other.id}/").status_code == 404
    assert client.get(f"/api/v1/branches/{branch.id}/").status_code == 200


def test_attendance_summary_is_single_request_payload(client) -> None:
    response = client.get("/api/v1/attendance/summary/")
    assert response.status_code == 200
    for key in (
        "status",
        "worked_minutes",
        "late_minutes",
        "unread_notifications",
        "upcoming_shifts",
        "recent_attendance",
    ):
        assert key in response.data


def test_attendance_records_are_own_scoped(client, branch, employee) -> None:
    AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="api-record-1",
    )
    response = client.get("/api/v1/attendance/records/")
    assert response.status_code == 200
    rows = response.data["results"] if isinstance(response.data, dict) else response.data
    assert len(rows) == 1


def test_shift_list_is_own_scoped(client, branch, employee) -> None:
    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month="2026-12-01",
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=employee,
        published_at=__import__("django.utils", fromlist=["timezone"]).timezone.now(),
    )
    from django.utils import timezone

    Shift.objects.create(
        schedule=schedule,
        employee=employee,
        start=timezone.now(),
        end=timezone.now() + timezone.timedelta(hours=8),
        status=ShiftStatus.SCHEDULED,
    )
    response = client.get("/api/v1/shifts/")
    assert response.status_code == 200
    rows = response.data["results"] if isinstance(response.data, dict) else response.data
    assert len(rows) == 1


def test_pending_events_require_manager(client, branch, employee, manager) -> None:
    assert client.get("/api/v1/attendance/events/pending/").status_code == 403
    manager_api = APIClient()
    manager_api.force_authenticate(user=manager)
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="api-record-2",
    )
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=__import__("django.utils", fromlist=["timezone"]).timezone.now(),
        idempotency_key="api-event-2",
    )
    response = manager_api.get("/api/v1/attendance/events/pending/")
    assert response.status_code == 200
    assert any(row["employee_name"] == "API Employee" for row in response.data)


def test_team_absence_starts_at_shift_end(client, employee, branch, manager, monkeypatch):
    from datetime import UTC, datetime, timedelta

    start = datetime(2026, 12, 4, 21, tzinfo=UTC)
    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month="2026-12-01",
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=start,
    )
    end = start + timedelta(hours=8)
    Shift.objects.create(schedule=schedule, employee=employee, start=start, end=end)
    client.force_authenticate(manager)
    url = "/api/v1/reports/attendance/?date_from=2026-12-05&date_to=2026-12-05&view=team"
    monkeypatch.setattr("django.utils.timezone.now", lambda: end - timedelta(seconds=1))
    assert client.get(url).data["rows"][0]["expected"] == 1
    monkeypatch.setattr("django.utils.timezone.now", lambda: end)
    assert client.get(url).data["rows"][0]["missing"] == 1


def test_coverage_uses_local_day_and_counts_one_matching_shift(client, employee, branch):
    from datetime import UTC, datetime, timedelta

    start = datetime(2026, 12, 4, 21, tzinfo=UTC)
    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month="2026-12-01",
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=employee,
        published_at=start,
    )
    for hour in (0, 6, 12):
        Shift.objects.create(
            schedule=schedule,
            employee=employee,
            start=start + timedelta(hours=hour),
            end=start + timedelta(hours=hour + 3),
            status=ShiftStatus.CANCELLED if hour == 12 else ShiftStatus.SCHEDULED,
        )
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.OPEN,
        idempotency_key="coverage",
    )
    url = "/api/v1/reports/shift-coverage/?date_from=2026-12-05&date_to=2026-12-05"
    assert client.get(url).data["rows"] == [{"date": "2026-12-05", "scheduled": 2, "checked_in": 1}]
    record.branch = Branch.objects.create(name="Other branch")
    record.save()
    assert client.get(url).data["rows"][0]["checked_in"] == 0


def test_report_counts_open_sessions_separately(client, employee, branch):
    AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date="2026-12-05",
        status=AttendanceRecordStatus.OPEN,
        idempotency_key="report-open",
    )
    response = client.get("/api/v1/reports/attendance/?date_from=2026-12-05&date_to=2026-12-05")
    row = response.data["rows"][0]
    assert row["open"] == 1
    assert row["present"] == row["absent"] == row["pending"] == 0


@pytest.mark.parametrize(
    "params",
    [
        {"branch_id": "invalid"},
        {"date_from": "2026-02-30"},
        {"date_from": "2026-12-06", "date_to": "2026-12-05"},
    ],
)
def test_report_rejects_invalid_filters(client, params):
    assert client.get("/api/v1/reports/attendance/", params).status_code == 400


def test_report_endpoints_are_read_only(client) -> None:
    for path in (
        "/api/v1/reports/attendance/",
        "/api/v1/reports/lateness/",
        "/api/v1/reports/worked-time/",
        "/api/v1/reports/shift-coverage/",
        "/api/v1/reports/productivity/",
    ):
        assert client.get(path).status_code == 200
        assert client.post(path, {}).status_code == 405


def test_notification_endpoints(client, branch, employee) -> None:
    Notification.objects.create(
        recipient=employee, branch=branch, type="SYSTEM", title="Test", body="Body"
    )
    assert client.get("/api/v1/notifications/").status_code == 200
    assert client.get("/api/v1/notifications/unread-count/").data["unread"] == 1
    notification = Notification.objects.get(recipient=employee)
    assert client.post(f"/api/v1/notifications/{notification.id}/read/").status_code == 200
    assert client.post("/api/v1/notifications/read-all/").data["unread"] == 0


def test_notification_preference_update(client) -> None:
    response = client.put("/api/v1/notifications/preferences/PUSH/", {"is_enabled": False})
    assert response.status_code == 200
    assert response.data["is_enabled"] is False


def test_productivity_metrics_endpoint(client, branch) -> None:
    ProductivityMetric.objects.create(
        branch=branch, code="SCORE", name="Score", metric_type="PRODUCTIVITY_SCORE"
    )
    response = client.get("/api/v1/productivity/metrics/")
    assert response.status_code == 200
    assert any(row["code"] == "SCORE" for row in response.data)
