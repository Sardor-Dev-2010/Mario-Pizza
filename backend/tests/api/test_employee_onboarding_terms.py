"""Employee creation with optional salary, schedule and bonus (atomic)."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.branches.models import Branch
from apps.compensation.models import (
    CompensationAdjustment,
    CompensationPolicy,
    ProrationMethod,
    SalaryProfile,
)

pytestmark = pytest.mark.django_db


def api(user) -> APIClient:
    client = APIClient()
    client.force_authenticate(user=user)
    return client


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Onboard Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other Onboard Branch", timezone="Asia/Tashkent")


@pytest.fixture
def owner() -> User:
    return User.objects.create_user(username="onb_owner", full_name="Owner", role="OWNER")


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="onb_mgr", full_name="Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def policy(branch) -> CompensationPolicy:
    return CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
        rounding_decimal_places=2,
    )


def payload(branch: Branch, **overrides) -> dict:
    data = {
        "username": "new_emp",
        "full_name": "Yangi Xodim",
        "branch_id": str(branch.pk),
        "phone": "+998900000123",
        "position": "Kuryer",
        "salary": {"base_salary": "5000000", "salary_type": "MONTHLY"},
        "schedule": {"start": "09:00", "end": "18:00", "weekdays": [1, 2, 3, 4, 5]},
        "bonus": {"amount": "300000", "reason": "Sinov bonusi"},
    }
    data.update(overrides)
    return data


def test_owner_creates_employee_with_terms(owner, branch, policy) -> None:
    response = api(owner).post("/api/v1/employees/", payload(branch), format="json")
    assert response.status_code == 201, response.data

    employee = User.objects.get(username="new_emp")
    profile = employee.employee_profile
    assert profile.work_start.strftime("%H:%M") == "09:00"
    assert profile.work_end.strftime("%H:%M") == "18:00"
    assert profile.work_days == "1,2,3,4,5"
    assert SalaryProfile.objects.filter(
        employee=employee, base_salary=Decimal("5000000"), currency="UZS"
    ).exists()
    assert CompensationAdjustment.objects.filter(
        employee=employee, adjustment_type="BONUS", amount=Decimal("300000")
    ).exists()


def test_owner_creates_employee_with_hourly_rate(owner, branch, policy) -> None:
    data = payload(branch, username="hourly_emp")
    data["salary"] = {"base_salary": "5500000", "salary_type": "HOURLY"}
    response = api(owner).post("/api/v1/employees/", data, format="json")
    assert response.status_code == 201, response.data

    employee = User.objects.get(username="hourly_emp")
    salary = SalaryProfile.objects.get(employee=employee)
    assert salary.salary_type == "HOURLY"
    assert salary.hourly_rate == Decimal("5500000")
    assert salary.base_salary is None

    # The explicit `hourly_rate` alias must work as well.
    data["username"] = "hourly_emp_alias"
    data["phone"] = "+998900000124"
    data["salary"] = {"hourly_rate": "4500000", "salary_type": "HOURLY"}
    response = api(owner).post("/api/v1/employees/", data, format="json")
    assert response.status_code == 201, response.data
    assert SalaryProfile.objects.get(employee__username="hourly_emp_alias").hourly_rate == Decimal(
        "4500000"
    )


def test_employee_without_terms_still_works(owner, branch) -> None:
    data = payload(branch)
    for key in ("salary", "schedule", "bonus"):
        data.pop(key)
    response = api(owner).post("/api/v1/employees/", data, format="json")
    assert response.status_code == 201
    employee = User.objects.get(username="new_emp")
    assert employee.employee_profile.work_start is None
    assert not SalaryProfile.objects.filter(employee=employee).exists()


def test_salary_failure_rolls_back_employee(owner, branch) -> None:
    # No CompensationPolicy on this branch -> salary creation fails (4xx) and
    # the already-created employee must be rolled back with it.
    response = api(owner).post("/api/v1/employees/", payload(branch), format="json")
    assert response.status_code in (400, 409)
    assert not User.objects.filter(username="new_emp").exists()


def test_schedule_times_must_differ(owner, branch, policy) -> None:
    data = payload(branch, schedule={"start": "09:00", "end": "09:00", "weekdays": [1]})
    response = api(owner).post("/api/v1/employees/", data, format="json")
    assert response.status_code == 400
    assert "schedule" in response.data
    assert not User.objects.filter(username="new_emp").exists()


def test_manager_cannot_create_in_other_branch(manager, other_branch, policy) -> None:
    response = api(manager).post("/api/v1/employees/", payload(other_branch), format="json")
    assert response.status_code == 403
    assert not User.objects.filter(username="new_emp").exists()


def test_manager_creates_in_own_branch(manager, branch, policy) -> None:
    response = api(manager).post("/api/v1/employees/", payload(branch), format="json")
    assert response.status_code == 201
    assert SalaryProfile.objects.filter(employee__username="new_emp").exists()


def test_reference_onboarding_fields_are_persisted(owner, branch, policy):
    """All reference employee-creation fields are stored and exposed on the profile."""
    response = api(owner).post(
        "/api/v1/employees/",
        payload(
            branch,
            avatar_preset="ERKAKLAR",
            employee_id_number="ID-1024",
            workplace="Kassa",
            work_schedule_type="SHIFT",
            lunch_break="1_HOUR",
            penalty_bonus_template="ASSISTY SHABLON",
            rest_day_pay_enabled=True,
        ),
        format="json",
    )
    assert response.status_code == 201, response.data

    employee = User.objects.get(username="new_emp")
    profile = employee.employee_profile
    assert profile.avatar_preset == "ERKAKLAR"
    assert profile.employee_id_number == "ID-1024"
    assert profile.workplace == "Kassa"
    assert profile.work_schedule_type == "SHIFT"
    assert profile.lunch_break == "1_HOUR"
    assert profile.penalty_bonus_template == "ASSISTY SHABLON"
    assert profile.rest_day_pay_enabled is True

    detail = api(owner).get(f"/api/v1/employees/{employee.pk}/")
    assert detail.status_code == 200
    assert detail.data["profile"]["work_schedule_type"] == "SHIFT"
    assert detail.data["profile"]["employee_id_number"] == "ID-1024"
