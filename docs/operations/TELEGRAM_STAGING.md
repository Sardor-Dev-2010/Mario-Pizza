# Telegram production/staging checklist

No real Telegram Bot API credential or public HTTPS WebApp URL was available.
All delivery tests used mocked aiogram clients; production delivery is **not**
verified.

## Required configuration

- `TELEGRAM_BOT_TOKEN` — backend only, never in the Mini App bundle.
- `TELEGRAM_WEBAPP_URL` — public HTTPS URL registered with BotFather.
- `TELEGRAM_WEBHOOK_URL` — public HTTPS endpoint for the webhook mode.
- `TELEGRAM_WEBHOOK_SECRET` — random secret token. Production settings now fail
  fast if the URL is set without the secret.
- `TELEGRAM_BOT_USERNAME` — used in onboarding links.

The production Compose file passes these through from the host environment;
empty values keep webhook mode disabled and delivery fails closed.

## Staging steps

- [ ] Set a staging bot token and HTTPS WebApp URL; confirm the bot's /start
      button opens the Mini App and authenticates via `initData`.
- [ ] Register the webhook with the secret token; confirm Telegram rejects a
      request with a wrong `X-Telegram-Bot-Api-Secret-Token`.
- [ ] Trigger a notification-producing event; confirm the in-app record and
      Telegram message both appear exactly once.
- [ ] Press "O‘qilgan deb belgilash" in Telegram; confirm the mini-app unread
      count drops and the bot message is edited to "O‘qilgan".
- [ ] Mark the same notification read in the Mini App; confirm the Telegram
      message is edited the same way.
- [ ] Try the callback from a different Telegram user → alert "not yours", no
      state change.
- [ ] Block the bot / delete the chat → delivery is categorized and not retried
      forever.
- [ ] Restart the bot in webhook and polling modes once each.

## Known limitation

Telegram has no read-receipt API for bot messages. Synchronization is achieved
by editing the delivered message and removing the inline button, not by a true
read receipt.
