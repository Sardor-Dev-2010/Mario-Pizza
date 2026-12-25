"""Commission-based staff (waiters on revenue share) have zero deductions."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.branches.models import Branch
from apps.compensation.models import AdjustmentType, CompensationPolicy, ProrationMethod
from apps.compensation.services.adjustments import create_adjustment
from common.exceptions.domain import ValidationError

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    branch = Branch.objects.create(name="Waiter Branch", timezone="Asia/Tashkent")
    CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
        rounding_decimal_places=2,
    )
    owner = User.objects.create_user(username="w_owner", full_name="Owner", role=Role.OWNER)
    client = APIClient()
    client.force_authenticate(user=owner)
    return branch, owner, client


def _create_employee(client, branch, username, commission_percent=None):
    payload = {
        "username": username,
        "full_name": username.replace("_", " ").title(),
        "branch_id": str(branch.pk),
        "phone": f"+998900000{username[-3:]}",
    }
    if commission_percent is not None:
        payload["commission_percent"] = str(commission_percent)
    response = client.post("/api/v1/employees/", payload, format="json")
    assert response.status_code == 201, response.data
    return User.objects.get(username=username)


def test_commission_percent_stored_and_serialized(setup):
    branch, _owner, client = setup
    waiter = _create_employee(client, branch, "waiter_401", commission_percent=4)
    assert waiter.employee_profile.commission_percent == Decimal("4.00")

    detail = client.get(f"/api/v1/employees/{waiter.pk}/")
    assert detail.status_code == 200
    assert Decimal(detail.data["profile"]["commission_percent"]) == Decimal("4.00")
    assert detail.data["branch_id"] == str(branch.pk)

    salaried = _create_employee(client, branch, "cook_501")
    assert salaried.employee_profile.commission_percent is None


def test_no_deductions_for_commission_staff(setup):
    branch, owner, client = setup
    waiter = _create_employee(client, branch, "waiter_402", commission_percent=4)
    salaried = _create_employee(client, branch, "cook_502")

    with pytest.raises(ValidationError, match="Foizli xodimdan"):
        create_adjustment(
            actor=owner,
            employee=waiter,
            branch=branch,
            adjustment_type=AdjustmentType.DEDUCTION,
            amount=Decimal("50000"),
            reason="Kechikish",
            effective_date=branch.created_at.date(),
        )
    bonus = create_adjustment(
        actor=owner,
        employee=waiter,
        branch=branch,
        adjustment_type=AdjustmentType.BONUS,
        amount=Decimal("100000"),
        reason="Yaxshi xizmat",
        effective_date=branch.created_at.date(),
    )
    assert bonus.adjustment_type == AdjustmentType.BONUS

    deduction = create_adjustment(
        actor=owner,
        employee=salaried,
        branch=branch,
        adjustment_type=AdjustmentType.DEDUCTION,
        amount=Decimal("50000"),
        reason="Kechikish",
        effective_date=branch.created_at.date(),
    )
    assert deduction.adjustment_type == AdjustmentType.DEDUCTION
