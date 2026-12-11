"""Telegram delivery of the unified XLSX finance report."""

from __future__ import annotations

import asyncio
import logging

from aiogram import Bot
from aiogram.exceptions import TelegramAPIError, TelegramForbiddenError, TelegramNotFound
from aiogram.types import BufferedInputFile
from celery import shared_task
from django.conf import settings

from apps.accounts.models import User
from apps.analytics.finance_export import build_finance_xlsx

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
def send_finance_report_to_telegram(self, user_id: str, date_from=None, date_to=None):
    """Send the real XLSX finance report to the requesting user's private chat."""
    user = User.objects.filter(pk=user_id).first()
    if user is None:
        return {"status": "MISSING_USER"}
    chat_id = user.telegram_id
    if not chat_id:
        return {"status": "NO_CHAT_ID"}
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        return {"status": "BOT_NOT_CONFIGURED"}

    filename = "moliya-hisoboti.xlsx"
    caption = "Mario Pizza WorkTime — moliya hisoboti (haqiqiy tizim ma’lumotlari)."
    content = build_finance_xlsx(user=user, date_from=date_from, date_to=date_to)

    async def _send() -> int:
        bot = Bot(token=token)
        try:
            message = await bot.send_document(
                chat_id=chat_id,
                document=BufferedInputFile(content, filename=filename),
                caption=caption,
            )
            return message.message_id
        finally:
            await bot.session.close()

    try:
        message_id = asyncio.run(_send())
    except Exception as exc:  # noqa: BLE001 - categorized, never log payload/token
        category = _category(exc)
        logger.warning("finance report delivery failed: category=%s", category)
        if (
            category in {"BOT_BLOCKED", "CHAT_NOT_FOUND"}
            or self.request.retries + 1 >= MAX_ATTEMPTS
        ):
            return {"status": "FAILED", "category": category}
        raise self.retry(exc=exc) from exc

    return {"status": "SENT", "message_id": message_id}
