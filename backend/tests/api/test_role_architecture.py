"""Strict three-role architecture: OWNER / MANAGER / EMPLOYEE only."""

import pytest
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from apps.accounts.models import BranchRole, Role, User
from common.permissions.roles import is_business_owner, is_employee, is_manager

pytestmark = pytest.mark.django_db


@pytest.fixture
def owner() -> User:
    return User.objects.create_superuser(username="role_owner", full_name="Owner", password="x")


@pytest.fixture
def manager() -> User:
    return User.objects.create_user(username="role_mgr", full_name="Manager", role=Role.MANAGER)


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(username="role_emp", full_name="Employee", role=Role.EMPLOYEE)


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_exactly_three_business_roles() -> None:
    assert list(Role.values) == ["EMPLOYEE", "MANAGER", "OWNER"]
    for extra in ("ADMIN", "DIRECTOR", "SYSTEM_ADMIN", "SUPER_ADMIN", "ROOT"):
        assert extra not in Role.values


def test_branch_membership_not_user_role() -> None:
    assert list(BranchRole.values) == ["MEMBER", "MANAGER"]
    assert "ADMIN" not in BranchRole.values


def test_owner_is_only_business_owner(owner, manager, employee) -> None:
    assert is_business_owner(owner)
    assert not is_business_owner(manager)
    assert not is_business_owner(employee)
    assert is_manager(manager)
    assert is_employee(employee)


def test_django_superuser_is_not_business_role() -> None:
    """is_superuser is technical; only role==OWNER grants business authority."""
    tech = User.objects.create_user(username="tech_su", full_name="Tech", role=Role.EMPLOYEE)
    tech.is_superuser = True
    tech.is_staff = True
    tech.save()
    assert not is_business_owner(tech)


def test_unknown_role_rejected_by_db_constraint() -> None:
    for bad in ("DIRECTOR", "ADMIN", "SYSTEM_ADMIN", "SUPER_ADMIN", "ROOT"):
        with pytest.raises(IntegrityError):
            with transaction.atomic():
                User.objects.create(username=f"bad_{bad}", full_name="Bad", role=bad)


def test_owner_global_endpoints(owner) -> None:
    for path in (
        "/api/v1/branches/",
        "/api/v1/employees/",
        "/api/v1/analytics/overview/",
        "/api/v1/compensation/reports/summary/",
        "/api/v1/tasks/reports/summary/",
    ):
        assert api(owner).get(path).status_code == 200, path


def test_manager_cannot_create_branch(manager) -> None:
    response = api(manager).post(
        "/api/v1/branches/", {"name": "Forbidden", "timezone": "Asia/Tashkent"}, format="json"
    )
    assert response.status_code in (403, 405)


def test_manager_cannot_change_role(manager, employee) -> None:
    response = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/role/", {"role": "MANAGER"}, format="json"
    )
    assert response.status_code in (403, 404)


def test_manager_cannot_assign_owner_or_manager(manager, employee) -> None:
    # Even with no employee-creation endpoint, role-change path is owner-only.
    assert api(manager).patch(
        f"/api/v1/employees/{employee.pk}/role/", {"role": "OWNER"}, format="json"
    ).status_code in (403, 404)
    assert api(manager).patch(
        f"/api/v1/employees/{employee.pk}/role/", {"role": "MANAGER"}, format="json"
    ).status_code in (403, 404)


def test_unknown_role_rejected_on_change(owner, employee) -> None:
    response = api(owner).patch(
        f"/api/v1/employees/{employee.pk}/role/", {"role": "ADMIN"}, format="json"
    )
    assert response.status_code == 400


def test_employee_self_only(employee) -> None:
    assert api(employee).get("/api/v1/compensation/reports/summary/").status_code == 403
    assert api(employee).get("/api/v1/tasks/reports/branches/").status_code == 403
    assert api(employee).get("/api/v1/tasks/reports/employees/").status_code == 403


def test_authentication_regression(employee) -> None:
    from rest_framework_simplejwt.tokens import RefreshToken

    token = RefreshToken.for_user(employee)
    client = APIClient()
    response = client.get("/api/v1/auth/me/", HTTP_AUTHORIZATION=f"Bearer {token.access_token}")
    assert response.status_code == 200
    assert response.data["user"]["role"] == Role.EMPLOYEE


# --- Employee creation: strict, no privilege escalation (requirement #4/#11) ---
@pytest.fixture
def branch():
    from apps.branches.models import Branch

    return Branch.objects.create(name="CB", timezone="Asia/Tashkent")


def _membership(user, branch, role="MANAGER"):
    from apps.accounts.models import BranchMembership

    return BranchMembership.objects.create(user=user, branch=branch, role=role, is_active=True)


def test_manager_creates_employee_only_in_own_branch(manager, branch) -> None:
    _membership(manager, branch, "MANAGER")
    response = api(manager).post(
        "/api/v1/employees/",
        {"username": "new_emp", "full_name": "New", "branch_id": str(branch.pk), "role": "OWNER"},
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["role"] == "EMPLOYEE"
    created = User.objects.get(username="new_emp")
    assert created.role == Role.EMPLOYEE
    m = created.branch_memberships.get(branch=branch)
    assert m.role == "MEMBER"


def test_manager_cannot_create_in_other_branch(manager, branch) -> None:
    from apps.branches.models import Branch

    other = Branch.objects.create(name="Other", timezone="Asia/Tashkent")
    _membership(manager, branch, "MANAGER")
    response = api(manager).post(
        "/api/v1/employees/",
        {"username": "x", "full_name": "X", "branch_id": str(other.pk)},
        format="json",
    )
    assert response.status_code == 403


def test_manager_cannot_create_manager_or_owner(manager, branch) -> None:
    _membership(manager, branch, "MANAGER")
    for target in ("MANAGER", "OWNER", "ADMIN"):
        response = api(manager).post(
            "/api/v1/employees/",
            {
                "username": f"u_{target}",
                "full_name": "X",
                "branch_id": str(branch.pk),
                "role": target,
            },
            format="json",
        )
        # role ignored -> always EMPLOYEE; never creates manager/owner/admin
        assert response.status_code == 201, target
        assert User.objects.get(username=f"u_{target}").role == Role.EMPLOYEE


def test_employee_cannot_create(employee, branch) -> None:
    response = api(employee).post(
        "/api/v1/employees/",
        {"username": "nope", "full_name": "X", "branch_id": str(branch.pk)},
        format="json",
    )
    assert response.status_code == 403


def test_owner_creates_employee_any_branch(owner, branch) -> None:
    response = api(owner).post(
        "/api/v1/employees/",
        {"username": "own_made", "full_name": "X", "branch_id": str(branch.pk)},
        format="json",
    )
    assert response.status_code == 201
    assert User.objects.get(username="own_made").role == Role.EMPLOYEE
