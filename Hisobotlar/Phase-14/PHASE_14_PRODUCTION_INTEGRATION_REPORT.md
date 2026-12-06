# PHASE 14 — Production Integration Verification & Recovery

## FINAL STATUS: **PARTIAL** (CORS/reachability + 401 diagnosis; real prod login/celery/backup/Telegram NOT verified). NOT `PRODUCTION READY`.

## Diagnosis: status 0 vs status 401
- **status 0**: no HTTP response (network/CORS/`localhost`/`VITE_API_BASE_URL`/timeout). Prior phase fixed `??`→`||` + CORS docs. 
- **status 401**: **request reached backend but JWT auth failed.** Not a business `403`. 

### `status 401` root causes + what's in code
1. **No valid access token** `getAccess()` null. `restoreTokens()` needs `mpwt.access`+`mpwt.refresh`; `setTokens`. 
2. **Expired access** (`30m`); `client.ts` auto `coordinateRefresh` `/auth/refresh/` (7d refresh, HS256, `DJANGO_SECRET_KEY`); retry once. 
3. **Refresh invalid/expired/failed** → `clearTokens` + `onExpired`→`expire`. 
4. **Login failed**: Telegram `/api/v1/auth/telegram/` raw initData→HMAC-SHA256+freshness→JWT; invalid→401 (no JWT). 
5. **`/auth/*` not retried.** 

## 401 handling (verified code)
`client.ts` on 401 → `coordinateRefresh()` → retry `Authorization: Bearer`. `session.ts`. `auth.ts` `restore`. No token in URL/logs. 

## Real status (honest)
- Backend Railway `/health` 200 (PHASE-12). 
- **Production login NOT verified** (need authorized test accounts; not output). **Can't confirm 401 cause from prod Network.** 

## Phase tasks results
### Celery Worker
**PARTIAL**. `celery -A config worker`. Railway `celery-worker`. Redis. `migrate` not on worker. **not verified** running + safe test task. 
### Celery Beat
**PARTIAL**. `celery -A config beat --schedule=/tmp/...`. **one**. **not verified** harmless test + no duplicate. `migrate` not on beat. 
### Vercel production login
**BLOCKED/PARTIAL**. `VITE_API_BASE_URL=...up.railway.app/api/v1`. **need prod Network evidence + test accounts.** `OPTIONS`/CORS/CSRF. `/X/dashboard`. 
### Telegram Bot hosting
**BLOCKED**. Railway `telegram-bot` not provisioned (free plan). `python manage.py runbot`. one polling xor webhook. `getMe`. `sync_to_async`. token env. `TELEGRAM_WEBAPP_URL` HTTPS. **operator plan/separate host.** 
### Telegram Mini App E2E
**not PASS** (real clients not tested; not `initDataUnsafe`). 
### PostgreSQL backup/restore
**BLOCKED**. not restore-over-prod. 
### Security
HTTPS, CORS exact, CSRF, JWT, HMAC, secure cookies, no public ports, no secret, `X_FRAME`+`CSP`, no dup polling/Beat. **not fully verified prod.** 

## Regression (local PASS)
backend 240 + frontend 67 + checks + `ruff` + OpenAPI + `tsc`+`eslint`+`prettier`+`vite build`. 3 rol/3 panel. `DESIGN.md` unchanged. 

## BLOCKED + operator items
Railway upgrade for telegram-bot; celery verify; **capture real browser Network 401**; prod test accounts (not in chat); backup/restore; real Telegram. 

## `status 401` for user
**CORS fixed; 401 = auth.** `VITE_API_BASE_URL`, `TELEGRAM_WEBAPP_URL` HTTPS, `TELEGRAM_BOT_TOKEN`, `DJANGO_SECRET_KEY`, `JWT refresh`, `initData` HMAC, no token logs. 

## FINAL VERDICT
**PARTIAL.**
