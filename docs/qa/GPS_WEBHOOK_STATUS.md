# GPS / Telegram webhook — verification status

Date: 2026-12-17. Scope: local dev + mocked Playwright browser, no production access.

## GPS / geofence (real browser, simulated coordinates)

Playwright granted `geolocation` permission and set coordinates
`41.311081, 69.240562` (accuracy 20 m) for `http://localhost:5173`.

| Step | Observed result |
|---|---|
| Open `/employee/attendance`, press "Keldim" | Confirmation dialog showed the exact coordinates and accuracy |
| Choose "Qo‘lda tekshiruvni so‘rash" | New record for 2026-12-17, status `PENDING` |
| DB event | `CHECK_IN`, coordinates stored, `gps_status=VERIFIED_INSIDE`, `gps_verified=True` |
| Manager approves the pending event | Record became `OPEN` |
| Press "Ketdim", press "Yuborish" | New `CHECK_OUT` event, status `PENDING`, same coordinates, `VERIFIED_INSIDE` |

This verifies the GPS → geofence → attendance chain in a real browser, but
**coordinates were simulated**. A real device GPS chip, indoor accuracy, and
permission-denied/revoked behavior on a physical handset remain **BLOCKED**.

## Telegram webhook

- `POST /face/liveness/*` and notification delivery were tested with mocked
  aiogram clients only; no message was sent to a real Telegram chat.
- Bot dispatcher imports its routers (including the notification read callback).
- Production settings now fail fast when `TELEGRAM_WEBHOOK_URL` is configured
  without `TELEGRAM_WEBHOOK_SECRET`; regression test added.
- Webhook signature secret is passed to `SimpleRequestHandler(secret_token=...)`
  and `set_webhook(secret_token=...)` in `bot/main.py`.

**BLOCKED:** real Telegram Bot API delivery, live webhook registration,
production HTTPS WebApp URL, and end-user chat receipt verification. These need
a real bot token/webhook URL supplied by the operator and must not be tested
against production user data.

## Python dependency audit

`pip-audit` is not installed in the backend image, so a vulnerability database
lookup could not be run. `pip check` reports no broken requirements. Frontend
`npm audit` reports 0 vulnerabilities. Python dependency CVE audit remains
**BLOCKED** until `pip-audit` is available in the environment.
