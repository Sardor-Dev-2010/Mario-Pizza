"""Run the Telegram bot."""

import asyncio

from django.conf import settings
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Run the aiogram 3 Telegram bot."

    async def _run(self) -> None:
        from bot.main import main

        await main()

    async def _idle(self) -> None:
        """Stay alive without a token so the Compose service does not restart-loop."""
        self.stdout.write(self.style.WARNING("TELEGRAM_BOT_TOKEN is not set; bot service is idle."))
        try:
            await asyncio.Event().wait()
        except asyncio.CancelledError:
            return

    def handle(self, *args, **options):
        asyncio.run(self._run() if settings.TELEGRAM_BOT_TOKEN else self._idle())
