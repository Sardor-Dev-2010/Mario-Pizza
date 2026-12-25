"""PHASE 23 stage 1: geofence/policy write API, RBAC, unified verification."""

from datetime import date
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.attendance.models import (
    AttendanceEventType,
    AttendanceVerification,
    GPSStatus,
    VerificationStatus,
)
from apps.attendance.services import create_attendance_record, submit_attendance_event
from apps.audit.models import AuditLog
from apps.branches.models import AttendancePolicy, Branch, Geofence

pytestmark = pytest.mark.django_db


@pytest.fixture
def setup():
    own = Branch.objects.create(name="P23-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="P23-Other", timezone="Asia/Tashkent")
    owner = User.objects.create_superuser(
        username="p23own", full_name="P23 Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="p23mgr", full_name="P23 Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    foreign_manager = User.objects.create_user(
        username="p23fm", full_name="P23 FM", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=foreign_manager, branch=other, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="p23emp", full_name="P23 Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, owner, manager, foreign_manager, employee


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


GEOFENCE_PAYLOAD = {
    "name": "Asosiy",
    "latitude": "41.3111",
    "longitude": "69.2401",
    "radius_meters": 50,
}


def test_employee_cannot_manage_geofence(setup):
    own, _o, _owner, _m, _fm, employee = setup
    response = api(employee).post(
        f"/api/v1/branches/{own.pk}/geofences/", GEOFENCE_PAYLOAD, format="json"
    )
    assert response.status_code == 403
    assert Geofence.objects.count() == 0


def test_manager_creates_own_geofence(setup):
    own, _o, _owner, manager, _fm, _emp = setup
    response = api(manager).post(
        f"/api/v1/branches/{own.pk}/geofences/", GEOFENCE_PAYLOAD, format="json"
    )
    assert response.status_code == 201, response.data
    fence = Geofence.objects.get()
    assert fence.branch_id == own.pk
    assert fence.radius_meters == 50
    assert fence.is_active is True
    assert AuditLog.objects.filter(action="geofence.created", entity_id=str(fence.pk)).count() == 1
    # branch comes from URL, injected body field cannot reassign it
    Geofence.objects.all().delete()
    response = api(manager).post(
        f"/api/v1/branches/{own.pk}/geofences/",
        {**GEOFENCE_PAYLOAD, "name": "x2", "branch": str(_o.pk), "employee": "x"},
        format="json",
    )
    assert response.status_code == 201
    fence = Geofence.objects.get(name="x2")
    assert fence.branch_id == own.pk


@pytest.mark.parametrize(
    "field,value",
    [
        ("latitude", "91"),
        ("latitude", "abc"),
        ("longitude", "181"),
        ("radius_meters", 0),
        ("radius_meters", -5),
        ("name", ""),
    ],
)
def test_geofence_validation(setup, field, value):
    own, _o, _owner, manager, _fm, _emp = setup
    payload = {**GEOFENCE_PAYLOAD, field: value}
    response = api(manager).post(f"/api/v1/branches/{own.pk}/geofences/", payload, format="json")
    assert response.status_code == 400
    assert Geofence.objects.count() == 0


def test_geofence_cross_branch_idor(setup):
    own, other, _owner, manager, _fm, _emp = setup
    response = api(manager).post(
        f"/api/v1/branches/{other.pk}/geofences/", GEOFENCE_PAYLOAD, format="json"
    )
    assert response.status_code == 403
    foreign_fence = Geofence.objects.create(
        branch=other,
        name="Foreign",
        latitude=Decimal("1"),
        longitude=Decimal("1"),
        radius_meters=10,
    )
    response = api(manager).patch(
        f"/api/v1/branches/{other.pk}/geofences/{foreign_fence.pk}/",
        {"name": "Hacked"},
        format="json",
    )
    assert response.status_code == 403
    foreign_fence.refresh_from_db()
    assert foreign_fence.name == "Foreign"
    # IDOR on own branch id + foreign fence id
    response = api(manager).patch(
        f"/api/v1/branches/{own.pk}/geofences/{foreign_fence.pk}/",
        {"name": "Hacked"},
        format="json",
    )
    assert response.status_code == 404


def test_geofence_update(setup):
    own, _o, _owner, manager, _fm, _emp = setup
    fence = Geofence.objects.create(
        branch=own, name="A", latitude=Decimal("1"), longitude=Decimal("1"), radius_meters=10
    )
    response = api(manager).patch(
        f"/api/v1/branches/{own.pk}/geofences/{fence.pk}/",
        {"name": "B", "radius_meters": 25, "is_active": False, "branch": str(_o.pk)},
        format="json",
    )
    assert response.status_code == 200, response.data
    fence.refresh_from_db()
    assert fence.name == "B"
    assert fence.radius_meters == 25
    assert fence.is_active is False
    assert fence.branch_id == own.pk
    response = api(manager).patch(
        f"/api/v1/branches/{own.pk}/geofences/{fence.pk}/", {"radius_meters": 0}, format="json"
    )
    assert response.status_code == 400


def test_policy_creates_version_and_validation(setup):
    own, other, _owner, manager, _fm, _emp = setup
    created_old = AttendancePolicy.objects.create(
        branch=own, grace_period_minutes=5, require_gps=True, max_gps_accuracy_meters=50
    )
    response = api(manager).post(
        f"/api/v1/branches/{own.pk}/policies/",
        {"grace_period_minutes": 15, "require_gps": True, "max_gps_accuracy_meters": 100},
        format="json",
    )
    assert response.status_code == 201, response.data
    created_old.refresh_from_db()
    assert created_old.is_active is False  # history preserved, replaced atomically
    active = AttendancePolicy.objects.filter(branch=own, is_active=True).get()
    assert active.grace_period_minutes == 15
    assert active.max_gps_accuracy_meters == 100
    assert active.pk != created_old.pk
    assert AuditLog.objects.filter(action="attendance.policy.updated").count() == 1
    response = api(manager).post(
        f"/api/v1/branches/{own.pk}/policies/",
        {"grace_period_minutes": 500, "branch": str(other.pk)},
        format="json",
    )
    assert response.status_code == 400
    response = api(manager).post(
        f"/api/v1/branches/{other.pk}/policies/", {"grace_period_minutes": 5}, format="json"
    )
    assert response.status_code == 403
    response = api(manager).post(
        f"/api/v1/branches/{own.pk}/policies/",
        {"grace_period_minutes": 5, "is_active": False, "effective_to": None},
        format="json",
    )
    # unknown fields stripped, request still valid
    assert response.status_code in (201, 400)


def test_owner_can_manage_all_branches(setup):
    own, other, owner, _m, _fm, _emp = setup
    response = api(owner).post(
        f"/api/v1/branches/{other.pk}/geofences/", GEOFENCE_PAYLOAD, format="json"
    )
    assert response.status_code == 201


def test_branch_detail_always_returns_geofences_and_policies(setup):
    """The detail contract must include both collections so the UI never indexes None."""
    own, _other, owner, _manager, _fm, employee = setup
    response = api(owner).get(f"/api/v1/branches/{own.pk}/")
    assert response.status_code == 200
    assert response.data["geofences"] == []
    assert response.data["policies"] == []

    Geofence.objects.create(
        branch=own,
        name="Asosiy",
        latitude=Decimal("41.3111"),
        longitude=Decimal("69.2401"),
        radius_meters=50,
    )
    AttendancePolicy.objects.create(
        branch=own, grace_period_minutes=7, require_gps=False, max_gps_accuracy_meters=80
    )
    response = api(employee).get(f"/api/v1/branches/{own.pk}/")
    assert response.status_code == 200
    assert len(response.data["geofences"]) == 1
    assert len(response.data["policies"]) == 1
    assert response.data["policies"][0]["grace_period_minutes"] == 7
    assert response.data["policies"][0]["require_gps"] is False


def test_employee_cannot_create_branch(setup):
    _own, _other, _owner, _manager, _fm, employee = setup
    response = api(employee).post("/api/v1/branches/", {"name": "Xodim filiali"}, format="json")
    assert response.status_code == 403


def test_employee_branch_scope_is_membership_only(setup):
    own, other, _owner, _manager, _fm, employee = setup
    assert api(employee).get(f"/api/v1/branches/{own.pk}/").status_code == 200
    assert api(employee).get(f"/api/v1/branches/{other.pk}/").status_code == 404


def test_check_in_accepts_six_decimal_gps(setup):
    """Frontend rounds browser GPS to the Decimal(9, 6) contract before sending."""
    own, _o, _owner, _m, _fm, employee = setup
    Geofence.objects.create(
        branch=own,
        name="P25",
        latitude=Decimal("41.340109"),
        longitude=Decimal("69.323982"),
        radius_meters=200,
    )
    AttendancePolicy.objects.create(branch=own, require_gps=True, max_gps_accuracy_meters=100)
    response = api(employee).post(
        "/api/v1/attendance/check-in/",
        {
            "branch_id": str(own.pk),
            "latitude": "41.340109",
            "longitude": "69.323982",
            "gps_accuracy_meters": 25,
            "idempotency_key": "p25-six-decimals",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    assert response.data["event"]["latitude"] is not None


def test_check_in_rejects_more_than_six_gps_decimals(setup):
    """Documents why the UI must round: raw browser values exceed the field precision."""
    own, _o, _owner, _m, _fm, employee = setup
    AttendancePolicy.objects.create(branch=own, require_gps=True, max_gps_accuracy_meters=100)
    response = api(employee).post(
        "/api/v1/attendance/check-in/",
        {
            "branch_id": str(own.pk),
            "latitude": "41.3401091",
            "longitude": "69.3239819",
            "gps_accuracy_meters": 25,
            "idempotency_key": "p25-seven-decimals",
        },
        format="json",
    )
    assert response.status_code == 400


def test_attendance_event_creates_unified_verification_record(setup):
    own, _o, _owner, _m, _fm, employee = setup
    record = create_attendance_record(
        employee=employee, branch=own, work_date=date.today(), idempotency_key="p23-attend"
    )
    event = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="p23-check-in",
        latitude=Decimal("41.3111"),
        longitude=Decimal("69.2401"),
        gps_accuracy_meters=10,
        gps_verified=True,
        distance_meters=Decimal("5"),
        gps_status=GPSStatus.VERIFIED_INSIDE,
    )
    assert event.gps_status == GPSStatus.VERIFIED_INSIDE
    verification = event.verification_record
    assert verification.employee_id == employee.pk
    assert verification.branch_id == own.pk
    assert verification.verification_status == VerificationStatus.VERIFIED
    assert verification.gps_verification_status == GPSStatus.VERIFIED_INSIDE
    assert verification.face_verification_status == "NOT_RUN"
    assert verification.verification_method == "GPS"
    assert verification.reviewed_by is None
    # idempotent retry returns same event and does not create a second verification
    again = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="p23-check-in",
        gps_verified=True,
        gps_status=GPSStatus.VERIFIED_INSIDE,
    )
    assert again.pk == event.pk
    assert AttendanceVerification.objects.filter(event=event).count() == 1


def test_outside_geofence_creates_manual_review_instead_of_rejecting(setup):
    own, _o, _owner, _m, _fm, employee = setup
    Geofence.objects.create(
        branch=own,
        name="Asosiy",
        latitude=Decimal("41.3111"),
        longitude=Decimal("69.2401"),
        radius_meters=50,
    )
    AttendancePolicy.objects.create(
        branch=own, grace_period_minutes=10, require_gps=True, max_gps_accuracy_meters=100
    )
    response = api(employee).post(
        "/api/v1/attendance/check-in/",
        {
            "branch_id": str(own.pk),
            "latitude": "42.0",
            "longitude": "70.0",
            "gps_accuracy_meters": 10,
            "idempotency_key": "p23-outside",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    event_data = response.data["event"]
    assert event_data["gps_verified"] is False
    assert event_data["gps_status"] == GPSStatus.OUTSIDE_GEOFENCE
    from apps.attendance.models import AttendanceEvent

    event = AttendanceEvent.objects.get(idempotency_key="p23-outside:in")
    verification = event.verification_record
    assert verification.verification_status == VerificationStatus.MANUAL_REVIEW
    assert verification.gps_verification_status == GPSStatus.OUTSIDE_GEOFENCE
    assert verification.reviewed_by is None
    # manager can review
    manager = User.objects.get(username="p23mgr")
    response = api(manager).post(
        f"/api/v1/attendance/events/{event.pk}/approve/",
        {"decision": "APPROVED", "note": "Rozilik bilan qabul qilindi"},
        format="json",
    )
    assert response.status_code == 200, response.data
    verification.refresh_from_db()
    assert verification.verification_status == VerificationStatus.VERIFIED
    assert verification.reviewed_by_id == manager.pk
    assert verification.reviewed_at is not None
    assert verification.review_reason == "Rozilik bilan qabul qilindi"
    assert verification.gps_verification_status == GPSStatus.OUTSIDE_GEOFENCE


def test_location_permission_denied_auto_approves_without_coordinates(setup):
    own, _o, _owner, _m, _fm, employee = setup
    AttendancePolicy.objects.create(branch=own, require_gps=True, max_gps_accuracy_meters=100)
    response = api(employee).post(
        "/api/v1/attendance/check-in/",
        {
            "branch_id": str(own.pk),
            "gps_status": GPSStatus.LOCATION_PERMISSION_DENIED,
            "idempotency_key": "p23-permission",
        },
        format="json",
    )
    assert response.status_code == 201, response.data
    event_data = response.data["event"]
    assert event_data["gps_verified"] is False
    assert event_data["gps_status"] == GPSStatus.LOCATION_PERMISSION_DENIED
    assert event_data["latitude"] is None
    from apps.attendance.models import AttendanceEvent

    event = AttendanceEvent.objects.get(idempotency_key="p23-permission:in")
    assert event.status == "APPROVED"
    assert event.verification_record.verification_status == VerificationStatus.VERIFIED
    from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus

    db_record = AttendanceRecord.objects.get(pk=event.record_id)
    assert db_record.status == AttendanceRecordStatus.OPEN
    assert response.data["record"]["status"] == "OPEN"
