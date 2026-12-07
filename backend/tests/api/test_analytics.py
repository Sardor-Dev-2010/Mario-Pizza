"""Phase 6 Module 4 — Analytics API, KPI formula and RBAC tests."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.attendance.models import AttendanceEventType
from apps.attendance.services import (
    approve_event,
    create_attendance_record,
    submit_attendance_event,
)
from apps.branches.models import Branch
from apps.compensation.models import PayrollPeriod, PayrollRecord, PayrollStatus
from apps.productivity.models import ProductivityMetric, ProductivityResult
from apps.tasks.services.task_creation import create_task

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Analytics Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other Analytics Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch, other_branch) -> User:
    user = User.objects.create_user(
        username="an_emp", full_name="Analytics Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    BranchMembership.objects.create(
        user=user, branch=other_branch, role=BranchRole.MEMBER, is_active=False
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(
        username="an_mgr", full_name="Analytics Manager", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def verifier(branch) -> User:
    user = User.objects.create_user(
        username="an_ver", full_name="Analytics Verifier", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(
        username="an_admin", full_name="Analytics Admin", password="x"
    )


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def closed_record(employee, branch, manager):
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key=f"an-{employee.pk}",
    )
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now() - timedelta(hours=9),
        idempotency_key=f"an-{record.pk}-in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now() - timedelta(hours=1),
        idempotency_key=f"an-{record.pk}-out",
    )
    approve_event(event=check_out, approver=manager, decision="APPROVED")
    return record


ENDPOINTS = [
    "/api/v1/analytics/overview/",
    "/api/v1/analytics/workforce/",
    "/api/v1/analytics/attendance/",
    "/api/v1/analytics/productivity/",
    "/api/v1/analytics/tasks/",
    "/api/v1/analytics/compensation/",
    "/api/v1/analytics/branches/comparison/",
    "/api/v1/analytics/trends/",
]


def test_endpoints_real_data(employee, manager, admin_user, branch, other_branch) -> None:
    closed_record(employee, branch, manager)
    create_task(
        actor=manager,
        branch=branch,
        title="Analytics task",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    for path in ENDPOINTS:
        response = api(admin_user).get(path)
        assert response.status_code == 200, (path, response.content)


def test_overview_completion_and_approval_rates(
    employee, manager, verifier, admin_user, branch
) -> None:
    closed_record(employee, branch, manager)
    t1 = create_task(
        actor=manager,
        branch=branch,
        title="T1",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    t2 = create_task(
        actor=manager,
        branch=branch,
        title="T2",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    from apps.tasks.services.task_workflow import publish_task, start_task, submit_task, verify_task

    assign_employee = __import__(
        "apps.tasks.services.task_assignment", fromlist=["assign_employee"]
    ).assign_employee
    assign_employee(actor=manager, task=t1, employee=employee)
    assign_employee(actor=manager, task=t2, employee=employee)
    publish_task(actor=manager, task=t1)
    start_task(actor=employee, task=t1)
    submit_task(actor=employee, task=t1)
    verify_task(actor=verifier, task=t1)

    data = api(admin_user).get("/api/v1/analytics/tasks/").data
    assert data["status_rows"]
    assert data["completion_rate"] == 100.0
    assert data["eligible_definition"]

    attendance = api(admin_user).get("/api/v1/analytics/attendance/").data
    assert attendance["approval_rate"] == 100.0
    assert attendance["approved_check_ins"] == 1
    assert attendance["approved_check_outs"] == 1


def test_tasks_excludes_draft_and_cancelled_from_denominator(manager, admin_user, branch) -> None:
    create_task(
        actor=manager,
        branch=branch,
        title="Draft",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    from apps.tasks.services.task_workflow import cancel_task

    t = create_task(
        actor=manager,
        branch=branch,
        title="Cancelled",
        start_at=timezone.now(),
        due_at=timezone.now() + timedelta(days=1),
    )
    cancel_task(actor=manager, task=t)
    data = api(admin_user).get("/api/v1/analytics/tasks/").data
    assert data["completion_rate"] is None


def test_workforce_counts_active_only_and_new_hires(employee, manager, admin_user, branch) -> None:
    data = api(admin_user).get("/api/v1/analytics/workforce/").data
    assert data["total_employees"] >= 2
    assert data["active_employees"] >= 2
    assert data["departures"] is None  # no reliable termination date


def test_productivity_existing_results_only(employee, branch, admin_user) -> None:
    metric = ProductivityMetric.objects.create(
        branch=branch, code="SCORE", name="Score", metric_type="PRODUCTIVITY_SCORE"
    )
    ProductivityResult.objects.create(
        metric=metric,
        employee=employee,
        period_start=timezone.now() - timedelta(days=2),
        period_end=timezone.now() - timedelta(days=1),
        value=Decimal("85.0000"),
    )
    data = api(admin_user).get("/api/v1/analytics/productivity/").data
    assert data["metric_rows"]
    assert data["metric_rows"][0]["metric__code"] == "SCORE"


def test_compensation_privacy(employee, manager, admin_user, branch, other_branch) -> None:
    assert api(employee).get("/api/v1/analytics/compensation/").status_code == 403
    assert api(manager).get("/api/v1/analytics/compensation/").status_code == 200

    period = PayrollPeriod.objects.create(
        branch=other_branch,
        period_start=timezone.now().date() - timedelta(days=30),
        period_end=timezone.now().date(),
        status=PayrollStatus.CLOSED,
        currency="UZS",
        created_by=admin_user,
    )
    PayrollRecord.objects.create(
        payroll_period=period,
        employee=employee,
        branch=other_branch,
        gross_amount=Decimal("100"),
        net_amount=Decimal("100"),
        currency="UZS",
    )
    manager_view = api(manager).get("/api/v1/analytics/compensation/").data
    assert manager_view["gross"] is None or Decimal(str(manager_view["gross"])) == 0


def test_employee_idor_on_analytics(employee, manager, admin_user, other_branch) -> None:
    outsider = User.objects.create_user(username="an_out", full_name="Outsider", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=outsider, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    assert api(employee).get(f"/api/v1/analytics/employees/{outsider.pk}/").status_code == 403
    assert api(manager).get(f"/api/v1/analytics/employees/{outsider.pk}/").status_code == 403
    assert api(admin_user).get(f"/api/v1/analytics/employees/{outsider.pk}/").status_code == 200


def test_manager_other_branch_denied(manager, other_branch) -> None:
    response = api(manager).get("/api/v1/analytics/overview/", {"branch_id": str(other_branch.pk)})
    assert response.status_code == 403


def test_invalid_and_long_date_range(admin_user) -> None:
    assert (
        api(admin_user).get("/api/v1/analytics/overview/", {"date_from": "bad"}).status_code == 200
    )
    long = api(admin_user).get(
        "/api/v1/analytics/overview/",
        {"date_from": "2020-01-01", "date_to": "2026-01-01"},
    )
    assert long.status_code == 403


def test_unauthenticated() -> None:
    assert APIClient().get("/api/v1/analytics/overview/").status_code == 401


def test_empty_dataset_returns_null_rates(admin_user) -> None:
    tasks = api(admin_user).get("/api/v1/analytics/tasks/").data
    attendance = api(admin_user).get("/api/v1/analytics/attendance/").data
    assert tasks["completion_rate"] is None
    assert attendance["approval_rate"] is None


def test_overdue_tasks_are_not_limited_to_created_at_period(manager, branch) -> None:
    from apps.tasks.models import Task, TaskStatus

    now = timezone.now()
    Task.objects.create(
        branch=branch,
        created_by=manager,
        title="Old overdue",
        start_at=now - timedelta(hours=2),
        due_at=now - timedelta(hours=1),
        status=TaskStatus.OPEN,
    )
    tomorrow = (now.date() + timedelta(days=1)).isoformat()
    response = api(manager).get(
        "/api/v1/analytics/tasks/",
        {"date_from": tomorrow, "date_to": tomorrow},
    )
    assert response.status_code == 200
    assert response.data["overdue_tasks"] == 1
    assert response.data["status_rows"] == []


def test_employee_analytics_does_not_include_other_branch_records(
    employee, manager, branch, other_branch
) -> None:
    from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus

    BranchMembership.objects.filter(user=employee, branch=other_branch).update(is_active=True)
    AttendanceRecord.objects.create(
        employee=employee,
        branch=other_branch,
        work_date=timezone.localdate(),
        status=AttendanceRecordStatus.CLOSED,
        idempotency_key="cross-branch-employee-analytics",
    )
    response = api(manager).get(
        f"/api/v1/analytics/employees/{employee.pk}/", {"branch_id": str(branch.pk)}
    )
    assert response.status_code == 200
    assert response.data["has_data"] is False
    assert response.data["worked_minutes"] == "0.00"
    assert response.data["task_total"] == 0
    assert response.data["task_completed"] == 0
