# Mario Pizza WorkTime

Workforce management system for Mario Pizza branches: schedules, GPS-verified attendance with
manager approval, breaks, productivity, notifications and role-based dashboards.

**Current status: feature-complete local demo, not production certified.** Three role panels,
attendance with GPS/face verification, schedules, tasks, compensation/payroll, advances,
day-offs, analytics and a Telegram bot are implemented against real APIs. See
`Hisobotlar/Complete-System/FINAL_PROJECT_STATUS.md` for the honest remaining blockers
(real Telegram client E2E, bot hosting, Celery/backup verification, legal review of biometric
documents). Treat the UI as a demo until those are closed.

## Architecture

The repository root contains exactly two application directories:

```
mini-app/   React + TypeScript + Vite Telegram Mini App
backend/    Django REST API, PostgreSQL, Celery/Redis, aiogram bot
```

The backend owns all business logic and is independent of Telegram frontend behavior. A future
web dashboard can consume the same `/api/v1/` API and database without redesign.

```
mario-pizza-worktime/
├── mini-app/                # Mini App (React/Vite)
├── backend/                 # Django backend + bot
├── docker-compose.yml       # local dev: postgres, redis, django, celery, mini-app
├── .gitignore
└── README.md
```

## Technology and pinned versions (verified to exist, Python 3.14 compatible)

Backend (`backend/requirements/`):

| Package | Version |
|---|---|
| Django | 6.1.4 |
| Django REST Framework | 3.18.3 |
| drf-spectacular | 0.30.0 |
| psycopg (binary) | 3.3.9 |
| Celery | 5.7.0 |
| Redis client | 7.1.0 |
| aiogram | 3.34.0 |
| django-cors-headers | 4.9.0 |
| django-filter | 26.2 |
| Gunicorn | 27.0.1 |
| pytest / pytest-django / pytest-cov | 9.2.0 / 4.14.0 / 7.1.0 |
| Ruff (lint + format) | 0.15.7 |

Frontend (`mini-app/package.json`): React 19.3.1, React DOM 19.3.1, React Router 7.18.7,
TanStack Query 5.108.4, Zustand 5.1.0, React Hook Form 7.92.0, Zod 4.6.7, Recharts 3.11.3,
Lucide React 1.87.0, Telegram Mini Apps SDK (@tma.js/sdk) 3.3.0, Vite 7.3.8,
TypeScript 5.9.3, Tailwind CSS 3.4.19, ESLint 10.16.0, Prettier 3.10.2.

**Design decision:** the master prompt's React + Vite structure is authoritative. `mini-app/DESIGN.md`
is used as the design system (palette, typography, shape, components). Its "Next.js" stack mention
is intentionally not followed. Tailwind 3.x is used so the `tailwind.config.ts` tokens from
DESIGN.md work as written.

## Quick start (Docker Compose)

```bash
cp backend/.env.example backend/.env       # adjust secrets for real use
cp mini-app/.env.example mini-app/.env
docker compose up --build
```

Services:

| URL | Service |
|---|---|
| http://localhost:8000/health/ | backend health check |
| http://localhost:8000/api/docs/ | OpenAPI / Swagger |
| http://localhost:8000/admin/ | Django admin |
| http://localhost:5173/ | Mini App dev server |

Local ports: Postgres `5432`, Redis `6379`, backend `8000`, Mini App `5173`. Override host ports
with env vars if they are occupied, e.g.
`POSTGRES_PORT=5433 REDIS_PORT=6380 docker compose up -d`. Container-internal ports stay unchanged.
Bind mounts use the `z` SELinux label so the stack works on enforcing systems; the backend dev
container runs as the host user so bind-mounted sources stay writable. Celery beat writes its
schedule to `/tmp` to avoid ownership conflicts on bind-mounted code.

The `accounts` app has an initial migration containing only the custom `User` model. It exists
because Django requires `AUTH_USER_MODEL` to resolve before the server can start; the remaining
business models and their migrations belong to Phase 2.

### Telegram bot and notifications

Notifications are delivered to a user's private Telegram chat only after their Telegram account is
linked via `/start <token>` (or the Mini App Profile → "Telegram bog‘lash"). Delivery requires
`TELEGRAM_BOT_TOKEN`, a running Celery worker, and (for periodic approval reminders) `celery beat`.
Pending attendance events, permission requests and day-off requests arrive with inline
**✅ Tasdiqlash / ❌ Rad etish** buttons; `/tasdiqlash` in the bot opens the pending queue. These
buttons call the same branch-scoped domain services as the Mini App API, so self-approval and
cross-branch decisions are blocked. Advance approvals remain in the Mini App.

Employees receive personal Telegram messages on check-in / check-out / late arrival (for example:
"Hurmatli Rasuljon, bugun 5 daqiqa kech qolib ishga keldingiz"). A daily automatic
**keldi / kelmadi / kech qoldi** digest is sent to owners and branch managers at 09:15
Asia/Tashkent via `celery beat` (`send-daily-attendance-digest`), without opening the Mini App or
pressing refresh.

### Automatic attendance approval

`Keldim` and `Ketdim` are approved immediately on submission (`auto_approve_attendance_event`):
when GPS is inside the branch geofence, unavailable, or permission-denied (common in Telegram
WebView), the work session opens/closes at once — no manager confirmation step. Late minutes are
calculated from the shift start and the `LATE` deduction proposal is created immediately (skipped
for commission staff). Only an out-of-geofence or low-accuracy fix stays in the manager review
queue. The personal "keldi / kech qoldi / ketdi" message and the daily admin digest reflect the
approved state right away.

### Business rules

- **Couriers:** enabling "Yetkazuvchi (kuryer)" marks the employee as working on the road. Their
  check-in/out is auto-approved even when GPS is outside every branch geofence, so the session
  starts/ends immediately with status **Ishda**, no manager review and no "kutilmoqda" state.
  Telegram messages show "Yo‘lda (yetkazuvchi)".
- **Commission staff (waiters):** enabling "Foizli xodim (ofitsiant)" on employee creation records
  their revenue-share percentage (default 4%). All salary deductions and fines are blocked for
  them — including rest days and leaving the premises. The 4% revenue-share payout itself requires
  a branch revenue/sales data source, which is not part of this system yet.
- **Permission requests:** employees can request minute-based permission or a **1-day day-off**
  with the pay source **Ishxona nomidan** (paid) or **O‘z oyligidan** (unpaid). Both create
  actionable manager notifications in Telegram.
- **Task assignment:** owners and managers can assign a task directly from an employee's profile
  ("Vazifa qo‘shish").

## Local development without Docker

Backend:

```bash
cd backend
python3.14 -m venv .venv && source .venv/bin/activate
pip install -r requirements/development.txt
python manage.py check
pytest
python manage.py runserver
```

Frontend:

```bash
cd mini-app
npm ci
npm run typecheck
npm run lint
npm run build
npm run dev
```

## Environment variables

See `backend/.env.example` and `mini-app/.env.example`. Secrets are never committed; only
`*.env.example` files are tracked. The Telegram bot token is backend-only and must never be
exposed to the frontend.

## Quality gates

- backend: `ruff check .`, `ruff format --check .`, `pytest`
- frontend: `npm run typecheck`, `npm run lint`, `npm run build`

`pytest` uses the `config.settings.development` defaults matching `docker-compose.yml`
(`POSTGRES_HOST=db` inside Docker, `127.0.0.1` on the host, `POSTGRES_PASSWORD=dev-only-change-me`).
If your local Postgres uses a different port or password, export `POSTGRES_HOST`, `POSTGRES_PORT`,
`POSTGRES_USER`, `POSTGRES_PASSWORD` before running `pytest` (CI sets these explicitly).

## Roadmap

1. **Phase 1 (current):** foundation, configs, Docker, design tokens, health check.
2. Phase 2: custom user model, all business models, constraints, migrations, model tests.
3. Phase 3: Telegram `initData` verification, token auth, roles and branch-scoped permissions.
4. Phase 4: business APIs (schedule, attendance, GPS, approvals, breaks, productivity, reports).
5. Phase 5: aiogram bot and notifications.
6. Phase 6: role-based Mini App interfaces.
7. Phase 7: integration/security tests, production hardening, deployment docs.
