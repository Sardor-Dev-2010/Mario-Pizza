import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

from bot.main import main


def test_polling_is_used_without_webhook(monkeypatch):
    monkeypatch.setenv("TELEGRAM_WEBHOOK_URL", "")
    bot = MagicMock()
    bot.session = AsyncMock()
    bot.delete_webhook = AsyncMock()
    dp = MagicMock()
    dp.start_polling = AsyncMock()
    dp.resolve_used_update_types = lambda: []

    with (
        patch("bot.main.create_bot", return_value=bot),
        patch("bot.main.create_dispatcher", return_value=dp),
    ):
        asyncio.run(main())

    dp.start_polling.assert_awaited_once()
    bot.delete_webhook.assert_awaited_once_with(drop_pending_updates=False)
