"""Telegram-side read actions for delivered notifications.

Bot API has no read receipt for messages sent by a bot. The inline button calls
this handler, which uses the same backend service as the mini app and edits the
message so both surfaces show the same read state.
"""

import logging

from aiogram import F, Router
from aiogram.types import Message
from asgiref.sync import sync_to_async

from apps.notifications.models import Notification
from apps.notifications.services import mark_notification_read

logger = logging.getLogger(__name__)

router = Router(name="notifications")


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
