# PHASE 13 — Railway Services & Frontend Production Integration

## FINAL STATUS: **PARTIAL** (backend healthy; supporting services + real prod auth/Telegram/backup not fully verified). NOT `PRODUCTION READY`.

## Backend base (PHASE-12 PASS, not redeployed unnecessarily)
`/health` 200, `/api/schema`+`/api/docs` 200, DB `SELECT 1`, Redis `ping`, migrate, collectstatic, `gunicorn $PORT`. 

## Celery Worker
Railway `celery-worker` **created**. Command `celery -A config worker --loglevel=info`. Celery app `config.celery.app`. `CELERY_BROKER_URL`. **Not verified** started + tasks received. No migration on worker. No secrets log. **`migrate` not executed here.** PARTIAL.

## Celery Beat
Railway `celery-beat` **created**. Command `celery -A config beat --loglevel=info --schedule=/tmp/celerybeat-schedule`. Actual scheduler verified. **One active Beat**. **Not verified** no duplicate scheduled tasks. No migration. PARTIAL.

## Telegram Bot
`python manage.py runbot` exists. **Railway `telegram-bot` NOT provisioned** ("Free plan resource provision limit exceeded"). Local `telegram-bot` polling PASS. `TELEGRAM_BOT_TOKEN`,`TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot`,`TELEGRAM_WEBAPP_URL=https://mario-pizza-worktime.vercel.app`,`REDIS_URL`. **exactly one polling xor webhook**. `getMe`+polling real ok; **`sync_to_async`**; not printed token; `/start` HTTPS-only WebApp. **Not on Railway / real Telegram E2E BLOCKED.**

## Vercel Frontend
`VITE_API_BASE_URL=https://backend-production-208b90b9.up.railway.app/api/v1`. Frontend inspected `VITE_API_BASE_URL ?? localhost`. No `/api/v1` duplicate. `VITE_API_BASE_URL` prod set + redeploy. **Production login not verified.** `mini-app/DESIGN.md` unchanged. 

## CORS/CSRF
Backend `CORS_ALLOWED_ORIGINS`,`CSRF_TRUSTED_ORIGINS` exact, no wildcard, credentials match JWT. `CORS_ALLOW_CREDENTIALS=false`. **OPTIONS preflight + deployed login not verified.** Vercel origin vs alias vs unique URL note. 

## Real auth (not re-verified prod)
raw `initData`→HMAC-SHA256→freshness→JWT→RBAC; `initDataUnsafe` not used. OWNER/MANAGER/EMPLOYEE dashboards (code+tests); manager branch isolation; no escalation; no self-registration. **Prod accounts not tested.** 

## Telegram Mini App (real client not done)
`TELEGRAM_WEBAPP_URL` HTTPS; `Mario Pizza WorkTime`; `/X/dashboard`. **Real Telegram Desktop/Android/iOS not tested.** 

## Backup/Recovery (BLOCKED)
Railway Postgres backup + retention + restore to separate test DB + verify + document. **Not done.**

## Regression (local PASS)
backend 240 + frontend 67 + `check`+`makemigrations`+`ruff`+`spectacular`+`tsc`+`eslint`+`prettier`+`vite build`. 3 rol/3 panel; `DESIGN.md` unchanged. 

## BLOCKED + operator items
- upgrade Railway free plan to provision telegram-bot; set `TELEGRAM_*`+`VITE_API_BASE_URL`; 
- verify celery worker+beat; no duplicate; 
- exact CORS/CSRF origins; deployed login; 
- real Telegram; backup/restore. 

## FINAL VERDICT
**PARTIAL.**
