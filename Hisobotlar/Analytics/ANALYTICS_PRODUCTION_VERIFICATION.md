# Analytics Production Verification

**Date:** 2026-12-07
**Verdict:** `PARTIAL`, production deployment + read-only verification passed for verified scope; no claim `PRODUCTION READY`.
**Frontend:** `https://mario-pizza-worktime.vercel.app`
**Backend:** `https://backend-production-208b90b9.up.railway.app`
**Source commit at verification start:** `d51e51a`; subsequent production `WorkforceChart` commit `bc02f35`; final app commit `728feed`. Final docs commit follows. **Git pushed `main`.** No secrets. No production business data created/updated/deleted. No destructive operations. No `DESIGN.md`.

## Deployment evidence

- `git push origin main`.
- Vercel `vercel deploy --prod`; production alias `mario-pizza-worktime.vercel.app`. Vercel deployment `mario-pizza-worktime-f8rws6t12.vercel.app`; subsequent `mario-pizza-worktime-4htjqc67l.vercel.app`, `mario-pizza-worktime-1gm07g7n1.vercel.app`; final `mario-pizza-worktime-3qqrdncii.vercel.app`; `vercel alias set` production alias `mario-pizza-worktime.vercel.app`. Production alias verified content.
- Railway `railway up` service `backend` `6f5e5b63-b654-4dda-96ed-3645d3b145d6`, project `3801a18e-8cc3-4357-a2b3-58b9b7f51c94`, environment `840913f1-1ef2-4830-a7d0-3fce2a8cccbc`. **Deployment `da7549ac-41af-405c-9e8d-284c29910646` `SUCCESS`.**
- Production `migrate --noinput`: `No migrations to apply`; `recruitment` + existing apps listed, no new schema. `makemigrations --check` locally no changes. `migrate` does not imply schema diff. No production `seed`. No production `reset`. No `DROP`.
- Backend `health` `GET /health/` `200` + `{"status":"ok","service":"mario-pizza-worktime"}`. `GET /health` `301`. `GET /api/schema/`, `GET /api/docs/` `200`. `GET /api/schema`, `GET /api/docs` `301`. `OpenAPI --validate` local pass.

## Real production auth + scope

Seeded test credentials from `seed_test_accounts`, no credentials printed in this report. `must_change_password` test accounts ready.
- `OWNER` `test_owner`, `+998900000001`, `OwnerTest@2026`, `POST /api/v1/auth/password/login/` `200`, `role=OWNER`, `access`, `refresh`, `branch_ids`.
- `MANAGER` `test_manager`, `+998900000002`, `ManagerTest@2026`, `POST /api/v1/auth/password/login/` `200`, `role=MANAGER`, `branch_id`, assigned `BranchMembership`. test `branch_id=ccc44c38-431b-4a12-a6f0-cb68f897e632`, `TEST COMPANY — Markaziy`. Other `14d5a1de-e32c-442b-9d76-77a0cd08329b`, `TEST COMPANY — Shimoliy`, OWNER sees, Manager doesn't.
- `EMPLOYEE` `test_employee`, `+998900000003`, `EmployeeTest@2026`, `200`, `role=EMPLOYEE`. `/manager`, `/owner`, `/manager/dashboard`, `/owner/dashboard`, `/owner/audit-logs` blocked + redirect `/employee/dashboard`.
- `JWT` injected into `sessionStorage` only for read-only browser QA; no screenshots with tokens; no token printed. Normal production login inside Telegram remains separate `BLOCKED`.

## Real API + PostgreSQL matching

`date_from=2026-12-01`, `date_to=2026-12-07`, test branch. No writes. `Employee`, `Branch`, `Attendance`, `Task`, `Shift`, `Payroll`, `Notification`, `Audit`, `Candidate`, `Invitation`, `BranchMembership`.
- `employees=3`, `active_employees=3`, `attendance_records=1`, `approval_rate=100`, `tasks=1`, `completion_rate=0`, `overdue_tasks=0`, `present=1`, `late=0`, `absent=0`, `worked_minutes=0`, `worked_hours=0`, `task_completed=0`. `overview`, `workforce`, `attendance`, `tasks`, `branches`, `employees`.
- `BranchComparison` test branch `employees=3`, `attendance_records=1`, `present=1`, `late=0`, `absent=0`, `attendance_rate=100`, `worked_minutes=0`, `worked_hours=0`, `tasks=1`, `task_completed=0`. API `services.branch_comparison` + production DB `services` match. Owner sees extra inactive + empty `TEST COMPANY — Shimoliy`, Manager scope hides it.
- `Payroll` test `DRAFT`, `records=0`, `gross=null`, `net=null`, `bonuses=null`, `deductions=null`, `employees=0`, rendered `—`. No `DRAFT` shown as `APPROVED`, no `0` substitute.
- `EmployeeDirectory` `check_in=null`, `check_out=null`, `schedule_start=null`, `schedule_end=null`, `attendance=CLOSED`, `worked_minutes`, `branch`, `position`, `department=null`. `CLOSED` production record has no `APPROVED` `check_in/out`, so `Keldi/Ketdi` `—`, no invented time. `EmployeeStatistics` `CLOSED` + no `check_in/out` + `DayOff`.
- `workforce.by_employment_status=[ACTIVE count=3]`. `departures=null`. `Productivity` empty allowed.
- `recent_activity`, `Audit`, `pending`, `notifications`, `Candidate`, `Invitation`, `Payroll`, `Location`, `DayOff`. No production `Candidate`.

## Browser QA + interaction + responsive

**OWNER routes:** `/owner/dashboard`, `/owner/analytics`, `/owner/analytics/workforce`, `/owner/analytics/attendance`, `/owner/analytics/tasks`, `/owner/analytics/branches`, `/owner/analytics/productivity`, `/owner/analytics/compensation`.
**MANAGER routes:** `/manager/dashboard`, `/manager/analytics`, `/manager/analytics/*`, `/manager/branches`, `/manager/productivity`, `/manager/compensation`, `/manager/payroll`, `/manager/bonuses`, `/manager/penalties`, `/manager/advances`, `/manager/recruitment`, `/manager/reports`, `/manager/notifications`, `/manager/settings`.
No `Unexpected Application Error`, no rendered error, no page-level runtime. `console` `level=error` `0`. `network` verified `200` for relevant API calls. No console `4xx/5xx`.
- `AttendanceDonutChart`, `AttendanceTrendChart`, `BranchPerformanceChart`, `TaskStatusChart`, `WorkforceChart`, `EmployeeStatistics`, `Payroll`, `CSV`, `recent`, `pending`, `filters`.
- `EmployeeStatistics` query `search`, `branch`, `attendance`, `date`, `page`, `filter`, `page`, `CSV`. `EmployeeStatistics` generated `employee-statistics-2026-12-07.csv`, headers `Ism va familiya,Filial,Bo‘lim,Lavozim,Ish vaqti,Keldi,Ketdi,Davomat,Ish vaqti (daqiqa)` + rows; `CSV` `Blob`; generated `CSV`, no `CSV` `OS` saving claim.
- `AttendanceDonutChart` `unavailableLabels` production verified `Dam olish kunidagilar`, `Ish vaqti hali kelmagan`, `ma’lumot yo‘q`, rendered `unavailableLabels`, no `DayOff=0`.
- `CSV eksport` `ReportsPage`, production `CSV`.
- `keyboard` `Tab`, `focus-visible`, first `Asosiy mazmunga o‘tish`. **No `axe`, screen-reader, contrast, `WCAG` full audit.**
- **Responsive `1440`, `768`, `375`:** 15 checks across `/owner/dashboard`, `/owner/analytics`, `/owner/analytics/branches`, `/manager/dashboard`, `/manager/analytics`, `failed=[]`, `scrollWidth <= innerWidth+2`, no `Unexpected`. Previous `39` Manager checks + `9` OWNER/MANAGER checks retained. Mobile `375`, tablet `768`, desktop `1440`. `EmployeeStatistics` `DataTable` renders mobile + desktop, no page overflow.
- **Visual regression `INCONCLUSIVE`** no committed baseline. No screenshot read; direct image input unsupported. No `LCP`, `CLS`, `INP`, `Core Web Vitals`.
- **No production mutation:** no checkout, payment, delete, mass-update, payroll calculate/submit/approve/close, employee create/update, task update, recruitment create, notification send, invitation, Telegram message, location. `CSV`, filters, navigation, reads, `get_me`, `migrate`, `login` audit only. `rendered` `CSV`.
- `Full local regression`, `static`, `OpenAPI`, `build`, `npm audit`.

## `BLOCKED`, `MISSING`, `PARTIAL`

- **Real Telegram `BLOCKED`.** no real client, no `Telegram Mini App` real login/invitation/notification, no production test recipient; token + `TELEGRAM_BOT_USERNAME` + `TELEGRAM_WEBAPP_URL` presence `true`, `Bot.get_me` passed username match + `is_bot`, but `send_message` not verified. `telegram-bot` `MISSING`. `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL`, `@MarioPizzaWorktimeBot`, `Mario Pizza WorkTime`. No token value.
- **Celery + Beat + aiogram real task `BLOCKED`.** `celery-worker`, `celery-beat` service `RUNNING` in checkpoint, but `celery inspect ping` failure `No module named 'packaging'`, no Celery start command, no real worker consumption, no real schedule, no `send_message`, no `SENT`, no retry/failed/concurrent test. Mocked `deliver_notification` passed local. `transaction.on_commit`, `retry_count`, `error_category`, `telegram_message_id`, `delivered_at`, `MAX_ATTEMPTS`, `max_retries`, `idempotency` code verified.
- **Backup + restore `BLOCKED`.** no backup retention, restore into separate test DB, recovery docs. No `rendered`.
- **`DayOff` `MISSING`.** no per-day off/leave/holiday/day-off model. `not_yet_scheduled`, `checked_out` separate, `department`, `schedule` absent where no `Shift`, `check_in/out` absent where not approved. `CLOSED` no inference.
- **`Department` `MISSING`.** `EmployeeProfile.position`, no `department`.
- **`Advance` `MISSING`.** `/manager/advances` honest empty; `AdjustmentType` `BONUS`,`DEDUCTION`. No separate `Advance`.
- **`Location` `MISSING`.** no hidden tracking; explicit check-in/out `GPS`.
- **`Recruitment analytics` `MISSING`, Recruitment `PARTIAL`.** No invented.
- **Revenue / profit / expenses / rentability `MISSING`.** Payroll only.
- **`DESIGN.md`** current work not modified. Original checkpoint current `865a...`, requested original `709b...`, no verified backup. No claim restoration.
- **Accessibility + visual + real-OS `CSV` + Core Web Vitals + production-populated `Payroll` + real Telegram + `DayOff` + `Department` + `Location` + `Advance` + `Recruitment` extras** not `PASS`.
- **Production currently `PARTIAL`, not `PRODUCTION READY`.**
