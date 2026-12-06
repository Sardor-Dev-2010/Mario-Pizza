"""Group 2: branch, geofence, policy and membership tests."""

import uuid
from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole, Role
from apps.branches.models import AttendancePolicy, Branch, Geofence
from apps.branches.services import (
    assert_branch_access,
    assert_manager_access,
    assign_membership,
    create_branch,
    set_attendance_policy,
)
from common.exceptions.domain import PermissionDeniedError

User = get_user_model()


def make_user(username: str, role: str = Role.EMPLOYEE) -> User:
    return User.objects.create_user(username=username, full_name=username, role=role)


@pytest.mark.django_db
def test_branch_defaults_and_uuid_pk() -> None:
    branch = Branch.objects.create(name="Tashkent City")
    assert isinstance(branch.pk, uuid.UUID)
    assert branch.timezone == "Asia/Tashkent"
    assert branch.is_active is True


@pytest.mark.django_db
def test_invalid_timezone_is_rejected_by_validation() -> None:
    branch = Branch(name="Bad TZ", timezone="Mars/Olympus")
    with pytest.raises(ValidationError):
        branch.full_clean()


@pytest.mark.django_db
def test_branch_name_is_unique() -> None:
    Branch.objects.create(name="Same Name")
    with pytest.raises(IntegrityError), transaction.atomic():
        Branch.objects.create(name="Same Name")


@pytest.mark.django_db
def test_geofence_validation_and_uniqueness() -> None:
    branch = Branch.objects.create(name="Branch GF")
    geo = Geofence.objects.create(
        branch=branch,
        name="Main hall",
        latitude="41.299500",
        longitude="69.240100",
        radius_meters=150,
    )
    assert isinstance(geo.pk, uuid.UUID)

    bad = Geofence(
        branch=branch, name="Bad", latitude="91.000000", longitude="0.000000", radius_meters=100
    )
    with pytest.raises(ValidationError):
        bad.full_clean()

    with pytest.raises(IntegrityError), transaction.atomic():
        Geofence.objects.create(
            branch=branch,
            name="Main hall",
            latitude="41.300000",
            longitude="69.240000",
            radius_meters=100,
        )


@pytest.mark.django_db
def test_geofence_database_check_rejects_bad_radius() -> None:
    branch = Branch.objects.create(name="Branch Radius")
    with pytest.raises(IntegrityError), transaction.atomic():
        Geofence.objects.create(
            branch=branch, name="Zero", latitude=0, longitude=0, radius_meters=0
        )


@pytest.mark.django_db
def test_only_one_active_policy_per_branch_and_history_is_preserved() -> None:
    branch = Branch.objects.create(name="Policy Branch")
    admin = make_user("policy-admin", Role.OWNER)
    first = set_attendance_policy(actor=admin, branch=branch, grace_period_minutes=10)
    second = set_attendance_policy(actor=admin, branch=branch, grace_period_minutes=15)

    first.refresh_from_db()
    assert first.is_active is False
    assert second.is_active is True
    assert AttendancePolicy.objects.filter(branch=branch).count() == 2
    assert isinstance(second.pk, uuid.UUID)


@pytest.mark.django_db
def test_policy_effective_range_is_enforced() -> None:
    branch = Branch.objects.create(name="Policy Dates")
    now = timezone.now()
    with pytest.raises(IntegrityError), transaction.atomic():
        AttendancePolicy.objects.create(
            branch=branch,
            effective_from=now,
            effective_to=now - timedelta(minutes=1),
        )


@pytest.mark.django_db
def test_membership_uniqueness_is_active_only() -> None:
    branch = Branch.objects.create(name="Membership Branch")
    user = make_user("member-user")
    active = BranchMembership.objects.create(user=user, branch=branch, role=BranchRole.MEMBER)
    with pytest.raises(IntegrityError), transaction.atomic():
        BranchMembership.objects.create(user=user, branch=branch, role=BranchRole.MANAGER)

    active.is_active = False
    active.save(update_fields=["is_active"])
    historical = BranchMembership.objects.create(user=user, branch=branch, role=BranchRole.MANAGER)
    assert isinstance(historical.pk, uuid.UUID)
    assert BranchMembership.objects.filter(user=user, branch=branch).count() == 2


@pytest.mark.django_db
def test_manager_role_must_be_valid_at_database_level() -> None:
    branch = Branch.objects.create(name="Role Branch")
    user = make_user("role-user")
    with pytest.raises(IntegrityError), transaction.atomic():
        BranchMembership.objects.create(user=user, branch=branch, role="OWNER")


@pytest.mark.django_db
def test_branch_access_matrix() -> None:
    allowed = Branch.objects.create(name="Allowed")
    denied = Branch.objects.create(name="Denied")
    admin = make_user("admin-access", Role.OWNER)
    manager = make_user("manager-access", Role.MANAGER)
    employee = make_user("employee-access", Role.EMPLOYEE)

    assert_branch_access(admin, allowed, require_manager=True)
    with pytest.raises(PermissionDeniedError):
        assert_branch_access(employee, allowed)
    with pytest.raises(PermissionDeniedError):
        assert_manager_access(manager, allowed)

    assign_membership(actor=admin, user=manager, branch=allowed, role=BranchRole.MANAGER)
    assign_membership(actor=admin, user=employee, branch=allowed)
    assert_manager_access(manager, allowed)
    assert_branch_access(employee, allowed)
    with pytest.raises(PermissionDeniedError):
        assert_branch_access(employee, denied)
    with pytest.raises(PermissionDeniedError):
        assert_manager_access(manager, denied)


@pytest.mark.django_db
def test_non_admin_cannot_create_branch() -> None:
    manager = make_user("manager-no-create", Role.MANAGER)
    with pytest.raises(PermissionDeniedError):
        create_branch(actor=manager, name="Nope", timezone_name="Asia/Tashkent")
