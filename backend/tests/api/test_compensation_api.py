"""Phase 6 Module 2 — compensation API tests (RBAC, flows, privacy)."""

from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationPolicy,
    PayrollStatus,
    ProrationMethod,
    SalaryStatus,
    SalaryType,
)
from apps.compensation.services.payroll import calculate_period, create_period
from apps.compensation.services.salary import activate_salary, create_salary

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="API Comp", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other API Comp", timezone="Asia/Tashkent")


@pytest.fixture
def policy(branch) -> CompensationPolicy:
    return CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
    )


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(
        username="cap_emp", full_name="API Comp Employee", role="EMPLOYEE"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(
        username="cap_mgr", full_name="API Comp Manager", role="MANAGER"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def approver(branch) -> User:
    user = User.objects.create_user(
        username="cap_appr", full_name="API Comp Approver", role="MANAGER"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(username="cap_admin", full_name="API Admin", password="x")


def api(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def salary(employee, branch, manager):
    profile = create_salary(
        actor=manager,
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("1000000"),
        currency="UZS",
        effective_from=timezone.now().date(),
    )
    return activate_salary(actor=manager, salary=profile)


def test_employee_cannot_list_salaries(employee) -> None:
    assert api(employee).get("/api/v1/compensation/salaries/").status_code == 200
    assert api(employee).get("/api/v1/compensation/salaries/").data["count"] == 0


def test_manager_can_list_branch_salaries(employee, branch, manager, policy) -> None:
    salary(employee, branch, manager)
    response = api(manager).get("/api/v1/compensation/salaries/")
    assert response.status_code == 200
    assert response.data["count"] == 1


def test_manager_cannot_see_other_branch_salary(employee, other_branch, manager, policy) -> None:
    BranchMembership.objects.create(
        user=employee, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    create_salary(
        actor=User.objects.create_superuser(username="tmp_admin", full_name="Tmp", password="x"),
        employee=employee,
        branch=other_branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("10"),
        currency="UZS",
        effective_from=timezone.now().date(),
    )
    assert api(manager).get("/api/v1/compensation/salaries/").data["count"] == 0


def test_salary_create_activate_api(employee, branch, manager, policy) -> None:
    response = api(manager).post(
        "/api/v1/compensation/salaries/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "salary_type": "MONTHLY",
            "base_salary": "1500000",
            "currency": "UZS",
            "effective_from": str(timezone.now().date()),
        },
        format="json",
    )
    assert response.status_code == 201, response.content
    salary_id = response.data["id"]
    assert response.data["status"] == SalaryStatus.DRAFT
    activate = api(manager).post(f"/api/v1/compensation/salaries/{salary_id}/activate/")
    assert activate.status_code == 200
    assert activate.data["status"] == SalaryStatus.ACTIVE


def test_adjustment_flow_api(employee, branch, manager, approver, policy) -> None:
    response = api(manager).post(
        "/api/v1/compensation/adjustments/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "adjustment_type": "BONUS",
            "amount": "50000",
            "currency": "UZS",
            "reason": "API bonus",
            "effective_date": str(timezone.now().date()),
        },
        format="json",
    )
    assert response.status_code == 201, response.content
    adjustment_id = response.data["id"]
    assert (
        api(manager).post(f"/api/v1/compensation/adjustments/{adjustment_id}/submit/").status_code
        == 200
    )
    assert (
        api(manager).post(f"/api/v1/compensation/adjustments/{adjustment_id}/approve/").status_code
        == 400
    )
    approved = api(approver).post(f"/api/v1/compensation/adjustments/{adjustment_id}/approve/")
    assert approved.status_code == 200
    assert approved.data["status"] == AdjustmentStatus.APPROVED
    reversal = api(approver).post(
        f"/api/v1/compensation/adjustments/{adjustment_id}/reverse/",
        {"reason": "Correction"},
        format="json",
    )
    assert reversal.status_code == 200
    assert reversal.data["adjustment_type"] == AdjustmentType.DEDUCTION


def test_payroll_flow_api(employee, branch, manager, approver, admin_user, policy) -> None:
    salary(employee, branch, manager)
    period_response = api(manager).post(
        "/api/v1/compensation/payroll-periods/",
        {
            "branch_id": str(branch.pk),
            "period_start": str(timezone.now().date().replace(day=1)),
            "period_end": str(timezone.now().date()),
        },
        format="json",
    )
    assert period_response.status_code == 201, period_response.content
    period_id = period_response.data["id"]
    calculated = api(manager).post(f"/api/v1/compensation/payroll-periods/{period_id}/calculate/")
    assert calculated.status_code == 200, calculated.content
    assert calculated.data["status"] == PayrollStatus.CALCULATED
    assert (
        api(manager).post(f"/api/v1/compensation/payroll-periods/{period_id}/submit/").status_code
        == 200
    )
    assert (
        api(manager).post(f"/api/v1/compensation/payroll-periods/{period_id}/approve/").status_code
        == 400
    )
    assert (
        api(approver).post(f"/api/v1/compensation/payroll-periods/{period_id}/approve/").status_code
        == 200
    )
    assert (
        api(admin_user).post(f"/api/v1/compensation/payroll-periods/{period_id}/close/").status_code
        == 200
    )


def test_payroll_records_scoped(employee, branch, manager, policy) -> None:
    salary(employee, branch, manager)
    period = create_period(
        actor=manager,
        branch=branch,
        period_start=timezone.now().date().replace(day=1),
        period_end=timezone.now().date(),
    )
    calculate_period(actor=manager, period=period)
    assert api(manager).get("/api/v1/compensation/payroll-records/").data["count"] == 1
    assert api(employee).get("/api/v1/compensation/payroll-records/").data["count"] == 1


def test_employee_self_service_hides_others(employee, manager, policy) -> None:
    assert (
        api(employee).get(f"/api/v1/compensation/employees/{manager.pk}/summary/").status_code
        == 403
    )
    assert (
        api(employee).get(f"/api/v1/compensation/employees/{employee.pk}/summary/").status_code
        == 200
    )


def test_reports_deny_employee(employee, manager, policy) -> None:
    assert api(employee).get("/api/v1/compensation/reports/summary/").status_code == 403
    assert api(manager).get("/api/v1/compensation/reports/summary/").status_code == 200


def test_policy_requires_admin(employee, manager, admin_user, branch, policy) -> None:
    assert (
        api(manager)
        .put(
            f"/api/v1/compensation/policy/?branch_id={branch.pk}",
            {"currency": "USD", "monthly_proration": "FULL_PERIOD"},
            format="json",
        )
        .status_code
        == 403
    )
    assert (
        api(admin_user)
        .put(
            f"/api/v1/compensation/policy/?branch_id={branch.pk}",
            {"currency": "UZS", "monthly_proration": "FULL_PERIOD"},
            format="json",
        )
        .status_code
        == 200
    )


def test_policy_overtime_requires_multiplier(admin_user, branch, policy) -> None:
    response = api(admin_user).put(
        f"/api/v1/compensation/policy/?branch_id={branch.pk}",
        {"currency": "UZS", "monthly_proration": "FULL_PERIOD", "overtime_enabled": True},
        format="json",
    )
    assert response.status_code == 400
    assert "overtime_multiplier" in response.data
    policy.refresh_from_db()
    assert policy.overtime_enabled is False


def test_policy_overtime_with_multiplier_saves(admin_user, branch, policy) -> None:
    response = api(admin_user).put(
        f"/api/v1/compensation/policy/?branch_id={branch.pk}",
        {
            "currency": "UZS",
            "monthly_proration": "FULL_PERIOD",
            "overtime_enabled": True,
            "overtime_multiplier": "1.5",
        },
        format="json",
    )
    assert response.status_code == 200, response.data
    policy.refresh_from_db()
    assert policy.overtime_enabled is True
    assert policy.overtime_multiplier == Decimal("1.5")


def test_unauthenticated_denied(branch) -> None:
    assert APIClient().get("/api/v1/compensation/salaries/").status_code == 401


def test_adjustment_type_filter_separates_bonus_and_deduction(employee, branch, manager, policy):
    for adjustment_type, reason in (("BONUS", "Bonus"), ("DEDUCTION", "Jarima")):
        created = api(manager).post(
            "/api/v1/compensation/adjustments/",
            {
                "employee_id": str(employee.pk),
                "branch_id": str(branch.pk),
                "adjustment_type": adjustment_type,
                "amount": "1000",
                "currency": "UZS",
                "reason": reason,
                "effective_date": str(timezone.now().date()),
            },
            format="json",
        )
        assert created.status_code == 201, created.content
    bonus = api(manager).get("/api/v1/compensation/adjustments/", {"adjustment_type": "BONUS"})
    penalties = api(manager).get(
        "/api/v1/compensation/adjustments/", {"adjustment_type": "DEDUCTION"}
    )
    assert {row["adjustment_type"] for row in bonus.data["results"]} == {"BONUS"}
    assert {row["adjustment_type"] for row in penalties.data["results"]} == {"DEDUCTION"}
