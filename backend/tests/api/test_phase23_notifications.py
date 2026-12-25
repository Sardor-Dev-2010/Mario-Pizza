"""Phase 23 Stage 5: safe, complete Telegram/Celery notifications (no network)."""

from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from django.db import transaction
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import BranchMembership, BranchRole, Role, User
from apps.accounts.password_auth_views import PasswordResetView
from apps.accounts.services.employee import create_employee_with_temporary_password
from apps.advances.models import Advance, AdvanceStatus
from apps.attendance.models import (
    AttendanceEventType,
    AttendanceRecord,
    AttendanceRecordStatus,
    GPSStatus,
)
from apps.attendance.services import submit_attendance_event
from apps.branches.models import Branch
from apps.compensation.models import (
    AdjustmentStatus,
    AdjustmentType,
    CompensationAdjustment,
    CompensationLedgerEntry,
    PayrollPeriod,
    PayrollRecord,
    PayrollStatus,
)
from apps.compensation.services.adjustments import cancel_adjustment, submit_adjustment
from apps.compensation.services.payroll import approve_period
from apps.dayoffs.api_views import DayOffCancelView
from apps.dayoffs.models import DayOff, DayOffStatus
from apps.notifications.delivery import deliver_notification
from apps.notifications.integrations import safe_create_notification
from apps.notifications.models import Notification, NotificationStatus, NotificationType
from apps.notifications.photo import verification_recipients
from apps.notifications.services import create_notification
from apps.notifications.tasks import send_pending_approval_notifications
from config.celery import app as celery_app

pytestmark = pytest.mark.django_db


@pytest.fixture
def recipient():
    return User.objects.create_user(
        username="notify_recipient", full_name="Recipient", role=Role.EMPLOYEE
    )


@pytest.fixture
def branch():
    return Branch.objects.create(
        name="Notification Branch", timezone="Asia/Tashkent", is_active=True
    )


def test_safe_create_notification_db_failure_is_isolated(recipient, branch, monkeypatch):
    original_save = Notification.save

    def broken_save(self, *args, **kwargs):
        from django.db import connection

        with connection.cursor() as cursor:
            cursor.execute("SELECT 1 / 0")

    monkeypatch.setattr(Notification, "save", broken_save)
    with transaction.atomic():
        result = safe_create_notification(
            recipient=recipient,
            branch=branch,
            type=NotificationType.SYSTEM,
            title="Safe title",
            body="Safe body",
        )
        monkeypatch.setattr(Notification, "save", original_save)
        User.objects.create_user(
            username="after_failed_notification", full_name="After failure", role=Role.EMPLOYEE
        )

    assert result is None
    assert User.objects.filter(username="after_failed_notification").exists()
    assert not Notification.objects.filter(title="Safe title").exists()


def test_safe_create_notification_rollback_does_not_dispatch(recipient, branch, monkeypatch):
    recipient.telegram_id = 123456
    recipient.save(update_fields=["telegram_id"])
    dispatch = MagicMock()
    monkeypatch.setattr("apps.notifications.delivery.deliver_notification.delay", dispatch)

    with pytest.raises(RuntimeError, match="business rollback"):
        with transaction.atomic():
            safe_create_notification(
                recipient=recipient,
                branch=branch,
                type=NotificationType.SYSTEM,
                title="Rolled back",
                send_telegram=True,
            )
            raise RuntimeError("business rollback")

    assert not Notification.objects.filter(title="Rolled back").exists()
    dispatch.assert_not_called()


def test_safe_create_notification_failure_logs_no_sensitive_data(
    recipient, branch, monkeypatch, caplog
):
    secret = "RAW_TEMPORARY_PASSWORD_SENTINEL_DO_NOT_LOG"

    def fail(**kwargs):
        raise RuntimeError(secret)

    monkeypatch.setattr("apps.notifications.integrations.create_notification", fail)
    caplog.clear()
    result = safe_create_notification(
        recipient=recipient,
        branch=branch,
        type=NotificationType.TEMPORARY_PASSWORD,
        title=secret,
        body=secret,
    )

    assert result is None
    assert secret not in caplog.text
    assert secret not in repr(caplog.records)


def test_create_notification_enqueue_failure_is_safe_and_not_logged(
    recipient, branch, monkeypatch, caplog
):
    recipient.telegram_id = 123456
    recipient.save(update_fields=["telegram_id"])
    secret = "SECRET_BROKER_ERROR_SENTINEL"
    dispatch = MagicMock(side_effect=RuntimeError(secret + " private body"))
    monkeypatch.setattr("apps.notifications.delivery.deliver_notification.delay", dispatch)

    caplog.clear()
    notification = create_notification(
        recipient=recipient,
        branch=branch,
        type=NotificationType.SYSTEM,
        title="Safe title",
        body=secret,
        channel="PUSH",
        send_telegram=True,
    )

    notification.refresh_from_db()
    assert notification.status == NotificationStatus.PENDING
    assert secret not in caplog.text
    assert "private body" not in caplog.text


def test_delivery_repeated_after_sent_does_not_send_twice(recipient, branch, settings):
    settings.TELEGRAM_BOT_TOKEN = "test-token"
    recipient.telegram_id = 123456
    recipient.save(update_fields=["telegram_id"])
    notification = Notification.objects.create(
        recipient=recipient,
        branch=branch,
        type=NotificationType.SYSTEM,
        title="Only once",
        body="No duplicates",
        channel="PUSH",
    )
    fake_msg = MagicMock(message_id=777)
    bot = MagicMock(send_message=AsyncMock(return_value=fake_msg))
    bot.session.close = AsyncMock()

    with patch("apps.notifications.delivery.Bot", return_value=bot):
        first = deliver_notification.run(str(notification.pk))
        second = deliver_notification.run(str(notification.pk))

    assert first == {"status": "SENT"}
    assert second == {"status": "ALREADY_SENT"}
    assert bot.send_message.await_count == 1


def test_pending_approval_beat_schedule_and_telegram(monkeypatch, employee=None):
    entry = celery_app.conf.beat_schedule["send-pending-approval-notifications"]
    assert entry["task"] == "apps.notifications.tasks.send_pending_approval_notifications"
    assert entry["schedule"] == timedelta(minutes=10)
    assert celery_app.conf.beat_schedule["send-shift-reminders"]["task"].endswith(
        "send_shift_reminders"
    )

    employee = User.objects.create_user(
        username="pending_employee", full_name="Employee", role=Role.EMPLOYEE
    )
    manager = User.objects.create_user(
        username="pending_manager", full_name="Manager", role=Role.MANAGER
    )
    branch = Branch.objects.create(name="Pending Branch", timezone="Asia/Tashkent")
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    record = AttendanceRecord.objects.create(
        employee=employee,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.PENDING,
        idempotency_key="phase23-pending-notification",
    )
    from apps.attendance.models import AttendanceEvent, AttendanceEventStatus

    AttendanceEvent.objects.create(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        status=AttendanceEventStatus.PENDING,
        occurred_at=timezone.now(),
        idempotency_key="phase23-pending-notification:in",
    )

    created = []

    def fake_create(**kwargs):
        created.append(kwargs)

    monkeypatch.setattr("apps.notifications.tasks.create_notification", fake_create)
    send_pending_approval_notifications.run()

    assert created
    assert all(item["send_telegram"] is True for item in created)
    assert any(item["recipient"] == manager for item in created)


def test_employee_created_and_temporary_password_events_do_not_leak_raw(monkeypatch, caplog):
    actor = User.objects.create_user(username="owner_create", full_name="Owner", role=Role.OWNER)
    branch = Branch.objects.create(name="Onboarding Branch", timezone="Asia/Tashkent")
    notify = MagicMock()
    monkeypatch.setattr("apps.notifications.integrations.safe_create_notification", notify)
    monkeypatch.setattr("apps.accounts.services.employee.record_audit_event", lambda **kwargs: None)

    caplog.clear()
    employee, raw = create_employee_with_temporary_password(
        actor=actor,
        full_name="Yangi Xodim",
        username="new_phase23_employee",
        branch_id=branch.pk,
        phone="+998901234567",
        hire_date=date(2026, 12, 1),
    )

    calls = [c.kwargs for c in notify.call_args_list]
    event_types = {c["type"] for c in calls}
    assert NotificationType.EMPLOYEE_CREATED in event_types
    assert NotificationType.TEMPORARY_PASSWORD in event_types
    assert raw
    assert raw not in repr(calls)
    assert raw not in repr(caplog.records)
    assert raw not in caplog.text
    assert employee.role == Role.EMPLOYEE


def test_password_reset_temporary_password_event_does_not_leak_raw(monkeypatch, caplog):
    sentinel = "RESET_TEMP_PASSWORD_SENTINEL_RETURN_ONCE_ONLY"
    actor = User.objects.create_user(username="reset_owner", full_name="Owner", role=Role.OWNER)
    employee = User.objects.create_user(
        username="reset_employee", full_name="Employee", role=Role.EMPLOYEE
    )
    branch = Branch.objects.create(name="Reset Branch", timezone="Asia/Tashkent")
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    notify = MagicMock()
    monkeypatch.setattr(
        "apps.accounts.password_auth_views.assign_temporary_password", lambda *, user: sentinel
    )
    monkeypatch.setattr("apps.accounts.password_auth_views.safe_create_notification", notify)
    monkeypatch.setattr(
        "apps.accounts.password_auth_views.record_audit_event", lambda **kwargs: None
    )

    request = APIRequestFactory().post(f"/api/v1/auth/password/reset/{employee.pk}/")
    force_authenticate(request, user=actor)
    caplog.clear()
    response = PasswordResetView.as_view()(request, employee_id=employee.pk)

    assert response.status_code == 200
    assert response.data["temporary_password"] == sentinel
    calls = [c.kwargs for c in notify.call_args_list]
    assert calls[0]["type"] == NotificationType.TEMPORARY_PASSWORD
    assert sentinel not in repr(calls)
    assert sentinel not in repr(caplog.records)
    assert sentinel not in caplog.text


def test_dayoff_notification(recipient, branch, monkeypatch):
    notify = MagicMock()
    monkeypatch.setattr("apps.dayoffs.api_views.safe_create_notification", notify)
    monkeypatch.setattr("apps.dayoffs.api_views.record_audit_event", lambda **kwargs: None)
    day_off = DayOff.objects.create(
        employee=recipient,
        branch=branch,
        start_date=date(2026, 12, 10),
        end_date=date(2026, 12, 11),
        status=DayOffStatus.PENDING,
        created_by=recipient,
    )

    DayOffCancelView()._cancel(recipient, day_off)

    kwargs = notify.call_args.kwargs
    assert kwargs["recipient"] == recipient
    assert kwargs["branch"] == branch
    assert kwargs["type"] == NotificationType.DAY_OFF
    assert kwargs["title"] == "Dam olish bekor qilindi"


def test_advance_notification(recipient, branch, monkeypatch):
    notify = MagicMock()
    monkeypatch.setattr("apps.advances.api_views.safe_create_notification", notify)
    monkeypatch.setattr("apps.advances.api_views.record_audit_event", lambda **kwargs: None)
    monkeypatch.setattr("apps.advances.api_views.append_advance_ledger", lambda **kwargs: None)
    advance = Advance.objects.create(
        employee=recipient,
        branch=branch,
        amount=Decimal("100.00"),
        currency="UZS",
        advance_date=date(2026, 12, 9),
        status=AdvanceStatus.PENDING,
        created_by=recipient,
    )

    from apps.advances.api_views import AdvanceCancelView

    AdvanceCancelView()._cancel(recipient, advance)

    kwargs = notify.call_args.kwargs
    assert kwargs["recipient"] == recipient
    assert kwargs["branch"] == branch
    assert kwargs["type"] == NotificationType.ADVANCE
    assert kwargs["title"] == "Avans bekor qilindi"


def _adjustment(recipient, branch, adjustment_type, status=AdjustmentStatus.DRAFT):
    return CompensationAdjustment.objects.create(
        employee=recipient,
        branch=branch,
        adjustment_type=adjustment_type,
        amount=Decimal("100.00"),
        currency="UZS",
        reason="Phase 23 notification test",
        reason_code="OTHER",
        effective_date=date(2026, 12, 9),
        status=status,
        created_by=recipient,
    )


@pytest.mark.parametrize(
    ("adjustment_type", "notification_type", "title"),
    [
        (AdjustmentType.BONUS, NotificationType.BONUS, "Bonus tekshiruvga yuborildi"),
        (AdjustmentType.DEDUCTION, NotificationType.PENALTY, "Jarima tekshiruvga yuborildi"),
    ],
)
def test_bonus_and_penalty_pending_notification(
    recipient, branch, monkeypatch, adjustment_type, notification_type, title
):
    notify = MagicMock()
    monkeypatch.setattr(
        "apps.compensation.services.adjustments.assert_compensation_access", lambda *a, **k: None
    )
    monkeypatch.setattr(
        "apps.compensation.services.adjustments.append_adjustment_ledger", lambda **kwargs: None
    )
    monkeypatch.setattr(
        "apps.compensation.services.adjustments.record_audit_event", lambda **kwargs: None
    )
    monkeypatch.setattr("apps.compensation.services.adjustments.safe_create_notification", notify)
    adjustment = _adjustment(recipient, branch, adjustment_type)

    submit_adjustment(actor=recipient, adjustment=adjustment)

    kwargs = notify.call_args.kwargs
    assert kwargs["type"] == notification_type
    assert kwargs["title"] == title


def test_bonus_cancelled_has_append_only_ledger_event_and_notification(
    recipient, branch, monkeypatch
):
    notify = MagicMock()
    monkeypatch.setattr(
        "apps.compensation.services.adjustments.assert_compensation_access", lambda *a, **k: None
    )
    monkeypatch.setattr(
        "apps.compensation.services.adjustments.record_audit_event", lambda **kwargs: None
    )
    monkeypatch.setattr("apps.compensation.services.adjustments.safe_create_notification", notify)
    adjustment = _adjustment(recipient, branch, AdjustmentType.BONUS, AdjustmentStatus.PENDING)

    cancel_adjustment(actor=recipient, adjustment=adjustment, note="Cancel test")

    adjustment.refresh_from_db()
    assert adjustment.status == AdjustmentStatus.CANCELLED
    ledger_entry = CompensationLedgerEntry.objects.get(
        source_id=adjustment.pk, event_type="CANCELLED"
    )
    assert ledger_entry.note == "Cancel test"
    assert ledger_entry.status == AdjustmentStatus.CANCELLED
    assert notify.call_args.kwargs["type"] == NotificationType.BONUS


def test_payroll_approval_notification(branch, monkeypatch):
    employee = User.objects.create_user(
        username="payroll_employee", full_name="Employee", role=Role.EMPLOYEE
    )
    creator = User.objects.create_user(
        username="payroll_creator", full_name="Creator", role=Role.MANAGER
    )
    approver = User.objects.create_user(
        username="payroll_approver", full_name="Approver", role=Role.MANAGER
    )
    period = PayrollPeriod.objects.create(
        branch=branch,
        period_start=date(2026, 12, 1),
        period_end=date(2026, 12, 27),
        status=PayrollStatus.PENDING_APPROVAL,
        currency="UZS",
        created_by=creator,
    )
    PayrollRecord.objects.create(
        payroll_period=period,
        employee=employee,
        branch=branch,
        gross_amount=Decimal("100"),
        net_amount=Decimal("100"),
        currency="UZS",
        status=PayrollStatus.CALCULATED,
    )
    notify = MagicMock()
    monkeypatch.setattr(
        "apps.compensation.services.payroll.assert_compensation_access", lambda *a, **k: None
    )
    monkeypatch.setattr(
        "apps.compensation.services.payroll.record_audit_event", lambda **kwargs: None
    )
    monkeypatch.setattr("apps.compensation.services.payroll.safe_create_notification", notify)

    approve_period(actor=approver, period=period)

    matching = [
        c.kwargs for c in notify.call_args_list if c.kwargs["type"] == NotificationType.PAYROLL
    ]
    assert matching
    assert matching[-1]["recipient"] == employee
    assert matching[-1]["branch"] == branch


@pytest.mark.parametrize("gps_verified", [True, False])
def test_verification_and_manual_review_notifications(recipient, branch, monkeypatch, gps_verified):
    notify = MagicMock()
    monkeypatch.setattr("apps.notifications.integrations.safe_create_notification", notify)
    record = AttendanceRecord.objects.create(
        employee=recipient,
        branch=branch,
        work_date=timezone.now().date(),
        status=AttendanceRecordStatus.PENDING,
        idempotency_key=f"phase23-verification-{gps_verified}",
    )

    submit_attendance_event(
        record=record,
        event_type=AttendanceEventType.CHECK_IN,
        occurred_at=timezone.now(),
        idempotency_key=f"phase23-verification-{gps_verified}:in",
        latitude=Decimal("41.3") if gps_verified else None,
        longitude=Decimal("69.2") if gps_verified else None,
        gps_accuracy_meters=5 if gps_verified else None,
        gps_verified=gps_verified,
        gps_status=GPSStatus.VERIFIED_INSIDE if gps_verified else GPSStatus.OUTSIDE_GEOFENCE,
    )

    kwargs = notify.call_args.kwargs
    assert kwargs["recipient"] == recipient
    assert kwargs["branch"] == branch
    assert kwargs["type"] == (
        NotificationType.VERIFICATION if gps_verified else NotificationType.MANUAL_REVIEW
    )


def test_verification_recipients_are_owner_and_scoped_manager_only(branch):
    owner = User.objects.create_user(
        username="photo_owner", full_name="Owner", role=Role.OWNER, telegram_id=1
    )
    manager = User.objects.create_user(
        username="photo_manager", full_name="Manager", role=Role.MANAGER, telegram_id=2
    )
    other_manager = User.objects.create_user(
        username="photo_other_manager", full_name="Other", role=Role.MANAGER, telegram_id=3
    )
    employee = User.objects.create_user(
        username="photo_employee", full_name="Employee", role=Role.EMPLOYEE, telegram_id=4
    )
    BranchMembership.objects.create(
        user=manager, branch=branch, role=BranchRole.MANAGER, is_active=True
    )
    BranchMembership.objects.create(
        user=employee, branch=branch, role=BranchRole.MEMBER, is_active=True
    )
    other_branch = Branch.objects.create(name="Other photo branch", timezone="Asia/Tashkent")
    BranchMembership.objects.create(
        user=other_manager, branch=other_branch, role=BranchRole.MANAGER, is_active=True
    )

    recipients = {user.pk for user in verification_recipients(branch)}

    assert owner.pk in recipients
    assert manager.pk in recipients
    assert other_manager.pk not in recipients
    assert employee.pk not in recipients


def test_send_file_requires_a_linked_telegram(recipient):
    from rest_framework.test import APIClient

    client = APIClient()
    client.force_authenticate(user=recipient)
    response = client.post(
        "/api/v1/notifications/send-file/",
        {"filename": "hisobot.xlsx", "content_base64": "UEsDBA=="},
        format="json",
    )
    assert response.status_code == 400
    assert "Telegram" in response.data["detail"]


def test_send_file_reaches_only_the_users_own_chat(recipient, monkeypatch):
    from unittest.mock import patch as mock_patch

    from rest_framework.test import APIClient

    recipient.telegram_id = 555001
    recipient.save(update_fields=["telegram_id"])
    client = APIClient()
    client.force_authenticate(user=recipient)
    with mock_patch("apps.notifications.api_views.send_document_to_chat", return_value=42) as send:
        response = client.post(
            "/api/v1/notifications/send-file/",
            {"filename": "hisobot.xlsx", "content_base64": "UEsDBA=="},
            format="json",
        )
    assert response.status_code == 200
    assert response.data == {"sent": True, "message_id": 42}
    assert send.call_args.kwargs["chat_id"] == 555001
    assert send.call_args.kwargs["filename"] == "hisobot.xlsx"


def test_send_file_rejects_non_excel_names(recipient):
    from rest_framework.test import APIClient

    client = APIClient()
    client.force_authenticate(user=recipient)
    response = client.post(
        "/api/v1/notifications/send-file/",
        {"filename": "hisobot.html", "content_base64": "UEsDBA=="},
        format="json",
    )
    assert response.status_code == 400
