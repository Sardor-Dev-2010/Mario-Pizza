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


def test_audit_log_owner_only(owner, manager):
    assert api(owner).get("/api/v1/audit/").status_code == 200
    assert api(manager).get("/api/v1/audit/").status_code == 403
