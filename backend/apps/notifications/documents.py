"""Send a generated document (Excel report) to the user's Telegram chat.

Telegram WebViews often block file downloads, so the bot chat is the reliable
delivery path. Only the requesting user's own chat is ever targeted.
"""

import asyncio
import logging

from aiogram import Bot
from aiogram.types import BufferedInputFile
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)

MAX_DOCUMENT_BYTES = 5 * 1024 * 1024


def send_document_to_chat(*, chat_id: int, filename: str, content: bytes) -> int:
    """Send `content` as a document and return the Telegram message id."""
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        raise ImproperlyConfigured("Telegram bot token is not configured.")
    if len(content) > MAX_DOCUMENT_BYTES:
        raise ValueError("Document is too large.")

    async def _send() -> int:
        bot = Bot(token=token)
        try:
            message = await bot.send_document(
                chat_id=chat_id,
                document=BufferedInputFile(content, filename=filename),
            )
            return message.message_id
        finally:
            await bot.session.close()

    return asyncio.run(_send())
