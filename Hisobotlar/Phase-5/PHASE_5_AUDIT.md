# PHASE 5 — Initial Production Baseline Audit

Audit date: 2026-12-05. Repository inspected **without modifications** first.

## Baseline evidence

| Check | Result |
|---|---|
| Root structure | `backend/`, `mini-app/` only (+ README, docker-compose, .gitignore) |
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| Backend `manage.py check` | 0 issues |
| Backend pytest | 122 collected, all passed |
| Backend Ruff check / format | clean / 131 files |
| OpenAPI schema generation | OK |
| Frontend typecheck / ESLint / Prettier | clean / clean / clean |
| Frontend Vitest | 29 passed (5 files) |
| Frontend production build | OK, 4.4s |
| npm audit | 0 vulnerabilities |
| Docker stack | db, redis, backend, celery-worker, celery-beat, mini-app Up (after image rebuild) |
| `/health/`, `/api/schema/`, `/api/docs/`, `:5173` | 200 OK |

## Findings

| ID | Finding | Severity | File | Impact | Recommended Fix | Status |
|---|---|---|---|---|---|---|
| P5-01 | No `.dockerignore`; build context includes `.env*`, `.venv`, `node_modules`, local caches | **P0** | `backend/`, `mini-app/` (absent) | Secret leakage into images, huge context | Add `.dockerignore` in both build contexts | FIXED |
| P5-02 | No rate limiting / throttling on auth, Telegram login, refresh, logout | **P0** | `config/settings/base.py` REST_FRAMEWORK | Brute force, initData replay spam, resource abuse | Configure DRF throttle scopes + per-view throttles | FIXED |
| P5-03 | Celery apps default to `config.settings.development` unconditionally | **P1** | `backend/config/celery.py` | Production worker may start with DEBUG/dev key if env missing | Require explicit settings module when `DJANGO_ENV=production`; compose sets it | FIXED |
| P5-04 | `SECURE_SSL_REDIRECT` and HSTS unconditionally enabled in production settings | **P1** | `backend/config/settings/production.py` | Healthchecks/API break if TLS terminates elsewhere or not yet configured | Gate behind env flags with safe defaults and explicit opt-in | FIXED |
| P5-05 | Missing `CSRF_TRUSTED_ORIGINS`; CORS falls back to localhost origins in production | **P1** | `backend/config/settings/base.py`, `production.py` | CSRF/CORS misconfiguration in real deployment | Read from env, require explicit values in production | FIXED |
| P5-06 | Telegram bot is not a Compose service; only an unused management command exists | **P1** | `docker-compose.yml`, `bot/main.py` | Bot does not start with the stack | Add a `telegram-bot` service with proper env and healthcheck | FIXED |
| P5-07 | No production Compose profile, no `collectstatic` step, static root not served | **P1** | `docker-compose.yml`, `backend/Dockerfile` | Production static/admin assets unavailable | Add production target/static collection and document deployment profile | FIXED |
| P5-08 | Manager UI cannot start/end breaks (backend services + hooks exist) | **P1** | `mini-app/src/features/attendance/` | Incomplete attendance workflow | Add manager-only break panel with confirmation and states | FIXED |
| P5-09 | Notification preferences not integrated into Settings page | **P1** | `mini-app/src/features/settings/pages/SettingsPage.tsx` | Users cannot manage channels from profile | Load/update preferences via existing API | FIXED |
| P5-10 | Break start/end and approval decisions are not written to append-only AuditLog | **P1** | `apps/attendance/services.py` | Missing accountability for sensitive actions | Call `record_audit_event()` inside transactional services | FIXED |
| P5-11 | No documented backup/restore procedure or verified restore test | **P1** | (absent) | No recovery path | Document commands and run a disposable restore test | FIXED / restore verified on disposable DB |
| P5-12 | Report aggregation uses Python nested loops and per-shift existence queries (N+1) | **P2** | `apps/attendance/reports.py` | Slow reports at scale | Use DB aggregation/`annotate`, prefetch counts | FIXED |
| P5-13 | Recharts chunk ~428 kB loaded with reports/productivity routes | **P2** | frontend build | Larger interactive chunk | Keep lazy and measure before/after; avoid unnecessary manual chunks | MEASURED (no artificial chunking needed) |
| P5-14 | No CI pipeline | **P2** | (absent) | Regressions not gated automatically | Add GitHub Actions running backend/frontend checks | FIXED |
| P5-15 | Break requests have no idempotency protection | **P2** | `apps/attendance/services.py`, serializers | Duplicate break on network retry | Service-level dedupe for start; safe conflict for end | FIXED |
| P5-16 | Telegram replay within the 300s `auth_date` window is theoretically possible | **P2** | `apps/accounts/services/telegram_auth.py` | Accepted protocol risk | Rely on official `auth_date` freshness + constant-time HMAC; no custom nonce (would break Telegram protocol). Document explicitly | ACCEPTED (documented) |
| P5-17 | `.env.example` files contain dev-only insecure defaults | **P3** | `backend/.env.example` | Developers may copy insecure values to prod | Add explicit production example and warnings | FIXED |

## Fix order
P0 → P1 → P2 → P3. Every fix is followed by targeted tests then full regression.
