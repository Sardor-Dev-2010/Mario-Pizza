# PHASE 5 — Deployment Guide

## 1. Prerequisites
- Docker + Compose plugin, PostgreSQL 16, Redis 7 (containers provided).
- A generated Django secret key: `python manage.py generate_secret_key` (or `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"` inside backend env).
- A Telegram bot token from BotFather and an HTTPS Mini App URL.

## 2. Environment
Development uses `docker-compose.yml` with localhost defaults. For production:
1. Copy `backend/PRODUCTION_ENV_TEMPLATE.txt` values into your secret manager or host-level environment file (never commit filled values).
2. Set `DJANGO_ENV=production`, `DJANGO_SETTINGS_MODULE=config.settings.production`.
3. Provide real `DJANGO_SECRET_KEY`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, DB/Redis URLs, `TELEGRAM_BOT_TOKEN`, `MINI_APP_URL`.
4. Frontend: `VITE_API_BASE_URL=https://<your-domain>/api/v1` (public value; no secrets).

Production startup fails fast if secret/hosts/CORS/CSRF origins are missing.

## 3. Build & start
```bash
# development
POSTGRES_PORT=5433 REDIS_PORT=6380 docker compose up -d --build

# production (override file)
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d --build
```
Production targets use non-root user `10001`, multi-stage frontend build served by nginx, and `collectstatic` baked into the backend image.

## 4. Migrations
```bash
docker compose exec backend python manage.py migrate --check
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py makemigrations --check --dry-run
```
No destructive migrations are used. Never run `flush` or reset on a production database.

## 5. Health verification
```bash
docker compose ps                       # all services Up, backend (healthy)
curl -f http://localhost:8000/health/
curl -f http://localhost:8000/api/schema/
curl -f http://localhost:8000/api/docs/
curl -f http://localhost:5173/          # dev; production uses :80
docker compose exec db pg_isready -U mario -d mario_pizza
docker compose exec redis redis-cli ping
```
Container `Up` alone is not readiness: DB/Redis have healthchecks, backend has an HTTP healthcheck, Celery/worker/beat and bot depend on healthy dependencies.

## 6. Telegram bot
- Service `telegram-bot` runs `python manage.py runbot`.
- With no `TELEGRAM_BOT_TOKEN` it exits cleanly and stays idle (no crash loop).
- `MINI_APP_URL` feeds the Mini App launch button in `bot/keyboards/inline.py`.
- Real E2E checklist: `PHASE_5_TELEGRAM_E2E_CHECKLIST.md`.

## 7. Rollback
1. Stop new containers: `docker compose ... down` (keeps `pgdata` volume).
2. Restore the previous image tag / previous compose revision.
3. If DB schema changed, restore from the backup described in `PHASE_5_BACKUP_RECOVERY.md` **before** starting the old code.
4. Re-run health checks and a read-only API smoke test.

No live production deployment was performed; this guide documents the verified local procedure only.
