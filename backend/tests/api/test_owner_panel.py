"""OWNER panel backend API: branch CRUD + audit log access."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.models import Role, User

pytestmark = pytest.mark.django_db


@pytest.fixture
def owner():
    return User.objects.create_superuser(
        username="oa", full_name="Owner", password="x", role=Role.OWNER
    )


@pytest.fixture
def manager():
    return User.objects.create_user(username="om", full_name="Manager", role=Role.MANAGER)


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_owner_creates_and_updates_branch(owner):
    response = api(owner).post(
        "/api/v1/branches/",
        {"name": "QA Filial", "timezone": "Asia/Tashkent", "address": "Toshkent"},
        format="json",
    )
    assert response.status_code == 201
    branch_id = response.data["id"]
    patch = api(owner).patch(f"/api/v1/branches/{branch_id}/", {"is_active": False}, format="json")
    assert patch.status_code == 200


def test_manager_cannot_create_or_update_branch(manager):
    assert api(manager).post("/api/v1/branches/", {"name": "X"}, format="json").status_code == 403
    assert (
        api(manager)
        .patch(
            "/api/v1/branches/00000000-0000-0000-0000-000000000000/", {"name": "X"}, format="json"
        )
        .status_code
        == 403
    )


def test_audit_log_scoped_access(owner, manager):
    assert api(owner).get("/api/v1/audit/").status_code == 200
    # MANAGER is allowed only within assigned branches (see scoped test below).
    assert api(manager).get("/api/v1/audit/").status_code == 200


def test_manager_audit_scoped_to_own_branch(owner, manager):
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.audit.models import AuditLog
    from apps.branches.models import Branch

    own = Branch.objects.create(name="Audit-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="Audit-Other", timezone="Asia/Tashkent")
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    AuditLog.objects.create(actor=owner, action="a", entity_type="User", entity_id="1", branch=own)
    AuditLog.objects.create(
        actor=owner, action="b", entity_type="User", entity_id="2", branch=other
    )
    response = api(manager).get("/api/v1/audit/")
    assert response.status_code == 200
    assert response.data["count"] == 1


def test_manager_audit_does_not_receive_payload(owner, manager):
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.audit.models import AuditLog
    from apps.branches.models import Branch

    branch = Branch.objects.create(name="Safe-Audit", timezone="Asia/Tashkent")
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    AuditLog.objects.create(
        actor=owner,
        action="compensation.adjustment.created",
        entity_type="CompensationAdjustment",
        entity_id="1",
        payload={"amount": "1000", "note": "sensitive"},
        branch=branch,
    )
    response = api(manager).get("/api/v1/audit/")
    assert response.status_code == 200
    row = response.data["results"][0]
    assert row["payload"] == {}
    assert "sensitive" not in str(row)
