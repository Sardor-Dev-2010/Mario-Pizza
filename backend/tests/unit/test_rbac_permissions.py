"""Stage 3: RBAC permission class tests."""

import pytest
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from apps.accounts.models import User
from apps.branches.models import Branch
from common.permissions.permissions import (
    HasBranchAccess,
    IsManagerOrAbove,
    IsOwner,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(username="admin", full_name="Admin User", password="pass")


@pytest.fixture
def manager_user() -> User:
    return User.objects.create_user(
        username="manager", full_name="Manager User", role="MANAGER", password="pass"
    )


@pytest.fixture
def employee_user() -> User:
    return User.objects.create_user(
        username="employee", full_name="Employee User", role="EMPLOYEE", password="pass"
    )


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Test Branch", timezone="Asia/Tashkent")


@pytest.fixture
def factory() -> APIRequestFactory:
    return APIRequestFactory()


def _make_request(factory, user, method="GET", path="/") -> Request:
    django_request = getattr(factory, method.lower())(path)
    django_request.user = user
    request = Request(django_request)
    request.user = user
    return request


def test_is_admin_allows_superuser(admin_user, factory) -> None:
    perm = IsOwner()
    request = _make_request(factory, admin_user)
    assert perm.has_permission(request, None) is True


def test_is_admin_denies_non_admin(manager_user, factory) -> None:
    perm = IsOwner()
    request = _make_request(factory, manager_user)
    assert perm.has_permission(request, None) is False


def test_is_manager_or_above_allows_admin(admin_user, branch, factory) -> None:
    perm = IsManagerOrAbove()
    request = _make_request(factory, admin_user)

    class DummyView:
        branch_id = branch.pk
        kwargs = {}

    assert perm.has_permission(request, DummyView()) is True


def test_is_manager_or_above_allows_branch_manager(manager_user, branch, factory) -> None:
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=manager_user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    perm = IsManagerOrAbove()
    request = _make_request(factory, manager_user)

    class DummyView:
        branch_id = branch.pk
        kwargs = {}

    assert perm.has_permission(request, DummyView()) is True


def test_is_manager_or_above_denies_employee_in_branch(employee_user, branch, factory) -> None:
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=employee_user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    perm = IsManagerOrAbove()
    request = _make_request(factory, employee_user)

    class DummyView:
        branch_id = branch.pk
        kwargs = {}

    assert perm.has_permission(request, DummyView()) is False


def test_is_manager_or_above_denies_manager_of_other_branch(manager_user, factory) -> None:
    other_branch = Branch.objects.create(name="Other", timezone="Asia/Tashkent")
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=manager_user, branch=other_branch, role=BranchRole.MANAGER, is_active=True
    )
    perm = IsManagerOrAbove()
    request = _make_request(factory, manager_user)

    class DummyView:
        branch_id = Branch.objects.create(name="Target", timezone="Asia/Tashkent").pk
        kwargs = {}

    assert perm.has_permission(request, DummyView()) is False


def test_has_branch_access_employee_own_record(employee_user, branch, factory) -> None:
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.attendance.models import AttendanceRecord

    BranchMembership.objects.create(
        user=employee_user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    record = AttendanceRecord.objects.create(
        employee=employee_user, branch=branch, work_date="2026-01-01", idempotency_key="k1"
    )
    perm = HasBranchAccess()
    request = _make_request(factory, employee_user)
    assert perm.has_object_permission(request, None, record) is True


def test_has_branch_access_manager_can_see_employee_record(
    manager_user, branch, employee_user, factory
) -> None:
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.attendance.models import AttendanceRecord

    BranchMembership.objects.create(
        user=manager_user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    BranchMembership.objects.create(
        user=employee_user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    record = AttendanceRecord.objects.create(
        employee=employee_user, branch=branch, work_date="2026-01-01", idempotency_key="k2"
    )
    perm = HasBranchAccess()
    request = _make_request(factory, manager_user)
    assert perm.has_object_permission(request, None, record) is True


def test_has_branch_access_employee_cannot_see_other_employee(
    employee_user, other_employee, branch, factory
) -> None:
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.attendance.models import AttendanceRecord

    BranchMembership.objects.create(
        user=employee_user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    BranchMembership.objects.create(
        user=other_employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    record = AttendanceRecord.objects.create(
        employee=other_employee, branch=branch, work_date="2026-01-01", idempotency_key="k3"
    )
    perm = HasBranchAccess()
    request = _make_request(factory, employee_user)
    assert perm.has_object_permission(request, None, record) is False


@pytest.fixture
def other_employee() -> User:
    return User.objects.create_user(
        username="employee2", full_name="Employee Two", role="EMPLOYEE", password="pass"
    )


def test_has_branch_access_denies_inactive_membership(employee_user, branch, factory) -> None:
    from apps.accounts.models import BranchMembership, BranchRole
    from apps.attendance.models import AttendanceRecord

    BranchMembership.objects.create(
        user=employee_user, branch=branch, role=BranchRole.MEMBER, is_active=False
    )
    record = AttendanceRecord.objects.create(
        employee=employee_user, branch=branch, work_date="2026-01-01", idempotency_key="k4"
    )
    perm = HasBranchAccess()
    request = _make_request(factory, employee_user)
    assert perm.has_object_permission(request, None, record) is False


def test_has_branch_access_denies_no_membership(employee_user, branch, factory) -> None:
    from apps.attendance.models import AttendanceRecord

    record = AttendanceRecord.objects.create(
        employee=employee_user, branch=branch, work_date="2026-01-01", idempotency_key="k5"
    )
    perm = HasBranchAccess()
    request = _make_request(factory, employee_user)
    assert perm.has_object_permission(request, None, record) is False


def test_manager_or_above_allows_endpoint_check_without_branch_context(
    manager_user, branch, factory
) -> None:
    """List/detail endpoints scope inside the queryset, so any manager membership is enough."""
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=manager_user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    perm = IsManagerOrAbove()
    request = _make_request(factory, manager_user)

    class DummyView:
        kwargs = {"event_id": "00000000-0000-0000-0000-000000000000"}

    assert perm.has_permission(request, DummyView()) is True


def test_manager_or_above_denies_object_without_branch(manager_user, branch, factory) -> None:
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=manager_user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    perm = IsManagerOrAbove()
    request = _make_request(factory, manager_user)

    class ObjectWithoutBranch:
        pass

    assert perm.has_object_permission(request, None, ObjectWithoutBranch()) is False
