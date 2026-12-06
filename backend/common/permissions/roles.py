"""Single source of truth for global business authority and role scopes.

Exactly three business roles exist: OWNER, MANAGER, EMPLOYEE.
Only OWNER has global business authority. Django `is_superuser` / `is_staff` are
technical flags for the built-in admin site and are NOT used to grant business scope.
MANAGER is limited to explicitly assigned branches. EMPLOYEE is self-scoped.
"""

from apps.accounts.models import BUSINESS_OWNER_ROLES, Role


def is_business_owner(user) -> bool:
    """Global business authority == explicit OWNER role only."""
    if not getattr(user, "is_authenticated", False):
        return False
    if not getattr(user, "is_active", True):
        return False
    return getattr(user, "role", None) in BUSINESS_OWNER_ROLES


def is_owner(user) -> bool:
    """Alias for ``is_business_owner``."""
    return is_business_owner(user)


def is_manager(user) -> bool:
    return (
        getattr(user, "is_authenticated", False)
        and getattr(user, "is_active", True)
        and getattr(user, "role", None) == Role.MANAGER
    )


def is_employee(user) -> bool:
    return getattr(user, "is_authenticated", False) and getattr(user, "role", None) == Role.EMPLOYEE
