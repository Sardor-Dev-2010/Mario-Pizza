"""Read queries for Employee 360. All scoping decisions live here."""

import uuid
from datetime import date, timedelta

from django.db.models import Q, QuerySet

from apps.accounts.models import BranchMembership, EmployeeProfile, EmploymentStatus, Role, User
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.branches.selectors import get_active_branch_ids, get_manager_branch_ids
from common.permissions.roles import is_business_owner


def visible_employees(user: User) -> QuerySet[User]:
    """Employees the caller may see: self, managed branches, or all for admins."""
    if is_business_owner(user):
        return User.objects.all()
    if user.role == Role.MANAGER:
        branch_ids = get_manager_branch_ids(user)
        if not branch_ids:
            return User.objects.filter(pk=user.pk)
        # A manager runs the staff of their branches, not the owner or peer
        # managers: those accounts are not listed, opened or edited from here.
        staff_ids = BranchMembership.objects.filter(
            branch_id__in=branch_ids,
            is_active=True,
            user__role=Role.EMPLOYEE,
        ).values("user_id")
        return User.objects.filter(Q(pk=user.pk) | Q(pk__in=staff_ids))
    return User.objects.filter(pk=user.pk)


def _as_uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(value)
    except (ValueError, TypeError, AttributeError):
        return None


def search_employees(user: User, params: dict) -> QuerySet[User]:
    """Server-side search/filter/sort for the employee directory."""
    qs = visible_employees(user)
    search = (params.get("search") or "").strip()
    if search:
        employee_id = _as_uuid(search)
        condition = (
            Q(full_name__icontains=search)
            | Q(username__icontains=search)
            | Q(telegram_username__icontains=search)
        )
        if employee_id is not None:
            condition |= Q(pk=employee_id)
        qs = qs.filter(condition)

    branch_id = (params.get("branch_id") or "").strip()
    if branch_id:
        allowed = None if is_business_owner(user) else get_active_branch_ids(user)
        if allowed is not None and branch_id not in {str(value) for value in allowed}:
            return User.objects.none()
        qs = qs.filter(branch_memberships__branch_id=branch_id, branch_memberships__is_active=True)

    role = (params.get("role") or "").strip()
    if role in Role.values:
        qs = qs.filter(role=role)

    status = (params.get("employment_status") or "").strip()
    if status in EmploymentStatus.values:
        qs = qs.filter(employee_profile__employment_status=status)
    elif (params.get("is_active") or "").strip().lower() in ("true", "1"):
        qs = qs.filter(is_active=True)
    elif (params.get("is_active") or "").strip().lower() in ("false", "0"):
        qs = qs.filter(is_active=False)

    attendance_status = (params.get("attendance_status") or "").strip()
    if attendance_status:
        date_from, date_to = employee_overview_dates(params)
        record_scope = AttendanceRecord.objects.filter(
            work_date__gte=date_from, work_date__lte=date_to
        )
        if branch_id:
            record_scope = record_scope.filter(branch_id=branch_id)
        if not is_business_owner(user):
            if user.role == Role.MANAGER:
                allowed = get_manager_branch_ids(user)
            else:
                allowed = get_active_branch_ids(user)
            record_scope = record_scope.filter(branch_id__in=allowed)
        matching_employee_ids = record_scope.values_list("employee_id", flat=True)
        if attendance_status == "NO_RECORD":
            qs = qs.exclude(pk__in=matching_employee_ids)
        elif attendance_status in AttendanceRecordStatus.values:
            qs = qs.filter(
                pk__in=record_scope.filter(status=attendance_status).values_list(
                    "employee_id", flat=True
                )
            )

    ordering = (params.get("ordering") or "full_name").strip()
    allowed_ordering = {
        "full_name": "full_name",
        "-full_name": "-full_name",
        "date_joined": "date_joined",
        "-date_joined": "-date_joined",
        "username": "username",
        "-username": "-username",
    }
    qs = qs.select_related("employee_profile__department").prefetch_related(
        "branch_memberships__branch"
    )
    return qs.order_by(allowed_ordering.get(ordering, "full_name"), "pk").distinct()


def get_employee_for_user(user: User, employee_id: uuid.UUID) -> User | None:
    return (
        visible_employees(user)
        .filter(pk=employee_id)
        .select_related("employee_profile__department")
        .prefetch_related("branch_memberships__branch")
        .first()
    )


def employee_membership_branch_ids(user: User) -> set[uuid.UUID]:
    return set(
        BranchMembership.objects.filter(user=user, is_active=True).values_list(
            "branch_id", flat=True
        )
    )


def employee_overview_dates(params: dict) -> tuple[date, date]:
    from django.utils import timezone

    today = timezone.localdate()
    raw_from = (params.get("date_from") or "").strip()
    raw_to = (params.get("date_to") or "").strip()
    try:
        date_from = date.fromisoformat(raw_from) if raw_from else today - timedelta(days=30)
    except ValueError:
        date_from = today - timedelta(days=30)
    try:
        date_to = date.fromisoformat(raw_to) if raw_to else today
    except ValueError:
        date_to = today
    if date_to < date_from:
        date_from, date_to = date_to, date_from
    return date_from, date_to


def get_or_create_profile(user: User) -> EmployeeProfile:
    profile, _ = EmployeeProfile.objects.get_or_create(
        user=user,
        defaults={
            "position": "Xodim",
            "hire_date": user.date_joined.date(),
        },
    )
    return profile


def is_commission_staff(user: User) -> bool:
    """Commission-based staff (waiters on a percentage of revenue) never get deductions."""
    profile = EmployeeProfile.objects.filter(user=user).first()
    return profile is not None and profile.commission_percent is not None
