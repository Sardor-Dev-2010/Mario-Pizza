"""Telegram-side read actions for delivered notifications.

Bot API has no read receipt for messages sent by a bot. The inline button calls
this handler, which uses the same backend service as the mini app and edits the
message so both surfaces show the same read state.
"""

import logging

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import Message
from asgiref.sync import sync_to_async
from django.utils import timezone

from apps.notifications.models import Notification
from apps.notifications.services import mark_notification_read
from bot.services.telegram import get_bot_user

logger = logging.getLogger(__name__)

router = Router(name="notifications")


@router.message(Command("notifications"))
async def handle_notifications_list(message: Message) -> None:
    if message.from_user is None:
        return
    text = await sync_to_async(_recent_notifications)(message.from_user.id)
    if text:
        await message.answer(text)


def _recent_notifications(telegram_id: int) -> str:
    user = get_bot_user(telegram_id)
    if user is None:
        return ""
    rows = list(Notification.objects.filter(recipient=user).order_by("-created_at")[:5])
    unread = Notification.objects.filter(recipient=user, read_at__isnull=True).count()
    if not rows:
        return "🔔 Bildirishnomalar\n\nHozircha bildirishnomalar yo‘q."
    lines = [f"🔔 Bildirishnomalar (o‘qilmagan: {unread})", ""]
    for item in rows:
        mark = "●" if item.read_at is None else "○"
        when = timezone.localtime(item.created_at).strftime("%d.%m %H:%M")
        lines.append(f"{mark} {item.title} · {when}")
        if item.body:
            lines.append(f"   {item.body}")
    lines.append("")
    lines.append("To‘liq ro‘yxat va sozlamalar Mini App da.")
    return "\n".join(lines)


@router.callback_query(F.data.startswith("notifread:"))
async def handle_notification_read(callback) -> None:
    notification_id = callback.data.split(":", 1)[1]
    telegram_id = callback.from_user.id

    def _mark():
        notification = (
            Notification.objects.select_related("recipient").filter(pk=notification_id).first()
        )
        # Only the recipient may act on this button.
        if notification is None or str(notification.recipient.telegram_id) != str(telegram_id):
            return None
        return mark_notification_read(
            recipient=notification.recipient, notification_id=notification_id
        )

    notification = await sync_to_async(_mark)()
    if notification is None:
        await callback.answer("Bu xabar sizga tegishli emas.", show_alert=True)
        return

    text = f"{notification.title}\n{notification.body}".strip()
    text = f"{text}\n\n✅ O‘qilgan"
    if isinstance(callback.message, Message):
        await callback.message.edit_text(text)
    await callback.answer("O‘qilgan deb belgilandi")
