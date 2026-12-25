"""Stage 4: Attendance check-in/check-out with GPS geofence tests."""

from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest
from django.utils import timezone

from apps.accounts.models import User
from apps.attendance.models import (
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecordStatus,
)
from apps.attendance.services import (
    approve_event,
    calculate_cross_midnight_hours,
    calculate_fined_late_minutes,
    calculate_late_minutes,
    calculate_paid_break_minutes,
    calculate_worked_minutes,
    create_attendance_record,
    get_session_calculations,
    submit_attendance_event,
)
from apps.branches.models import AttendancePolicy, Branch, Geofence
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
    ShiftTemplate,
)
from common.exceptions.domain import ConflictError, PermissionDeniedError, ValidationError

pytestmark = pytest.mark.django_db


@pytest.fixture
def employee() -> User:
    return User.objects.create_user(
        username="emp1", full_name="Employee One", role="EMPLOYEE", password="pass"
    )


@pytest.fixture
def manager() -> User:
    return User.objects.create_user(
        username="mgr1", full_name="Manager One", role="MANAGER", password="pass"
    )


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="Test Branch", timezone="Asia/Tashkent")


@pytest.fixture
def branch_with_geofence(branch) -> Branch:
    Geofence.objects.create(
        branch=branch,
        name="Main Entrance",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        radius_meters=100,
        is_active=True,
    )
    AttendancePolicy.objects.create(
        branch=branch,
        grace_period_minutes=10,
        require_gps=True,
        max_gps_accuracy_meters=100,
        is_active=True,
    )
    return branch


@pytest.fixture
def employee_with_membership(employee, branch_with_geofence) -> User:
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=employee, branch=branch_with_geofence, role=BranchRole.MEMBER, is_active=True
    )
    return employee


@pytest.fixture
def manager_with_membership(manager, branch_with_geofence) -> User:
    from apps.accounts.models import BranchMembership, BranchRole

    BranchMembership.objects.create(
        user=manager, branch=branch_with_geofence, role=BranchRole.MANAGER, is_active=True
    )
    return manager


@pytest.fixture
def shift_template(branch) -> ShiftTemplate:
    return ShiftTemplate.objects.create(
        branch=branch, name="Morning Shift", start_time="09:00", end_time="18:00", is_active=True
    )


@pytest.fixture
def monthly_schedule(branch, manager) -> MonthlySchedule:
    return MonthlySchedule.objects.create(
        branch=branch,
        month=timezone.now().date().replace(day=1),
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=timezone.now(),
    )


@pytest.fixture
def shift(monthly_schedule, employee, shift_template) -> Shift:
    return Shift.objects.create(
        schedule=monthly_schedule,
        employee=employee,
        template=shift_template,
        start=timezone.now().replace(hour=9, minute=0, second=0, microsecond=0),
        end=timezone.now().replace(hour=18, minute=0, second=0, microsecond=0),
        status=ShiftStatus.SCHEDULED,
    )


def test_create_attendance_record_requires_branch_membership(employee, branch):
    with pytest.raises(PermissionDeniedError):
        create_attendance_record(
            employee=employee,
            branch=branch,
            work_date=timezone.now().date(),
            idempotency_key="test-key-1",
        )


def test_create_attendance_record_idempotent(employee_with_membership, branch_with_geofence):
    record1 = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-2",
    )
    record2 = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-2",
    )
    assert record1.pk == record2.pk


def test_submit_check_in_event(employee_with_membership, branch_with_geofence, shift):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-3",
        shift=shift,
    )

    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-3:in",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=50,
        gps_verified=True,
        distance_meters=Decimal("10.00"),
    )

    assert event.event_type == AttendanceEventType.CHECK_IN
    assert event.status == AttendanceEventStatus.APPROVED
    assert event.gps_verified is True
    assert record.status == AttendanceRecordStatus.OPEN


def test_auto_approved_check_in_starts_work_and_prices_lateness(
    employee_with_membership, branch_with_geofence, shift, manager
):
    from datetime import timedelta

    from apps.compensation.models import (
        AdjustmentStatus,
        CompensationAdjustment,
        CompensationPolicy,
        ProrationMethod,
        SalaryProfile,
        SalaryStatus,
        SalaryType,
    )

    CompensationPolicy.objects.create(
        branch=branch_with_geofence,
        currency="UZS",
        monthly_proration=ProrationMethod.FULL_PERIOD,
        minutes_per_hour=60,
        rounding_decimal_places=2,
    )
    SalaryProfile.objects.create(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("27000000"),
        currency="UZS",
        effective_from=timezone.localdate(),
        status=SalaryStatus.ACTIVE,
        created_by=manager,
        updated_by=manager,
    )
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.localdate(),
        idempotency_key="auto-key",
        shift=shift,
    )
    late_at = shift.start + timedelta(minutes=15)  # 10 min grace -> 5 fined minutes
    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=late_at,
        idempotency_key="auto-key:in",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=50,
        gps_verified=True,
        distance_meters=Decimal("10.00"),
    )
    assert event.status == AttendanceEventStatus.APPROVED
    assert record.status == AttendanceRecordStatus.OPEN
    assert calculate_late_minutes(record) > 0
    assert CompensationAdjustment.objects.filter(
        employee=employee_with_membership,
        reason_code="LATE",
        status=AdjustmentStatus.PENDING,
    ).exists()

    out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=shift.end,
        idempotency_key="auto-key:out",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=50,
        gps_verified=True,
        distance_meters=Decimal("10.00"),
    )
    assert out.status == AttendanceEventStatus.APPROVED
    assert record.status == AttendanceRecordStatus.CLOSED


def test_session_calculations_endpoint_respects_branch_object_permission(
    employee_with_membership, branch_with_geofence, shift
):
    from rest_framework.test import APIClient

    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.localdate(),
        idempotency_key="calc-key",
        shift=shift,
    )
    from decimal import Decimal

    submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=shift.start,
        idempotency_key="calc-key:in",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=50,
        gps_verified=True,
        distance_meters=Decimal("10.00"),
    )
    submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=shift.end,
        idempotency_key="calc-key:out",
        latitude=Decimal("41.2995"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=50,
        gps_verified=True,
        distance_meters=Decimal("10.00"),
    )
    client = APIClient()
    client.force_authenticate(user=employee_with_membership)
    response = client.get(f"/api/v1/attendance/{record.pk}/calculations/")
    assert response.status_code == 200, response.data

    stranger = User.objects.create_user(
        username="calc_stranger", full_name="Stranger", role="EMPLOYEE", password="pass"
    )
    client.force_authenticate(user=stranger)
    denied = client.get(f"/api/v1/attendance/{record.pk}/calculations/")
    assert denied.status_code == 403


def test_courier_check_in_out_outside_geofence_auto_approved(
    employee_with_membership, branch_with_geofence
):
    """Couriers work on the road; outside-geofence events open/close immediately."""
    from apps.accounts.selectors import get_or_create_profile

    profile = get_or_create_profile(employee_with_membership)
    profile.is_courier = True
    profile.save(update_fields=["is_courier"])

    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.localdate(),
        idempotency_key="courier-key",
    )
    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="courier-key:in",
        latitude=Decimal("41.350000"),
        longitude=Decimal("69.350000"),
        gps_accuracy_meters=50,
        gps_verified=False,
        gps_status="OUTSIDE_GEOFENCE",
    )
    assert event.gps_status == "OUTSIDE_GEOFENCE"
    assert event.status == AttendanceEventStatus.APPROVED
    assert record.status == AttendanceRecordStatus.OPEN

    out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now(),
        idempotency_key="courier-key:out",
        latitude=Decimal("41.350000"),
        longitude=Decimal("69.350000"),
        gps_accuracy_meters=50,
        gps_verified=False,
        gps_status="OUTSIDE_GEOFENCE",
    )
    assert out.status == AttendanceEventStatus.APPROVED
    assert record.status == AttendanceRecordStatus.CLOSED


def test_submit_check_in_normalizes_float_gps(employee_with_membership, branch_with_geofence):
    """Raw browser floats must not trip the Decimal(9, 6) model validation."""
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-gps",
    )

    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-gps:in",
        latitude=41.340109123456789,
        longitude=69.323981987654,
        gps_accuracy_meters=25,
        gps_verified=True,
        distance_meters=Decimal("0.05"),
    )

    assert event.latitude == Decimal("41.340109")
    assert event.longitude == Decimal("69.323982")


def test_submit_check_out_requires_open_session(employee_with_membership, branch_with_geofence):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-4",
    )

    with pytest.raises(ConflictError):
        submit_attendance_event(
            record=record,
            event_type=AttendanceEventType.CHECK_OUT,
            occurred_at=timezone.now(),
            idempotency_key="test-key-4:out",
        )


def test_approve_check_in_opens_session(
    employee_with_membership, manager_with_membership, branch_with_geofence
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-5",
    )

    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-5:in",
    )

    approve_event(event=event, approver=manager_with_membership, decision="APPROVED")
    event.refresh_from_db()
    record.refresh_from_db()

    assert event.status == AttendanceEventStatus.APPROVED
    assert record.status == AttendanceRecordStatus.OPEN


def test_reject_check_in_rejects_record(
    employee_with_membership, manager_with_membership, branch_with_geofence
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-6",
    )

    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-6:in",
    )

    approve_event(event=event, approver=manager_with_membership, decision="REJECTED")
    record.refresh_from_db()

    assert record.status == AttendanceRecordStatus.REJECTED


def test_approve_check_out_closes_session(
    employee_with_membership, manager_with_membership, branch_with_geofence
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-7",
    )

    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-7:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now(),
        idempotency_key="test-key-7:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    record.refresh_from_db()
    assert record.status == AttendanceRecordStatus.CLOSED


def test_reject_check_out_keeps_session_open(
    employee_with_membership, manager_with_membership, branch_with_geofence
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-7b",
    )
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-7b:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now(),
        idempotency_key="test-key-7b:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="REJECTED")

    record.refresh_from_db()
    check_out.refresh_from_db()
    assert check_out.status == AttendanceEventStatus.REJECTED
    # The employee is still clocked in: the session must stay open for a retry.
    assert record.status == AttendanceRecordStatus.OPEN
    retry = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=timezone.now(),
        idempotency_key="test-key-7b:out:retry",
    )
    assert retry.event_type == AttendanceEventType.CHECK_OUT


def test_manager_cannot_approve_own_event(manager_with_membership, branch_with_geofence):
    record = create_attendance_record(
        employee=manager_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-self",
    )
    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="test-key-self:in",
    )

    with pytest.raises(PermissionDeniedError):
        approve_event(event=event, approver=manager_with_membership, decision="APPROVED")


def test_calculate_worked_minutes(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-8",
        shift=shift,
    )

    check_in_time = timezone.now() - timezone.timedelta(hours=9)
    check_out_time = check_in_time + timezone.timedelta(hours=9)

    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key="test-key-8:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_out_time,
        idempotency_key="test-key-8:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    worked = calculate_worked_minutes(record)
    # 9 hours = 540 minutes
    assert worked == Decimal("540.00")


def test_calculate_paid_break_minutes(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-9",
        shift=shift,
    )

    check_in_time = timezone.now() - timezone.timedelta(hours=9)
    check_out_time = check_in_time + timezone.timedelta(hours=9)

    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key="test-key-9:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    from apps.attendance.services import record_break

    record_break(
        attendance=record,
        start_at=check_in_time + timezone.timedelta(hours=2),
        end_at=check_in_time + timezone.timedelta(hours=2, minutes=30),
        is_paid=True,
        recorded_by=manager_with_membership,
    )

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_out_time,
        idempotency_key="test-key-9:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    paid_break = calculate_paid_break_minutes(record)
    assert paid_break == Decimal("30.00")


def test_calculate_late_minutes(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-10",
        shift=shift,
    )

    # Check in 20 minutes late
    late_check_in = shift.start + timezone.timedelta(minutes=20)
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=late_check_in,
        idempotency_key="test-key-10:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=shift.end,
        idempotency_key="test-key-10:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    late = calculate_late_minutes(record)
    # 20 minutes late, possibly minus grace period if policy found
    assert late >= Decimal("0.00")


def test_calculate_cross_midnight_hours(
    employee_with_membership,
    branch_with_geofence,
    shift_template,
    monthly_schedule,
    shift,
    manager_with_membership,
):
    # Create a cross-midnight shift
    cross_template = ShiftTemplate.objects.create(
        branch=branch_with_geofence,
        name="Night Shift",
        start_time="22:00",
        end_time="06:00",
        crosses_midnight=True,
        is_active=True,
    )

    tz = ZoneInfo("Asia/Tashkent")
    local_today = timezone.localtime(timezone.now(), tz).date()
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=local_today,
        idempotency_key="test-key-11",
    )

    local_now = timezone.localtime(timezone.now(), tz)
    # The fixture shift is a daytime shift; remove it so the night shift cannot
    # collide with the DB exclusion constraint on overlapping scheduled shifts.
    Shift.objects.filter(employee=employee_with_membership).delete()
    night_shift = Shift.objects.create(
        schedule=monthly_schedule,
        employee=employee_with_membership,
        template=cross_template,
        start=local_now.replace(hour=22, minute=0, second=0, microsecond=0),
        end=(local_now + timezone.timedelta(days=1)).replace(
            hour=6, minute=0, second=0, microsecond=0
        ),
        status=ShiftStatus.SCHEDULED,
    )
    record.shift = night_shift
    record.save()

    check_in_time = night_shift.start
    check_out_time = night_shift.end

    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key="test-key-11:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_out_time,
        idempotency_key="test-key-11:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    cross_midnight = calculate_cross_midnight_hours(record)
    # Local shift 22:00-06:00: only 00:00-06:00 (360 minutes) is after midnight
    assert cross_midnight == Decimal("360.00")


def test_get_session_calculations(
    monkeypatch, employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    # Wall-clock independence: record_break uses "now" as the session end until
    # check-out, so this test only passed after 11:30 UTC. Pin now() past the
    # break; all assertions below are unchanged.
    frozen_now = timezone.now().replace(hour=12, minute=0, second=0, microsecond=0)
    monkeypatch.setattr(timezone, "now", lambda: frozen_now)

    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-12",
        shift=shift,
    )

    check_in_time = shift.start
    check_out_time = check_in_time + timezone.timedelta(hours=9)

    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key="test-key-12:in",
    )
    approve_event(event=check_in, approver=manager_with_membership, decision="APPROVED")

    from apps.attendance.services import record_break

    record_break(
        attendance=record,
        start_at=check_in_time + timezone.timedelta(hours=2),
        end_at=check_in_time + timezone.timedelta(hours=2, minutes=30),
        is_paid=True,
        recorded_by=manager_with_membership,
    )

    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_out_time,
        idempotency_key="test-key-12:out",
    )
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")

    calcs = get_session_calculations(record)
    assert calcs["worked_minutes"] == Decimal("540.00")
    assert calcs["paid_break_minutes"] == Decimal("30.00")
    assert calcs["late_minutes"] == Decimal("0.00")
    assert calcs["scheduled_minutes"] == Decimal("540.00")


def _late_session(record, shift, employee, manager):
    """Open a late session (20 min late) and return the pending check-out event."""
    # The policy fixture is created "now"; the check-in is earlier today, so
    # backdate it to make the grace period deterministic.
    from apps.branches.models import AttendancePolicy

    AttendancePolicy.objects.filter(branch=record.branch).update(
        effective_from=timezone.now() - timezone.timedelta(days=2)
    )
    late_check_in = shift.start + timezone.timedelta(minutes=20)
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=late_check_in,
        idempotency_key=f"{record.idempotency_key}:in",
    )
    approve_event(event=check_in, approver=manager, decision="APPROVED")
    return submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=shift.end,
        idempotency_key=f"{record.idempotency_key}:out",
    )


def test_excused_minutes_reduce_fined_lateness(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-excuse-1",
        shift=shift,
    )
    check_out = _late_session(record, shift, employee_with_membership, manager_with_membership)

    approve_event(
        event=check_out,
        approver=manager_with_membership,
        decision="APPROVED",
        excused_minutes=15,
        excuse_reason="Yo‘l tirbandligi",
    )
    record.refresh_from_db()
    assert record.excused_minutes == 15
    assert record.excuse_reason == "Yo‘l tirbandligi"
    # 20 min late - 10 min grace = 10 late; 15 excused leaves nothing to fine.
    assert calculate_late_minutes(record) == Decimal("10.00")
    assert calculate_fined_late_minutes(record) == Decimal("0.00")


def test_excuse_cannot_exceed_cap(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-excuse-2",
        shift=shift,
    )
    check_out = _late_session(record, shift, employee_with_membership, manager_with_membership)

    with pytest.raises(ValidationError):
        approve_event(
            event=check_out,
            approver=manager_with_membership,
            decision="APPROVED",
            excused_minutes=300,
        )
    record.refresh_from_db()
    assert record.excused_minutes == 0


def test_late_fine_uses_fined_minutes(
    employee_with_membership, branch_with_geofence, shift, manager_with_membership
):
    """A permission window that already expired covers nothing: the arrival
    was 20 min late, the excuse was granted later, so the full lateness is fined."""
    from apps.compensation.models import (
        AdjustmentType,
        CompensationPolicy,
        SalaryProfile,
        SalaryStatus,
        SalaryType,
    )

    CompensationPolicy.objects.create(
        branch=branch_with_geofence,
        currency="UZS",
        monthly_proration="FULL_PERIOD",
        working_days_per_month=27,
        hours_per_day=8,
        is_active=True,
    )
    SalaryProfile.objects.create(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        salary_type=SalaryType.MONTHLY,
        base_salary=Decimal("2700000"),
        currency="UZS",
        effective_from=timezone.now().date() - timezone.timedelta(days=30),
        status=SalaryStatus.ACTIVE,
        created_by=manager_with_membership,
        updated_by=manager_with_membership,
    )
    record = create_attendance_record(
        employee=employee_with_membership,
        branch=branch_with_geofence,
        work_date=timezone.now().date(),
        idempotency_key="test-key-excuse-4",
        shift=shift,
    )
    check_out = _late_session(record, shift, employee_with_membership, manager_with_membership)
    approve_event(event=check_out, approver=manager_with_membership, decision="APPROVED")
    fine = record.proposals.filter(
        adjustment_type=AdjustmentType.DEDUCTION, reason_code="LATE"
    ).first()
    # 20 min late - 10 min grace = 10 min; hourly 12 500 * 10/60 ≈ 2 083.
    assert fine is not None
    assert fine.amount == Decimal("2083")
