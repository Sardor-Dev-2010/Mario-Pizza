"""Admin branch isolation and technical-field exposure regression tests."""

import pytest
from django.contrib import admin
from django.test import RequestFactory
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole, EmployeeProfile, Role, User
from apps.attendance.models import AttendanceEvent, AttendanceRecord, AttendanceRecordStatus
from apps.branches.models import Branch, Geofence
from apps.notifications.models import Notification, NotificationType
from apps.tasks.models import Task
from common.admin import BranchScopedAdmin

pytestmark = pytest.mark.django_db


@pytest.fixture
def branches():
    own = Branch.objects.create(name="Admin-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="Admin-Other", timezone="Asia/Tashkent")
    return own, other


@pytest.fixture
def staff(branches):
    own, _other = branches
    user = User.objects.create_user(
        username="admin_staff",
        full_name="Admin Staff",
        role=Role.MANAGER,
        is_staff=True,
    )
    BranchMembership.objects.create(user=user, branch=own, role=BranchRole.MANAGER, is_active=True)
    return user


@pytest.fixture
def plain_staff():
    return User.objects.create_user(
        username="admin_plain", full_name="Plain Staff", role=Role.EMPLOYEE, is_staff=True
    )


@pytest.fixture
def superuser():
    return User.objects.create_superuser(
        username="admin_super", full_name="Super", password="x", role=Role.OWNER
    )


def request_for(user):
    request = RequestFactory().get("/admin/")
    request.user = user
    return request


def admin_for(model):
    return admin.site._registry[model]


def test_staff_does_not_bypass_branch_scoping(branches, staff):
    own, other = branches
    Geofence.objects.create(
        branch=own, name="Own fence", latitude="41.3", longitude="69.2", radius_meters=50
    )
    Geofence.objects.create(
        branch=other, name="Other fence", latitude="41.4", longitude="69.3", radius_meters=50
    )
    queryset = admin_for(Geofence).get_queryset(request_for(staff))
    assert list(queryset.values_list("name", flat=True)) == ["Own fence"]


def test_superuser_sees_all_branches(branches, superuser):
    own, other = branches
    Geofence.objects.create(
        branch=own, name="Own fence", latitude="41.3", longitude="69.2", radius_meters=50
    )
    Geofence.objects.create(
        branch=other, name="Other fence", latitude="41.4", longitude="69.3", radius_meters=50
    )
    queryset = admin_for(Geofence).get_queryset(request_for(superuser))
    assert queryset.count() == 2


def test_staff_without_membership_sees_nothing(plain_staff, branches):
    own, _other = branches
    Geofence.objects.create(
        branch=own, name="Own fence", latitude="41.3", longitude="69.2", radius_meters=50
    )
    assert admin_for(Geofence).get_queryset(request_for(plain_staff)).count() == 0


def test_attendance_event_is_scoped_through_record(branches, staff):
    own, other = branches
    day = 17
    for branch in (own, other):
        record = AttendanceRecord.objects.create(
            employee=staff,
            branch=branch,
            work_date=f"2026-12-{day}",
            status=AttendanceRecordStatus.OPEN,
            idempotency_key=f"key-{branch.pk}",
        )
        day += 1
        AttendanceEvent.objects.create(
            record=record,
            event_type="CHECK_IN",
            occurred_at=timezone.now(),
            idempotency_key=f"event-{branch.pk}",
        )
    queryset = admin_for(AttendanceEvent).get_queryset(request_for(staff))
    assert queryset.count() == 1
    assert queryset.first().record.branch_id == own.pk


def test_task_and_notification_admins_are_scoped(branches, staff):
    own, other = branches
    for branch in (own, other):
        Task.objects.create(
            title=f"Task {branch.name}",
            branch=branch,
            created_by=staff,
            start_at=timezone.now(),
            due_at=timezone.now(),
        )
        Notification.objects.create(
            recipient=staff,
            branch=branch,
            type=NotificationType.SYSTEM,
            title=f"Note {branch.name}",
        )
    assert admin_for(Task).get_queryset(request_for(staff)).count() == 1
    assert admin_for(Notification).get_queryset(request_for(staff)).count() == 1


def test_employee_profile_is_scoped_through_user_membership(branches, staff):
    own, other = branches
    other_user = User.objects.create_user(
        username="admin_other_emp", full_name="Other Emp", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=other_user, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    EmployeeProfile.objects.create(user=staff, position="Menejer", hire_date="2026-01-01")
    EmployeeProfile.objects.create(user=other_user, position="Xodim", hire_date="2026-01-01")
    queryset = admin_for(EmployeeProfile).get_queryset(request_for(staff))
    assert list(queryset.values_list("user__username", flat=True)) == ["admin_staff"]


def test_user_admin_is_branch_scoped_for_staff(branches, staff):
    own, other = branches
    other_user = User.objects.create_user(
        username="admin_other_user", full_name="Other User", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=other_user, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    queryset = admin_for(User).get_queryset(request_for(staff))
    usernames = set(queryset.values_list("username", flat=True))
    assert "admin_staff" in usernames
    assert "admin_other_user" not in usernames


def test_user_admin_hides_technical_fields_from_staff(staff, superuser):
    user_admin = admin_for(User)
    staff_fields = str(user_admin.get_fieldsets(request_for(staff), staff))
    assert "groups" not in staff_fields
    assert "user_permissions" not in staff_fields
    assert "is_superuser" not in staff_fields
    super_fields = str(user_admin.get_fieldsets(request_for(superuser), superuser))
    assert "groups" in super_fields
    assert "user_permissions" in super_fields
    assert "telegram_id" in super_fields


def test_user_admin_list_hides_telegram_id():
    assert "telegram_id" not in admin_for(User).list_display


def test_every_branch_model_admin_is_scoped_or_explicitly_exempt():
    exempt = {Branch}
    unscoped = [
        model.__name__
        for model, model_admin in admin.site._registry.items()
        if any(
            field.name == "branch" for field in model._meta.get_fields() if hasattr(field, "name")
        )
        and model not in exempt
        and not isinstance(model_admin, BranchScopedAdmin)
    ]
    assert unscoped == []


def test_every_branch_scoped_lookup_path_is_valid():
    for model, model_admin in admin.site._registry.items():
        if not isinstance(model_admin, BranchScopedAdmin):
            continue
        # filter() resolves the lookup path immediately and raises FieldError on typos.
        model.objects.filter(**{f"{model_admin.branch_lookup}__in": []}).distinct()
