"""Phase 22 DayOff module: workflow, RBAC, overlap, shift conflict, attendance safety."""

from datetime import date, datetime, timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.attendance.models import AttendanceRecord, AttendanceRecordStatus
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.dayoffs.models import DayOff, DayOffStatus, DayOffType
from apps.scheduling.models import (
    MonthlySchedule,
    MonthlyScheduleStatus,
    Shift,
    ShiftStatus,
)

pytestmark = pytest.mark.django_db


TODAY = date(2026, 12, 10)


@pytest.fixture
def setup():
    own = Branch.objects.create(name="DO-Own", timezone="Asia/Tashkent")
    other = Branch.objects.create(name="DO-Other", timezone="Asia/Tashkent")
    owner = User.objects.create_superuser(
        username="doown", full_name="DO Owner", password="x", role=Role.OWNER
    )
    manager = User.objects.create_user(username="domgr", full_name="DO Mgr", role=Role.MANAGER)
    BranchMembership.objects.create(
        user=manager, branch=own, role=BranchRole.MANAGER, is_active=True
    )
    foreign_manager = User.objects.create_user(
        username="dofmgr", full_name="DO FMgr", role=Role.MANAGER
    )
    BranchMembership.objects.create(
        user=foreign_manager, branch=other, role=BranchRole.MANAGER, is_active=True
    )
    employee = User.objects.create_user(username="doemp", full_name="DO Emp", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    employee2 = User.objects.create_user(username="doemp2", full_name="DO Emp2", role=Role.EMPLOYEE)
    BranchMembership.objects.create(
        user=employee2, branch=own, role=BranchRole.MEMBER, is_active=True
    )
    return own, other, owner, manager, foreign_manager, employee, employee2


def api(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


def make_dayoff(employee, branch, **overrides) -> DayOff:
    start = overrides.pop("start_date", TODAY)
    end = overrides.pop("end_date", start + timedelta(days=1))
    payload = {
        "employee": employee,
        "branch": branch,
        "start_date": start,
        "end_date": end,
        "day_off_type": DayOffType.REGULAR,
        "status": DayOffStatus.PENDING,
        "reason": "Dam olish",
    }
    payload.update(overrides)
    return DayOff.objects.create(**payload)


def test_employee_self_request_lifecycle_and_audit(setup):
    _own, _other, _owner, _manager, _fm, employee, _e2 = setup
    response = api(employee).post(
        "/api/v1/day-offs/",
        {
            "start_date": str(TODAY),
            "end_date": str(TODAY + timedelta(days=2)),
            "day_off_type": "PAID_LEAVE",
            "reason": "Ta'til",
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.data["status"] == "PENDING"
    assert str(response.data["employee"]) == str(employee.pk)
    assert str(response.data["created_by"]) == str(employee.pk)

    day_off_id = response.data["id"]

    # Mass assignment is blocked: status cannot be self-approved via create/PATCH.
    assert DayOff.objects.get(pk=day_off_id).status == DayOffStatus.PENDING
    patched = api(employee).patch(
        f"/api/v1/day-offs/{day_off_id}/", {"status": "APPROVED", "reason": "Yangi"}, format="json"
    )
    assert patched.status_code == 200
    assert patched.data["status"] == "PENDING"
    assert patched.data["reason"] == "Yangi"

    created_events = AuditLog.objects.filter(
        entity_type="DayOff", entity_id=str(day_off_id)
    ).values_list("action", flat=True)
    assert "dayoff.created" in created_events
    assert "dayoff.updated" in created_events


def test_employee_cannot_request_for_others(setup):
    _own, _other, _owner, _manager, _fm, employee, employee2 = setup
    response = api(employee).post(
        "/api/v1/day-offs/",
        {"employee": str(employee2.pk), "start_date": str(TODAY), "end_date": str(TODAY)},
        format="json",
    )
    assert response.status_code == 403
    assert DayOff.objects.count() == 0


def test_employee_scope_is_forced_and_filters_cannot_widen(setup):
    own, other, _owner, _manager, _fm, employee, employee2 = setup
    own_row = make_dayoff(employee, own)
    other_row = make_dayoff(employee2, other)

    listing = api(employee).get("/api/v1/day-offs/")
    assert listing.status_code == 200
    ids = {row["id"] for row in listing.data["results"]}
    assert ids == {str(own_row.pk)}

    # Filtering by a foreign branch is denied outright for employees.
    assert api(employee).get(f"/api/v1/day-offs/?branch_id={other.pk}").status_code == 403
    # Filtering by the own branch works and still shows only own rows.
    scoped = api(employee).get(f"/api/v1/day-offs/?branch_id={own.pk}")
    assert scoped.data["count"] == 1
    # Detail of a foreign request is a 404 (no existence leak).
    assert api(employee).get(f"/api/v1/day-offs/{other_row.pk}/").status_code == 404
    assert api(employee).post(f"/api/v1/day-offs/{other_row.pk}/cancel/").status_code == 404


def test_manager_branch_scoping_and_idor(setup):
    own, other, _owner, manager, _fm, employee, employee2 = setup
    own_row = make_dayoff(employee, own)
    other_row = make_dayoff(employee2, other)

    listing = api(manager).get("/api/v1/day-offs/")
    ids = {row["id"] for row in listing.data["results"]}
    assert str(own_row.pk) in ids
    assert str(other_row.pk) not in ids

    # Cross-branch detail/review is 404, not 403 (no cross-branch existence oracle).
    assert api(manager).get(f"/api/v1/day-offs/{other_row.pk}/").status_code == 404
    assert api(manager).post(f"/api/v1/day-offs/{other_row.pk}/approve/").status_code == 404
    assert api(manager).post(f"/api/v1/day-offs/{other_row.pk}/reject/").status_code == 404

    # Manager can create for own-branch employees (no overlap with own_row).
    created = api(manager).post(
        "/api/v1/day-offs/",
        {
            "employee": str(employee.pk),
            "start_date": str(TODAY + timedelta(days=30)),
            "end_date": str(TODAY + timedelta(days=31)),
        },
        format="json",
    )
    assert created.status_code == 201
    # ...but not for an employee outside the manager's branches.
    foreign_emp = User.objects.create_user(
        username="doforeign", full_name="DO Foreign", role=Role.EMPLOYEE
    )
    BranchMembership.objects.create(
        user=foreign_emp, branch=other, role=BranchRole.MEMBER, is_active=True
    )
    denied = api(manager).post(
        "/api/v1/day-offs/",
        {
            "employee": str(foreign_emp.pk),
            "start_date": str(TODAY + timedelta(days=30)),
            "end_date": str(TODAY + timedelta(days=31)),
        },
        format="json",
    )
    assert denied.status_code == 403

    # Manager cannot approve their own request (self-review guard).
    own_own = make_dayoff(manager, own)
    assert api(manager).post(f"/api/v1/day-offs/{own_own.pk}/approve/").status_code == 403


def test_employee_cannot_review(setup):
    _own, _other, _owner, _manager, _fm, employee, _e2 = setup
    row = make_dayoff(employee, setup[0])
    assert api(employee).post(f"/api/v1/day-offs/{row.pk}/approve/").status_code == 403
    assert api(employee).post(f"/api/v1/day-offs/{row.pk}/reject/").status_code == 403


def test_approve_reject_cancel_transitions(setup):
    own, _other, owner, manager, _fm, employee, _e2 = setup

    approved = make_dayoff(employee, own)
    response = api(manager).post(f"/api/v1/day-offs/{approved.pk}/approve/")
    assert response.status_code == 200
    assert response.data["status"] == "APPROVED"
    assert str(response.data["reviewed_by"]) == str(manager.pk)
    assert response.data["reviewed_at"] is not None
    # Approving twice is a conflict.
    assert api(manager).post(f"/api/v1/day-offs/{approved.pk}/approve/").status_code == 409

    rejected = make_dayoff(employee, own, start_date=TODAY + timedelta(days=10))
    assert api(manager).post(f"/api/v1/day-offs/{rejected.pk}/reject/").status_code == 200
    rejected.refresh_from_db()
    assert rejected.status == DayOffStatus.REJECTED
    # A rejected request cannot be approved later.
    assert api(manager).post(f"/api/v1/day-offs/{rejected.pk}/approve/").status_code == 409

    # Employee cancels their own pending request.
    mine = make_dayoff(employee, own, start_date=TODAY + timedelta(days=20))
    assert api(employee).post(f"/api/v1/day-offs/{mine.pk}/cancel/").status_code == 200
    mine.refresh_from_db()
    assert mine.status == DayOffStatus.CANCELLED
    # Cancelled cannot be re-approved.
    assert api(manager).post(f"/api/v1/day-offs/{mine.pk}/approve/").status_code == 409

    # Owner can cancel an approved request too.
    assert api(owner).post(f"/api/v1/day-offs/{approved.pk}/cancel/").status_code == 200

    actions = set(AuditLog.objects.filter(entity_type="DayOff").values_list("action", flat=True))
    assert {
        "dayoff.approved",
        "dayoff.rejected",
        "dayoff.cancelled",
    }.issubset(actions)


def test_overlapping_requests_rejected(setup):
    _own, _other, _owner, _manager, _fm, employee, _e2 = setup
    make_dayoff(employee, setup[0])
    overlapping = api(employee).post(
        "/api/v1/day-offs/",
        {"start_date": str(TODAY + timedelta(days=1)), "end_date": str(TODAY + timedelta(days=3))},
        format="json",
    )
    assert overlapping.status_code == 409
    # Non-overlapping range is allowed.
    adjacent = api(employee).post(
        "/api/v1/day-offs/",
        {"start_date": str(TODAY + timedelta(days=2)), "end_date": str(TODAY + timedelta(days=3))},
        format="json",
    )
    assert adjacent.status_code == 201
    # Rejected/cancelled requests do not block new ones.
    DayOff.objects.filter(employee=employee).update(status=DayOffStatus.REJECTED)
    assert (
        api(employee)
        .post(
            "/api/v1/day-offs/",
            {"start_date": str(TODAY), "end_date": str(TODAY)},
            format="json",
        )
        .status_code
        == 201
    )


def test_end_before_start_rejected(setup):
    _own, _other, _owner, _manager, _fm, employee, _e2 = setup
    response = api(employee).post(
        "/api/v1/day-offs/",
        {"start_date": str(TODAY), "end_date": str(TODAY - timedelta(days=1))},
        format="json",
    )
    assert response.status_code == 400


def test_shift_conflict_blocks_approval(setup):
    own, _other, owner, manager, _fm, employee, _e2 = setup
    schedule = MonthlySchedule.objects.create(
        branch=own,
        month=date(2026, 12, 1),
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=timezone.now(),
    )
    start = timezone.make_aware(datetime(2026, 12, 10, 9, 0))
    end = timezone.make_aware(datetime(2026, 12, 10, 18, 0))
    shift = Shift.objects.create(
        schedule=schedule, employee=employee, start=start, end=end, status=ShiftStatus.SCHEDULED
    )
    row = make_dayoff(employee, own, start_date=TODAY, end_date=TODAY)

    blocked = api(owner).post(f"/api/v1/day-offs/{row.pk}/approve/")
    assert blocked.status_code == 409
    row.refresh_from_db()
    assert row.status == DayOffStatus.PENDING

    # Once the shift is cancelled, approval succeeds.
    shift.status = ShiftStatus.CANCELLED
    shift.save()
    assert api(owner).post(f"/api/v1/day-offs/{row.pk}/approve/").status_code == 200
    row.refresh_from_db()
    assert row.status == DayOffStatus.APPROVED


def test_dayoff_never_writes_attendance(setup):
    own, _other, owner, manager, _fm, employee, _e2 = setup
    existing = AttendanceRecord.objects.create(
        employee=employee,
        branch=own,
        work_date=TODAY,
        idempotency_key="dayoff-safety-1",
        status=AttendanceRecordStatus.CLOSED,
    )
    row = make_dayoff(employee, own, start_date=TODAY, end_date=TODAY)
    assert api(manager).post(f"/api/v1/day-offs/{row.pk}/approve/").status_code == 200

    # Attendance rows are untouched: same row, same status, no new rows.
    assert AttendanceRecord.objects.filter(employee=employee).count() == 1
    existing.refresh_from_db()
    assert existing.status == AttendanceRecordStatus.CLOSED
    # REJECTED (absent) status is never produced by this module.
    assert not AttendanceRecord.objects.filter(status=AttendanceRecordStatus.REJECTED).exists()


def test_edit_rules(setup):
    own, _other, _owner, manager, _fm, employee, employee2 = setup
    row = make_dayoff(employee, own)

    # Employee edits own pending request (both dates move together).
    edited = api(employee).patch(
        f"/api/v1/day-offs/{row.pk}/",
        {"start_date": str(TODAY + timedelta(days=5)), "end_date": str(TODAY + timedelta(days=6))},
        format="json",
    )
    assert edited.status_code == 200
    assert edited.data["start_date"] == str(TODAY + timedelta(days=5))

    # Employee cannot reassign the request to another employee.
    assert (
        api(employee)
        .patch(f"/api/v1/day-offs/{row.pk}/", {"employee": str(employee2.pk)}, format="json")
        .status_code
        == 400
    )

    # Another employee cannot touch it (404 scope).
    other_edit = api(employee2).patch(f"/api/v1/day-offs/{row.pk}/", {"reason": "x"}, format="json")
    assert other_edit.status_code == 404

    # Manager (reviewer) can edit dates.
    assert (
        api(manager)
        .patch(f"/api/v1/day-offs/{row.pk}/", {"reason": "manager edit"}, format="json")
        .status_code
        == 200
    )

    # Once approved, edits are locked.
    row.status = DayOffStatus.APPROVED
    row.save()
    assert (
        api(manager)
        .patch(f"/api/v1/day-offs/{row.pk}/", {"reason": "late edit"}, format="json")
        .status_code
        == 409
    )


def test_filters_search_ordering_pagination(setup):
    own, other, owner, manager, _fm, employee, employee2 = setup
    make_dayoff(employee, own, day_off_type=DayOffType.PAID_LEAVE, reason="Tatil")
    make_dayoff(
        employee,
        own,
        start_date=TODAY + timedelta(days=10),
        end_date=TODAY + timedelta(days=11),
        day_off_type=DayOffType.SICK_LEAVE,
        reason="Kasallik",
    )
    make_dayoff(employee2, other, start_date=TODAY + timedelta(days=20))

    page1 = api(owner).get("/api/v1/day-offs/?page=1&page_size=2")
    assert page1.status_code == 200
    assert page1.data["count"] == 3
    assert len(page1.data["results"]) == 2
    assert page1.data["next"] is not None

    assert api(owner).get("/api/v1/day-offs/?status=PENDING").data["count"] == 3
    assert api(owner).get("/api/v1/day-offs/?day_off_type=SICK_LEAVE").data["count"] == 1
    assert api(owner).get(f"/api/v1/day-offs/?branch_id={own.pk}").data["count"] == 2
    assert api(owner).get("/api/v1/day-offs/?search=Kasallik").data["count"] == 1

    # Overlap semantics for date filters.
    date_from = TODAY + timedelta(days=9)
    date_to = TODAY + timedelta(days=11)
    window = api(owner).get(f"/api/v1/day-offs/?date_from={date_from}&date_to={date_to}")
    assert window.data["count"] == 1

    ordered = api(owner).get("/api/v1/day-offs/?ordering=start_date")
    dates = [row["start_date"] for row in ordered.data["results"]]
    assert dates == sorted(dates)

    assert api(owner).get("/api/v1/day-offs/?ordering=secret").status_code == 400
    assert api(owner).get("/api/v1/day-offs/?status=BOGUS").status_code == 400

    # Manager cannot filter by a foreign branch.
    assert api(manager).get(f"/api/v1/day-offs/?branch_id={other.pk}").status_code == 403
