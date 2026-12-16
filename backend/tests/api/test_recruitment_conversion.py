"""HIRED candidate -> EMPLOYEE conversion tests."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.recruitment.models import Candidate, CandidateStatus

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    own = Branch.objects.create(name="C-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="C-Other", timezone="Asia/Tashkent")
    manager = User.objects.create_user(username="cmgr", full_name="C Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    owner = User.objects.create_superuser(
        username="cown", full_name="C Owner", password="x", role=Role.OWNER
    )
    employee = User.objects.create_user(username="cemp", full_name="C Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, manager, owner, employee


def api(user):
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def make_candidate(branch, created_by, *, status=CandidateStatus.HIRED, phone="+998901234567"):
    return Candidate.objects.create(
        full_name="Yangi Xodim",
        phone=phone,
        position="Pizzachi",
        branch=branch,
        status=status,
        created_by=created_by,
    )


def convert_url(candidate):
    return f"/api/v1/recruitment/candidates/{candidate.pk}/convert/"


def test_manager_converts_hired_candidate(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(own, owner)
    response = api(manager).post(convert_url(candidate), {}, format="json")
    assert response.status_code == 201
    raw = response.data["temporary_password"]
    assert raw
    candidate.refresh_from_db()
    converted = candidate.converted_employee
    assert converted is not None
    assert converted.role == Role.EMPLOYEE
    assert converted.full_name == "Yangi Xodim"
    assert converted.check_password(raw)
    assert converted.must_change_password
    assert BranchMembership.objects.filter(
        user=converted, branch=own, role=BranchRole.MEMBER, is_active=True
    ).exists()
    assert response.data["employee_id"] == str(converted.pk)
    listed = api(manager).get(f"/api/v1/recruitment/candidates/{candidate.pk}/").data
    assert str(listed["converted_employee"]) == str(converted.pk)
    # The raw password is returned once but never written to the audit trail.
    log = AuditLog.objects.get(action="candidate.converted")
    assert str(converted.pk) in str(log.payload)
    assert raw not in str(log.payload)


def test_conversion_rejects_non_hired_candidate(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(own, owner, status=CandidateStatus.APPROVED)
    response = api(manager).post(convert_url(candidate), {}, format="json")
    assert response.status_code == 400
    assert User.objects.filter(role=Role.EMPLOYEE).count() == 1


def test_conversion_happens_only_once(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(own, owner)
    first = api(manager).post(convert_url(candidate), {}, format="json")
    assert first.status_code == 201
    second = api(manager).post(convert_url(candidate), {}, format="json")
    assert second.status_code == 400
    assert User.objects.filter(role=Role.EMPLOYEE).count() == 2  # seeded + one created


def test_manager_cannot_convert_other_branch_candidate(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(other, owner)
    response = api(manager).post(convert_url(candidate), {}, format="json")
    assert response.status_code == 404
    candidate.refresh_from_db()
    assert candidate.converted_employee is None


def test_employee_cannot_convert_candidate(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(own, owner)
    response = api(employee).post(convert_url(candidate), {}, format="json")
    assert response.status_code == 404
    candidate.refresh_from_db()
    assert candidate.converted_employee is None


def test_owner_can_convert_with_username_override(setup):
    own, other, manager, owner, employee = setup
    candidate = make_candidate(own, owner)
    response = api(owner).post(convert_url(candidate), {"username": "custom-pizza"}, format="json")
    assert response.status_code == 201
    candidate.refresh_from_db()
    assert candidate.converted_employee.username == "custom-pizza"


def test_conversion_reuses_existing_phone_guard(setup):
    own, other, manager, owner, employee = setup
    existing = User.objects.create_user(
        username="existing", full_name="Existing", role=Role.EMPLOYEE, phone="+998901234567"
    )
    BranchMembership.objects.create(
        user=existing, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    candidate = make_candidate(own, owner)
    response = api(manager).post(convert_url(candidate), {}, format="json")
    assert response.status_code == 400
    candidate.refresh_from_db()
    assert candidate.converted_employee is None
