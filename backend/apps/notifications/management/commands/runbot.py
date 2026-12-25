"""Management command for the Telegram polling process."""

import asyncio
import time

from django.conf import settings
from django.core.management.base import BaseCommand

from bot.main import main


class Command(BaseCommand):
    help = "Run the Telegram bot in polling mode."

    def handle(self, *args, **options):
        if not getattr(settings, "TELEGRAM_BOT_TOKEN", ""):
            self.stderr.write("TELEGRAM_BOT_TOKEN is empty; bot process staying idle.")
            try:
                while True:
                    time.sleep(60)
            except KeyboardInterrupt:
                return
        asyncio.run(main())
