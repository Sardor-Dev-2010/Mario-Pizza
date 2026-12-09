import pytest
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.attendance.models import (
    AttendanceEvent,
    AttendanceEventStatus,
    AttendanceEventType,
    AttendanceRecord,
)
from apps.branches.models import Branch
from apps.faceverification.adapters import MockFaceAdapter
from apps.faceverification.services import verify_attendance_face

pytestmark = pytest.mark.django_db


@pytest.fixture
def attendance_event() -> AttendanceEvent:
    employee = User.objects.create_user(
        username="face_emp", full_name="Face Employee", role=Role.EMPLOYEE
    )
    branch = Branch.objects.create(name="Face Branch", timezone="Asia/Tashkent")
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        idempotency_key="face-test-record",
    )
    return AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="face-test-event",
    )


def test_missing_consent_blocks_verification(settings, tmp_path, attendance_event):
    settings.FACE_CONSENT_TEXT_PATH = str(tmp_path / "missing.txt")
    result = verify_attendance_face(attendance_event, b"frame", adapter=MockFaceAdapter())
    assert result.status == "REJECTED"
    assert "consent" in result.reason.lower()
