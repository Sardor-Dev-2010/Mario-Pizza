"""Phase 22 Department module: RBAC, uniqueness, soft delete, employee integration."""

import pytest
from django.db import IntegrityError, transaction
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.departments.models import Department

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    own = Branch.objects.create(name="D-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="D-Other", timezone="Asia/Tashkent")
    owner = User.objects.create_superuser(
        username="down", full_name="D Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="dmgr", full_name="D Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="demp", full_name="D Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, owner, manager, employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def test_owner_full_department_lifecycle(setup):
    own, _other, owner, _manager, _employee = setup
    created = api(owner).post(
        "/api/v1/departments/",
        {"name": "Pizzachilar", "description": "Smena", "branch": str(own.pk)},
        format="json",
    )
    assert created.status_code == 201
    dept_id = created.data["id"]
    assert str(created.data["branch"]) == str(own.pk)
    assert created.data["branch_name"] == "D-Own"
    assert created.data["employee_count"] == 0

    patched = api(owner).patch(
        f"/api/v1/departments/{dept_id}/", {"description": "Yangi"}, format="json"
    )
    assert patched.status_code == 200
    assert patched.data["description"] == "Yangi"

    deleted = api(owner).delete(f"/api/v1/departments/{dept_id}/")
    assert deleted.status_code == 200
    assert deleted.data["is_active"] is False
    # Soft delete: row still exists.
    assert Department.objects.filter(pk=dept_id, is_active=False).exists()

    actions = set(
        AuditLog.objects.filter(entity_type="Department", entity_id=str(dept_id)).values_list(
            "action", flat=True
        )
    )
    assert actions == {"department.created", "department.updated", "department.deactivated"}


def test_active_name_unique_per_branch_and_global(setup):
    own, other, owner, _manager, _employee = setup
    assert (
        api(owner)
        .post("/api/v1/departments/", {"name": "Kassa", "branch": str(own.pk)}, format="json")
        .status_code
        == 201
    )
    # Same name, same branch -> conflict.
    assert (
        api(owner)
        .post("/api/v1/departments/", {"name": "Kassa", "branch": str(own.pk)}, format="json")
        .status_code
        == 409
    )
    # Same name, other branch -> allowed.
    assert (
        api(owner)
        .post("/api/v1/departments/", {"name": "Kassa", "branch": str(other.pk)}, format="json")
        .status_code
        == 201
    )
    # Global (branch-less) departments have their own unique scope.
    assert (
        api(owner).post("/api/v1/departments/", {"name": "Boshqaruv"}, format="json").status_code
        == 201
    )
    assert (
        api(owner).post("/api/v1/departments/", {"name": "Boshqaruv"}, format="json").status_code
        == 409
    )
    # Deactivated rows free the name for reuse.
    first = Department.objects.get(name="Kassa", branch=own)
    first.is_active = False
    first.save()
    assert (
        api(owner)
        .post("/api/v1/departments/", {"name": "Kassa", "branch": str(own.pk)}, format="json")
        .status_code
        == 201
    )
    # DB constraint backs the API check.
    with pytest.raises(IntegrityError), transaction.atomic():
        Department.objects.create(name="Boshqaruv", branch=None)


def test_manager_scoped_department_access(setup):
    own, other, owner, manager, _employee = setup
    own_dept = Department.objects.create(name="OwnD", branch=own)
    other_dept = Department.objects.create(name="OtherD", branch=other)
    global_dept = Department.objects.create(name="GlobalD", branch=None)

    listing = api(manager).get("/api/v1/departments/")
    assert listing.status_code == 200
    ids = {row["id"] for row in listing.data["results"]}
    assert str(own_dept.pk) in ids
    assert str(global_dept.pk) in ids
    assert str(other_dept.pk) not in ids

    # Manager can read own + global detail, not the other branch's.
    assert api(manager).get(f"/api/v1/departments/{own_dept.pk}/").status_code == 200
    assert api(manager).get(f"/api/v1/departments/{global_dept.pk}/").status_code == 200
    assert api(manager).get(f"/api/v1/departments/{other_dept.pk}/").status_code == 404

    # Write limited to own branches: no other branch, no global.
    assert (
        api(manager)
        .post(
            "/api/v1/departments/",
            {"name": "NewOwn", "branch": str(own.pk)},
            format="json",
        )
        .status_code
        == 201
    )
    assert (
        api(manager)
        .post(
            "/api/v1/departments/",
            {"name": "NewOther", "branch": str(other.pk)},
            format="json",
        )
        .status_code
        == 403
    )
    assert (
        api(manager).post("/api/v1/departments/", {"name": "NewGlobal"}, format="json").status_code
        == 403
    )
    # Manager cannot modify or delete a global department (read-only scope).
    assert (
        api(manager)
        .patch(f"/api/v1/departments/{global_dept.pk}/", {"description": "x"}, format="json")
        .status_code
        == 403
    )
    assert api(manager).delete(f"/api/v1/departments/{global_dept.pk}/").status_code == 403
    # Cross-branch IDOR: no update/delete either.
    assert (
        api(manager)
        .patch(f"/api/v1/departments/{other_dept.pk}/", {"description": "x"}, format="json")
        .status_code
        == 404
    )
    assert api(manager).delete(f"/api/v1/departments/{other_dept.pk}/").status_code == 404


def test_employee_has_no_department_module_access(setup):
    _own, _other, _owner, _manager, employee = setup
    Department.objects.create(name="Hidden", branch=None)
    assert api(employee).get("/api/v1/departments/").status_code == 403
    assert (
        api(employee).post("/api/v1/departments/", {"name": "X"}, format="json").status_code == 403
    )
    dept = Department.objects.first()
    assert api(employee).get(f"/api/v1/departments/{dept.pk}/").status_code == 403


def test_filters_search_ordering_pagination(setup):
    own, _other, owner, _manager, _employee = setup
    for index in range(3):
        Department.objects.create(name=f"Dept {index}", branch=own)
    Department.objects.create(name="Inactive one", branch=own, is_active=False)

    page1 = api(owner).get("/api/v1/departments/?page=1&page_size=2")
    assert page1.status_code == 200
    assert page1.data["count"] == 4
    assert len(page1.data["results"]) == 2
    assert page1.data["next"] is not None

    search = api(owner).get("/api/v1/departments/?search=Inactive")
    assert search.data["count"] == 1

    branch_filter = api(owner).get(f"/api/v1/departments/?branch_id={own.pk}")
    assert branch_filter.data["count"] == 4

    inactive = api(owner).get("/api/v1/departments/?is_active=false")
    assert inactive.data["count"] == 1

    ordered = api(owner).get("/api/v1/departments/?ordering=-name")
    names = [row["name"] for row in ordered.data["results"]]
    assert names == sorted(names, reverse=True)

    assert api(owner).get("/api/v1/departments/?ordering=secret").status_code == 400


def test_employee_assignment_and_directory_fields(setup):
    own, _other, owner, manager, employee = setup
    dept = Department.objects.create(name="Kechki smena", branch=own)

    # Assign through the employee update endpoint (OWNER).
    assigned = api(owner).patch(
        f"/api/v1/employees/{employee.pk}/update/",
        {"department_id": str(dept.pk)},
        format="json",
    )
    assert assigned.status_code == 200
    assert assigned.data["department_id"] == str(dept.pk)
    assert assigned.data["department_name"] == "Kechki smena"

    # Directory returns the required fields.
    directory = api(owner).get("/api/v1/employees/")
    row = next(
        item for item in directory.data["results"] if item["employee_id"] == str(employee.pk)
    )
    assert row["department_id"] == str(dept.pk)
    assert row["department_name"] == "Kechki smena"
    assert row["branch_id"] == str(own.pk)
    assert row["branch_name"] == "D-Own"
    assert row["department"] == "Kechki smena"

    # Employee sees the same on /auth/me/.
    me = api(employee).get("/api/v1/auth/me/")
    assert me.status_code == 200
    assert me.data["user"]["department_id"] == str(dept.pk)
    assert me.data["user"]["department_name"] == "Kechki smena"
    assert me.data["user"]["branch_id"] == str(own.pk)

    # Manager of the branch can assign too.
    reassign = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/update/", {"department_id": None}, format="json"
    )
    assert reassign.status_code == 200
    assert reassign.data["department_id"] is None

    # Validation: inactive department rejected.
    dept.is_active = False
    dept.save()
    assert (
        api(owner)
        .patch(
            f"/api/v1/employees/{employee.pk}/update/",
            {"department_id": str(dept.pk)},
            format="json",
        )
        .status_code
        == 400
    )


def test_department_branch_mismatch_assignment_rejected(setup):
    own, other, owner, _manager, employee = setup
    other_dept = Department.objects.create(name="Other branch dept", branch=other)
    response = api(owner).patch(
        f"/api/v1/employees/{employee.pk}/update/",
        {"department_id": str(other_dept.pk)},
        format="json",
    )
    assert response.status_code == 400
    assert "department" in str(response.data).lower()


def test_creating_department_never_auto_assigns_employees(setup):
    own, _other, owner, _manager, employee = setup
    assert Department.objects.count() == 0
    api(owner).post(
        "/api/v1/departments/", {"name": "Yangi bo'lim", "branch": str(own.pk)}, format="json"
    )
    employee.refresh_from_db()
    profile = getattr(employee, "employee_profile", None)
    assert profile is None or profile.department_id is None


def test_ordering_and_manager_branch_filter_isolation(setup):
    own, other, owner, manager, _employee = setup
    Department.objects.create(name="Mine", branch=own)
    Department.objects.create(name="Theirs", branch=other)
    # Owner can filter by any branch.
    assert api(owner).get(f"/api/v1/departments/?branch_id={other.pk}").data["count"] == 1
    # Manager filtering by a foreign branch is denied.
    assert api(manager).get(f"/api/v1/departments/?branch_id={other.pk}").status_code == 403
    assert api(manager).get(f"/api/v1/departments/?branch_id={own.pk}").data["count"] == 1
