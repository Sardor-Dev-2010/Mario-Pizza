# PHASE 9 — HTTPS Deployment & Real Telegram Mini App E2E

## Status: **PARTIAL** (not real E2E PASS)

## Completed (this phase + prior)
- 3 roles/panels; strict RBAC. 
- HTTPS Vercel frontend production (`mini-app`, prior phase `https://mario-pizza-worktime.vercel.app` + `...vercel.app` uniques). 
- `docker-compose.production.yml`, `backend/Dockerfile`, `mini-app/Dockerfile`. 
- `TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot`, `TELEGRAM_WEBAPP_URL`, `MINI_APP_URL`, `TELEGRAM_AUTH_MAX_AGE_SECONDS`, `VITE_API_BASE_URL` documented in `.env.example`. 
- Real Telegram `getMe` PASS + polling + handler `sync_to_async` fix (Phase 8). 
- `initDataUnsafe` not used; raw `initData`→HMAC-SHA256+freshness→JWT; `/X/dashboard`. 
- Secrets not output; `.env` not committed. 

## PASS
3 roles; RBAC + manager-only-EMPLOYEE + no escalation; Telegram code + backend tests; regression 240+67; checks; `DESIGN.md` unchanged. 

## BLOCKED
- **`TELEGRAM_WEBAPP_URL` not a real HTTPS production domain in backend `.env`.** (Currently local; `.env` not editable/secret; no prod domain.) 
- **Backend NOT on HTTPS/production** (not deployed; `VITE_API_BASE_URL` default localhost). 
- **`TELEGRAM_BOT_USERNAME`** documented `MarioPizzaWorktimeBot`; set in backend env. 
- **Real Telegram Mini App E2E** (real Telegram opening HTTPS Mini App + initData→JWT→dashboard on a linked OWNER/MANAGER/EMPLOYEE account) **not performed.** 
- **Telegram Desktop / Android / iOS** not tested. 
- OWNER/MANAGER/EMPLOYEE real-Telegram-linked accounts. 

## `TELEGRAM_WEBAPP_URL`
HTTPS required by Telegram. `vercel` serves HTTPS; set backend `TELEGRAM_WEBAPP_URL=https://<vercel-or-prod>` + `VITE_API_BASE_URL=https://<https-backend>/api/v1` + CORS/CSRF + `TELEGRAM_BOT_USERNAME`. 

## Security findings
No real token/secret in source/logs/report; no initDataUnsafe; HMAC constant-time; RBAC; `.env` ignored. Real Telegram E2E **not** claimed PASS. 

## Regression PASS
backend 240 + frontend 67 + `check` + `makemigrations` + `ruff` + `spectacular` + `tsc` + `eslint` + `prettier` + `vite build`. 

## `mini-app/DESIGN.md`
**not modified this phase.** `865ab…`. 

## Remaining requirements
HTTPS backend + prod domain; real backend `TELEGRAM_WEBAPP_URL`; prod `VITE_API_BASE_URL`; CORS; real Telegram device test; linked test accounts. 

**Not `REAL E2E READY`.**
