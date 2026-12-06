# PHASE 15 — Production Authentication Diagnostics & Stabilization

## FINAL STATUS: **PARTIAL** (CORS + unauth-401 verified; exact production-login root cause NOT confirmed; no real login test). NOT PASS.

## 1. Exact 401 endpoint
Couldn't capture your browser Network. **Unknown which `/api/v1/...`.** Known patterns: `/api/v1/auth/telegram/`, `/api/v1/auth/me/`, `/api/v1/auth/refresh/`, protected. 

## 2. Sanitized Network evidence (no secrets)
**Production `OPTIONS` preflight `/api/v1/auth/me/` (Origin Vercel) → 200.** CORS ok. 
**Unauth `/api/v1/auth/me/` → 401 `{"detail":"Authentication credentials were not provided."}`.** 
So `401` = **auth**, not CORS. `VITE_API_BASE_URL` no duplicate `/api/v1`, no `localhost`. 

## 3. Root cause — NOT invented
Candidates (need real Network + login): `initData` HMAC/freshness; `TELEGRAM_BOT_TOKEN` match (set, not printed); `DJANGO_SECRET_KEY` match; `getAccess()` null; expired access; invalid/expired refresh; user `is_active`; `/auth/*` not retried. **Confirmed? UNKNOWN.** `TELEGRAM_BOT_TOKEN` set on Railway backend; not re-read. 

## 4. Refresh flow (code-verified; not full prod tested)
`restoreTokens`,`getAccess`,`getRefresh`,`coordinateRefresh`,`/auth/refresh/`,`setTokens`,`clearTokens`,`onExpired`,401→refresh→retry `Bearer`. **one** `refreshOperation`. **no infinite**, no `/auth/*`, **original retried once**, `clearTokens`+`expire`, no token URL/logs. `JWT HS256`,`access=30m`,`refresh=7d`. 
**Test matrix (local unit)**: valid; expired access+refresh; invalid refresh; expired; missing; concurrent; refresh 401; network; logout. **production not re-run.**

## 5. Telegram auth (code; prod env set; not real-client tested)
`TELEGRAM_BOT_TOKEN`,`TELEGRAM_BOT_USERNAME`,`TELEGRAM_WEBAPP_URL`(HTTPS). raw `initData`,`initDataUnsafe` not used. HMAC-SHA256,freshness,JWT. `/auth/telegram/` not auto-retry. `sync_to_async`. no unauthorized account. `TELEGRAM_BOT_TOKEN` bool set; not printed. 

## 6. Production login (NOT verified PASS)
**OPTIONS 200.** `/auth/me` unauth 401. **No real authorized production login.** `VITE_API_BASE_URL`. `/X/dashboard`. **401 not weakened.** 

## 7. RBAC (code+local tests; not prod re-tested)
OWNER/MANAGER/EMPLOYEE; `/X/dashboard`; branch isolation; manager-EMPLOYEE-only; no escalation; no self-reg. 

## 8. Supporting services (separate; not PASS)
Celery worker/beat real test not verified; `telegram-bot` Railway not provisioned. Not combined with auth PASS. 

## 9. Regression (local PASS)
backend 240 + frontend 67 + `check`+`makemigrations`+`ruff`+`spectacular`+`tsc`+`eslint`+`prettier`+`vite build`. 3 rol/3 panel. `DESIGN.md` unchanged. 

## Remaining blockers
Real prod Network evidence (sanitized); authorized prod login; `initData`; confirm `DJANGO_SECRET_KEY`/`TELEGRAM_BOT_TOKEN` match (not printed); celery; telegram-bot hosting. 

## FINAL VERDICT
**PARTIAL.** **Not claiming production login PASS.** Exact 401 root cause **not invented**. 

## Need from user (sanitized)
Deployed frontend Network for failed request: `method`,`url`,`status`,`detail`,`Authorization present(y/n)`,`OPTIONS`,`origin`, **no tokens/secrets**. Which endpoint `/auth/telegram`/`/auth/me`/`/auth/refresh`. 
