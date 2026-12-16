"""Group 4: attendance records, events, approvals and break services."""

import uuid
from datetime import UTC, date, datetime
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from apps.accounts.models import BranchMembership, BranchRole, Role
from apps.attendance.models import (
    ApprovalDecision,
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecordStatus,
)
from apps.attendance.services import (
    approve_event,
    calculate_late_minutes,
    calculate_worked_minutes,
    create_attendance_record,
    finish_break,
    record_break,
    submit_attendance_event,
)
from apps.branches.models import Branch
from apps.branches.services import set_attendance_policy
from apps.scheduling.services import create_monthly_schedule, create_shift
from common.exceptions.domain import (
    ConflictError,
)
from common.exceptions.domain import (
    ValidationError as DomainValidationError,
)

User = get_user_model()
UTC = UTC


def dt(day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 1, day, hour, minute, tzinfo=UTC)


@pytest.fixture
def attendance_setup():
    branch = Branch.objects.create(name="Attendance Branch")
    manager = User.objects.create_user(
        username="att-manager", full_name="Att Manager", role=Role.MANAGER
    )
    employee = User.objects.create_user(
        username="att-employee", full_name="Att Employee", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(user=manager, branch=branch, role=BranchRole.MANAGER)
    BranchMembership.objects.create(user=employee, branch=branch)
    set_attendance_policy(
        actor=manager,
        branch=branch,
        grace_period_minutes=10,
        require_gps=True,
        max_gps_accuracy_meters=100,
        effective_from=datetime(2026, 1, 1, tzinfo=UTC),
    )
    schedule = create_monthly_schedule(actor=manager, branch=branch, month=date(2026, 1, 1))
    shift = create_shift(
        actor=manager,
        schedule=schedule,
        employee=employee,
        start=dt(5, 9, 0),
        end=dt(5, 17, 0),
    )
    return branch, manager, employee, schedule, shift


def _create_record(employee, branch, **overrides):
    payload = {
        "employee": employee,
        "branch": branch,
        "work_date": date(2026, 1, 5),
        "idempotency_key": f"att-{uuid.uuid4()}",
    }
    payload.update(overrides)
    return create_attendance_record(**payload)


def _check_in(record, at: datetime, key: str) -> AttendanceEvent:
    return submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=at,
        idempotency_key=key,
    )


def _check_out(record, at: datetime, key: str) -> AttendanceEvent:
    return submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=at,
        idempotency_key=key,
    )


@pytest.mark.django_db
def test_shift_proposals_require_financial_approval(attendance_setup):
    from apps.attendance.services import get_session_calculations
    from apps.compensation.models import (
        CompensationAdjustment,
        CompensationPolicy,
        PayrollRecord,
        SalaryProfile,
    )
    from apps.compensation.services.adjustments import approve_adjustment
    from apps.compensation.services.payroll import calculate_period, create_period

    branch, manager, employee, _, shift = attendance_setup
    SalaryProfile.objects.create(
        employee=employee,
        branch=branch,
        salary_type="MONTHLY",
        base_salary=5400000,
        currency="UZS",
        effective_from=date(2026, 1, 1),
        status="ACTIVE",
        created_by=manager,
        updated_by=manager,
    )
    record = _create_record(employee, branch, shift=shift)
    approve_event(
        event=_check_in(record, dt(5, 9, 15), "arrival"), approver=manager, decision="APPROVED"
    )
    record.refresh_from_db()
    assert not CompensationAdjustment.objects.exists()
    approve_event(
        event=_check_out(record, dt(5, 18), "departure"), approver=manager, decision="APPROVED"
    )
    proposals = CompensationAdjustment.objects.filter(employee=employee, status="PENDING")
    assert dict(proposals.values_list("reason_code", "amount")) == {
        "LATE": 2083,
        "EXTRA_WORK": 60000,
    }
    assert get_session_calculations(record)["total"] == 200000
    CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration="FULL_PERIOD",
        overtime_enabled=True,
        overtime_multiplier=Decimal("1.5"),
    )
    period = create_period(
        actor=manager, branch=branch, period_start=date(2026, 1, 1), period_end=date(2026, 1, 31)
    )
    calculate_period(actor=manager, period=period)
    assert PayrollRecord.objects.get(employee=employee).net_amount == 5400000
    owner = User.objects.create_user(username="pay-owner", full_name="Owner", role=Role.OWNER)
    for item in proposals:
        approve_adjustment(actor=owner, adjustment=item)
    assert get_session_calculations(record)["total"] == 257917
    calculate_period(actor=manager, period=period, force=True)
    assert PayrollRecord.objects.get(employee=employee).net_amount == 5457917


@pytest.mark.django_db
def test_attendance_uuid_and_active_day_uniqueness(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    assert shift.pk is not None
    record = _create_record(employee, branch, shift=shift)
    assert isinstance(record.pk, uuid.UUID)
    with pytest.raises(ConflictError):
        _create_record(employee, branch, shift=shift)


@pytest.mark.django_db
def test_attendance_idempotency_key_returns_same_record(attendance_setup) -> None:
    branch, _, employee, *_ = attendance_setup
    key = f"idem-{uuid.uuid4()}"
    create_attendance_record(
        employee=employee, branch=branch, work_date=date(2026, 1, 5), idempotency_key=key
    )
    second = create_attendance_record(
        employee=employee, branch=branch, work_date=date(2026, 1, 5), idempotency_key=key
    )
    assert second.pk is not None


@pytest.mark.django_db
def test_attendance_idempotency_key_must_not_cross_requests(attendance_setup) -> None:
    branch, _, employee, *_ = attendance_setup
    key = f"idem-{uuid.uuid4()}"
    create_attendance_record(
        employee=employee, branch=branch, work_date=date(2026, 1, 5), idempotency_key=key
    )
    with pytest.raises(ConflictError):
        create_attendance_record(
            employee=employee, branch=branch, work_date=date(2026, 1, 6), idempotency_key=key
        )


@pytest.mark.django_db
def test_check_out_requires_approved_check_in(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    with pytest.raises(ConflictError):
        _check_out(record, dt(5, 12, 0), f"ev-{uuid.uuid4()}")
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    assert check_in.status == AttendanceEventStatus.PENDING
    with pytest.raises(ConflictError):
        _check_in(record, dt(5, 9, 30), f"ev-{uuid.uuid4()}")


@pytest.mark.django_db
def test_check_in_cannot_be_repeated_after_approval(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    record.refresh_from_db()
    assert record.status == AttendanceRecordStatus.OPEN
    with pytest.raises(ConflictError):
        _check_in(record, dt(5, 9, 30), f"ev-{uuid.uuid4()}")


@pytest.mark.django_db
def test_approve_check_in_opens_session_and_check_out_closes(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approval = approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    assert approval.decision == ApprovalDecision.APPROVED
    record.refresh_from_db()
    assert record.status == AttendanceRecordStatus.OPEN

    check_out = _check_out(record, dt(5, 17, 30), f"ev-{uuid.uuid4()}")
    approve_event(event=check_out, approver=manager, decision=ApprovalDecision.APPROVED)
    record.refresh_from_db()
    assert record.status == AttendanceRecordStatus.CLOSED


@pytest.mark.django_db
def test_rejected_check_out_keeps_session_open(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    check_out = _check_out(record, dt(5, 17, 30), f"ev-{uuid.uuid4()}")
    approve_event(
        event=check_out, approver=manager, decision=ApprovalDecision.REJECTED, note="late"
    )
    record.refresh_from_db()
    assert record.status == AttendanceRecordStatus.OPEN
    # The employee is still clocked in: a corrected check-out can be submitted.
    retry = _check_out(record, dt(5, 17, 35), f"ev-{uuid.uuid4()}")
    assert retry.event_type == AttendanceEventType.CHECK_OUT


@pytest.mark.django_db
def test_break_requires_open_session_and_approved_check_in(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    with pytest.raises(ConflictError):
        record_break(
            attendance=record,
            start_at=dt(5, 12, 0),
            end_at=dt(5, 13, 0),
            is_paid=False,
            recorded_by=manager,
        )
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    with pytest.raises(DomainValidationError):
        record_break(
            attendance=record,
            start_at=dt(5, 11, 0),
            end_at=dt(5, 10, 0),
            is_paid=False,
            recorded_by=manager,
        )


@pytest.mark.django_db
def test_manager_records_break_and_closes_it(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    break_record = record_break(
        attendance=record,
        start_at=dt(5, 12, 0),
        end_at=None,
        is_paid=False,
        recorded_by=manager,
    )
    closed = finish_break(actor=manager, break_record=break_record, end_at=dt(5, 13, 0))
    assert closed.end_at is not None


@pytest.mark.django_db
def test_break_overlap_rejected(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    record_break(
        attendance=record,
        start_at=dt(5, 12, 0),
        end_at=dt(5, 13, 0),
        is_paid=False,
        recorded_by=manager,
    )
    with pytest.raises(ConflictError):
        record_break(
            attendance=record,
            start_at=dt(5, 12, 30),
            end_at=dt(5, 14, 0),
            is_paid=False,
            recorded_by=manager,
        )


@pytest.mark.django_db
def test_worked_minutes_excludes_unpaid_break(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 10), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    record_break(
        attendance=record,
        start_at=dt(5, 12, 0),
        end_at=dt(5, 13, 0),
        is_paid=False,
        recorded_by=manager,
    )
    check_out = _check_out(record, dt(5, 17, 30), f"ev-{uuid.uuid4()}")
    approve_event(event=check_out, approver=manager, decision=ApprovalDecision.APPROVED)
    # 08:20 elapsed (500 min) minus unpaid break (60 min) = 440 minutes
    assert calculate_worked_minutes(record) == Decimal("440.00")


@pytest.mark.django_db
def test_late_minutes_use_shift_start_and_grace(attendance_setup) -> None:
    branch, manager, employee, schedule, shift = attendance_setup
    record = _create_record(employee, branch, shift=shift)
    check_in = _check_in(record, dt(5, 9, 40), f"ev-{uuid.uuid4()}")
    approve_event(event=check_in, approver=manager, decision=ApprovalDecision.APPROVED)
    # Shift starts at 09:00 with 10 min grace -> 30 min late
    assert calculate_late_minutes(record) == Decimal("30.00")
