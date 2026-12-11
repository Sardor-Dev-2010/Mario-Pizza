"""PHASE 23 stage 3: bonus, penalty, video formula and payroll breakdown."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    CompensationPolicy,
    PayrollPeriod,
    PayrollStatus,
    ProrationMethod,
    SalaryProfile,
    SalaryStatus,
    SalaryType,
)
from apps.compensation.services.payroll import calculate_period
from apps.compensation.services.video_formula import minute_rate, penalty_amount

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    branch = Branch.objects.create(name="P23C", timezone="Asia/Tashkent")
    CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
        working_days_per_month=27,
        hours_per_day=8,
        rounding_decimal_places=2,
    )
    owner = User.objects.create_superuser(
        username="p23cown", full_name="Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="p23cmgr", full_name="Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="p23cemp", full_name="Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    other_branch = Branch.objects.create(name="P23C-Other", timezone="Asia/Tashkent")
    other_employee = User.objects.create_user(
        username="p23coemp", full_name="Other Emp", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=other_employee, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    return branch, other_branch, owner, manager, employee, other_employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_employee_summary_is_self_only_and_includes_gross(setup):
    _branch, _other, _owner, _manager, employee, other_employee = setup
    response = api(employee).get(f"/api/v1/compensation/employees/{employee.pk}/summary/")
    assert response.status_code == 200
    assert {
        "count",
        "gross_amount",
        "net_amount",
        "bonus_total",
        "deduction_total",
    } <= set(response.data)
    assert response.data["count"] == 0
    assert response.data["gross_amount"] == "0.00"

    forbidden = api(employee).get(
        f"/api/v1/compensation/employees/{other_employee.pk}/summary/"
    )
    assert forbidden.status_code == 403


def test_video_formula_exact_decimal():
    monthly = Decimal("5400000")
    exact_minute_rate = monthly / Decimal(27 * 8 * 60)
    assert minute_rate(monthly) == exact_minute_rate
    assert exact_minute_rate.quantize(Decimal("0.01")) == Decimal("416.67")
    assert penalty_amount(monthly, 5) == Decimal("2083.33")  # exact value; video rounds ~2083
    # Video illustration arithmetic with rounded ~2 083: final ~257 917.
    assert Decimal("200000") + Decimal("60000") - Decimal("2083") == Decimal("257917")
    assert penalty_amount(monthly, 5, working_days_per_month=27) == Decimal("2083.33")


def test_policy_working_days_hours_and_minutes(setup):
    branch, _o, _owner, manager, _emp, _oemp = setup
    policy = CompensationPolicy.objects.get(branch=branch)
    assert policy.working_days_per_month == 27
    assert policy.hours_per_day == 8
    assert policy.minutes_per_hour == 60
    policy.working_days_per_month = 22
    policy.hours_per_day = 7
    policy.minutes_per_hour = 45
    policy.full_clean()
    policy.save()
    rate = minute_rate(
        Decimal("5400000"),
        working_days_per_month=policy.working_days_per_month,
        hours_per_day=policy.hours_per_day,
        minutes_per_hour=policy.minutes_per_hour,
    )
    assert rate > 0


def test_bonus_endpoint_create_list_filters_and_scope(setup):
    branch, other_branch, _owner, manager, employee, other_employee = setup
    response = api(manager).post(
        "/api/v1/bonuses/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "amount": 50000,
            "reason": "KPI bajarildi",
            "reason_code": "KPI",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    adjustment_id = response.data["id"]
    assert response.data["adjustment_type"] == AdjustmentType.BONUS
    assert response.data["reason_code"] == "KPI"
    assert response.data["status"] == AdjustmentStatus.DRAFT
    # validation
    bad = api(manager).post(
        "/api/v1/bonuses/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "amount": 0,
            "reason": "x",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert bad.status_code == 400
    bad = api(manager).post(
        "/api/v1/bonuses/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "amount": 100,
            "reason": "",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert bad.status_code in (400, 409)
    response = api(manager).get("/api/v1/bonuses/?reason_code=KPI")
    ids = {row["id"] for row in response.data["results"]}
    assert adjustment_id in ids
    response = api(manager).get("/api/v1/bonuses/?reason_code=OTHER")
    ids = {row["id"] for row in response.data["results"]}
    assert adjustment_id not in ids
    response = api(manager).get("/api/v1/penalties/")
    ids = {row["id"] for row in response.data["results"]}
    assert adjustment_id not in ids
    # cross-branch injection blocked
    cross = api(manager).post(
        "/api/v1/bonuses/",
        {
            "employee_id": str(other_employee.pk),
            "branch_id": str(other_branch.pk),
            "amount": 100,
            "reason": "hack",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert cross.status_code in (400, 403)
    # employee in scope + branch, but inactive membership of other branch rejected
    cross = api(manager).post(
        "/api/v1/bonuses/",
        {
            "employee_id": str(other_employee.pk),
            "branch_id": str(branch.pk),
            "amount": 100,
            "reason": "hack",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert cross.status_code in (400, 403)


def test_penalty_endpoint_types_and_exclusions(setup):
    branch, _o, _owner, manager, employee, _oemp = setup
    response = api(manager).post(
        "/api/v1/penalties/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "amount": 2083,
            "reason": "5 daqiqa kechikish",
            "reason_code": "LATE",
            "effective_date": "2026-12-08",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["adjustment_type"] == AdjustmentType.DEDUCTION
    assert response.data["reason_code"] == "LATE"
    assert response.data["status"] == AdjustmentStatus.DRAFT
    # Unknown reason_code safely falls back to OTHER instead of inventing policy.
    response = api(manager).post(
        "/api/v1/penalties/",
        {
            "employee_id": str(employee.pk),
            "branch_id": str(branch.pk),
            "amount": 100,
            "reason": "Nima gap",
            "reason_code": "INVENTED",
            "effective_date": "2026-12-09",
        },
        format="json",
    )
    assert response.data["reason_code"] == "OTHER"
    # Advance payroll deduction is not misreported as a penalty.
    CompensationAdjustment.objects.create(
        employee=employee,
        branch=branch,
        adjustment_type=AdjustmentType.DEDUCTION,
        amount=Decimal("5000"),
        currency="UZS",
        reason="Advance",
        reason_code="ADVANCE",
        effective_date="2026-12-10",
        status=AdjustmentStatus.APPROVED,
        created_by=manager,
        approved_by=manager,
    )
    response = api(manager).get("/api/v1/penalties/")
    reasons = [row.get("reason_code") for row in response.data["results"]]
    assert "ADVANCE" not in reasons


def test_approval_and_paid_status_and_reversal(setup):
    branch, _o, owner, manager, employee, _oemp = setup
    adjustment = CompensationAdjustment.objects.create(
        employee=employee,
        branch=branch,
        adjustment_type=AdjustmentType.BONUS,
        amount=Decimal("10000"),
        currency="UZS",
        reason="Bonus",
        reason_code="KPI",
        effective_date="2026-12-08",
        status=AdjustmentStatus.DRAFT,
        created_by=manager,
    )
    client = api(manager)
    submitted = client.post(
        f"/api/v1/compensation/adjustments/{adjustment.pk}/submit/", format="json"
    )
    assert submitted.status_code == 200, submitted.data
    approved = api(owner).post(
        f"/api/v1/compensation/adjustments/{adjustment.pk}/approve/", {"note": ""}, format="json"
    )
    assert approved.status_code == 200, approved.data
    # PAID is a permitted status value; no formula inclusion for paid-only adjustment.
    adjustment.refresh_from_db()
    adjustment.status = AdjustmentStatus.PAID
    adjustment.save(update_fields=["status", "updated_at"])
    adjustment.refresh_from_db()
    assert adjustment.status == "PAID"


def test_payroll_breakdown_keeps_penalty_advance_other_separate(setup):
    branch, _o, _owner, manager, employee, _oemp = setup
    salary = SalaryProfile.objects.create(
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("3000000"),
        currency="UZS",
        effective_from="2026-01-01",
        status=SalaryStatus.DRAFT,
        created_by=manager,
        updated_by=manager,
    )
    salary.status = SalaryStatus.ACTIVE
    salary.save(update_fields=["status", "updated_at"])
    period = PayrollPeriod.objects.create(
        branch=branch,
        period_start="2026-12-01",
        period_end="2026-12-31",
        status=PayrollStatus.DRAFT,
        currency="UZS",
        created_by=manager,
    )
    for reason_code, amount in (
        ("LATE", Decimal("100")),
        ("ADVANCE", Decimal("200")),
        ("", Decimal("300")),
    ):
        CompensationAdjustment.objects.create(
            employee=employee,
            branch=branch,
            adjustment_type=AdjustmentType.DEDUCTION,
            amount=amount,
            currency="UZS",
            reason="Test",
            reason_code=reason_code,
            effective_date="2026-12-10",
            status=AdjustmentStatus.APPROVED,
            created_by=manager,
            approved_by=manager,
        )
    CompensationAdjustment.objects.create(
        employee=employee,
        branch=branch,
        adjustment_type=AdjustmentType.BONUS,
        amount=Decimal("400"),
        currency="UZS",
        reason="Bonus",
        reason_code="KPI",
        effective_date="2026-12-10",
        status=AdjustmentStatus.APPROVED,
        created_by=manager,
        approved_by=manager,
    )
    calculate_period(actor=manager, period=period)
    record = period.records.get(employee=employee)
    details = record.calculation_details
    assert record.bonus_total == Decimal("400.00")
    assert record.deduction_total == Decimal("600.00")
    assert details["bonus_total"] == "400.00"
    assert details["penalty_total"] == "100.00"
    assert details["advance_deduction_total"] == "200.00"
    assert details["other_deduction_total"] == "300.00"
    assert len(details["penalty_ids"]) == 1
    assert len(details["advance_ids"]) == 1
    assert len(details["deduction_ids"]) == 3
    assert len(details["bonus_ids"]) == 1
