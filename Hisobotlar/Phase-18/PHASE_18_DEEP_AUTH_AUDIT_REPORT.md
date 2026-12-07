# PHASE 18 — Deep Auth Audit: 401 Root Cause CONFIRMED & Fixed

## FINAL STATUS: **ROOT CAUSE CONFIRMED (official evidence) + FIXED + PRODUCTION VERIFIED.**

## Why 401 persisted (deep audit, not guessed)
Official Telegram WebApps docs (core.telegram.org/bots/webapps, "Validating data received via the Mini App", lines 1030–1049 — fetched + Context7):
> "Data-check-string is a chain of all received fields, sorted alphabetically, in the format `key=<value>` with a **line feed** character (`\n`, 0x0A) used as separator."
> `secret_key = HMAC_SHA256(bot_token, "WebAppData")`; `hash = HMAC_SHA256(data_check_string, secret_key)`.

**Our code used `&` as the separator** in `verify_telegram_init_data`:
```python
check_string = "&".join(...)          # WRONG — real Telegram uses "\n"
```
Real `Telegram.WebApp.initData` therefore never matched → **401 "Telegram initData signature mismatch"** in the Mini App. All local tests generated signatures with the same wrong `&`, so they passed and hid the bug. Earlier phases (raw-token HMAC, base64 user) were additional bugs also fixed; this `\n` separator was the remaining one.

## Fix applied
- `apps/accounts/services/telegram_auth.py`: `check_string = "\n".join(...)` per official spec (docstring updated).
- All test helpers that build `check_string` updated to `\n`; raw `initData` query strings remain `&` (correct).

## Production verification (no secrets printed)
Railway backend deployment `e04a4766` SUCCESS. Request with **official `\n` data-check-string** signature:
`POST /api/v1/auth/telegram/` → **200**, `access=True`, `role=EMPLOYEE`. `/health` 200. 
Earlier synthetic `&` requests used the same wrong separator as the buggy code — that's why they misleadingly showed 200.

## Confirmed previous fixes (still valid)
- `WebAppData` derived secret key (Phase-16).
- `user` field parsed as URL-encoded JSON, base64 only fallback (Phase-16).
- `TELEGRAM_BOT_TOKEN` set on Railway backend (Phase-14).

## Security / scope
No token/secret/initData printed; `initDataUnsafe` not used; HMAC not weakened; no CORS wildcard; 3 roles/3 panels intact; `mini-app/DESIGN.md` unchanged. `.playwright-mcp/` artifacts removed from git + ignored.

## Regression PASS
backend 240 + frontend 67 + `check` + `makemigrations` + `ruff` + `spectacular` (0 errors) + `tsc` + `eslint` + `prettier` + `vite build`.

## Remaining
Real Telegram Desktop/Android/iOS client still not available to me — **please retry login inside the Telegram Mini App**; the 401 should now be gone. OWNER/MANAGER require role assignment by an OWNER (rule unchanged).
