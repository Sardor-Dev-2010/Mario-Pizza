"""Management command for the Telegram polling process."""

import asyncio

from django.core.management.base import BaseCommand

from bot.main import main


class Command(BaseCommand):
    help = "Run the Telegram bot in polling mode."

    def handle(self, *args, **options):
        asyncio.run(main())
