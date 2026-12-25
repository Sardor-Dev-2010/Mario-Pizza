"""Phase 6 Module 1 — Employee 360 backend tests."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import (
    BranchMembership,
    BranchRole,
    EmployeeProfile,
    EmploymentStatus,
    Role,
    User,
)
from apps.attendance.models import (
    AttendanceEventType,
    AttendanceRecord,
)
from apps.attendance.services import (
    approve_event,
    create_attendance_record,
    record_break,
    submit_attendance_event,
)
from apps.audit.models import AuditLog
from apps.branches.models import Branch
from apps.productivity.models import ProductivityMetric, ProductivityResult
from apps.scheduling.models import MonthlySchedule, MonthlyScheduleStatus, Shift, ShiftStatus

pytestmark = pytest.mark.django_db


def dec(value) -> Decimal:
    return Decimal(str(value))


@pytest.fixture
def branch() -> Branch:
    return Branch.objects.create(name="HR Branch", timezone="Asia/Tashkent")


@pytest.fixture
def other_branch() -> Branch:
    return Branch.objects.create(name="Other HR Branch", timezone="Asia/Tashkent")


@pytest.fixture
def employee(branch) -> User:
    user = User.objects.create_user(username="e360_emp", full_name="Doni Olimov", role="EMPLOYEE")
    EmployeeProfile.objects.create(
        user=user, position="Pitsa ustasi", hire_date=timezone.now().date(), phone="+998900000001"
    )
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    return user


@pytest.fixture
def manager(branch) -> User:
    user = User.objects.create_user(username="e360_mgr", full_name="Manager Olimov", role="MANAGER")
    BranchMembership.objects.create(
        user=user, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    return user


@pytest.fixture
def admin_user() -> User:
    return User.objects.create_superuser(username="e360_admin", full_name="Admin", password="x")


def api(user: User) -> APIClient:
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def closed_record(
    employee: User, branch: Branch, approver: User, *, late: bool = False, paid_break: bool = False
) -> AttendanceRecord:
    record = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date() - timedelta(days=1),
        idempotency_key=f"e360-{employee.pk}-{timezone.now().timestamp()}",
    )
    check_in_time = timezone.now() - timedelta(hours=9)
    if late:
        check_in_time += timedelta(minutes=45)
        schedule = MonthlySchedule.objects.create(
            branch=branch,
            month=check_in_time.date().replace(day=1),
            status=MonthlyScheduleStatus.PUBLISHED,
            created_by=approver,
            published_at=timezone.now(),
        )
        shift = Shift.objects.create(
            schedule=schedule,
            employee=employee,
            start=check_in_time - timedelta(minutes=30),
            end=check_in_time + timedelta(hours=8),
            status=ShiftStatus.SCHEDULED,
        )
        record.shift = shift
        record.save(update_fields=["shift"])
    check_in = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=check_in_time,
        idempotency_key=f"{record.idempotency_key}-in",
    )
    approve_event(event=check_in, approver=approver, decision="APPROVED")
    if paid_break:
        record_break(
            attendance=record,
            start_at=check_in_time + timedelta(hours=2),
            end_at=check_in_time + timedelta(hours=2, minutes=30),
            is_paid=True,
            recorded_by=approver,
        )
    check_out = submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_OUT,
        occurred_at=check_in_time + timedelta(hours=8),
        idempotency_key=f"{record.idempotency_key}-out",
    )
    approve_event(event=check_out, approver=approver, decision="APPROVED")
    record.refresh_from_db()
    return record


def test_directory_search_by_name_and_id(employee, manager) -> None:
    client = api(manager)
    assert client.get("/api/v1/employees/", {"search": "Doni"}).data["count"] == 1
    assert client.get("/api/v1/employees/", {"search": str(employee.pk)}).data["count"] == 1
    assert client.get("/api/v1/employees/", {"search": "missing"}).data["count"] == 0


def test_directory_filters_and_sorting(employee, manager) -> None:
    client = api(manager)
    assert (
        client.get(
            "/api/v1/employees/", {"branch_id": str(employee.branch_memberships.first().branch_id)}
        ).data["count"]
        >= 1
    )
    assert client.get("/api/v1/employees/", {"role": "EMPLOYEE"}).data["count"] >= 1
    assert client.get("/api/v1/employees/", {"employment_status": "ACTIVE"}).data["count"] >= 1
    assert client.get("/api/v1/employees/", {"ordering": "-date_joined"}).status_code == 200


def test_directory_pagination(employee, manager) -> None:
    response = api(manager).get("/api/v1/employees/", {"page_size": 1})
    assert response.status_code == 200
    assert len(response.data["results"]) == 1
    assert "next" in response.data


def test_manager_directory_hides_owner_and_peer_managers(employee, manager, branch) -> None:
    owner = User.objects.create_user(username="e360_owner", full_name="Owner Person", role="OWNER")
    BranchMembership.objects.create(user=owner, branch=branch, role=BranchRole.MANAGER)
    peer = User.objects.create_user(username="e360_peer", full_name="Peer Manager", role="MANAGER")
    BranchMembership.objects.create(
        user=peer, branch=branch, role=BranchRole.MANAGER, is_active=True
    )

    response = api(manager).get("/api/v1/employees/", {"page_size": 100})
    names = {row["full_name"] for row in response.data["results"]}

    # The manager sees the staff and himself, never the owner or a peer manager.
    assert "Doni Olimov" in names
    assert "Manager Olimov" in names
    assert "Owner Person" not in names
    assert "Peer Manager" not in names
    assert api(manager).get(f"/api/v1/employees/{peer.pk}/").status_code == 404
    assert api(manager).get(f"/api/v1/employees/{owner.pk}/").status_code == 404


def test_directory_hides_other_branch_employee(employee, manager, other_branch) -> None:
    outsider = User.objects.create_user(
        username="e360_out", full_name="Boshqa Xodim", role="EMPLOYEE"
    )
    BranchMembership.objects.create(
        user=outsider, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    response = api(manager).get("/api/v1/employees/", {"search": "Boshqa"})
    assert response.data["count"] == 0


def test_directory_hides_inactive_membership(employee, manager, branch) -> None:
    inactive = User.objects.create_user(
        username="e360_inactive", full_name="Inactive Membership", role="EMPLOYEE"
    )
    BranchMembership.objects.create(
        user=inactive, branch=branch, role=BranchRole.MEMBER, is_active=False
    )

    response = api(manager).get("/api/v1/employees/", {"search": "Inactive Membership"})

    assert response.data["count"] == 0


def test_employee_cannot_view_another_profile(employee, admin_user) -> None:
    response = api(employee).get(f"/api/v1/employees/{admin_user.pk}/")
    assert response.status_code == 404


def test_manager_can_view_assigned_employee(employee, manager) -> None:
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/")
    assert response.status_code == 200
    assert response.data["profile"]["position"] == "Pitsa ustasi"
    assert response.data["employee_id"] == str(employee.pk)


def test_admin_can_view_any_profile(employee, admin_user) -> None:
    assert api(admin_user).get(f"/api/v1/employees/{employee.pk}/").status_code == 200


def test_overview_uses_real_data(employee, manager, branch) -> None:
    closed_record(employee, branch, manager, paid_break=True)
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/overview/")
    assert response.status_code == 200
    data = response.data
    assert data["attendance_days"] == 1
    assert data["completed_shifts"] == 1
    assert dec(data["worked_minutes"]) == Decimal("480.00")
    assert dec(data["break_minutes"]) == Decimal("30.00")
    assert data["has_data"] is True


def test_overview_ignores_pending_and_rejected(employee, manager, branch) -> None:
    pending = create_attendance_record(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="e360-pending",
    )
    submit_attendance_event(
        record=pending,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key="e360-pending-in",
    )
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/overview/")
    assert dec(response.data["worked_minutes"]) == Decimal("0.00")
    assert response.data["absence_count"] == 0


def test_overview_late_arrival_with_grace(employee, manager, branch) -> None:
    closed_record(employee, branch, manager, late=True)
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/overview/")
    assert response.data["late_arrivals"] == 1
    assert dec(response.data["late_minutes"]) > 0


def test_history_endpoints(employee, manager, branch) -> None:
    closed_record(employee, branch, manager, paid_break=True)
    schedule = MonthlySchedule.objects.create(
        branch=branch,
        month=timezone.now().date().replace(day=1),
        status=MonthlyScheduleStatus.PUBLISHED,
        created_by=manager,
        published_at=timezone.now(),
    )
    Shift.objects.create(
        schedule=schedule,
        employee=employee,
        start=timezone.now() - timedelta(days=1, hours=9),
        end=timezone.now() - timedelta(days=1, hours=1),
        status=ShiftStatus.SCHEDULED,
    )
    metric = ProductivityMetric.objects.create(
        branch=branch, code="SCORE", name="Score", metric_type="PRODUCTIVITY_SCORE"
    )
    ProductivityResult.objects.create(
        metric=metric,
        employee=employee,
        period_start=timezone.now() - timedelta(days=2),
        period_end=timezone.now() - timedelta(days=1),
        value=Decimal("85.0000"),
    )
    client = api(manager)
    assert client.get(f"/api/v1/employees/{employee.pk}/attendance/").data["count"] >= 1
    assert client.get(f"/api/v1/employees/{employee.pk}/shifts/").data["count"] == 1
    assert client.get(f"/api/v1/employees/{employee.pk}/breaks/").data["count"] == 1
    assert client.get(f"/api/v1/employees/{employee.pk}/productivity/").data["count"] == 1


def test_activity_timeline_uses_real_records(employee, manager, branch) -> None:
    closed_record(employee, branch, manager)
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/activity/")
    assert response.status_code == 200
    types = {item["type"] for item in response.data}
    assert "attendance.check_in" in types
    assert "attendance.check_out" in types


def test_manager_can_update_permitted_fields_with_audit(employee, manager) -> None:
    response = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/update/",
        {"full_name": "Doni Yangilangan", "position": "Oshpaz", "phone": "+998900000009"},
        format="json",
    )
    assert response.status_code == 200
    employee.refresh_from_db()
    assert employee.full_name == "Doni Yangilangan"
    assert AuditLog.objects.filter(
        action="employee.profile.updated", entity_id=str(employee.pk)
    ).exists()


def test_mass_assignment_cannot_change_role(employee, manager) -> None:
    response = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/update/",
        {"role": "ADMIN", "is_active": False},
        format="json",
    )
    assert response.status_code == 200
    employee.refresh_from_db()
    assert employee.role == Role.EMPLOYEE
    assert employee.is_active is True


def test_employee_cannot_edit_another_profile(employee, admin_user) -> None:
    response = api(employee).patch(
        f"/api/v1/employees/{admin_user.pk}/update/", {"full_name": "Hacked"}, format="json"
    )
    assert response.status_code == 404


def test_manager_cannot_edit_other_branch_employee(employee, manager, other_branch) -> None:
    outsider = User.objects.create_user(username="e360_out2", full_name="Outsider", role="EMPLOYEE")
    BranchMembership.objects.create(
        user=outsider, branch=other_branch, role=BranchRole.MEMBER, is_active=True
    )
    response = api(manager).patch(
        f"/api/v1/employees/{outsider.pk}/update/", {"full_name": "Hacked"}, format="json"
    )
    assert response.status_code == 404


def test_status_transition_syncs_is_active_and_audits(employee, manager) -> None:
    response = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/status/",
        {"status": "SUSPENDED", "reason": "Vaqtincha"},
        format="json",
    )
    assert response.status_code == 200
    employee.refresh_from_db()
    assert employee.is_active is False
    assert employee.employee_profile.employment_status == EmploymentStatus.SUSPENDED
    assert AuditLog.objects.filter(
        action="employee.status.changed", entity_id=str(employee.pk)
    ).exists()


def test_invalid_status_is_rejected(employee, manager) -> None:
    response = api(manager).patch(
        f"/api/v1/employees/{employee.pk}/status/", {"status": "UNKNOWN"}, format="json"
    )
    assert response.status_code == 400


def test_role_change_is_owner_only(employee, manager, admin_user) -> None:
    # manager cannot escalate; unknown role rejected; owner can assign MANAGER
    assert (
        api(manager)
        .patch(f"/api/v1/employees/{employee.pk}/role/", {"role": "OWNER"}, format="json")
        .status_code
        == 403
    )
    assert (
        api(manager)
        .patch(f"/api/v1/employees/{employee.pk}/role/", {"role": "MANAGER"}, format="json")
        .status_code
        == 403
    )
    assert (
        api(manager)
        .patch(f"/api/v1/employees/{employee.pk}/role/", {"role": "ADMIN"}, format="json")
        .status_code
        == 400
    )
    response = api(admin_user).patch(
        f"/api/v1/employees/{employee.pk}/role/", {"role": "MANAGER"}, format="json"
    )
    assert response.status_code == 200
    employee.refresh_from_db()
    assert employee.role == Role.MANAGER


def test_empty_overview_is_explicit(employee, manager) -> None:
    response = api(manager).get(f"/api/v1/employees/{employee.pk}/overview/")
    assert response.data["has_data"] is False
    assert dec(response.data["worked_minutes"]) == Decimal("0.00")


def test_productivity_snapshots_are_not_rewritten(employee, manager, branch) -> None:
    metric = ProductivityMetric.objects.create(
        branch=branch, code="SCORE", name="Score", metric_type="PRODUCTIVITY_SCORE"
    )
    result = ProductivityResult.objects.create(
        metric=metric,
        employee=employee,
        period_start=timezone.now() - timedelta(days=2),
        period_end=timezone.now() - timedelta(days=1),
        value=Decimal("50.0000"),
    )
    before = result.value
    api(manager).get(f"/api/v1/employees/{employee.pk}/productivity/")
    result.refresh_from_db()
    assert result.value == before


def _tiny_png_base64() -> str:
    import base64
    import io

    from PIL import Image

    buffer = io.BytesIO()
    Image.new("RGB", (600, 600), (91, 79, 233)).save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


def test_avatar_upload_is_downscaled_and_stored(manager, employee):
    pytest.importorskip("PIL")
    response = api(manager).post(
        f"/api/v1/employees/{employee.pk}/avatar/",
        {"image": _tiny_png_base64()},
        format="json",
    )

    assert response.status_code == 200, response.data
    avatar = response.data["profile"]["avatar_data"]
    assert avatar.startswith("data:image/jpeg;base64,")
    import base64
    import io

    from PIL import Image

    image = Image.open(io.BytesIO(base64.b64decode(avatar.split(",", 1)[1])))
    assert max(image.size) <= 256


def test_avatar_rejects_non_image_and_oversized(manager, employee):
    pytest.importorskip("PIL")
    bad = api(manager).post(
        f"/api/v1/employees/{employee.pk}/avatar/",
        {"image": "aGVsbG8="},  # b"hello"
        format="json",
    )
    assert bad.status_code == 400

    import base64

    too_big = base64.b64encode(b"x" * (5 * 1024 * 1024 + 1)).decode()
    big = api(manager).post(
        f"/api/v1/employees/{employee.pk}/avatar/",
        {"image": too_big},
        format="json",
    )
    assert big.status_code == 400


def test_employee_cannot_upload_another_employees_avatar(branch, employee):
    pytest.importorskip("PIL")
    from apps.accounts.models import EmployeeProfile

    other = User.objects.create_user(username="e360_other", full_name="Other Emp", role="EMPLOYEE")
    EmployeeProfile.objects.create(user=other, position="Kassir", hire_date=timezone.now().date())
    response = api(employee).post(
        f"/api/v1/employees/{other.pk}/avatar/",
        {"image": _tiny_png_base64()},
        format="json",
    )
    # Out of scope is refused without revealing whether the employee exists.
    assert response.status_code in (403, 404)
