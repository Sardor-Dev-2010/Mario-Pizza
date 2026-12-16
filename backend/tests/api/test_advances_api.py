"""Phase 22 Advance module: workflow, RBAC, isolation, payroll linkage, validation."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.advances.models import Advance, AdvanceStatus
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    CompensationPolicy,
    PayrollPeriod,
    PayrollRecord,
    PayrollStatus,
    ProrationMethod,
    SalaryType,
)
from apps.compensation.services.payroll import calculate_period, create_period
from apps.compensation.services.salary import activate_salary, create_salary
from apps.departments.models import Department

pytestmark = pytest.mark.django_db


TODAY = timezone.now().date()


@pytest.fixture
def setup():
    own = Branch.objects.create(name="A-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="A-Other", timezone="Asia/Tashkent")
    CompensationPolicy.objects.create(branch=own, currency="UZS", monthly_proration="FULL_PERIOD")
    CompensationPolicy.objects.create(branch=other, currency="USD", monthly_proration="FULL_PERIOD")
    owner = User.objects.create_superuser(
        username="aown", full_name="A Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="amgr", full_name="A Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    foreign_manager = User.objects.create_user(
        username="afmgr", full_name="A FMgr", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=foreign_manager, branch=other, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="aemp", full_name="A Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    employee2 = User.objects.create_user(username="aemp2", full_name="A Emp2", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee2, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    foreign_employee = User.objects.create_user(
        username="afemp", full_name="A FEmp", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=foreign_employee, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, owner, manager, foreign_manager, employee, employee2, foreign_employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def make_advance(employee, branch, **overrides) -> Advance:
    payload = {
        "employee": employee,
        "branch": branch,
        "amount": Decimal("100000"),
        "currency": "UZS",
        "advance_date": TODAY,
        "status": AdvanceStatus.PENDING,
        "created_by": overrides.pop("created_by", None) or employee,
    }
    payload.update(overrides)
    return Advance.objects.create(**payload)


def create_payload(employee, **overrides):
    payload = {"employee": str(employee.pk), "amount": 50000, "advance_date": str(TODAY)}
    payload.update(overrides)
    return payload


def approve(advance: Advance, reviewer) -> Advance:
    response = api(reviewer).post(f"/api/v1/advances/{advance.pk}/approve/", format="json")
    assert response.status_code == 200, response.data
    advance.refresh_from_db()
    return advance


def test_unauthenticated_denied(setup):
    response = APIClient().get("/api/v1/advances/")
    assert response.status_code in (401, 403)


def test_employee_cannot_create(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    response = api(employee).post("/api/v1/advances/", create_payload(employee), format="json")
    assert response.status_code == 403
    assert Advance.objects.count() == 0


def test_manager_creates_own_branch_advance(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    response = api(manager).post(
        "/api/v1/advances/",
        create_payload(employee, description="Kunlik avans", amount=12345.50),
        format="json",
    )
    assert response.status_code == 201, response.data
    advance = Advance.objects.get()
    assert advance.branch_id == own.pk
    assert advance.status == AdvanceStatus.PENDING
    assert advance.amount == Decimal("12345.50")
    assert advance.currency == "UZS"  # branch compensation policy currency
    assert advance.created_by_id == manager.pk
    assert advance.approved_by is None
    assert advance.approved_at is None
    assert advance.payroll_period is None
    assert advance.payroll_adjustment is None
    assert response.data["employee_name"] == "A Emp"
    assert response.data["branch_name"] == "A-Own"
    assert response.data["has_payroll_deduction"] is False
    assert AuditLog.objects.filter(action="advance.created", entity_id=str(advance.pk)).count() == 1


def test_owner_creates_for_any_branch(setup):
    own, other, owner, _m, _fm, _emp, _e2, foreign_employee = setup
    response = api(owner).post(
        "/api/v1/advances/",
        create_payload(foreign_employee, branch=str(other.pk), amount=1000),
        format="json",
    )
    assert response.status_code == 201, response.data
    advance = Advance.objects.get()
    assert advance.branch_id == other.pk
    assert advance.currency == "USD"


def test_department_snapshot_from_employee_profile(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    from apps.accounts.selectors import get_or_create_profile

    department = Department.objects.create(name="Kechki", branch=own, is_active=True)
    profile = get_or_create_profile(employee)
    profile.department = department
    profile.save(update_fields=["department"])
    response = api(manager).post("/api/v1/advances/", create_payload(employee), format="json")
    assert response.status_code == 201
    advance = Advance.objects.get()
    assert advance.department_id == department.pk
    assert response.data["department_name"] == "Kechki"


def test_manager_cannot_create_for_foreign_branch_employee(setup):
    own, other, _owner, manager, _fm, _emp, _e2, foreign_employee = setup
    response = api(manager).post(
        "/api/v1/advances/", create_payload(foreign_employee), format="json"
    )
    assert response.status_code in (400, 403)
    assert Advance.objects.count() == 0


def test_manager_cannot_create_in_foreign_branch(setup):
    own, other, _owner, manager, _fm, employee, _e2, _fe = setup
    # employee in `own`, requested branch `other`
    response = api(manager).post(
        "/api/v1/advances/",
        create_payload(employee, branch=str(other.pk)),
        format="json",
    )
    assert response.status_code in (400, 403)


def test_branch_override_must_match_employee_membership(setup):
    own, other, _owner, manager, _fm, employee, _e2, _fe = setup
    response = api(manager).post(
        "/api/v1/advances/", create_payload(employee, branch=str(own.pk)), format="json"
    )
    assert response.status_code == 201


def test_currency_not_guessed_without_policy(setup):
    own, _o, owner, _m, _fm, _emp, _e2, _fe = setup
    nopolicy = Branch.objects.create(name="NoPolicy", timezone="Asia/Tashkent")
    emp = User.objects.create_user(username="npemp", full_name="NP", role=Role.EMPLOYEE)
    BranchMembership.objects.create(user=emp, branch=nopolicy, role=BranchRole.MEMBER)
    response = api(owner).post(
        "/api/v1/advances/", create_payload(emp, branch=str(nopolicy.pk)), format="json"
    )
    assert response.status_code == 409  # ConfigurationRequiredError
    assert Advance.objects.count() == 0


@pytest.mark.parametrize("amount", [0, -5, -0.01, "abc", None, ""])
def test_amount_must_be_positive(setup, amount):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    response = api(manager).post(
        "/api/v1/advances/", create_payload(employee, amount=amount), format="json"
    )
    assert response.status_code == 400
    assert Advance.objects.count() == 0


def test_advance_date_required(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    payload = create_payload(employee)
    payload.pop("advance_date")
    response = api(manager).post("/api/v1/advances/", payload, format="json")
    assert response.status_code == 400


def test_db_constraints_block_nonpositive_and_blank(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            make_advance(employee, own, amount=Decimal("-1"))
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            make_advance(employee, own, amount=Decimal("0"))
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            make_advance(employee, own, currency="")


def test_mass_assignment_protection(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    injected_adjustment_id = uuid4()
    injected_period_id = uuid4()
    response = api(manager).post(
        "/api/v1/advances/",
        create_payload(
            employee,
            status="PAID",
            created_by=str(manager.pk),
            approved_by=str(manager.pk),
            approved_at="2026-12-01T00:00:00Z",
            payroll_period=str(injected_period_id),
            payroll_adjustment=str(injected_adjustment_id),
            payroll_period_id=str(injected_period_id),
            payroll_adjustment_id=str(injected_adjustment_id),
            paid_at="2026-12-01T00:00:00Z",
            currency="USD",
            department=str(uuid4()),
            payroll_adjustment__amount=1,
        ),
        format="json",
    )
    # Unknown fields are never applied (DRF strips them); nothing unsafe is set.
    assert response.status_code == 201, response.data
    advance = Advance.objects.get()
    assert advance.status == AdvanceStatus.PENDING
    assert advance.payroll_period_id is None
    assert advance.payroll_adjustment_id is None
    assert advance.approved_by_id is None
    assert advance.approved_at is None
    assert advance.paid_at is None
    assert advance.created_by_id == manager.pk
    assert advance.currency == "UZS"  # from branch policy, not client
    # No adjustment smuggled in.
    assert CompensationAdjustment.objects.count() == 0
    assert not CompensationAdjustment.objects.filter(pk=injected_adjustment_id).exists()


def uuid4():
    import uuid

    return uuid.uuid4()


def test_employee_scope_own_history_only(setup):
    own, _o, _owner, _m, _fm, employee, employee2, _fe = setup
    own_advance = make_advance(employee, own)
    make_advance(employee2, own)
    response = api(employee).get("/api/v1/advances/")
    assert response.status_code == 200
    ids = {row["id"] for row in response.data["results"]}
    assert ids == {str(own_advance.pk)}
    # No widening via filters.
    response = api(employee).get(f"/api/v1/advances/?employee_id={employee2.pk}")
    ids = {row["id"] for row in response.data["results"]}
    assert str(own_advance.pk) in ids or ids == set()
    assert not any(row["employee"] == str(employee2.pk) for row in response.data["results"])


def test_employee_cannot_access_others_detail(setup):
    own, _o, _owner, _m, _fm, employee, employee2, _fe = setup
    other_advance = make_advance(employee2, own)
    response = api(employee).get(f"/api/v1/advances/{other_advance.pk}/")
    assert response.status_code == 404
    for action in ("approve", "reject", "cancel", "mark-paid"):
        response = api(employee).post(
            f"/api/v1/advances/{other_advance.pk}/{action}/", format="json"
        )
        assert response.status_code == 404


def test_manager_scope_own_branches_only(setup):
    own, other, _owner, manager, _fm, employee, _e2, foreign_employee = setup
    inside = make_advance(employee, own)
    outside = make_advance(foreign_employee, other)
    response = api(manager).get("/api/v1/advances/")
    ids = {row["id"] for row in response.data["results"]}
    assert str(inside.pk) in ids
    assert str(outside.pk) not in ids
    response = api(manager).get(f"/api/v1/advances/{outside.pk}/")
    assert response.status_code == 404
    for action in ("approve", "reject", "cancel", "mark-paid"):
        response = api(manager).post(f"/api/v1/advances/{outside.pk}/{action}/", format="json")
        assert response.status_code == 404


def test_manager_branch_filter_for_foreign_branch_denied(setup):
    own, other, _owner, manager, _fm, _emp, _e2, _fe = setup
    response = api(manager).get(f"/api/v1/advances/?branch_id={other.pk}")
    assert response.status_code == 403
    response = api(manager).get(f"/api/v1/advances/?branch_id={own.pk}")
    assert response.status_code == 200


def test_owner_sees_all(setup):
    own, other, owner, _m, _fm, employee, _e2, foreign_employee = setup
    a1 = make_advance(employee, own)
    a2 = make_advance(foreign_employee, other)
    response = api(owner).get("/api/v1/advances/")
    ids = {row["id"] for row in response.data["results"]}
    assert {str(a1.pk), str(a2.pk)} <= ids


def test_filters(setup):
    own, _o, _owner, manager, _fm, employee, employee2, _fe = setup
    department = Department.objects.create(name="Kechki", branch=own, is_active=True)
    a1 = make_advance(
        employee,
        own,
        advance_date=TODAY - timedelta(days=10),
        description="Kafe uchun avans",
        department=department,
    )
    a2 = make_advance(
        employee2,
        own,
        advance_date=TODAY,
        description="Boshqa",
        status=AdvanceStatus.APPROVED,
    )
    base = "/api/v1/advances/?"
    response = api(manager).get(base + f"employee_id={employee.pk}")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(a1.pk)}
    response = api(manager).get(base + f"department_id={department.pk}")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(a1.pk)}
    response = api(manager).get(base + "status=APPROVED")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(a2.pk)}
    response = api(manager).get(base + "status=BOGUS")
    assert response.status_code == 400
    response = api(manager).get(base + f"date_from={(TODAY - timedelta(days=5)).isoformat()}")
    ids = {r["id"] for r in response.data["results"]}
    assert str(a1.pk) not in ids and str(a2.pk) in ids
    response = api(manager).get(base + f"date_to={(TODAY - timedelta(days=5)).isoformat()}")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(a1.pk)}
    response = api(manager).get(base + "search=kafe")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(a1.pk)}
    response = api(manager).get(base + "ordering=amount")
    assert response.status_code == 200
    response = api(manager).get(base + "ordering=hack")
    assert response.status_code == 400
    # pagination
    response = api(manager).get(base + "page=1&page_size=1")
    assert len(response.data["results"]) == 1
    assert response.data["count"] == 2


def test_payroll_period_filter(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    period = make_period(own, manager)
    advance = make_advance(employee, own)
    advance.payroll_period = period
    advance.status = AdvanceStatus.PAID
    advance.save(update_fields=["payroll_period", "status"])
    response = api(manager).get(f"/api/v1/advances/?payroll_period={period.pk}")
    ids = {r["id"] for r in response.data["results"]}
    assert ids == {str(advance.pk)}
    response = api(manager).get(f"/api/v1/advances/?payroll_period={uuid4()}")
    assert response.status_code == 200
    ids = {r["id"] for r in response.data["results"]}
    assert ids == set()


def test_pending_advance_never_enters_payroll(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own)
    assert CompensationAdjustment.objects.count() == 0
    assert advance.payroll_adjustment_id is None


def test_full_workflow_approve_reject_cancel(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own, created_by=manager)
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/approve/", format="json")
    assert response.status_code == 200, response.data
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.APPROVED
    assert advance.approved_by_id == manager.pk
    assert advance.approved_at is not None
    assert AuditLog.objects.filter(action="advance.approved").count() == 1
    # approve twice
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/approve/", format="json")
    assert response.status_code == 409
    # reject after approve
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/reject/", format="json")
    assert response.status_code == 409
    # cancel approved
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/cancel/", format="json")
    assert response.status_code == 200
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.CANCELLED
    assert AuditLog.objects.filter(action="advance.cancelled").count() == 1
    # cancel again
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/cancel/", format="json")
    assert response.status_code == 409


def test_reject_pending(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own)
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/reject/", format="json")
    assert response.status_code == 200
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.REJECTED
    assert advance.approved_by_id == manager.pk
    assert AuditLog.objects.filter(action="advance.rejected").count() == 1
    # no payroll side effects
    assert CompensationAdjustment.objects.count() == 0


def test_cannot_review_own_advance(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    advance = make_advance(manager, own, created_by=manager)  # manager requests own advance
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/approve/", format="json")
    assert response.status_code == 403
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/reject/", format="json")
    assert response.status_code == 403
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/mark-paid/", format="json")
    assert response.status_code == 409  # not APPROVED first
    # owner can review own advance though
    advance2 = make_advance(employee, own, created_by=manager)
    owner = User.objects.get(username="aown")
    response = api(owner).post(f"/api/v1/advances/{advance2.pk}/approve/", format="json")
    assert response.status_code == 200


def test_employee_cannot_review(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own, created_by=employee)
    for action in ("approve", "reject"):
        response = api(employee).post(f"/api/v1/advances/{advance.pk}/{action}/", format="json")
        assert response.status_code == 403  # not a reviewer
    # own cancel is allowed
    response = api(employee).post(f"/api/v1/advances/{advance.pk}/cancel/", format="json")
    assert response.status_code == 200
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.CANCELLED


def test_cancel_approved_by_employee(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own, created_by=manager)
    approve(advance, manager)
    response = api(employee).post(f"/api/v1/advances/{advance.pk}/cancel/", format="json")
    assert response.status_code == 200
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.CANCELLED
    # no payroll adjustment created by cancel
    assert CompensationAdjustment.objects.count() == 0


def test_mark_paid_requires_approved(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    advance = make_advance(employee, own, created_by=manager)
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/mark-paid/", format="json")
    assert response.status_code == 409


def test_mark_paid_without_payroll_period_is_cash(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    advance = make_advance(employee, own, created_by=manager)
    approve(advance, manager)
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/mark-paid/", format="json")
    assert response.status_code == 200, response.data
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.PAID
    assert advance.paid_at is not None
    assert advance.payroll_period is None
    assert advance.payroll_adjustment is None  # not shown as payroll deduction
    assert CompensationAdjustment.objects.count() == 0
    assert response.data["has_payroll_deduction"] is False
    # PAID terminal
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/cancel/", format="json")
    assert response.status_code == 409
    response = api(manager).post(f"/api/v1/advances/{advance.pk}/mark-paid/", format="json")
    assert response.status_code == 409
    # PATCH no longer allowed
    response = api(manager).patch(f"/api/v1/advances/{advance.pk}/", {"amount": 1}, format="json")
    assert response.status_code == 409
    assert AuditLog.objects.filter(action="advance.paid").count() == 1


def make_period(branch, manager, *, start=None, end=None, status=PayrollStatus.DRAFT):
    start = start or (TODAY - timedelta(days=TODAY.day - 1))
    end = end or TODAY
    if end <= start:
        end = start + timedelta(days=1)
    return PayrollPeriod.objects.create(
        branch=branch,
        period_start=start,
        period_end=end,
        status=status,
        currency="UZS",
        created_by=manager,
    )


def test_mark_paid_with_payroll_period_creates_single_deduction(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    period = make_period(own, manager)
    advance = make_advance(
        employee, own, created_by=manager, amount=Decimal("75000"), advance_date=TODAY
    )
    approve(advance, manager)
    response = api(manager).post(
        f"/api/v1/advances/{advance.pk}/mark-paid/",
        {"payroll_period_id": str(period.pk)},
        format="json",
    )
    assert response.status_code == 200, response.data
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.PAID
    assert advance.payroll_period_id == period.pk
    assert advance.payroll_adjustment_id is not None
    assert response.data["has_payroll_deduction"] is True

    adjustment = CompensationAdjustment.objects.get(pk=advance.payroll_adjustment_id)
    assert adjustment.adjustment_type == AdjustmentType.DEDUCTION
    assert adjustment.status == AdjustmentStatus.APPROVED
    assert adjustment.amount == Decimal("75000.00")
    assert adjustment.currency == advance.currency
    assert adjustment.effective_date == advance.advance_date
    assert adjustment.payroll_period_id == period.pk
    assert adjustment.branch_id == advance.branch_id
    assert adjustment.employee_id == advance.employee_id
    assert adjustment.reason.strip()
    assert adjustment.approved_by_id == manager.pk
    # exactly one adjustment for this advance
    assert CompensationAdjustment.objects.count() == 1
    assert Advance.objects.filter(payroll_adjustment=adjustment).count() == 1

    # Repeated mark-paid cannot double-deduct.
    response = api(manager).post(
        f"/api/v1/advances/{advance.pk}/mark-paid/",
        {"payroll_period_id": str(period.pk)},
        format="json",
    )
    assert response.status_code == 409
    assert CompensationAdjustment.objects.count() == 1


def test_payroll_period_validation(setup):
    own, other, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")

    def attempt(period, **adv_overrides):
        advance = make_advance(employee, own, created_by=manager, **adv_overrides)
        approve(advance, manager)
        response = api(manager).post(
            f"/api/v1/advances/{advance.pk}/mark-paid/",
            {"payroll_period_id": str(period.pk)},
            format="json",
        )
        return response

    # wrong branch
    foreign_period = PayrollPeriod.objects.create(
        branch=other,
        period_start=TODAY - timedelta(days=1),
        period_end=TODAY + timedelta(days=1),
        status=PayrollStatus.DRAFT,
        currency="UZS",
        created_by=manager,
    )
    assert attempt(foreign_period).status_code == 400

    # closed period
    closed = make_period(own, manager)
    closed.status = PayrollStatus.CLOSED
    closed.save(update_fields=["status"])
    assert attempt(closed).status_code == 409

    # calculated period: the deduction would not be reflected in already-computed nets
    calculated = make_period(
        own, manager, start=TODAY - timedelta(days=1), end=TODAY, status=PayrollStatus.CALCULATED
    )
    assert attempt(calculated).status_code == 409

    # advance_date outside period
    past_period = make_period(
        own,
        manager,
        start=TODAY - timedelta(days=40),
        end=TODAY - timedelta(days=30),
    )
    assert attempt(past_period).status_code == 400

    # currency mismatch (period contains today, but currency differs)
    mismatch = PayrollPeriod.objects.create(
        branch=own,
        period_start=TODAY - timedelta(days=2),
        period_end=TODAY + timedelta(days=2),
        status=PayrollStatus.DRAFT,
        currency="USD",
        created_by=manager,
    )
    assert attempt(mismatch).status_code == 400

    # unknown period id
    advance = make_advance(employee, own, created_by=manager)
    approve(advance, manager)
    response = api(manager).post(
        f"/api/v1/advances/{advance.pk}/mark-paid/",
        {"payroll_period_id": str(uuid4())},
        format="json",
    )
    assert response.status_code == 400

    # malformed id
    response = api(manager).post(
        f"/api/v1/advances/{advance.pk}/mark-paid/",
        {"payroll_period_id": "not-a-uuid"},
        format="json",
    )
    assert response.status_code == 400
    assert CompensationAdjustment.objects.count() == 0


def test_payroll_period_db_unique_link(setup):
    """Database level: two advances cannot share one payroll_adjustment."""
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    adjustment = CompensationAdjustment.objects.create(
        employee=employee,
        branch=own,
        adjustment_type=AdjustmentType.DEDUCTION,
        amount=Decimal("1"),
        currency="UZS",
        reason="x",
        effective_date=TODAY,
        status=AdjustmentStatus.APPROVED,
        created_by=manager,
    )
    make_advance(employee, own, payroll_adjustment=adjustment)
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            make_advance(employee, own, payroll_adjustment=adjustment)


def test_payroll_recalculation_not_double_deducted(setup):
    """mark-paid into an open period + recalc (force) counts the advance once."""
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    policy = CompensationPolicy.objects.get(branch=own)
    policy.monthly_proration = ProrationMethod.FULL_PERIOD
    policy.save(update_fields=["monthly_proration"])

    salary = create_salary(
        actor=manager,
        employee=employee,
        branch=own,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("3000000"),
        currency="UZS",
        effective_from=TODAY - timedelta(days=40),
    )
    activate_salary(actor=manager, salary=salary)

    period_start = TODAY - timedelta(days=TODAY.day - 1)
    period_end = TODAY
    if period_end <= period_start:
        period_end = period_start + timedelta(days=1)
    period = create_period(
        actor=manager, branch=own, period_start=period_start, period_end=period_end
    )

    advance = make_advance(
        employee, own, created_by=manager, amount=Decimal("50000"), advance_date=TODAY
    )
    approve(advance, manager)
    response = api(manager).post(
        f"/api/v1/advances/{advance.pk}/mark-paid/",
        {"payroll_period_id": str(period.pk)},
        format="json",
    )
    assert response.status_code == 200, response.data

    calculate_period(actor=manager, period=period)
    period.refresh_from_db()
    record = PayrollRecord.objects.get(payroll_period=period, employee=employee)
    assert record.deduction_total == Decimal("50000.00")
    adjustment_count = CompensationAdjustment.objects.filter(
        employee=employee,
        adjustment_type=AdjustmentType.DEDUCTION,
        status=AdjustmentStatus.APPROVED,
    ).count()
    assert adjustment_count == 1

    # Re-run calculation; nothing recreated, nothing double-counted.
    calculate_period(actor=manager, period=period)
    record.refresh_from_db()
    assert record.deduction_total == Decimal("50000.00")
    assert (
        CompensationAdjustment.objects.filter(
            employee=employee,
            adjustment_type=AdjustmentType.DEDUCTION,
            status=AdjustmentStatus.APPROVED,
        ).count()
        == 1
    )
    advance.refresh_from_db()
    assert advance.payroll_adjustment_id is not None


def test_patch_only_while_pending(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    advance = make_advance(employee, own, created_by=manager, amount=Decimal("1000"))
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/",
        {"amount": 2000, "advance_date": str(TODAY - timedelta(days=1)), "description": "Yangi"},
        format="json",
    )
    assert response.status_code == 200, response.data
    advance.refresh_from_db()
    assert advance.amount == Decimal("2000.00")
    assert advance.advance_date == TODAY - timedelta(days=1)
    assert advance.description == "Yangi"
    assert AuditLog.objects.filter(action="advance.updated").count() == 1


def test_patch_validation(setup):
    own, _o, _owner, _m, _fm, employee, _e2, _fe = setup
    manager = User.objects.get(username="amgr")
    advance = make_advance(employee, own, created_by=manager)
    response = api(manager).patch(f"/api/v1/advances/{advance.pk}/", {"amount": -5}, format="json")
    assert response.status_code == 400
    response = api(manager).patch(f"/api/v1/advances/{advance.pk}/", {"amount": 0}, format="json")
    assert response.status_code == 400
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/", {"amount": "abc"}, format="json"
    )
    assert response.status_code == 400
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/", {"status": "PAID"}, format="json"
    )
    assert response.status_code == 200  # unknown field ignored; nothing changes
    advance.refresh_from_db()
    assert advance.status == AdvanceStatus.PENDING
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/", {"employee": str(employee.pk)}, format="json"
    )
    # employee unchanged value passes, but any change to employee is rejected
    assert response.status_code in (200, 400)


def test_patch_cannot_change_employee_or_branch(setup):
    own, other, _owner, _m, _fm, employee, employee2, _fe = setup
    manager = User.objects.get(username="amgr")
    advance = make_advance(employee, own, created_by=manager)
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/", {"employee": str(employee2.pk)}, format="json"
    )
    assert response.status_code == 400
    response = api(manager).patch(
        f"/api/v1/advances/{advance.pk}/", {"branch": str(other.pk)}, format="json"
    )
    assert response.status_code == 400


def test_employee_cannot_edit_own_advance(setup):
    own, _o, _owner, manager, _fm, employee, _e2, _fe = setup
    advance = make_advance(employee, own, created_by=manager)
    response = api(employee).patch(
        f"/api/v1/advances/{advance.pk}/", {"amount": 999}, format="json"
    )
    assert response.status_code == 403
    advance.refresh_from_db()
    assert advance.amount == Decimal("100000.00")
    assert AuditLog.objects.filter(action="advance.updated").count() == 0


def test_patch_forbidden_for_outsider(setup):
    own, _o, _owner, _m, _fm, employee, employee2, _fe = setup
    advance = make_advance(employee, own, created_by=employee)
    # employee2 cannot see the row; employees cannot edit advances at all.
    response = api(employee2).patch(f"/api/v1/advances/{advance.pk}/", {"amount": 1}, format="json")
    assert response.status_code == 403
