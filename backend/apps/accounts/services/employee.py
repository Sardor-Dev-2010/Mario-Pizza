"""Employee 360 business operations: permissions, updates and status transitions."""

from decimal import Decimal

from django.db import transaction

from apps.accounts.models import BranchMembership, EmployeeProfile, EmploymentStatus, Role, User
from apps.accounts.selectors import get_or_create_profile
from apps.accounts.services.password_auth import assign_temporary_password, normalize_phone
from apps.audit.services import record_audit_event
from apps.branches.models import Branch
from common.exceptions.domain import PermissionDeniedError, ValidationError
from common.permissions.roles import is_business_owner

# Sentinel: distinguishes "department_id not provided" from an explicit null
# (which clears the assignment).
_UNSET = object()


def _employee_profile(employee: User) -> EmployeeProfile:
    """Return the profile, preferring the instance cached by select_related.

    ``get_employee_for_user`` loads ``employee_profile__department`` with
    select_related; fetching a second instance here would leave the serializer
    reading stale data after an update.
    """
    cached = getattr(employee, "employee_profile", None)
    if cached is not None:
        return cached
    return get_or_create_profile(employee)


def _assign_department(employee: User, department_id) -> str | None:
    """Validate and persist an explicit department assignment. Returns audit text."""
    from apps.departments.models import Department

    profile = _employee_profile(employee)
    if department_id is None:
        new_department = None
    else:
        new_department = Department.objects.filter(pk=department_id, is_active=True).first()
        if new_department is None:
            raise ValidationError("Department not found or inactive.")
        if (
            new_department.branch_id is not None
            and not BranchMembership.objects.filter(
                user=employee, branch_id=new_department.branch_id, is_active=True
            ).exists()
        ):
            raise ValidationError("Employee is not an active member of the department branch.")
    current_id = profile.department_id
    target_id = new_department.pk if new_department else None
    if current_id == target_id:
        return None
    profile.department = new_department
    profile.save(update_fields=["department", "updated_at"])
    return new_department.name if new_department else "(cleared)"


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
    department_id=_UNSET,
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
        profile = _employee_profile(employee)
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

    if department_id is not _UNSET:
        department_label = _assign_department(employee, department_id)
        if department_label is not None:
            changed["department"] = department_label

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
    additional_phone: str | None = None,
    birth_date=None,
    hire_date=None,
    notes: str | None = None,
    work_start=None,
    work_end=None,
    work_days: str | None = None,
    avatar_preset: str = "",
    employee_id_number: str = "",
    workplace: str = "",
    work_schedule_type: str = "STANDARD",
    lunch_break: str = "",
    penalty_bonus_template: str = "",
    rest_day_pay_enabled: bool = False,
    department_id=None,
    commission_percent=None,
    is_courier: bool = False,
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
        raise ValidationError("Foydalanuvchi nomi allaqachon band.")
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
    if additional_phone:
        profile.additional_phone = normalize_phone(additional_phone.strip())
        updates.append("additional_phone")
    if birth_date:
        profile.birth_date = birth_date
        updates.append("birth_date")
    if work_start and work_end:
        profile.work_start = work_start
        profile.work_end = work_end
        updates.extend(["work_start", "work_end"])
    if work_days is not None:
        profile.work_days = work_days
        updates.append("work_days")
    if hire_date:
        profile.hire_date = hire_date
        updates.append("hire_date")
    if notes:
        profile.notes = notes.strip()
        updates.append("notes")
    profile.avatar_preset = (avatar_preset or "").strip()
    profile.employee_id_number = (employee_id_number or "").strip()
    profile.workplace = (workplace or "").strip()
    profile.work_schedule_type = work_schedule_type or "STANDARD"
    profile.lunch_break = (lunch_break or "").strip()
    profile.penalty_bonus_template = (penalty_bonus_template or "").strip()
    profile.rest_day_pay_enabled = bool(rest_day_pay_enabled)
    profile.is_courier = bool(is_courier)
    updates.append("is_courier")
    if commission_percent is not None:
        percent = Decimal(str(commission_percent))
        if percent <= 0 or percent > 100:
            raise ValidationError("Foiz 0 dan katta va 100 dan kichik bo‘lishi kerak.")
        profile.commission_percent = percent
        updates.append("commission_percent")
    updates.extend(
        [
            "avatar_preset",
            "employee_id_number",
            "workplace",
            "work_schedule_type",
            "lunch_break",
            "penalty_bonus_template",
            "rest_day_pay_enabled",
        ]
    )
    if department_id is not None:
        from apps.departments.models import Department

        department = Department.objects.filter(pk=department_id).first()
        if department is None:
            raise ValidationError("Bo‘lim topilmadi.")
        profile.department = department
        updates.append("department")
    if updates:
        profile.save(update_fields=updates)
    membership = BranchMembership.objects.create(
        user=employee, branch=branch, role="MEMBER", is_active=True
    )
    from apps.notifications.integrations import safe_create_notification
    from apps.notifications.models import NotificationType

    safe_create_notification(
        recipient=actor,
        branch=branch,
        type=NotificationType.EMPLOYEE_CREATED,
        title="Yangi xodim qo'shildi",
        body=employee.full_name,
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

    # Never include `raw` in a notification, log, audit payload, or cache.
    from apps.notifications.integrations import safe_create_notification
    from apps.notifications.models import NotificationType

    actor = kwargs.get("actor")
    branch = Branch.objects.filter(pk=kwargs.get("branch_id"), is_active=True).first()
    if actor is not None and branch is not None:
        safe_create_notification(
            recipient=actor,
            branch=branch,
            type=NotificationType.TEMPORARY_PASSWORD,
            title="Vaqtinchalik parol yaratildi",
            body=(
                "Vaqtinchalik parol faqat bir marta ko‘rsatildi; "
                "72 soat ichida birinchi kirishni yakunlang. Uni hech kimga bermang."
            ),
        )
    return employee, raw
