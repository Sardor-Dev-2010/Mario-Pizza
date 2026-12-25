"""Reusable DRF permission classes for RBAC and branch-scoped authorization.

Exactly three business roles exist: OWNER, MANAGER, EMPLOYEE. OWNER has global
authority. No extra roles are used. Django `is_superuser`/`is_staff` are technical
flags for the built-in admin and are NOT consulted for business authorization.
"""

from typing import Any

from apps.accounts.models import BranchMembership, BranchRole, Role
from common.exceptions.domain import PermissionDeniedError
from common.permissions.roles import is_business_owner

# Branch membership level (not a user role): managers of a branch.
BRANCH_MANAGER_ROLES: tuple[str, ...] = (BranchRole.MANAGER,)
BRANCH_MEMBER_ROLES: tuple[str, ...] = (
    BranchRole.MEMBER,
    BranchRole.MANAGER,
)


def _is_privileged(user) -> bool:
    """Global authority == OWNER (single source of truth)."""
    return is_business_owner(user)


class IsOwner:
    """DRF permission: OWNER only."""

    message = "Owner access is required."

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated or not user.is_active:
            return False
        return _is_privileged(user)

    def has_object_permission(self, request, view, obj) -> bool:
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated or not user.is_active:
            return False
        return _is_privileged(user)


class IsManagerOrAbove:
    """DRF permission: manager-level access required for a branch context.

    The target branch is resolved from ``view.branch_id`` (attribute) or the
    ``branch_id`` URL kwarg on the view. OWNER bypasses the check.
    """

    message = "Manager access to this branch is required."

    def _branch_id(self, request, view) -> Any:
        branch_id = getattr(view, "branch_id", None)
        if branch_id is None:
            branch_id = (getattr(view, "kwargs", None) or {}).get("branch_id")
        return branch_id

    @staticmethod
    def _branch_of(obj) -> Any:
        branch = getattr(obj, "branch", None)
        branch_id = getattr(obj, "branch_id", None)
        if branch_id is None and branch is not None:
            branch_id = branch.pk
        if branch_id is None:
            record = getattr(obj, "record", None)
            if record is not None:
                branch_id = getattr(record, "branch_id", None)
                if branch_id is None and getattr(record, "branch", None) is not None:
                    branch_id = record.branch.pk
        return branch_id

    def _grants_access(self, user, branch_id, *, allow_unscoped: bool = True) -> bool:
        if user is None or not user.is_authenticated or not user.is_active:
            return False
        if _is_privileged(user):
            return True
        # Manager-level authority requires the MANAGER role AND a manager membership.
        if getattr(user, "role", None) != Role.MANAGER:
            return False
        queryset = BranchMembership.objects.filter(
            user=user,
            is_active=True,
            role__in=BRANCH_MANAGER_ROLES,
        )
        if branch_id is None:
            # Endpoint-level check for lists/details without a branch in the URL.
            # Object-level checks always pass a concrete branch and stay strict.
            return allow_unscoped and queryset.exists()
        return queryset.filter(branch_id=branch_id).exists()

    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated or not user.is_active:
            return False
        if _is_privileged(user):
            return True
        return self._grants_access(user, self._branch_id(request, view))

    def has_object_permission(self, request, view, obj) -> bool:
        user = getattr(request, "user", None)
        return self._grants_access(user, self._branch_of(obj), allow_unscoped=False)


class HasBranchAccess:
    """DRF object permission: own employee record, branch manager, or OWNER."""

    message = "You do not have access to this branch."

    def has_permission(self, request, view) -> bool:
        # Branch/ownership authorization is enforced per object in
        # has_object_permission; IsAuthenticated gates the view level.
        return True

    @staticmethod
    def _employee_id(obj) -> Any:
        employee = getattr(obj, "employee", None)
        if employee is None:
            return None
        return employee.pk if hasattr(employee, "pk") else employee

    @staticmethod
    def _branch_of(obj) -> Any:
        branch = getattr(obj, "branch", None)
        branch_id = getattr(obj, "branch_id", None)
        if branch_id is None and branch is not None:
            branch_id = branch.pk
        if branch_id is None:
            record = getattr(obj, "record", None)
            if record is not None:
                branch_id = getattr(record, "branch_id", None)
                if branch_id is None and getattr(record, "branch", None) is not None:
                    branch_id = record.branch.pk
        return branch_id

    def has_object_permission(self, request, view, obj) -> bool:
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated or not user.is_active:
            return False
        branch_id = self._branch_of(obj)
        if branch_id is None:
            return False
        if _is_privileged(user):
            return True
        if (
            getattr(user, "role", None) == Role.MANAGER
            and BranchMembership.objects.filter(
                user=user,
                branch_id=branch_id,
                is_active=True,
                role__in=BRANCH_MANAGER_ROLES,
            ).exists()
        ):
            return True
        employee_id = self._employee_id(obj)
        if employee_id is None or employee_id != user.pk:
            return False
        return BranchMembership.objects.filter(
            user=user,
            branch_id=branch_id,
            is_active=True,
            role__in=BRANCH_MEMBER_ROLES,
        ).exists()


def deny_permission(message: str = "You do not have access to this branch.") -> None:
    """Raise the domain-level denial used by services and permissions alike."""
    raise PermissionDeniedError(message)
