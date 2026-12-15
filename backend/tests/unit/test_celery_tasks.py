"""Stage 6: Celery notification task tests."""

import pytest
from django.utils import timezone

from apps.accounts.models import User
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
)
from apps.branches.models import Branch
from apps.notifications.models import Notification
from apps.notifications.tasks import (
    send_attendance_status_notifications,
    send_pending_approval_notifications,
    send_shift_reminders,
)
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
    ShiftTemplate,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(username="emp", full_name="Employee", role="EMPLOYEE")


@pytest.fixture
def manager() -> User:
    return User.objects.create_user(username="mgr", full_name="Manager", role="MANAGER")


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Test Branch", timezone="Asia/Tashkent")


@pytest.fixture
def manager_membership(manager, branch):
    from apps.accounts.models import BranchMembership, BranchRole

    return BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )


@pytest.fixture
def employee_membership(employee, branch):
    from apps.accounts.models import BranchMembership, BranchRole

    return BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )


@pytest.fixture
def shift_template(branch):
    return ShiftTemplate.objects.create(
        branch=branch, name="Morning", start_time="09:00", end_time="18:00"
    )


@pytest.fixture
def schedule(branch, manager):
    return MonthlySchedule.objects.create(
        branch=branch,
        month=timezone.now().date().replace(day=1),
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=timezone.now(),
    )


def test_send_shift_reminders_creates_notifications(
    employee, branch, shift_template, schedule, employee_membership
):
    Shift.objects.create(
        schedule=schedule,
        employee=employee,
        template=shift_template,
        start=timezone.now() + timezone.timedelta(minutes=15),
        end=timezone.now() + timezone.timedelta(hours=9),
        status=ShiftStatus.SCHEDULED,
    )

    result = send_shift_reminders()
    assert result["reminders_sent"] >= 1

    notifications = Notification.objects.filter(recipient=employee, type="SHIFT_REMINDER")
    assert notifications.count() >= 1


def test_send_shift_reminders_no_duplicates(
    employee, branch, shift_template, schedule, employee_membership
):
    Shift.objects.create(
        schedule=schedule,
        employee=employee,
        template=shift_template,
        start=timezone.now() + timezone.timedelta(minutes=15),
        end=timezone.now() + timezone.timedelta(hours=9),
        status=ShiftStatus.SCHEDULED,
    )

    send_shift_reminders()
    count1 = Notification.objects.filter(recipient=employee).count()

    send_shift_reminders()
    count2 = Notification.objects.filter(recipient=employee).count()

    # Should not duplicate (bounded retries + idempotency)
    assert count2 == count1


def test_send_pending_approval_notifications_notifies_managers(
    employee, branch, manager, manager_membership, employee_membership
):
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="test-pending-1",
    )
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="test-pending-1:in",
    )

    result = send_pending_approval_notifications()
    assert result["notifications_sent"] >= 1

    notifications = Notification.objects.filter(recipient=manager)
    assert notifications.count() >= 1


def test_send_pending_approval_notifications_no_duplicates(
    employee, branch, manager, manager_membership, employee_membership
):
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="test-pending-2",
    )
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="test-pending-2:in",
    )

    send_pending_approval_notifications()
    count1 = Notification.objects.filter(recipient=manager).count()

    send_pending_approval_notifications()
    count2 = Notification.objects.filter(recipient=manager).count()

    assert count2 == count1


def test_send_pending_approval_notifications_includes_owners(
    employee, branch, manager, manager_membership, employee_membership
):
    owner = User.objects.create_user(username="pending_owner", full_name="Owner", role="OWNER")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="test-pending-owner",
    )
    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="test-pending-owner:in",
    )

    send_pending_approval_notifications()

    assert Notification.objects.filter(recipient=owner, title="Tasdiqlash kutilmoqda").exists()
    assert Notification.objects.filter(recipient=manager, title="Tasdiqlash kutilmoqda").exists()
    assert not Notification.objects.filter(
        recipient=employee, title="Tasdiqlash kutilmoqda"
    ).exists()


def test_send_attendance_status_notifications(employee, branch, employee_membership):
    AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.CLOSED,
        idempotency_key="test-closed-1",
    )

    result = send_attendance_status_notifications()
    assert result["notifications_sent"] >= 1

    notifications = Notification.objects.filter(recipient=employee, type="ATTENDANCE_APPROVED")
    assert notifications.count() >= 1


def test_inactive_user_not_notified(employee, branch, employee_membership):
    employee.is_active = False
    employee.save()

    AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.CLOSED,
        idempotency_key="test-inactive-1",
    )

    send_attendance_status_notifications()

    notifications = Notification.objects.filter(recipient=employee)
    assert notifications.count() == 0
