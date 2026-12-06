"""Branch domain operations. All branch authorization decisions live here."""

from typing import Any

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole
from apps.branches.models import AttendancePolicy, Branch, Geofence
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.permissions.roles import is_business_owner


def assert_branch_access(
    user,
    branch: Branch,
    *,
    require_manager: bool = False,
    require_admin: bool = False,
) -> None:
    """Verify that `user` may act on `branch`. Never trust client-supplied role data."""
    if not user.is_authenticated or not user.is_active:
        raise PermissionDeniedError("Authentication is required for branch access.")
    if is_business_owner(user):
        return
    if require_admin:
        raise PermissionDeniedError("Administrator role is required.")
    allowed = get_manager_branch_ids(user) if require_manager else get_active_branch_ids(user)
    if branch.pk not in allowed:
        raise PermissionDeniedError(f"User has no access to branch {branch.name}.")


def assert_manager_access(user, branch: Branch) -> None:
    assert_branch_access(user, branch, require_manager=True)


@transaction.atomic
def create_branch(*, actor, name: str, timezone_name: str, address: str = "") -> Branch:
    if not is_business_owner(actor):
        raise PermissionDeniedError("Only administrators can create branches.")
    branch = Branch(name=name, timezone=timezone_name, address=address)
    try:
        branch.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    branch.save()
    return branch


@transaction.atomic
def assign_membership(
    *, actor, user, branch: Branch, role: str = BranchRole.MEMBER
) -> BranchMembership:
    if not is_business_owner(actor):
        raise PermissionDeniedError("Only administrators can assign branch memberships.")
    if role not in BranchRole.values:
        raise ValidationError(f"Invalid branch role: {role}")
    membership = BranchMembership(user=user, branch=branch, role=role)
    try:
        membership.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    membership.save()
    return membership


@transaction.atomic
def create_geofence(
    *,
    actor,
    branch: Branch,
    name: str,
    latitude: Any,
    longitude: Any,
    radius_meters: int,
) -> Geofence:
    assert_branch_access(actor, branch, require_manager=True)
    geofence = Geofence(
        branch=branch,
        name=name,
        latitude=latitude,
        longitude=longitude,
        radius_meters=radius_meters,
    )
    try:
        geofence.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    geofence.save()
    return geofence


@transaction.atomic
def set_attendance_policy(
    *,
    actor,
    branch: Branch,
    grace_period_minutes: int,
    require_gps: bool = True,
    max_gps_accuracy_meters: int = 100,
    effective_from=None,
) -> AttendancePolicy:
    """Replace the active policy with a new version, preserving old rows as history."""
    assert_branch_access(actor, branch, require_manager=True)
    locked = list(
        AttendancePolicy.objects.select_for_update()
        .filter(branch=branch, is_active=True)
        .values_list("pk", flat=True)
    )
    if locked:
        AttendancePolicy.objects.filter(pk__in=locked).update(is_active=False)
    policy = AttendancePolicy(
        branch=branch,
        grace_period_minutes=grace_period_minutes,
        require_gps=require_gps,
        max_gps_accuracy_meters=max_gps_accuracy_meters,
        effective_from=effective_from or timezone.now(),
    )
    try:
        policy.full_clean()
    except DjangoValidationError as exc:
        raise ValidationError(str(exc)) from exc
    policy.save()
    return policy
