# PHASE 5 — Telegram E2E Checklist

**Status: BLOCKED — real Telegram credentials/environment required.**

No real bot token or Telegram client session was available. The following mock/integration checks were executed instead:
- `verify_telegram_init_data`: valid signature, bad signature, expired `auth_date`, missing user, missing bot token (backend unit tests).
- API: valid login issues JWT, invalid signature → 401, missing `init_data` → 400, unconfigured bot token → 401, throttle after 20 attempts → 429.
- Frontend: Telegram environment detection, missing initData error, browser fallback (no fake identity), Mini App launch button and role-aware menu keyboard unit-tested.
- Bot: dispatcher creation, `/start` and onboarding routers registered, `runbot` command idles safely without a token; Compose service starts with env-driven token and `MINI_APP_URL`.

## Manual checklist for a real Telegram environment
1. Set `TELEGRAM_BOT_TOKEN` from BotFather in the backend environment only.
2. Set `MINI_APP_URL` to the HTTPS domain configured in BotFather.
3. `docker compose ... up -d --build`; confirm `telegram-bot` is Up and bot polling logs contain no token.
4. Open the bot and send `/start` → welcome message in Uzbek with role-aware menu.
5. Tap the Mini App button → WebApp opens with `initData` present.
6. Frontend sends **raw** `initData` to `POST /api/v1/auth/telegram/`.
7. Backend verifies HMAC + `auth_date`; JWT access/refresh returned; no raw initData in logs.
8. `/auth/me/` loads profile and `branch_ids`; navigation matches role.
9. Exercise check-in/out, approval, break start/end (manager), notifications.
10. Logout → refresh blacklisted; re-open Mini App → session restore or re-login as expected.
11. Confirm no token/bot secret appears in browser devtools network URLs, logs or screenshots.

Do not mark real E2E as passed until all 11 steps are executed with a real client.
