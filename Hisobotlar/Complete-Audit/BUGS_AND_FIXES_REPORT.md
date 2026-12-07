# Bugs & Fixes
1. CRITICAL — Telegram initData HMAC: raw bot token used as key. Root cause: official scheme derives `secret_key=HMAC(bot_token,"WebAppData")`. Fixed in `apps/accounts/services/telegram_auth.py`. Tests updated. Production verified.
2. CRITICAL — `data_check_string` used `&`; official Telegram uses line feed (core.telegram.org/bots/webapps). Local tests used same wrong separator and hid it. Fixed code + all test helpers. Production `POST /api/v1/auth/telegram/` → 200 with official signature.
3. HIGH — `user` field decoded as base64; real Telegram sends URL-encoded JSON → UnicodeDecodeError 500. Fixed: JSON first, base64 fallback; added `test_real_telegram_plain_json_user`.
4. MEDIUM — production Railway `TELEGRAM_BOT_TOKEN` missing → 401. Set via Railway CLI (value never printed).
5. MEDIUM — Gunicorn bound `0.0.0.0:8000` instead of `$PORT` → /health 502. Fixed in Dockerfile + compose, redeployed. /health 200.
6. MEDIUM — `/start` sent invalid http WebApp keyboard → TelegramBadRequest. Fixed: WebApp button only for `https://` URLs.
7. LOW — `VITE_API_BASE_URL ??` → `||` (empty-string fallback).
No regression introduced: 240 backend + 67 frontend PASS.
