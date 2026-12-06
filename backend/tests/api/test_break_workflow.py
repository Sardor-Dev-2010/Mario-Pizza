"""Phase 5.3 break workflow: permissions, rules, idempotency and audit."""

from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import (
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
)
from apps.attendance.services import (
    approve_event,
    calculate_paid_break_minutes,
    calculate_worked_minutes,
    create_attendance_record,
    record_break,
    submit_attendance_event,
)
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from common.exceptions.domain import ConflictError

pytestmark = pytest.mark.django_db


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Break Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(username="brk_emp", full_name="Break Employee", role="EMPLOYEE")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="brk_mgr", full_name="Break Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def open_record(employee, branch, manager) -> AttendanceRecord:
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="brk-record",
    )
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now() - timezone.timedelta(hours=3),
        idempotency_key="brk-event-in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    record.refresh_from_db()
    return record


def test_manager_starts_and_ends_break_with_audit(open_record, manager) -> None:
    start = timezone.now() - timezone.timedelta(hours=2)
    break_record = record_break(
        attendance=open_record,
        start_at=start,
        end_at=None,
        is_paid=True,
        recorded_by=manager,
        notes="Tushlik",
    )
    assert break_record.end_at is None
    assert (
        record_break(
            attendance=open_record,
            start_at=start,
            end_at=None,
            is_paid=True,
            recorded_by=manager,
            notes="Tushlik",
        ).pk
        == break_record.pk
    )

    from apps.attendance.services import finish_break

    finished = finish_break(
        break_record=break_record,
        end_at=start + timezone.timedelta(minutes=30),
        actor=manager,
    )
    assert finished.end_at is not None
    actions = set(
        AuditLog.objects.filter(entity_type="BreakRecord").values_list("action", flat=True)
    )
    assert "attendance.break.started" in actions
    assert "attendance.break.finished" in actions


def test_second_active_break_is_rejected(open_record, manager) -> None:
    start = timezone.now() - timezone.timedelta(minutes=30)
    record_break(
        attendance=open_record, start_at=start, end_at=None, is_paid=False, recorded_by=manager
    )
    with pytest.raises(ConflictError):
        record_break(
            attendance=open_record,
            start_at=start + timezone.timedelta(minutes=5),
            end_at=None,
            is_paid=False,
            recorded_by=manager,
            notes="ikkinchi",
        )


def test_break_end_without_active_break_api_returns_error(open_record, manager) -> None:
    client = APIClient()
    client.force_authenticate(user=manager)
    response = client.post(
        f"/api/v1/attendance/{open_record.id}/breaks/end/",
        {"end_at": timezone.now().isoformat()},
        format="json",
    )
    assert response.status_code == 400


def test_employee_cannot_start_break_via_api(open_record, employee) -> None:
    client = APIClient()
    client.force_authenticate(user=employee)
    response = client.post(
        f"/api/v1/attendance/{open_record.id}/breaks/start/",
        {"is_paid": True},
        format="json",
    )
    assert response.status_code == 403


def test_manager_of_other_branch_cannot_start_break(open_record, branch) -> None:
    other = Branch.objects.create(name="Other Break Branch", timezone="Asia/Tashkent")
    outsider = User.objects.create_user(username="brk_out", full_name="Outsider", role="MANAGER")
    BranchMembership.objects.create(
        user=outsider, branch=other, role=BranchRole.MANAGER, is_active=True
    )
    client = APIClient()
    client.force_authenticate(user=outsider)
    response = client.post(
        f"/api/v1/attendance/{open_record.id}/breaks/start/",
        {"is_paid": True},
        format="json",
    )
    assert response.status_code == 403


def test_closed_attendance_cannot_start_break(open_record, manager) -> None:
    open_record.status = AttendanceRecordStatus.CLOSED
    open_record.save(update_fields=["status"])
    with pytest.raises(ConflictError):
        record_break(
            attendance=open_record,
            start_at=timezone.now() - timezone.timedelta(minutes=5),
            end_at=None,
            is_paid=False,
            recorded_by=manager,
        )


def test_paid_and_unpaid_break_calculation(open_record, manager) -> None:
    start = timezone.now() - timezone.timedelta(hours=2)
    record_break(
        attendance=open_record,
        start_at=start,
        end_at=start + timezone.timedelta(minutes=30),
        is_paid=True,
        recorded_by=manager,
    )
    check_out = submit_attendance_event(
        record=open_record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now(),
        idempotency_key="brk-event-out",
    )
    approve_event(event=check_out, approver=manager, decision="APPROVED")
    open_record.refresh_from_db()
    assert calculate_paid_break_minutes(open_record) == Decimal("30.00")
    assert calculate_worked_minutes(open_record) == Decimal(
        "180.00"
    )  # paid break is not subtracted
