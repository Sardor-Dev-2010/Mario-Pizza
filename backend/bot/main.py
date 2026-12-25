"""Telegram bot entry point (aiogram 3).

Business apps never import this module: notifications are dispatched through
services/Celery instead of calling Telegram directly.
Supports webhook mode when TELEGRAM_WEBHOOK_URL is set; otherwise polling.
"""

import asyncio
import logging
import os

from aiogram import Bot, Dispatcher
from django.conf import settings

from bot.handlers.approvals import router as approvals_router
from bot.handlers.attendance import router as attendance_router
from bot.handlers.help import router as help_router
from bot.handlers.notifications import router as notifications_router
from bot.handlers.onboarding import router as onboarding_router
from bot.handlers.profile import router as profile_router
from bot.handlers.start import router as start_router
from bot.middlewares.access import RegisteredStaffMiddleware

logger = logging.getLogger(__name__)

WEBHOOK_PATH = os.environ.get("TELEGRAM_WEBHOOK_PATH", "/telegram/webhook")


def create_bot() -> Bot:
    """Create an aiogram Bot instance from backend-only settings."""
    token = settings.TELEGRAM_BOT_TOKEN
    if not token:
        raise ValueError("TELEGRAM_BOT_TOKEN is not configured.")
    return Bot(token=token)


def create_dispatcher() -> Dispatcher:
    """Create and configure an aiogram Dispatcher with all routers."""
    dp = Dispatcher()
    # Registered staff only: unknown Telegram identities get no menu and no account.
    access = RegisteredStaffMiddleware()
    dp.message.outer_middleware(access)
    dp.callback_query.outer_middleware(access)
    dp.include_router(start_router)
    dp.include_router(approvals_router)
    dp.include_router(attendance_router)
    dp.include_router(help_router)
    dp.include_router(notifications_router)
    dp.include_router(profile_router)
    dp.include_router(onboarding_router)
    return dp


async def _run_webhook(bot: Bot, dp: Dispatcher, webhook_url: str) -> None:
    from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application
    from aiohttp import web

    secret = os.environ.get("TELEGRAM_WEBHOOK_SECRET") or None
    app = web.Application()
    SimpleRequestHandler(dispatcher=dp, bot=bot, secret_token=secret).register(
        app, path=WEBHOOK_PATH
    )
    setup_application(app, dp, bot=bot)
    await bot.set_webhook(webhook_url, secret_token=secret, drop_pending_updates=False)
    logger.info("Telegram webhook configured")

    runner = web.AppRunner(app)
    await runner.setup()
    port = int(os.environ.get("PORT", "8000"))
    site = web.TCPSite(runner, "0.0.0.0", port)
    await site.start()
    await asyncio.Event().wait()


async def main() -> None:
    """Start webhook or polling with explicit lifecycle and error handling."""
    bot = create_bot()
    dp = create_dispatcher()
    logger.info("Starting Telegram bot dispatcher")
    webhook_url = os.environ.get("TELEGRAM_WEBHOOK_URL", "").strip()
    try:
        if webhook_url:
            await _run_webhook(bot, dp, webhook_url)
        else:
            await bot.delete_webhook(drop_pending_updates=False)
            await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    except asyncio.CancelledError:
        logger.info("Telegram bot stopped")
        raise
    except Exception:
        logger.exception("Telegram bot failed")
        raise
    finally:
        await bot.session.close()
        logger.info("Telegram bot session closed")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
