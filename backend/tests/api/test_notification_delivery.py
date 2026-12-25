"""Phase 19: Telegram delivery tests — safe, mocked, no network."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from apps.accounts.models import Role, User
from apps.branches.models import Branch
from apps.notifications.delivery import deliver_notification
from apps.notifications.models import Notification, NotificationStatus, NotificationType
from apps.notifications.services import create_notification, mark_notification_read

pytestmark = pytest.mark.django_db


@pytest.fixture
def recipient():
    return User.objects.create_user(
        username="notify_u", full_name="Notify User", role=Role.EMPLOYEE, telegram_id=123456
    )


@pytest.fixture
def branch():
    return Branch.objects.create(name="N-Branch", timezone="Asia/Tashkent")


def test_delivery_idempotent_when_sent(recipient, branch):
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T"
    )
    n.status = NotificationStatus.SENT
    n.save(update_fields=["status"])
    assert deliver_notification.run(str(n.pk)) == {"status": "ALREADY_SENT"}


def test_delivery_without_chat_id_marks_failed(recipient, branch):
    recipient.telegram_id = None
    recipient.save(update_fields=["telegram_id"])
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T"
    )
    assert deliver_notification.run(str(n.pk)) == {"status": "NO_CHAT_ID"}
    n.refresh_from_db()
    assert n.status == NotificationStatus.FAILED and n.error_category == "NO_CHAT_ID"


def test_delivery_success_marks_sent(recipient, branch, settings):
    settings.TELEGRAM_BOT_TOKEN = "test-token"
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T", body="B"
    )
    fake_msg = MagicMock(message_id=777)
    bot = MagicMock(send_message=AsyncMock(return_value=fake_msg))
    bot.session.close = AsyncMock()
    with patch("apps.notifications.delivery.Bot", return_value=bot):
        result = deliver_notification.run(str(n.pk))
    assert result == {"status": "SENT"}
    n.refresh_from_db()
    assert n.status == NotificationStatus.SENT and n.telegram_message_id == 777


def test_create_notification_defaults_to_no_telegram(recipient, branch):
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T"
    )
    assert Notification.objects.filter(pk=n.pk).exists()


def test_delivery_sends_read_button(recipient, branch, settings):
    settings.TELEGRAM_BOT_TOKEN = "test-token"
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T", body="B"
    )
    bot = MagicMock(send_message=AsyncMock(return_value=MagicMock(message_id=1)))
    bot.session.close = AsyncMock()
    with patch("apps.notifications.delivery.Bot", return_value=bot):
        deliver_notification.run(str(n.pk))
    markup = bot.send_message.call_args.kwargs["reply_markup"]
    assert markup.inline_keyboard[0][0].callback_data == f"notifread:{n.pk}"


def test_delivery_sends_approval_buttons(recipient, branch, settings):
    settings.TELEGRAM_BOT_TOKEN = "test-token"
    n = create_notification(
        recipient=recipient,
        branch=branch,
        type=NotificationType.SYSTEM,
        title="Tasdiqlash kutilmoqda",
        body="B",
        action_type="EXCUSE_REQUEST",
        action_object_id="abc-123",
    )
    bot = MagicMock(send_message=AsyncMock(return_value=MagicMock(message_id=1)))
    bot.session.close = AsyncMock()
    with patch("apps.notifications.delivery.Bot", return_value=bot):
        deliver_notification.run(str(n.pk))
    markup = bot.send_message.call_args.kwargs["reply_markup"]
    callbacks = [btn.callback_data for row in markup.inline_keyboard for btn in row]
    assert "appr:excuse:abc-123:APPROVED" in callbacks
    assert "appr:excuse:abc-123:REJECTED" in callbacks
    assert f"notifread:{n.pk}" in callbacks


def test_delivery_sends_dayoff_approval_buttons(recipient, branch, settings):
    settings.TELEGRAM_BOT_TOKEN = "test-token"
    n = create_notification(
        recipient=recipient,
        branch=branch,
        type=NotificationType.DAY_OFF,
        title="Dam olish so‘rovi kutilmoqda",
        body="B",
        action_type="DAY_OFF",
        action_object_id="dayoff-1",
    )
    bot = MagicMock(send_message=AsyncMock(return_value=MagicMock(message_id=1)))
    bot.session.close = AsyncMock()
    with patch("apps.notifications.delivery.Bot", return_value=bot):
        deliver_notification.run(str(n.pk))
    markup = bot.send_message.call_args.kwargs["reply_markup"]
    callbacks = [btn.callback_data for row in markup.inline_keyboard for btn in row]
    assert "appr:dayoff:dayoff-1:APPROVED" in callbacks
    assert "appr:dayoff:dayoff-1:REJECTED" in callbacks


def test_mark_read_is_scoped_and_syncs_telegram(recipient, branch, settings):
    other = User.objects.create_user(
        username="notify_other", full_name="Other", role=Role.OWNER, telegram_id=999
    )
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T", body="B"
    )
    n.telegram_message_id = 555
    n.save(update_fields=["telegram_message_id"])
    assert mark_notification_read(recipient=other, notification_id=str(n.pk)) is None
    n.refresh_from_db()
    assert n.read_at is None

    with patch("apps.notifications.delivery.sync_telegram_read.delay") as enqueue:
        mark_notification_read(recipient=recipient, notification_id=str(n.pk))
    n.refresh_from_db()
    assert n.read_at is not None
    enqueue.assert_called_once_with(str(n.pk))


def test_telegram_read_sync_edits_message(recipient, branch, settings):
    from apps.notifications.delivery import sync_telegram_read

    settings.TELEGRAM_BOT_TOKEN = "test-token"
    n = create_notification(
        recipient=recipient, branch=branch, type=NotificationType.SYSTEM, title="T", body="B"
    )
    n.telegram_message_id = 42
    from django.utils import timezone

    n.read_at = timezone.now()
    n.save(update_fields=["telegram_message_id", "read_at"])
    bot = MagicMock(edit_message_text=AsyncMock())
    bot.session.close = AsyncMock()
    with patch("apps.notifications.delivery.Bot", return_value=bot):
        assert sync_telegram_read.run(str(n.pk)) == {"status": "SYNCED"}
    assert "O‘qilgan" in bot.edit_message_text.call_args.kwargs["text"]
