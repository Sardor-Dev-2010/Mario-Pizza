"""Phase 22 analytics: role gate, branch scoping, truthful module figures."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.accounts.selectors import get_or_create_profile
from apps.advances.models import Advance, AdvanceStatus
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    CompensationPolicy,
    PayrollPeriod,
    PayrollStatus,
    ProrationMethod,
)
from apps.dayoffs.models import DayOff, DayOffStatus, DayOffType
from apps.departments.models import Department
from apps.tasks.models import Task, TaskAssignment, TaskStatus

pytestmark = pytest.mark.django_db

TODAY = timezone.localdate()


@pytest.fixture
def setup():
    own = Branch.objects.create(name="AN-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="AN-Other", timezone="Asia/Tashkent")
    CompensationPolicy.objects.create(
        branch=own, currency="UZS", monthly_proration=ProrationMethod.FULL_PERIOD
    )
    CompensationPolicy.objects.create(
        branch=other, currency="USD", monthly_proration=ProrationMethod.FULL_PERIOD
    )
    owner = User.objects.create_superuser(
        username="anown", full_name="AN Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="anmgr", full_name="AN Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="anemp", full_name="AN Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    foreign_employee = User.objects.create_user(
        username="anfemp", full_name="AN FEmp", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=foreign_employee, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, owner, manager, employee, foreign_employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_employee_denied_all_phase22_analytics(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    for path in ("departments", "day-offs", "advances"):
        response = api(employee).get(f"/api/v1/analytics/{path}/")
        assert response.status_code == 403


def test_department_analytics_counts_attendance_and_tasks(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    department = Department.objects.create(name="Kechki", branch=own, is_active=True)
    Department.objects.create(name="Boshqa", branch=other, is_active=True)
    profile = get_or_create_profile(employee)
    profile.department = department
    profile.save(update_fields=["department"])
    task = Task.objects.create(
        title="T",
        branch=own,
        created_by=manager,
        start_at=timezone.now() - timedelta(days=2),
        due_at=timezone.now() + timedelta(days=1),
        status=TaskStatus.COMPLETED,
    )
    TaskAssignment.objects.create(
        task=task, employee=employee, assigned_by=manager, status=TaskStatus.COMPLETED
    )
    response = api(manager).get("/api/v1/analytics/departments/")
    assert response.status_code == 200, response.data
    rows = {row["name"]: row for row in response.data["rows"]}
    assert rows["Kechki"]["employee_count"] == 1
    assert rows["Kechki"]["task_total"] == 1
    assert rows["Kechki"]["task_completed"] == 1
    assert rows["Kechki"]["task_completion_rate"] == 100.0
    assert rows["Kechki"]["attendance_records"] == 0
    assert float(rows["Kechki"]["worked_hours"]) >= 0
    assert response.data["total_employees"] == 1
    # Manager scope excludes another branch's department.
    assert "Boshqa" not in rows
    response = api(manager).get(f"/api/v1/analytics/departments/?branch_id={other.pk}")
    assert response.status_code == 403
    response = api(owner).get(f"/api/v1/analytics/departments/?branch_id={other.pk}")
    assert response.status_code == 200
    assert any(row["name"] == "Boshqa" for row in response.data["rows"])


def test_dayoff_analytics_status_type_days_trend(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    DayOff.objects.create(
        employee=employee,
        branch=own,
        start_date=TODAY - timedelta(days=2),
        end_date=TODAY - timedelta(days=1),
        status=DayOffStatus.PENDING,
        day_off_type=DayOffType.REGULAR,
    )
    DayOff.objects.create(
        employee=employee,
        branch=own,
        start_date=TODAY,
        end_date=TODAY,
        status=DayOffStatus.APPROVED,
        day_off_type=DayOffType.PAID_LEAVE,
    )
    DayOff.objects.create(
        employee=foreign_employee,
        branch=other,
        start_date=TODAY,
        end_date=TODAY,
        status=DayOffStatus.APPROVED,
        day_off_type=DayOffType.SICK_LEAVE,
    )
    response = api(manager).get("/api/v1/analytics/day-offs/")
    assert response.status_code == 200, response.data
    statuses = {row["key"]: row for row in response.data["status_rows"]}
    assert statuses["PENDING"]["count"] == 1
    assert statuses["PENDING"]["days"] == 2
    assert statuses["APPROVED"]["count"] == 1
    assert statuses["APPROVED"]["days"] == 1
    assert statuses["REJECTED"]["count"] == 0
    types = {row["key"]: row for row in response.data["type_rows"]}
    assert types["REGULAR"]["count"] == 1
    assert types["PAID_LEAVE"]["count"] == 1
    assert types["SICK_LEAVE"]["count"] == 0
    assert response.data["total_requests"] == 2
    assert response.data["total_days"] == 3
    assert response.data["approved_days"] == 1
    assert response.data["pending_days"] == 2
    assert response.data["employee_count"] == 1
    assert len(response.data["trend"]) == 2
    # owner sees foreign branch too
    response = api(owner).get("/api/v1/analytics/day-offs/")
    assert response.data["total_requests"] == 3
    assert {row["key"] for row in response.data["type_rows"] if row["count"]} >= {"SICK_LEAVE"}


def make_advance(employee, branch, amount, status, *, linked=False, created_by=None):
    adjustment = None
    if linked:
        adjustment = CompensationAdjustment.objects.create(
            employee=employee,
            branch=branch,
            adjustment_type=AdjustmentType.DEDUCTION,
            amount=amount,
            currency="UZS",
            reason="Avans",
            effective_date=TODAY,
            status=AdjustmentStatus.APPROVED,
            created_by=created_by or employee,
            approved_by=created_by or employee,
            approved_at=timezone.now(),
        )
    period = None
    if linked:
        period = PayrollPeriod.objects.create(
            branch=branch,
            period_start=TODAY - timedelta(days=TODAY.day - 1),
            period_end=TODAY + timedelta(days=1),
            status=PayrollStatus.DRAFT,
            currency="UZS",
            created_by=created_by or employee,
        )
    return Advance.objects.create(
        employee=employee,
        branch=branch,
        amount=amount,
        currency="UZS",
        advance_date=TODAY,
        status=status,
        created_by=created_by or employee,
        payroll_adjustment=adjustment,
        payroll_period=period,
    )


def test_advance_analytics_payroll_vs_cash(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    make_advance(employee, own, Decimal("100000"), AdvanceStatus.PENDING, created_by=manager)
    make_advance(employee, own, Decimal("50000"), AdvanceStatus.PAID, created_by=manager)
    make_advance(
        employee, own, Decimal("75000"), AdvanceStatus.PAID, linked=True, created_by=manager
    )
    make_advance(
        foreign_employee,
        other,
        Decimal("999999"),
        AdvanceStatus.PAID,
        linked=True,
        created_by=manager,
    )
    response = api(manager).get("/api/v1/analytics/advances/")
    assert response.status_code == 200, response.data
    statuses = {row["key"]: row for row in response.data["status_rows"]}
    assert statuses["PENDING"]["count"] == 1
    assert statuses["PAID"]["count"] == 2
    assert response.data["total_advances"] == 3
    assert response.data["total_amount"] == "225000.00"
    # Only the payroll-linked advance is a deduction; cash + pending are NOT deductions.
    assert response.data["payroll_linked_count"] == 1
    assert response.data["payroll_deduction_total"] == "75000.00"
    assert response.data["cash_paid_count"] == 1
    assert response.data["cash_paid_total"] == "50000.00"
    assert len(response.data["period_rows"]) == 1
    assert response.data["period_rows"][0]["total"] == "75000.00"
    assert response.data["branch_rows"][0]["key"] == "AN-Own"
    assert len(response.data["trend"]) == 1
    # owner includes foreign branch
    response = api(owner).get("/api/v1/analytics/advances/")
    assert response.data["total_advances"] == 4
    assert response.data["payroll_deduction_total"] == "1074999.00"


def test_analytics_respect_date_range(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    DayOff.objects.create(
        employee=employee,
        branch=own,
        start_date=TODAY - timedelta(days=60),
        end_date=TODAY - timedelta(days=58),
        status=DayOffStatus.APPROVED,
    )
    response = api(manager).get("/api/v1/analytics/day-offs/")
    assert response.data["total_requests"] == 0  # outside default 30-day window
    response = api(manager).get(
        "/api/v1/analytics/day-offs/?date_from="
        f"{(TODAY - timedelta(days=70)).isoformat()}&date_to={TODAY.isoformat()}"
    )
    assert response.data["total_requests"] == 1
    too_long = api(manager).get(
        "/api/v1/analytics/day-offs/?date_from="
        f"{(TODAY - timedelta(days=400)).isoformat()}&date_to={TODAY.isoformat()}"
    )
    assert too_long.status_code == 403


def test_department_analytics_exposes_verification_fields(setup):
    own, other, owner, manager, employee, foreign_employee = setup
    response = api(manager).get("/api/v1/analytics/departments/")
    assert response.status_code == 200
    assert response.data["face_verified"] == 0
    assert response.data["gps_verified"] == 0
    assert response.data["manual_review"] == 0
    assert isinstance(response.data["attendance_trend"], list)


@pytest.mark.parametrize(
    "path",
    ("advances", "branches/comparison", "departments", "day-offs"),
)
def test_manager_analytics_scope_and_date_filter_regression(setup, path):
    """Phase 4: deep-verification endpoints stay branch-scoped and date-filtered."""
    own, other, _owner, manager, _employee, _foreign = setup
    base = f"/api/v1/analytics/{path}/"

    response = api(manager).get(base)
    assert response.status_code == 200

    foreign = api(manager).get(f"{base}?branch_id={other.pk}")
    assert foreign.status_code == 403

    own_scoped = api(manager).get(f"{base}?branch_id={own.pk}")
    assert own_scoped.status_code == 200

    invalid = api(manager).get(f"{base}?branch_id=not-a-uuid")
    assert invalid.status_code == 403

    dated = api(manager).get(
        f"{base}?date_from={(TODAY - timedelta(days=30)).isoformat()}"
        f"&date_to={TODAY.isoformat()}"
    )
    assert dated.status_code == 200
    payload = dated.json()
    if isinstance(payload, dict):
        assert payload.get("date_from") == (TODAY - timedelta(days=30)).isoformat()
        assert payload.get("date_to") == TODAY.isoformat()
