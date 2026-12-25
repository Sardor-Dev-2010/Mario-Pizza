# Production runbook (operator guide)

Status: **procedure documented; not executed against production**. Nothing here
is a claim that production was deployed, backed up, restored, or verified.

## 1. Prerequisites

- Docker Compose v2, TLS termination in front of `mini-app` (port 80) and
  `backend` (not published directly in production overrides).
- A secret manager or host-level env file populated from
  `backend/PRODUCTION_ENV_TEMPLATE.txt` and `mini-app/.env.example`.
- PostgreSQL data volume `pgdata` on persistent, encrypted storage.
- A public HTTPS WebApp URL (`MINI_APP_URL` / `TELEGRAM_WEBAPP_URL`) accepted by
  Telegram, and a bot token with webhook set to
  `TELEGRAM_WEBHOOK_SECRET` (both required together).

Validate configuration before starting:

```bash
docker compose -f docker-compose.yml -f docker-compose.production.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.production.yml exec backend \
  python manage.py check --deploy
```

## 2. Deploy

```bash
git fetch origin && git checkout <approved-commit>
docker compose -f docker-compose.yml -f docker-compose.production.yml pull
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.production.yml exec backend \
  python manage.py migrate --noinput
```

Never use `--force` on migrations. Check `makemigrations --check --dry-run`
before deploy; it currently reports no changes.

## 3. Health and observability

- `GET /health/` → `{"status":"ok","service":"mario-pizza-worktime"}`.
  This is a liveness probe only; it does **not** check DB/Redis/Celery depth.
- `docker compose ... ps` — backend/db/redis healthchecks.
- `docker compose ... logs --tail=200 backend celery-worker celery-beat telegram-bot`.
- `docker compose ... exec celery-worker celery -A config inspect active`.
- `docker compose ... exec redis redis-cli ping`.
- Django logs go to stdout with WARNING level in production; no request body
  or biometric frame is logged.

**Gap:** no centralized error tracker/metrics exporter is configured. A
deployment should add log shipping and alerting on 5xx, healthcheck failures,
Celery queue depth and failed notification deliveries.

## 4. PostgreSQL backup / restore

Backup (run on the host, write to encrypted off-host storage):

```bash
docker compose -f docker-compose.yml -f docker-compose.production.yml exec -T db \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > backup-$(date +%F).dump
```

Restore requires a maintenance window and a confirmed fresh backup:

```bash
docker compose -f docker-compose.yml -f docker-compose.production.yml stop backend celery-worker celery-beat telegram-bot
docker compose -f docker-compose.yml -f docker-compose.production.yml exec -T db \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < backup-YYYY-MM-DD.dump
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d
```

**BLOCKED:** a restore drill has not been executed and backup retention has not
been configured. Treat restore instructions as untested until an operator
performs a drill on staging.

## 5. Rollback

1. Stop the currently running stack.
2. Check out the previous approved commit (never force-push or rewrite history).
3. Rebuild and start with the same env file.
4. If a migration was applied, restore the pre-deploy DB dump instead of
   attempting a destructive reverse migration.

No automated rollback exists; this is a manual procedure.

## 6. Staging smoke checklist

- [ ] `GET /health/` returns 200 and `/api/docs/` loads.
- [ ] Login with a seeded staging account; OWNER/MANAGER/EMPLOYEE panels open.
- [ ] Create an employee; one-time password is shown once.
- [ ] GPS check-in and check-out inside a configured geofence; manager approves.
- [ ] Manual fallback check-in still works without consent.
- [ ] Task create/assign, day-off request/approve, notification read/unread.
- [ ] Payroll calculation, bonus, advance and finance report export.
- [ ] Telegram deep link opens the HTTPS Mini App; bot notification arrives.
- [ ] Bot notification "read" button and Mini App read state stay consistent.
- [ ] If Face Liveness is enabled: REAL and SPOOF cases, replay, wrong person.
- [ ] `pytest`, `npm test`, schema validate and `pip-audit` all pass.

See `docs/qa/FACE_ID_TEST_PLAN.md` and `docs/qa/GPS_WEBHOOK_STATUS.md` for
provider/device-specific staging steps.
