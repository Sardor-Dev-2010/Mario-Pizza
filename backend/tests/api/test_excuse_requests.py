"""Permission requests: manager approval waives late fines; fine templates price them."""

from decimal import Decimal

import pytest
from django.utils import timezone

from apps.accounts.models import BranchMembership, BranchRole, User
from apps.attendance.models import (
    AttendanceEventType,
    AttendanceRecordStatus,
)
from apps.attendance.services import (
    approve_event,
    calculate_fined_late_minutes,
    create_attendance_record,
    create_excuse_request,
    review_excuse_request,
    submit_attendance_event,
)
from apps.branches.models import AttendancePolicy, Branch
from apps.compensation.models import (
    AdjustmentType,
    CompensationPolicy,
    PenaltyRule,
    SalaryProfile,
    SalaryStatus,
    SalaryType,
)
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
    ShiftTemplate,
)
from common.exceptions.domain import ConflictError, PermissionDeniedError

pytestmark = pytest.mark.django_db


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="exc-emp", full_name="Excuse Employee", role="EMPLOYEE", password="pass"
    )


@pytest.fixture
def manager() -> User:
    return User.objects.create_user(
        username="exc-mgr", full_name="Excuse Manager", role="MANAGER", password="pass"
    )


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Excuse Branch", timezone="Asia/Tashkent")


@pytest.fixture
def setup(branch, employee, manager):
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    AttendancePolicy.objects.create(
        branch=branch,
        grace_period_minutes=10,
        require_gps=False,
        max_gps_accuracy_meters=100,
        effective_from=timezone.now() - timezone.timedelta(days=2),
        is_active=True,
    )
    template = ShiftTemplate.objects.create(
        branch=branch, name="Morning", start_time="09:00", end_time="18:00", is_active=True
    )
    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month=timezone.now().date().replace(day=1),
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=timezone.now(),
    )
    shift = Shift.objects.create(
        schedule=schedule,
        employee=employee,
        template=template,
        start=timezone.now().replace(hour=9, minute=0, second=0, microsecond=0),
        end=timezone.now().replace(hour=18, minute=0, second=0, microsecond=0),
        status=ShiftStatus.SCHEDULED,
    )
    return shift


def _late_record(branch, employee, manager, shift, key):
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key=key,
        shift=shift,
    )
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=shift.start + timezone.timedelta(minutes=20),
        idempotency_key=f"{key}:in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    return record


def _salary_setup(branch, employee, manager):
    CompensationPolicy.objects.create(
        branch=branch,
        currency="UZS",
        monthly_proration="FULL_PERIOD",
        working_days_per_month=27,
        hours_per_day=8,
        is_active=True,
    )
    SalaryProfile.objects.create(
        employee=employee,
        branch=branch,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("2700000"),
        currency="UZS",
        effective_from=timezone.now().date() - timezone.timedelta(days=30),
        status=SalaryStatus.ACTIVE,
        created_by=manager,
        updated_by=manager,
    )


def _checkout(record, manager, key, **kwargs):
    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=record.shift.end,
        idempotency_key=f"{key}:out",
    )
    approve_event(event=check_out, approver=manager, decision="APPROVED", **kwargs)
    record.refresh_from_db()
    return check_out


def test_approved_request_waives_late_fine(setup, branch, employee, manager):
    shift = setup
    _salary_setup(branch, employee, manager)
    record = _late_record(branch, employee, manager, shift, "exc-1")
    request = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=15,
        reason="Yo‘l tirbandligi",
    )
    review_excuse_request(request_id=request.pk, actor=manager, decision="APPROVED")
    record.refresh_from_db()
    assert record.excused_minutes == 15
    assert calculate_fined_late_minutes(record) == Decimal("0.00")

    _checkout(record, manager, "exc-1")
    assert record.status == AttendanceRecordStatus.CLOSED
    assert not record.proposals.filter(
        adjustment_type=AdjustmentType.DEDUCTION, reason_code="LATE"
    ).exists()


def test_employee_cannot_review_own_request(setup, branch, employee):
    request = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=10,
        reason="Kechikdim",
    )
    with pytest.raises(PermissionDeniedError):
        review_excuse_request(request_id=request.pk, actor=employee, decision="APPROVED")


def test_duplicate_active_request_conflicts(setup, branch, employee):
    create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=10,
        reason="Sabab 1",
    )
    with pytest.raises(ConflictError):
        create_excuse_request(
            employee=employee,
            branch=branch,
            work_date=timezone.now().date(),
            minutes=5,
            reason="Sabab 2",
        )


def test_penalty_rule_prices_late_fine(setup, branch, employee, manager):
    shift = setup
    _salary_setup(branch, employee, manager)
    PenaltyRule.objects.create(
        branch=branch,
        reason_code="LATE",
        name="Daqiqa uchun 500",
        per_minute_amount=Decimal("500"),
    )
    record = _late_record(branch, employee, manager, shift, "exc-2")
    _checkout(record, manager, "exc-2")
    fine = record.proposals.get(adjustment_type=AdjustmentType.DEDUCTION, reason_code="LATE")
    # 10 late minutes after grace x 500 = 5 000 (salary formula would give 2 083).
    assert fine.amount == Decimal("5000.00")


def test_late_fine_after_the_fact_is_cancelled_on_approval(setup, branch, employee, manager):
    """A request approved after the session closed still removes the pending fine."""
    from apps.compensation.models import AdjustmentStatus, CompensationAdjustment

    shift = setup
    _salary_setup(branch, employee, manager)
    record = _late_record(branch, employee, manager, shift, "exc-3")
    _checkout(record, manager, "exc-3")
    fine = record.proposals.get(adjustment_type=AdjustmentType.DEDUCTION, reason_code="LATE")
    assert fine.status == AdjustmentStatus.PENDING

    request = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=15,
        reason="Kech qoldim",
    )
    review_excuse_request(request_id=request.pk, actor=manager, decision="APPROVED")
    fine.refresh_from_db()
    record.refresh_from_db()
    assert record.excused_minutes == 15
    assert fine.status == AdjustmentStatus.CANCELLED
    assert CompensationAdjustment.objects.filter(pk=fine.pk).exists()


def test_approved_window_covers_arrival_inside(setup, branch, employee, manager):
    """1h permission: arriving inside the granted window means no fine."""
    from datetime import timedelta

    shift = setup
    _salary_setup(branch, employee, manager)
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="exc-window-1",
        shift=shift,
    )
    request = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=60,
        reason="1 soatga ruxsat",
    )
    review_excuse_request(request_id=request.pk, actor=manager, decision="APPROVED")
    record.refresh_from_db()
    assert record.excused_until is not None

    inside = record.excused_until - timedelta(minutes=1)
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=inside,
        idempotency_key="exc-window-1:in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    record.refresh_from_db()
    assert calculate_fined_late_minutes(record) == Decimal("0.00")


def test_arrival_after_permission_window_is_fined(setup, branch, employee, manager):
    """Arriving 10 minutes after a 1h permission expired → 10 minutes fined."""
    from datetime import timedelta

    shift = setup
    _salary_setup(branch, employee, manager)
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="exc-window-2",
        shift=shift,
    )
    request = create_excuse_request(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        minutes=60,
        reason="1 soatga ruxsat",
    )
    review_excuse_request(request_id=request.pk, actor=manager, decision="APPROVED")
    record.refresh_from_db()

    late_check = record.excused_until + timedelta(minutes=10)
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=late_check,
        idempotency_key="exc-window-2:in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    record.refresh_from_db()
    fined = calculate_fined_late_minutes(record)
    assert Decimal("9.00") <= fined <= Decimal("11.00")
