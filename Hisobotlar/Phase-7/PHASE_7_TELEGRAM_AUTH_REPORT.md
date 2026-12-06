# PHASE 7 — Telegram Authentication Report

## Endpoint
`POST /api/v1/auth/telegram/` (`apps/accounts/views.py TelegramAuthView`, `TelegramAuthSerializer`). `AllowAny`+JWT+`TelegramAuthThrottle`. raw `init_data`. **`initDataUnsafe` ishlatilmaydi.** 

## Validation (official HMAC-SHA256, `apps/accounts/services/telegram_auth.py`)
- `secret_key = HMAC-SHA256("WebAppData", bot_token)`. 
- `data_check_string` sorted `key=value` (except `hash`) `\n`. `hash=HMAC-SHA256(secret_key, data_check_string)`. 
- `hmac.compare_digest`. 
- `auth_date` freshness `TELEGRAM_AUTH_MAX_AGE_SECONDS` (300), reject `<0`/expired. 
- malformed reject; duplicate fields reject; `user.id` int>0; required `auth_date`/`user`. 
- bot token missing→error. 

## JWT
Valid Telegram → `issue_user_tokens` (access+refresh, existing auth). Refresh/logout existing. `is_active`. `resolve_telegram_user`. 

## Negative tests
invalid hash→401, expired auth_date→401, malformed→401, missing user→401, duplicate→401, inactive→401. `test_telegram_auth` PASS. 

## Status
Code+tests PASS. **Real Telegram `initData` E2E BLOCKED** (real Telegram + token). 
