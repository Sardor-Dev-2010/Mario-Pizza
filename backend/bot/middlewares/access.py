"""Only registered, active staff may use the bot.

Telegram is not an identity source: a Telegram account is trusted only after an
administrator has linked it to an existing staff User (telegram_id). Strangers
are never auto-provisioned from the bot: /start answers one short notice and
every other update from an unknown identity is silently ignored.
"""

import logging
import re

from aiogram import BaseMiddleware
from aiogram.types import Message, TelegramObject
from asgiref.sync import sync_to_async

from apps.accounts.models import User

logger = logging.getLogger(__name__)

UNREGISTERED_TEXT = (
    "Siz Mario Pizza WorkTime tizimida ro‘yxatdan o‘tmagan Telegram hisobisiz.\n"
    "Kirish huquqi administrator tomonidan beriladi — u bilan bog‘laning."
)
INACTIVE_TEXT = "Hisobingiz faol emas. Administrator bilan bog‘laning."
# One-time deep-link tokens are URL-safe base64 (24 bytes -> 32 chars).
LINK_TOKEN = re.compile(r"^[A-Za-z0-9_-]{16,256}$")


def _start_link_token(message: Message) -> str | None:
    """Return the link token from /start <token>, or None for a plain /start."""
    text = (message.text or "").strip()
    if not text.startswith("/start"):
        return None
    parts = text.split(maxsplit=2)
    if len(parts) < 2:
        return None
    arg = parts[1]
    return arg if LINK_TOKEN.fullmatch(arg) else None


def _lookup(telegram_id: int) -> User | None:
    return User.objects.filter(telegram_id=telegram_id).only("is_active").first()


def _is_start(message: Message) -> bool:
    return (message.text or "").startswith("/start")


class RegisteredStaffMiddleware(BaseMiddleware):
    """Outer middleware: gate every message and callback on a linked staff user."""

    async def __call__(self, handler, event: TelegramObject, data):
        from_user = getattr(event, "from_user", None)
        if from_user is None:
            return await handler(event, data)

        # A signed-in web user links their Telegram before any User has this ID.
        # The token is validated by the /start handler; never creates an account.
        # Plain /start is allowed only to show a safe notice + Mini App button.
        if isinstance(event, Message) and (message := event).text:
            if message.text.strip().startswith("/start"):
                return await handler(event, data)

        user = await sync_to_async(_lookup)(from_user.id)
        if user is None:
            if isinstance(event, Message) and _is_start(event):
                await event.answer(UNREGISTERED_TEXT)
            logger.info("Ignored update from unregistered telegram_id=%s", from_user.id)
            return None
        if not user.is_active:
            if isinstance(event, Message) and _is_start(event):
                await event.answer(INACTIVE_TEXT)
            logger.info("Ignored update from inactive telegram_id=%s", from_user.id)
            return None
        return await handler(event, data)
