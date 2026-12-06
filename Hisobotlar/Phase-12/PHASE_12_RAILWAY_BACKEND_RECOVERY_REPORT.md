# PHASE 12 — Railway Backend Recovery & Production Health

## FINAL STATUS: **PARTIAL** (backend `/health` PASS; supporting services + Telegram + frontend prod BLOCKED). NOT `PRODUCTION READY`. But core 502 recovered.

## 1. Original 502 cause (root cause)
`/health` returns `{"status":"ok"}` with **no auth, no DB, no Telegram** (`common/views.health`). Process was up (gunicorn `Listening at 0.0.0.0:8000`, workers booted, no startup exception, no Django error in logs), build SUCCESS. **Cause: Gunicorn bound `0.0.0.0:8000` while Railway routes traffic to `$PORT`.** Not migrations/collectstatic. 

**Evidence:** logs `Listening at http://0.0.0.0:8000`, no request error; `/health` no-DB; `railway run` showed `PORT` not hardcoded; `EXPOSE 8000` + `--bind 0.0.0.0:8000`. 

## 2. Code/config changes
- `backend/Dockerfile` production `CMD sh -c "gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} ..."`. 
- `docker-compose.production.yml` `--bind 0.0.0.0:${PORT:-8000}`. 
- Earlier `bot` `sync_to_async`, `/start` HTTPS-only WebApp, `TELEGRAM_*`. 

## 3. Migration status (PASS)
`railway ssh ... manage.py migrate` applied; `showmigrations` no pending; `makemigrations --check` clean. `preDeployCommand` recommended `python manage.py migrate --noinput` on `backend` service only. `migrate` NOT run by celery/bot. 

## 4. Static files (PASS-ish)
build `collectstatic`, `STATIC_ROOT=staticfiles`, `STATIC_URL=static/`; `collectstatic --noinput` ok; `MEDIA_ROOT`; no WhiteNoise/Nginx needed for API. **Note:** don't rely on pre-deploy FS persistence; persistent static target/object storage if serving static. 

## 5. Backend health (PASS on Railway)
`/health` **200** `{"status":"ok","service":"mario-pizza-worktime"}`; `/api/schema` **200**; `/api/docs` **200**; `check`; no restarts; no startup exceptions. 

## 6. Database & Redis (PASS)
`SELECT 1` `db_ok=1`; `redis.ping` `redis_ok=true`. `POSTGRES_*`→`${{Postgres.PG*}}`; `REDIS_URL`→`${{Redis.REDIS_URL}}`; no `DATABASE_URL` replacement (code uses `POSTGRES_*`); no public DB/Redis. 

## 7. Celery + Telegram (BLOCKED)
Backend healthy; **celery-worker / celery-beat / telegram-bot not deployed as separate Railway services.** `celery -A config worker` + `beat --schedule=/tmp/...`, `python manage.py runbot`. `migrate` not on workers. polling xor webhook. Redis broker ok. `TELEGRAM_BOT_TOKEN`,`TELEGRAM_WEBAPP_URL`(HTTPS),`TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot` needed. 

## 8. Frontend integration (not re-verified prod)
Backend HTTPS healthy; set Vercel `VITE_API_BASE_URL=https://backend-production-208b90b9.up.railway.app/api/v1` (no `/api/v1` duplicate); CORS/CSRF incl Vercel; login/dashboard not verified prod. 

## 9. Security
`DEBUG=false`,`DJANGO_SECRET_KEY`,`ALLOWED_HOSTS`,CORS,CSRF,secure cookies,`TRUST_X_FORWARDED_PROTO`,HSTS,`X_FRAME`+`CSP frame-ancestors`,no public ports,no secrets logs. `X_FRAME=DENY` vs Telegram Mini App note. `DESIGN.md` unchanged. 

## 10. Regression (local PASS)
backend 240 + frontend 67 + `check`+`makemigrations`+`ruff`+`spectacular`+`tsc`+`eslint`+`prettier`+`vite build`. 3 roles/panels; RBAC; branch isolation. 

## BLOCKED + operator items
- deploy celery/bot; set `TELEGRAM_*` + `VITE_API_BASE_URL`; verify CORS/CSRF+frontend; `SECURE_SSL_REDIRECT`+HSTS; `X_FRAME`/`CSP`; backup/restore; real Telegram. 

## FINAL VERDICT
**PARTIAL** (original 502 fixed; backend production health PASS; not full production ready).
