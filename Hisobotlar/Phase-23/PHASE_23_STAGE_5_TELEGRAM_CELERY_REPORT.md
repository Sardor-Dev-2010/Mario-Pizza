# PHASE 23 — Stage 5 Telegram + Celery hisoboti

**Sana:** 2026-12-09  
**Status:** **PARTIAL**  
**Scope:** PHASE23 Stage 5 — Telegram/Celery; full PHASE23 completion is **not** claimed.  
**Payroll / formulas:** o‘zgartirilmagan; Decimal hisob-kitob, `calculate_payroll_amounts`, salary/penalty/advance/bonus semantics va append-only ledger tekshirilgan.  
**Design lock:** `mini-app/DESIGN.md` o‘zgartirilmagan; SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.

## 1. Implemented

### Safe notification infrastructure

- `apps.notifications.integrations.safe_create_notification`
  - business transaction ichidagi notification create failure alohida inner `transaction.atomic()` savepoint bilan ajratilgan;
  - notification create failure `safe_create_notification` `None`, safe log `Notification create failed`; enqueue failure `_enqueue_delivery` safe log `Notification enqueue failed`, created notification `PENDING`, `safe_create_notification` still returns it; core business change rollback qilinmaydi;
  - `title` 255, `body` 2000; raw secret/biometric payload qo‘shilmaydi;
  - `transaction.on_commit` orqali Telegram `deliver_notification.delay(notification_id)`; rollback’da dispatch yuborilmaydi;
  - no sensitive exception payload, raw body, password, token, photo, coordinates or user data log.
- `apps.notifications.services.create_notification`
  - `channel="PUSH"` + `send_telegram` support; per-user `NotificationPreference(channel="PUSH")`; `recipient.telegram_id`;
  - `_enqueue_delivery` best-effort + safe logging; `on_commit`.
- `apps.notifications.delivery.deliver_notification`
  - registered `apps.notifications.apps.NotificationsConfig.ready()`;
  - `PENDING → SENT`, `telegram_message_id`, `delivered_at`; permanent/failed + bounded retries `MAX_ATTEMPTS=3`;
  - `SENT → ALREADY_SENT`; no duplicate resend for already sent; missing chat/token safe `FAILED`; safe error categories only;
  - Telegram `send_message`; no raw verification image in this path.
- Verification photo infrastructure remains `apps.notifications.photo.send_verification_photo_to_authorized`
  - recipients: active `OWNER` (global) + active scoped `MANAGER` with `telegram_id`, branch membership `MANAGER`, `is_active`;
  - `EMPLOYEE` receives status/review notifications only; raw verification frames are not broadcast;
  - **not called / no verification kadrlari produced in this stage.**

### Required event producers

| Event type | Producers / lifecycle | Sensitive-data check |
|---|---|---|
| `EMPLOYEE_CREATED` | `create_employee`; called by `create_employee_with_temporary_password`. | No temporary password; no raw secret; recipient scope remains OWNER/MANAGER creator + active branch. |
| `TEMPORARY_PASSWORD` | `create_employee_with_temporary_password`; `PasswordResetView`. | `assign_temporary_password` raw value returned **once** in API response; raw value is not in `safe_create_notification`, audit, logs, cache, URL, localStorage/sessionStorage. Notification says only that a secure temporary password was issued; 72-hour `TEMP_TTL`; no raw password. |
| `DAY_OFF` | `DayOffListView.post` created; `_approve`, `_reject`, `_cancel`. | Branch + employee server-side; no cross-branch notification. |
| `ADVANCE` | `AdvanceListView.post`; `_approve`, `_reject`, `_cancel`, `_mark_paid`. | No payroll double-deduction; payroll-linked advance remains unique `payroll_adjustment`; no payroll formula change. |
| `BONUS` | `create_adjustment(BONUS)`; `submit_adjustment`; `approve_adjustment`; `reject_adjustment`; `cancel_adjustment`; `mark_adjustment_paid`; `reverse_adjustment`. | Branch scope; append-only; no self-approval; `PAID` no silent recalculation. |
| `PENALTY` | `create_adjustment(DEDUCTION...)`; `submit_adjustment`; `approve_adjustment`; `reject_adjustment`; `cancel_adjustment`; `mark_adjustment_paid`; `reverse_adjustment`. | `ADVANCE` handled separately; no auto penalties; penalty reasons unchanged; no self-approval; `PAID` no silent recalculation. |
| `PAYROLL` | `calculate_period`; `approve_period`. | Amounts notification only; branch scope; no salary secret; no payroll formula changes. |
| `VERIFICATION` | `submit_attendance_event` when `gps_verified`; `AttendanceVerification`; GPS status. | No raw location in notification body; employee receives status; verification photo recipients restricted; `face_verification_status="NOT_RUN"`. |
| `MANUAL_REVIEW` | `submit_attendance_event` when not `gps_verified`; `AttendanceVerification`; review reason. | No raw GPS coordinates in notification; scoped reviewer endpoints remain branch-isolated; employee gets status/review only. |

### Bonus/Penalty `CANCELLED`

- New `cancel_adjustment` service + `POST /api/v1/compensation/adjustments/{adjustment_id}/cancel/`.
- `DRAFT`, `PENDING`, `APPROVED → CANCELLED`.
- `PAID → CANCELLED` **not allowed**; `REJECTED` already closed; `CANCELLED` retry idempotent; no hard delete.
- `CANCELLED` append-only `CompensationLedgerEntry`, `event_type="CANCELLED"`, source `CompensationAdjustment`, safe notification.
- `PAID` not recalculated; `APPROVED` + paid payroll corrections are not silently rewritten; reversal only where the existing permitted reversal service allows it.
- Cancelled adjustments are not payroll `APPROVED`; no payroll amounts are changed retroactively.

### Celery / Beat

- `apps.notifications.tasks.send_pending_approval_notifications`
  - scoped `BranchRole.MANAGER` recipients; pending event scan; `_notification_exists` duplicate window 4h; `_user_wants_notification(..., "PUSH")`;
  - `send_telegram=True`.
- `apps.notifications.tasks.send_shift_reminders`; `send_attendance_status_notifications`.
- `CELERY_BEAT_SCHEDULE`:
  - `send-pending-approval-notifications` → `apps.notifications.tasks.send_pending_approval_notifications`, every 10 minutes;
  - `send-shift-reminders` → `apps.notifications.tasks.send_shift_reminders`, every 5 minutes;
  - `send-attendance-status-notifications` → `apps.notifications.tasks.send_attendance_status_notifications`, every 5 minutes.
- `CELERY_TIMEZONE="UTC"`; `CELERY_TASK_ACKS_LATE`; `CELERY_TASK_TRACK_STARTED`; `CELERY_BROKER_URL`; `CELERY_RESULT_BACKEND`; `DJANGO_SETTINGS_MODULE`.
- Repo launchers `backend/celery_worker_start.py`, `backend/celery_beat_start.py`
  - `app.Worker(pool="prefork", concurrency=4, prefetch_multiplier=1, statedb=/tmp/celery-worker-state, pidfile=/tmp/celery-worker.pid, loglevel=INFO)`;
  - `app.Beat(schedule=/tmp/celerybeat-schedule, scheduler=celery.beat:PersistentScheduler, pidfile=/tmp/celerybeat.pid, loglevel=INFO)`;
  - explicit Celery 5.7 `worker_*`, `beat_*` safe defaults; no `gunicorn`; no secret hardcoding.
- `packaging==25.0` requirement added; `Celery==5.7.0`, `Django 6.1.4`, `Python 3.14`, `aiogram 3.34`.
- Standard Celery CLI `celery -A config worker` + `celery -A config beat` verified locally; repo `docker-compose` compatibility retained.

## 2. Regression tests

`backend/tests/api/test_phase23_notifications.py` (+17 tests; `CANCELLED` real ledger regression included):

1. DB failure inside notification insert is isolated with savepoint; outer business transaction can continue; no poisoned PostgreSQL transaction.
2. Outer business rollback removes notification + no `on_commit` dispatch.
3. Failed notification create logs no sensitive data.
4. Failed enqueue logs no sensitive data.
5. Repeated delivery after `SENT` returns `ALREADY_SENT`, no second `send_message`.
6. Beat schedule `send-pending-approval-notifications`, `send-shift-reminders`, `send-attendance-status-notifications`.
7. `send_pending_approval_notifications` `send_telegram=True`.
8. `EMPLOYEE_CREATED` + `TEMPORARY_PASSWORD`.
9. `TEMPORARY_PASSWORD` raw value not in notification/audit/log/cache; returned once separate from notification.
10. `PasswordResetView` `TEMPORARY_PASSWORD`; returned `temporary_password` once in API response; notification contains no raw secret.
11. `DAY_OFF`.
12. `ADVANCE`.
13. `BONUS` + `PENALTY` `PENDING`.
14. `BONUS` `CANCELLED` actual append-only `CompensationLedgerEntry` + notification.
15. `PAYROLL`.
16. `VERIFICATION` + `MANUAL_REVIEW`.
17. `VERIFICATION` recipients `OWNER` + scoped `MANAGER` only; `EMPLOYEE` + other-branch `MANAGER` excluded.

Other existing tests cover `CREATED`, `PENDING`, `APPROVED`, `REJECTED`, `REVERSED`, `PAID`, payroll-linked no double deduction, payroll `PAID` not recalculated, append-only PostgreSQL `BEFORE UPDATE`, `BEFORE DELETE`, `BEFORE TRUNCATE`, rollback/no hard delete, branch IDOR/RBAC, DayOff/Advance, temporary-password invalidation, JWT/HMAC, payroll Decimal `257_917`, `416.67`, `2_083`, `working_days_per_month=27`, `hours_per_day=8`, `minutes_per_hour=60`, `video_formula`, etc.

## 3. Verification results

### Backend

```text
397 passed
```
Full `pytest`, `ruff check`, `ruff format --check`, `python manage.py check`, `makemigrations --check --dry-run`, `migrate`, `migrate --plan`, `spectacular`, `spectacular --validate`.

```text
makemigrations --check --dry-run: No changes detected
migrate --plan: No planned migration operations
OpenAPI schema generation: Errors 0 (0 unique); Warnings 198 pre-existing/non-error
migration for this stage: none; existing `notifications.0004_alter_notification_type` applied
notifications.0004 choices include EMPLOYEE_CREATED, TEMPORARY_PASSWORD, BONUS, PENALTY,
PAYROLL, ADVANCE, DAY_OFF, VERIFICATION, MANUAL_REVIEW, SYSTEM, ...
```
No migration history was rewritten; no append-only ledger rows/events were deleted or edited; no test data was removed.

### Frontend

```text
Test Files 23 passed (23)
Tests 136 passed (136)
```
`npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`. Build has only non-blocking Rollup comment/chunk-size notices. No `mini-app/DESIGN.md` change.

### Local Celery + Telegram testing

- `deliver_notification` registered; real `app.Worker` starts.
- Celery `inspect ping` equivalent worker starts locally; Beat starts with `PersistentScheduler`.
- `app.conf.beat_schedule` contains all schedules above.
- Notification `SENT`, repeated `ALREADY_SENT`, rollback, dispatch suppression, no duplicate tests; no real network in unit tests.

### Production Railway verification

Project `3801a18e-8cc3-4357-a2b3-58b9b7f51c94`, env `840913f1-1ef2-4830-a7d0-3fce2a8cccbc`. Redeployed:

- `backend` `6f5e5b63-b654-4dda-96ed-3645d3b145d6`
- `celery-worker` `51889547-6104-4b3c-b339-14b3d1a401c5`
- `celery-beat` `19d34a8d-5e58-4839-86cd-1212cb8e6799`

```text
python manage.py check: no issues
migrate: no migrations to apply
migrate --plan: no planned migration operations
celery inspect ping: pong; 1 node online
registered:
  apps.notifications.delivery.deliver_notification
  apps.notifications.tasks.send_pending_approval_notifications
  apps.notifications.tasks.send_shift_reminders
  apps.notifications.tasks.send_attendance_status_notifications
Beat schedule keys:
  send-pending-approval-notifications
  send-shift-reminders
  send-attendance-status-notifications
Beat scheduler: celery.beat.PersistentScheduler
Beat process/service: SUCCESS; beat: Starting...
```

Real production test notification to one already connected test recipient:

```text
first result:  {"status": "SENT"}
repeat result: {"status": "ALREADY_SENT"}
Notification.status: SENT
telegram_message_id_set: true
Telegram API send_message returned message id
```
Message content is safe/test-only; no raw temporary password/token/face data. No existing test employee, test notification, ledger, or production test data was deleted or altered.

Scheduled task trigger:

```text
send_pending_approval_notifications.delay().get(timeout=30)
→ {"notifications_sent": 0}
```
Task `SUCCESS`; no pending events required sending. Beat schedule registered + scheduled task callable + real Telegram send + scheduled reminders locally verified. A periodic Beat tick was not observed in the short production verification window; no claim of periodic Beat firing beyond registered schedule + Beat `Starting...` + explicit task run.

### Source safety + diff

- secret scan on backend/mini-app source: no real secrets; only synthetic test `TELEGRAM_BOT_TOKEN="test-token"` assignments in tests; no `DJANGO_SECRET_KEY`, raw `api_key`, raw `sk-`, raw password/token values committed;
- no temporary-password raw value in `safe_create_notification`, `record_audit_event`, `logger`, `cache`, URLs, localStorage/sessionStorage;
- `git diff --check` clean;
- locked `mini-app/DESIGN.md` SHA verified;
- scope restricted to PHASE23 changes; no unrelated generated `dist`, `.env`, logs, caches, Railway secrets or temp files.

## 4. Unfulfilled / PARTIAL

1. **Face verification explicitly skipped by user.** Original PHASE23 Face enrollment/liveness/spoof-resistance/biometric retention requirements remain **not implemented/not verified**. No spoofing-resistant, legal-compliance, or biometric claims. `face_verification_status="NOT_RUN"`.
2. **No verification kadrlari produced or sent.** `send_verification_photo_to_authorized` recipient filtering is implemented, but no verification frames exist; no Face E2E.
3. **Production `telegram-bot` incoming webhook service not created** on Railway Free due `Free plan resource provision limit exceeded`. Real `send_message`, `send` + `SENT`, Celery + Telegram notifications verified. Real incoming Telegram webhook receiving / `url_set=true`, `telegram-bot`, real `send_photo`, and real Telegram client E2E are **not verified**. Bot token itself was not printed. `telegram-bot` is not claimed created; Telegram delivery runs from `celery-worker`.
4. **Webhook** code in `bot.main` supports webhook + polling; `TELEGRAM_WEBHOOK_URL`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_PATH=/telegram/webhook`; no `TELEGRAM_WEBHOOK_URL` service verified.
5. **Periodic Beat tick** not observed in short verification window; registered schedule + Beat process + explicit scheduled task verified.
6. **Other PHASE23 requirements remain unfulfilled** per checkpoint, including original Face requirements, verification photo E2E, real Telegram client E2E, backup/restore/retention verification, visual/axe/WCAG/CWV/screen-reader INCONCLUSIVE, recruiting/tasks video chapters and any other items not explicitly verified here. Original requirements are not silently marked complete.
7. **Legal/labor-law checks required** for Bonus/Penalty `CANCELLED`, `PAID`, reversal/correction semantics, retention, consent, jurisdiction; no legal conclusions.
8. No production test employee or test data removal; user alone says when created test employees are removed.

## 5. Relevant changed files

- `backend/apps/notifications/{services,integrations,tasks,apps,models,delivery,photo}.py`
- `backend/apps/notifications/migrations/0004_alter_notification_type.py` (Phase23; `CANCELLED` no new migration)
- `backend/apps/accounts/services/employee.py`; `backend/apps/accounts/services/password_auth.py`; `backend/apps/accounts/password_auth_views.py`
- `backend/apps/dayoffs/api_views.py`
- `backend/apps/advances/api_views.py`
- `backend/apps/compensation/services/adjustments.py`; `backend/apps/compensation/services/payroll.py`; `backend/apps/compensation/views.py`
- `backend/apps/attendance/services.py`
- `backend/config/celery.py`; `backend/config/settings/base.py`
- `backend/celery_worker_start.py`; `backend/celery_beat_start.py`
- `backend/requirements/base.txt` (`packaging==25.0`, `Celery==5.7.0`)
- `backend/bot/main.py`
- `backend/tests/api/test_phase23_notifications.py`
- `mini-app/DESIGN.md` **not changed**

## 6. 2026-12-09 yangilanish

Ushbu hisobot keyingi bosqichlar bilan to‘ldirildi; yakuniy holat `PHASE_23_FINAL_REPORT.md` da.

- Telegram: foydalanuvchi **polling rejimini** tanladi. Yangi `python manage.py runbot` buyrug‘i `delete_webhook` + `start_polling` ishlatadi. Incoming webhook endi talab qilinmaydi va hisobotlarda “webhook” deb da’vo qilinmaydi.
- Face: `apps/faceverification` fail-closed infratuzilmasi qo‘shildi. Yozma huquqiy matn foydalanuvchidan olinmaguncha production Face yoqilmaydi.
- Dizayn: Hallmark polish bilan barcha em dash va to‘g‘ri apostrof muammolari tuzatildi; sloplint 0/0/0, Impeccable detector `[]`.
- Recruitment va analytics: OWNER real API’ga ulandi; `face_verified`, `gps_verified`, `manual_review`, `attendance_trend` haqiqiy aggregate’lardan keladi.
- Testlar: backend 403, frontend 142. `DESIGN.md` SHA o‘zgarmadi.
