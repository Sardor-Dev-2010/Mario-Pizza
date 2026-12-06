"""Reusable read operations for branch-scoped authorization and policy lookup."""

import uuid
from datetime import datetime

from django.db.models import Q

from apps.accounts.models import BranchMembership, BranchRole, Role
from apps.branches.models import AttendancePolicy, Geofence


def get_active_branch_ids(user) -> set[uuid.UUID]:
    if not user.is_authenticated:
        return set()
    return set(
        BranchMembership.objects.filter(
            user=user, is_active=True, role__in=BranchRole.values
        ).values_list("branch_id", flat=True)
    )


def get_manager_branch_ids(user) -> set[uuid.UUID]:
    if not user.is_authenticated:
        return set()
    # Manager-level scope requires the MANAGER role AND a manager membership.
    if getattr(user, "role", None) != Role.MANAGER:
        return set()
    return set(
        BranchMembership.objects.filter(
            user=user,
            is_active=True,
            role__in=[BranchRole.MANAGER],
        ).values_list("branch_id", flat=True)
    )


def get_active_policy(branch, at: datetime | None = None) -> AttendancePolicy | None:
    from django.utils import timezone

    moment = at or timezone.now()
    return (
        AttendancePolicy.objects.filter(
            branch=branch,
            is_active=True,
            effective_from__lte=moment,
        )
        .filter(Q(effective_to__isnull=True) | Q(effective_to__gt=moment))
        .order_by("-effective_from")
        .first()
    )


def get_active_geofences(branch):
    return Geofence.objects.filter(branch=branch, is_active=True).order_by("name")
