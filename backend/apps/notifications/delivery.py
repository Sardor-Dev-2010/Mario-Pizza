"""Telegram delivery for notifications.

A notification is created inside a business transaction; the delivery task is only
enqueued after commit, so we never send a Telegram message for a rolled-back change.
Delivery is idempotent (only PENDING notifications are sent), retryable and records
a safe error category — never the raw Telegram error payload or user data.
"""

import asyncio
import logging

from aiogram import Bot
from aiogram.exceptions import TelegramAPIError, TelegramForbiddenError, TelegramNotFound
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup
from celery import shared_task
from django.conf import settings
from django.utils import timezone

from apps.notifications.models import Notification, NotificationStatus

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3

APPROVAL_ACTION_TYPES = {"ATTENDANCE_EVENT", "EXCUSE_REQUEST", "DAY_OFF"}


def action_keyboard(notification: Notification) -> InlineKeyboardMarkup | None:
    """Inline buttons for a delivered notification: approval decision + read state."""
    rows: list[list[InlineKeyboardButton]] = []
    if notification.action_type in APPROVAL_ACTION_TYPES and notification.action_object_id:
        kind = {
            "ATTENDANCE_EVENT": "event",
            "EXCUSE_REQUEST": "excuse",
            "DAY_OFF": "dayoff",
        }[notification.action_type]
        object_id = notification.action_object_id
        rows.append(
            [
                InlineKeyboardButton(
                    text="✅ Tasdiqlash",
                    callback_data=f"appr:{kind}:{object_id}:APPROVED",
                ),
                InlineKeyboardButton(
                    text="❌ Rad etish",
                    callback_data=f"appr:{kind}:{object_id}:REJECTED",
                ),
            ]
        )
    if not notification.read_at:
        rows.append(
            [
                InlineKeyboardButton(
                    text="✅ O‘qilgan deb belgilash",
                    callback_data=f"notifread:{notification.pk}",
                )
            ]
        )
    return InlineKeyboardMarkup(inline_keyboard=rows) if rows else None


def _category(exc: Exception) -> str:
    if isinstance(exc, TelegramForbiddenError):
        return "BOT_BLOCKED"
    if isinstance(exc, TelegramNotFound):
        return "CHAT_NOT_FOUND"
    if isinstance(exc, TelegramAPIError):
        return "TELEGRAM_API"
    return "NETWORK"


@shared_task(bind=True, max_retries=MAX_ATTEMPTS - 1, default_retry_delay=60)
def deliver_notification(self, notification_id: str):
    """Send one in-app notification to the recipient's Telegram private chat.

    Idempotent: returns early if already SENT. Failures update the record and retry
    with bounded attempts; blocked/deleted chats are never retried.
    """
    notification = (
        Notification.objects.select_related("recipient").filter(pk=notification_id).first()
    )
    if notification is None:
        return {"status": "MISSING"}
    if notification.status == NotificationStatus.SENT:
        return {"status": "ALREADY_SENT"}

    recipient = notification.recipient
    chat_id = recipient.telegram_id
    if not chat_id:
        notification.status = NotificationStatus.FAILED
        notification.error_category = "NO_CHAT_ID"
        notification.save(update_fields=["status", "error_category", "updated_at"])
        return {"status": "NO_CHAT_ID"}

    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        notification.status = NotificationStatus.FAILED
        notification.error_category = "BOT_NOT_CONFIGURED"
        notification.save(update_fields=["status", "error_category", "updated_at"])
        return {"status": "BOT_NOT_CONFIGURED"}

    text = f"{notification.title}\n{notification.body}".strip()
    if notification.read_at:
        text = f"{text}\n\n✅ O‘qilgan"
    markup = action_keyboard(notification)

    async def _send() -> int:
        bot = Bot(token=token)
        try:
            message = await bot.send_message(chat_id=chat_id, text=text, reply_markup=markup)
            return message.message_id
        finally:
            await bot.session.close()

    try:
        message_id = asyncio.run(_send())
    except Exception as exc:  # noqa: BLE001 - categorized, never logged raw
        category = _category(exc)
        notification.retry_count += 1
        notification.error_category = category
        permanent = category in {"BOT_BLOCKED", "CHAT_NOT_FOUND"}
        if permanent or notification.retry_count >= MAX_ATTEMPTS:
            notification.status = NotificationStatus.FAILED
            notification.save(
                update_fields=["status", "retry_count", "error_category", "updated_at"]
            )
            logger.warning(
                "notification delivery failed permanently: id=%s category=%s",
                notification.pk,
                category,
            )
            return {"status": "FAILED", "category": category}
        notification.save(update_fields=["retry_count", "error_category", "updated_at"])
        logger.warning("notification delivery retry: id=%s category=%s", notification.pk, category)
        raise self.retry(exc=exc) from exc

    notification.status = NotificationStatus.SENT
    notification.telegram_message_id = message_id
    notification.delivered_at = timezone.now()
    notification.save(update_fields=["status", "telegram_message_id", "delivered_at", "updated_at"])
    return {"status": "SENT"}


@shared_task(bind=True, max_retries=MAX_ATTEMPTS - 1, default_retry_delay=60)
def sync_telegram_read(self, notification_id: str):
    """Edit the delivered Telegram message once it is read in the mini app.

    Bot API has no read receipts for bot messages; editing the message text and
    dropping the inline button is the visible, verifiable sync mechanism.
    """
    notification = (
        Notification.objects.select_related("recipient").filter(pk=notification_id).first()
    )
    if notification is None or notification.read_at is None:
        return {"status": "SKIPPED"}
    if not notification.telegram_message_id or not notification.recipient.telegram_id:
        return {"status": "NO_MESSAGE"}
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        return {"status": "BOT_NOT_CONFIGURED"}

    text = f"{notification.title}\n{notification.body}".strip()
    text = f"{text}\n\n✅ O‘qilgan"

    async def _edit() -> None:
        bot = Bot(token=token)
        try:
            await bot.edit_message_text(
                chat_id=notification.recipient.telegram_id,
                message_id=notification.telegram_message_id,
                text=text,
            )
        finally:
            await bot.session.close()

    try:
        asyncio.run(_edit())
    except Exception as exc:  # noqa: BLE001 - categorized, never logged raw
        category = _category(exc)
        if category in {"BOT_BLOCKED", "CHAT_NOT_FOUND"}:
            return {"status": "FAILED", "category": category}
        raise self.retry(exc=exc) from exc
    return {"status": "SYNCED"}
