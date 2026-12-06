"""Telegram bot entry point (aiogram 3).

Business apps never import this module: notifications are dispatched through
services/Celery instead of calling Telegram directly.
"""

import asyncio
import logging

from aiogram import Bot, Dispatcher
from django.conf import settings

from bot.handlers.help import router as help_router
from bot.handlers.onboarding import router as onboarding_router
from bot.handlers.profile import router as profile_router
from bot.handlers.start import router as start_router

logger = logging.getLogger(__name__)


def create_bot() -> Bot:
    """Create an aiogram Bot instance from backend-only settings."""
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        raise ValueError("TELEGRAM_BOT_TOKEN is not configured.")
    return Bot(token=token)


def create_dispatcher() -> Dispatcher:
    """Create and configure an aiogram Dispatcher with all routers."""
    dp = Dispatcher()
    dp.include_router(start_router)
    dp.include_router(help_router)
    dp.include_router(profile_router)
    dp.include_router(onboarding_router)
    return dp


async def main() -> None:
    """Start the bot polling with explicit lifecycle and error handling."""
    bot = create_bot()
    dp = create_dispatcher()
    logger.info("Starting Telegram bot dispatcher")
    try:
        await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    except asyncio.CancelledError:
        logger.info("Telegram bot polling cancelled")
        raise
    except Exception:
        logger.exception("Telegram bot polling failed")
        raise
    finally:
        await bot.session.close()
        logger.info("Telegram bot session closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
