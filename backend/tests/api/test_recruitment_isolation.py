"""Recruitment branch isolation tests for MANAGER."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.branches.models import Branch
from apps.recruitment.models import Candidate, CandidateStatus

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    own = Branch.objects.create(name="R-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="R-Other", timezone="Asia/Tashkent")
    manager = User.objects.create_user(username="rmgr", full_name="R Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    owner = User.objects.create_superuser(
        username="rown", full_name="R Owner", password="x", role=Role.OWNER
    )
    return own, other, manager, owner


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_manager_scoped_candidate_crud(setup):
    own, other, manager, owner = setup
    response = api(manager).post(
        "/api/v1/recruitment/candidates/",
        {
            "full_name": "Nomzod",
            "phone": "+998901111111",
            "position": "Pizzachi",
            "branch": str(own.pk),
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.data["status"] == CandidateStatus.NEW
    candidate_id = response.data["id"]
    assert api(manager).get(f"/api/v1/recruitment/candidates/{candidate_id}/").status_code == 200
    updated = api(manager).patch(
        f"/api/v1/recruitment/candidates/{candidate_id}/",
        {"status": CandidateStatus.REVIEWING, "notes": "Batafsil"},
        format="json",
    )
    assert updated.status_code == 200
    assert updated.data["status"] == CandidateStatus.REVIEWING
    assert updated.data["notes"] == "Batafsil"
    invalid = api(manager).patch(
        f"/api/v1/recruitment/candidates/{candidate_id}/", {"status": "UNKNOWN"}, format="json"
    )
    assert invalid.status_code == 400
    assert api(manager).get("/api/v1/recruitment/candidates/").data["count"] == 1
    denied = api(manager).post(
        "/api/v1/recruitment/candidates/",
        {"full_name": "X", "phone": "+998902222222", "position": "X", "branch": str(other.pk)},
        format="json",
    )
    assert denied.status_code == 403


def test_manager_cannot_see_other_branch_candidate(setup):
    own, other, manager, owner = setup
    candidate = Candidate.objects.create(
        full_name="Other", phone="+998903333333", position="X", branch=other, created_by=owner
    )
    assert api(manager).get("/api/v1/recruitment/candidates/").data["count"] == 0
    assert api(manager).get(f"/api/v1/recruitment/candidates/{candidate.pk}/").status_code == 404


def test_owner_sees_all(setup):
    own, other, manager, owner = setup
    Candidate.objects.create(full_name="A", phone="1", position="X", branch=own, created_by=owner)
    Candidate.objects.create(full_name="B", phone="2", position="X", branch=other, created_by=owner)
    assert api(owner).get("/api/v1/recruitment/candidates/").data["count"] == 2
