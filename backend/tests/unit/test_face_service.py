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
from apps.faceverification.adapters import (
    MockFaceAdapter,
    UnavailableFaceAdapter,
    get_face_adapter,
)
from apps.faceverification.services import verify_attendance_face
from common.exceptions.domain import ConfigurationRequiredError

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


def test_consent_version_change_requires_reenrollment(settings, tmp_path, attendance_event):
    from apps.faceverification.services import enroll_employee, grant_consent

    consent_path = tmp_path / "consent.txt"
    consent_path.write_text("Rozilik matni v1", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(consent_path)
    employee = attendance_event.record.employee
    grant_consent(employee=employee)
    enroll_employee(employee=employee, frame=b"frame")

    consent_path.write_text("Rozilik matni v2", encoding="utf-8")
    grant_consent(employee=employee)
    result = verify_attendance_face(attendance_event, b"frame", adapter=MockFaceAdapter())

    assert result.status == "REJECTED"
    assert result.reason == "no verified enrollment"


def test_mock_adapter_is_available_only_in_debug(settings):
    settings.FACE_VERIFICATION_ADAPTER = "mock"
    settings.FACE_VERIFICATION_ALLOW_MOCK = False

    settings.DEBUG = True
    assert isinstance(get_face_adapter(), MockFaceAdapter)

    settings.DEBUG = False
    assert isinstance(get_face_adapter(), UnavailableFaceAdapter)


def test_mock_adapter_requires_explicit_override_outside_debug(settings):
    settings.DEBUG = False
    settings.FACE_VERIFICATION_ADAPTER = "mock"
    settings.FACE_VERIFICATION_ALLOW_MOCK = True

    assert isinstance(get_face_adapter(), MockFaceAdapter)


def test_unknown_adapter_fails_closed(settings):
    settings.DEBUG = False
    settings.FACE_VERIFICATION_ADAPTER = "not-a-provider"
    settings.FACE_VERIFICATION_ALLOW_MOCK = False

    adapter = get_face_adapter()
    assert isinstance(adapter, UnavailableFaceAdapter)
    assert adapter.verify(template_reference="template", frame=b"frame") is False


def test_verification_fails_closed_outside_debug(settings, tmp_path, attendance_event):
    from apps.faceverification.services import enroll_employee, grant_consent

    consent_path = tmp_path / "consent.txt"
    consent_path.write_text("Rozilik matni v1", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(consent_path)
    settings.FACE_VERIFICATION_ALLOW_MOCK = True
    employee = attendance_event.record.employee
    grant_consent(employee=employee)
    enroll_employee(employee=employee, frame=b"frame")

    settings.DEBUG = False
    settings.FACE_VERIFICATION_ADAPTER = "mock"
    settings.FACE_VERIFICATION_ALLOW_MOCK = False
    result = verify_attendance_face(attendance_event, b"frame")

    assert result.status == "INCONCLUSIVE"
    assert result.liveness_status == "NOT_RUN"


def test_enrollment_requires_configured_adapter(settings, tmp_path, attendance_event):
    from apps.faceverification.services import enroll_employee, grant_consent

    consent_path = tmp_path / "consent.txt"
    consent_path.write_text("Rozilik matni v1", encoding="utf-8")
    settings.FACE_CONSENT_TEXT_PATH = str(consent_path)
    employee = attendance_event.record.employee
    grant_consent(employee=employee)

    settings.DEBUG = False
    settings.FACE_VERIFICATION_ADAPTER = "mock"
    settings.FACE_VERIFICATION_ALLOW_MOCK = False
    with pytest.raises(ConfigurationRequiredError):
        enroll_employee(employee=employee, frame=b"frame")
