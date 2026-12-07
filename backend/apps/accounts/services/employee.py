"""Employee 360 business operations: permissions, updates and status transitions."""

from django.db import transaction

from apps.accounts.models import BranchMembership, EmploymentStatus, Role, User
from apps.accounts.selectors import get_or_create_profile
from apps.accounts.services.password_auth import assign_temporary_password, normalize_phone
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.permissions.roles import is_business_owner


def _primary_branch(employee: User) -> Branch | None:
    membership = (
        BranchMembership.objects.filter(user=employee, is_active=True)
        .select_related("branch")
        .first()
    )
    return membership.branch if membership else None


def assert_employee_view(actor: User, employee: User) -> None:
    """View permission: self, managed branches, or admin."""
    if is_business_owner(actor):
        return
    if actor.pk == employee.pk:
        return
    if actor.role == Role.MANAGER:
        managed = set(
            BranchMembership.objects.filter(
                user=actor,
                is_active=True,
                role__in=("MANAGER",),
            ).values_list("branch_id", flat=True)
        )
        assigned = set(
            BranchMembership.objects.filter(user=employee, is_active=True).values_list(
                "branch_id", flat=True
            )
        )
        if managed & assigned:
            return
    raise PermissionDeniedError("You cannot view this employee.")


def assert_employee_edit(actor: User, employee: User) -> None:
    """Edit permission: managers within assigned branches, admins anywhere, never self-role."""
    if not actor.is_active:
        raise PermissionDeniedError("Inactive account cannot manage employees.")
    if is_business_owner(actor):
        return
    if actor.role == Role.MANAGER:
        managed = set(
            BranchMembership.objects.filter(
                user=actor,
                is_active=True,
                role__in=("MANAGER",),
            ).values_list("branch_id", flat=True)
        )
        assigned = set(
            BranchMembership.objects.filter(user=employee, is_active=True).values_list(
                "branch_id", flat=True
            )
        )
        if managed & assigned:
            return
    raise PermissionDeniedError("You cannot edit this employee.")


@transaction.atomic
def update_employee(
    *,
    actor: User,
    employee: User,
    full_name: str | None = None,
    email: str | None = None,
    phone: str | None = None,
    position: str | None = None,
    notes: str | None = None,
) -> User:
    """Update only explicitly allowed, non-privileged fields; audit every change."""
    assert_employee_edit(actor, employee)
    changed: dict[str, str] = {}

    if full_name is not None:
        value = full_name.strip()
        if not value:
            raise ValidationError("Full name cannot be empty.")
        if value != employee.full_name:
            changed["full_name"] = value
            employee.full_name = value
    if email is not None:
        value = email.strip() or None
        if value != employee.email:
            changed["email"] = value or "(cleared)"
            employee.email = value
    if phone is not None or position is not None or notes is not None:
        profile = get_or_create_profile(employee)
        if phone is not None:
            value = phone.strip()
            if value != profile.phone:
                changed["phone"] = value
                profile.phone = value
        if position is not None:
            value = position.strip()
            if not value:
                raise ValidationError("Position cannot be empty.")
            if value != profile.position:
                changed["position"] = value
                profile.position = value
        if notes is not None and notes != profile.notes:
            changed["notes"] = "(updated)"
            profile.notes = notes
        profile.save()

    if changed:
        employee.save(update_fields=["full_name", "email"])
        record_audit_event(
            actor=actor,
            action="employee.profile.updated",
            entity_type="User",
            entity_id=str(employee.pk),
            payload={"changes": changed},
            branch=_primary_branch(employee),
        )
    return employee


@transaction.atomic
def assign_branch(
    *, actor: User, employee: User, branch: Branch, role: str = "MEMBER"
) -> BranchMembership:
    """Assign an active branch membership with branch-scoped authorization and audit."""
    assert_employee_edit(actor, employee)
    if role not in ("MEMBER", "MANAGER"):
        raise ValidationError("Invalid branch role.")
    if role == "MANAGER" and not is_business_owner(actor):
        # Only OWNER may grant manager-level branch membership; managers cannot create managers.
        raise PermissionDeniedError("Only OWNER can assign manager-level membership.")
    membership, created = BranchMembership.objects.update_or_create(
        user=employee,
        branch=branch,
        defaults={"role": role, "is_active": True},
    )
    record_audit_event(
        actor=actor,
        action="employee.branch.assigned" if created else "employee.branch.updated",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={"branch_id": str(branch.pk), "branch_role": role},
        branch=branch,
    )
    return membership


@transaction.atomic
def change_employment_status(*, actor: User, employee: User, status: str, reason: str = "") -> User:
    """Validated, audited employment status transition; preserves all history."""
    assert_employee_edit(actor, employee)
    if status not in EmploymentStatus.values:
        raise ValidationError("Invalid employment status.")

    profile = get_or_create_profile(employee)
    previous = profile.employment_status
    if previous == status:
        return employee

    profile.employment_status = status
    profile.save(update_fields=["employment_status", "updated_at"])

    should_be_active = status == EmploymentStatus.ACTIVE
    if employee.is_active != should_be_active:
        employee.is_active = should_be_active
        employee.save(update_fields=["is_active"])

    record_audit_event(
        actor=actor,
        action="employee.status.changed",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={"from": previous, "to": status, "reason": reason[:500]},
        branch=_primary_branch(employee),
    )
    return employee


@transaction.atomic
def change_role(*, actor: User, employee: User, role: str) -> User:
    """Admin-only role change with audit. Never callable by managers or employees."""
    if not is_business_owner(actor):
        raise PermissionDeniedError("Only administrators can change roles.")
    if role not in Role.values:
        raise ValidationError("Invalid role.")
    if role == employee.role:
        return employee
    previous = employee.role
    employee.role = role
    employee.save(update_fields=["role"])
    record_audit_event(
        actor=actor,
        action="employee.role.changed",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={"from": previous, "to": role},
    )
    return employee


@transaction.atomic
def create_employee(
    *,
    actor: User,
    full_name: str,
    username: str,
    branch_id,
    email: str | None = None,
    password: str | None = None,
    role: str | None = None,  # always ignored -> EMPLOYEE
    position: str | None = None,
    phone: str | None = None,
    hire_date=None,
    notes: str | None = None,
) -> User:
    """Create an EMPLOYEE. Strict scoping; never privilege escalation.

    Only OWNER (any branch) or MANAGER (own branches) may create.
    `role` and `branch` from the client are never trusted; created user is always
    EMPLOYEE assigned to a validated branch as a plain MEMBER.
    """
    from apps.branches.models import Branch
    from apps.branches.selectors import get_manager_branch_ids

    if not actor.is_authenticated or not actor.is_active:
        raise PermissionDeniedError("Inactive account cannot create employees.")
    if not (is_business_owner(actor) or actor.role == Role.MANAGER):
        raise PermissionDeniedError("Only OWNER or MANAGER may create employees.")

    full_name = (full_name or "").strip()
    username = (username or "").strip()
    if not full_name:
        raise ValidationError("Full name is required.")
    if not username:
        raise ValidationError("Username is required.")
    if User.objects.filter(username=username).exists():
        raise ValidationError("Username already taken.")
    if phone:
        normalized = normalize_phone(phone)
        if User.objects.filter(phone=normalized).exists():
            raise ValidationError("Bu telefon raqami allaqachon ro‘yxatdan o‘tgan.")
        phone = normalized

    branch = Branch.objects.filter(pk=branch_id, is_active=True).first()
    if branch is None:
        raise ValidationError("Invalid or inactive branch.")
    if not is_business_owner(actor):
        if actor.role != Role.MANAGER or branch.pk not in get_manager_branch_ids(actor):
            raise PermissionDeniedError("Managers may only assign employees to their own branches.")

    employee = User.objects.create_user(
        username=username,
        full_name=full_name,
        email=email or None,
        password=password,
        role=Role.EMPLOYEE,  # forced
    )
    if phone:
        employee.phone = normalize_phone(phone)
        employee.save(update_fields=["phone"])
    profile = get_or_create_profile(employee)
    updates = []
    if position:
        profile.position = position.strip()
        updates.append("position")
    if phone:
        profile.phone = phone.strip()
        updates.append("phone")
    if hire_date:
        profile.hire_date = hire_date
        updates.append("hire_date")
    if notes:
        profile.notes = notes.strip()
        updates.append("notes")
    if updates:
        profile.save(update_fields=updates)
    membership = BranchMembership.objects.create(
        user=employee, branch=branch, role="MEMBER", is_active=True
    )
    record_audit_event(
        actor=actor,
        action="employee.created",
        entity_type="User",
        entity_id=str(employee.pk),
        payload={
            "role": Role.EMPLOYEE,
            "branch_id": str(branch.pk),
            "branch_role": membership.role,
        },
        branch=branch,
    )
    return employee


@transaction.atomic
def create_employee_with_temporary_password(**kwargs) -> tuple[User, str]:
    """Create an employee and return (employee, temporary_password) once."""
    employee = create_employee(**kwargs)
    raw = assign_temporary_password(user=employee)
    return employee, raw
