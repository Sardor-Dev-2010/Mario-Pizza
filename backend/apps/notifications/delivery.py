"""Telegram delivery for notifications.

A notification is created inside a business transaction; the delivery task is only
enqueued after commit, so we never send a Telegram message for a rolled-back change.
Delivery is idempotent (only PENDING notifications are sent), retryable and records
a safe error category — never the raw Telegram error payload or user data.
"""

import logging

from aiogram.exceptions import TelegramAPIError, TelegramForbiddenError, TelegramNotFound
from celery import shared_task
from django.conf import settings
from django.utils import timezone

from apps.notifications.models import Notification, NotificationStatus

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3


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

    import asyncio

    from aiogram import Bot

    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        notification.status = NotificationStatus.FAILED
        notification.error_category = "BOT_NOT_CONFIGURED"
        notification.save(update_fields=["status", "error_category", "updated_at"])
        return {"status": "BOT_NOT_CONFIGURED"}

    text = f"{notification.title}\n{notification.body}".strip()

    async def _send() -> int:
        bot = Bot(token=token)
        try:
            message = await bot.send_message(chat_id=chat_id, text=text)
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
