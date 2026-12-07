# MARIO PIZZA — MANAGER PANEL FINAL DEEP VERIFICATION

**Verification date:** 2026-12-07
**Scope:** Existing MANAGER panel, not a rebuild. OWNER and EMPLOYEE were regression-checked and their panels were not redesigned or intentionally changed.
**Roles preserved:** `OWNER`, `MANAGER`, `EMPLOYEE`. **Panels preserved:** `/owner/*`, `/manager/*`, `/employee/*`. No extra role or panel.
**Application stack preserved:** React + TypeScript + Vite, Django + DRF + PostgreSQL + Redis + Celery + aiogram 3 + JWT + drf-spectacular + pytest + Zustand + TanStack Query + React Hook Form + Zod + Recharts.
**Overall verdict:** **PARTIAL**, not `PRODUCTION READY`. Local code/API/UI checks and read-only production verification passed for verified scope. **Advances are `MISSING`; Recruitment is `PARTIAL`; production Telegram, real Celery worker/beat, backup/restore, real-Telegram E2E, and original DESIGN backup remain `BLOCKED`.**

---

## 1. Source-of-truth and contradiction reconciliation

Earlier reports in `Hisobotlar/Manager-Panel/` are historical snapshots. Where they conflict, this report records what was re-checked in current source, local PostgreSQL tests, generated OpenAPI, and production. This report does not rewrite historical failures.

### Dashboard discrepancy

- `MANAGER_PANEL_AUDIT.md` (baseline) said only attendance + pending approvals existed; `MANAGER_MODULES_STATUS.md` said `Dashboard PARTIAL`; another generated `MANAGER_PANEL_AUDIT_REPORT.md` called it complete.
- Current implementation re-checks every required KPI and adds missing real KPIs. The current verdict is **Dashboard COMPLETE for the explicitly verified KPIs**, subject to semantic notes below; it is not marked complete for unrelated blocked systems.
- **Dashboard status details:**

| Required KPI | Backend source / exact meaning | Verification |
|---|---|---|
| Total employees | `EmployeeDirectoryView` / `search_employees`, branch-scoped `count` | API + production DB match (3) |
| Active employees | Same + `is_active=true`, branch-scoped `count` | API + production DB match (3) |
| Today's attendance | `AttendanceReportView`, `work_date=today`, `CLOSED` count; `present` includes `late`; `late` is a subset; `absent` means `REJECTED`; `pending` remains separate | API + production DB match; `present=1`, `late=0`, `absent=0`, `pending` separate where present |
| Late employees | Today's `CLOSED` records with `calculate_late_minutes(record)>0` | API + production DB match (0) |
| Active shifts | `SCHEDULED`, `start <= now`, `end > now`, branch-scoped `GET /api/v1/shifts/?active=true`, paginated `count` | API + production DB match (0); separate test proves past/future/cancelled/other-branch exclusion and currently-running inclusion |
| Today's tasks | `analytics.services.tasks`, `created_at__date=today`, all currently counted statuses in `status_rows`, branch-scoped | API + production DB match (1); full status rows checked |
| Completed tasks | Today's created tasks with current `COMPLETED` status | API + production DB match (0); `test_tasks_*`, `test_analytics`, local task tests |
| Overdue tasks | `due_at < now`, status `OPEN`/`IN_PROGRESS`/`SUBMITTED`/`REJECTED`, branch-scoped; `COMPLETED`, `CANCELLED`, `DRAFT` excluded; not restricted to `created_at` period | API + production DB match (0); regression test proves overdue task outside `created_at` period is counted |
| Payroll overview | `analytics.services.compensation`, month start..today, `APPROVED`/`CLOSED`, `PayrollPeriod`, `PayrollRecord`, backend `Decimal`; rendered `gross`, `net`, `bonuses`, `deductions`, `employees`; `null` renders `—`, never invented `0` | API + production DB match `null`/0 because no approved/closed payroll in test scope; payroll API test `test_payroll_flow_api`; production payroll period `DRAFT`, `records=0`, not mutated |
| Branch performance | `analytics.services.branch_comparison`, month start..today: `employees`, `attendance_records`, `tasks`, `branch_name`; `Filiallar soni` + table | API + production DB match; production test branch row `employees=3`, `attendance_records=1`, `tasks=1` |
| Recent activity | `AuditLogListView`, branch-scoped, latest `page_size=5`; MANAGER serializer `ManagerAuditLogSerializer` returns `payload={}`; OWNER keeps full payload; active `branch_id` applied | API + production DB match `0` in test branch; production branch has no branch-scoped audit event in current data; no cross-branch read; separate tests prove payload redaction + branch isolation; local test proves branch-scoped rendering |
| Pending approvals | `PendingEventsListView`, `AttendanceEventStatus.PENDING`, assigned branch scope; list + count + preview + approve/reject links on `/manager/approvals` | API + render + existing `ApprovalsPage` tests; production query verified; production mutation not run |

No financial formula was changed. No mock production data was introduced. `money()` only formats backend-computed Decimal strings; it does not calculate payroll.

### Employee Onboarding discrepancy

`EMPLOYEE_ONBOARDING.md` says signed one-time invitation is `NOT implemented`; current source and tests contradict that stale conclusion. **Actual implemented onboarding:**

- `apps.accounts.employee_views.EmployeeDirectoryView.post` creates only `EMPLOYEE`, checks OWNER anywhere / MANAGER assigned branch, rejects foreign branch, filters privileged fields, checks duplicate phone/account where configured, validates input, records audit, and returns `role=EMPLOYEE`. `create_employee` / `create_employee_with_temporary_password` force `role=EMPLOYEE`; no client `role`, `branch_id`, `is_active`, or `is_staff` escalation.
- Current MANAGER UI `EmployeeOnboardingDialog` uses `POST /api/v1/employees/`, then `POST /api/v1/employees/{id}/invitation/`, not arbitrary Telegram identity claiming. It sends `full_name`, `username`, `phone`, `position`, `branch_id`, `hire_date`, `notes`, no `role`. Backend re-checks everything.
- `apps.accounts.models.EmployeeInvitation`, migration `accounts.0007`, `apps.accounts.services.invitations`, `apps.accounts.invitation_views`.
- **Token hash:** SHA-256 `hash_token`; raw token returned **once**; no raw token logging; random `secrets.token_urlsafe(32)`.
- **One-time:** `used_at`; `status != INVITED` rejected; atomic `transaction.atomic` + `select_for_update`; reissue uses `update_or_create`, clears `used_at`, clears `revoked_at`, replaces hash, new expiry; no replay.
- **Expiry:** `INVITATION_TTL=72h`; expired rejected; `status=EXPIRED`.
- **Revocation:** `revoked_at`; `revoke_invitation`; `status=REVOKED`; revoked rejected.
- **Audit:** `employee.invitation.issued`, `employee.invitation.revoked`, `employee.telegram.linked`, employee created/updated/status events; append-only `AuditLog`.
- **Telegram linking:** official Telegram `initData`, raw `initData`, server verifies `hash`, `WebAppData` derived key, HMAC-SHA256, `hmac.compare_digest`, LF-joined sorted fields excluding `hash`, `auth_date` max age 300 sec, `telegram_id`, username; `initDataUnsafe` is never authentication. `link_telegram_identity` links only an existing `EMPLOYEE`, verifies token, refuses identity reassignment, refuses conflicting `telegram_id`, does not create privileged users; phone number is not proof. `resolve_telegram_user`, when used separately, creates only `EMPLOYEE`, not OWNER/MANAGER.
- **Phone + Password:** `PasswordLoginView`, `normalize_phone`, generic authentication failure, `PasswordAuthThrottle` 10/min, `must_change_password`, temporary-password expiry, `assign_temporary_password`, `complete_first_login`, restricted `pwd_setup`, `PasswordSetupAwareJWTAuthentication`, `PasswordResetView`. Strict password policy. Phone + Password remains. The closed Mini App checks official Telegram context; ordinary browser login is intentionally blocked.
- **Separate backend onboarding:** `EmployeeDirectoryView.post` itself can create + return a temporary password; current Manager invitation UI uses the one-time Telegram invitation path. Both preserve `EMPLOYEE` only.
- **Verification:** `backend/tests/api/test_invitations.py`, `test_employee_360.py`, `test_password_auth.py`, `test_telegram_auth_api.py`, `test_telegram_auth_api`, `test_security`, `test_role_architecture`; full backend suite passes; frontend `EmployeeOnboardingDialog`, `EmployeeQueries`, regression tests; OWNER/EMPLOYEE shared page regressions. No real Telegram message was claimed.

### Notification discrepancy

`NOTIFICATION_INTEGRATION.md` says Telegram delivery is not implemented; current source includes **Phase 19**. Actual implementation:

`Business Event → Notification DB → transaction.on_commit → Celery deliver_notification → aiogram Bot.send_message → delivery result`, with `retry_count`, `error_category`, `telegram_message_id`, `delivered_at`, `NotificationStatus.PENDING/SENT/FAILED`, `MAX_ATTEMPTS=3`, `max_retries`, `default_retry_delay`, `self.retry`, permanent `BOT_BLOCKED` / `CHAT_NOT_FOUND`, safe `BOT_NOT_CONFIGURED`, `NO_CHAT_ID`, `TELEGRAM_API`, `NETWORK`, `BOT_BLOCKED`, `CHAT_NOT_FOUND`, `BOT_NOT_CONFIGURED`, `NO_CHAT_ID`, `TELEGRAM_API`, `NETWORK`, `BOT_BLOCKED`, `CHAT_NOT_FOUND`, `BOT_NOT_CONFIGURED`, `NO_CHAT_ID`. `TELEGRAM_BOT_TOKEN` only from environment; no secret in source/logs/report. `recipient.telegram_id` required; per-user `PUSH` preference checked; `_user_wants_notification`; `create_notification` preference check; business-event `_notification_exists`; task `notify_task_event` duplicate check; `SENT` early return. No sensitive raw Telegram payload is logged; logs contain safe IDs/category only. `retry_count`, `error_category`, `delivery status`, `telegram_message_id`, `delivered_at` are database-backed.

Implemented producers include shift reminders, pending approval, attendance status, task assignment/submission/review/completion/cancellation and other `notify_task_event` events. `send_pending_approval_notifications` is currently in-app only (`send_telegram` not enabled); not every event uses Telegram. Real delivery remains `BLOCKED`, not PASS.

---

## 2. Per-module verification matrix

Status vocabulary: `PASS`, `PARTIAL`, `MISSING`, `BLOCKED`. `PASS` below means verified in current source + automated tests for listed scope; it does not imply unverified production mutation or real third-party E2E unless explicitly stated.

### 1. Dashboard

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | All required KPIs render from real APIs; no mock production data; `today`, branch, period corrected; `active` shifts; `overdue` corrected; payroll `null` vs `0`; recent activity; pending approvals; branch performance; error/loading/empty states. |
| UI | PASS | `ManagerDashboard`, `StatCard`, `Card`, `DataTable`, branch table, responsive grid; Indigo tokens; no `DESIGN.md` change. Responsive production checks. |
| Backend | PASS | `/reports/attendance/`, `/employees/`, `/analytics/tasks/`, `/analytics/compensation/`, `/analytics/branches/comparison/`, `/shifts/?active=true`, `/attendance/events/pending/`, `/audit/`; `ShiftListView` + `ManagerAuditLogSerializer`; `analytics.tasks`. |
| Database | PASS | API output compared to read-only PostgreSQL production counts for test MANAGER branch; attendance, employees, active employees, tasks, overdue, active shifts, payroll, branch stats, recent activity match. Empty payroll remains empty. |
| Security | PASS | MANAGER assigned branches only; `branch_id` rechecked server-side; safe audit `payload={}`; no IDOR/cross-branch; EMPLOYEE/OWNER panel guards. |
| Production | PASS | Vercel production `/manager/dashboard`; real Manager JWT; no runtime error; all KPIs visible; branch table; pending; recent activity; production deployment verified. |
| Test evidence | PASS | `managerDashboard.test.tsx`, `managerLayout`, `features`, full backend/frontend; production API+DB `today=2026-12-07`; KPI match. |
| Remaining issues | NONE for listed KPIs | Semantic caveats: `present` excludes pending; `absent` means rejected, not every no-show; `Completed` is created-today + currently `COMPLETED`; payroll is `APPROVED`/`CLOSED`, `null` if no qualifying records; branch/payroll period is month start..today. |

### 2. Employee Management

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | List, create `EMPLOYEE`, edit, detail, activate/inactive/suspended/terminated, reason + audit, invitation issue/reissue/revoke, server-side search/filter/sort/pagination, duplicate checks, safe status transitions; cannot create OWNER/MANAGER. |
| UI | PASS | `EmployeesPage`, `EmployeeTable`, `EmployeeFilters`, `EmployeeOnboardingDialog`, `EmployeeDetailPage`, `EmployeeForms`, `EmployeeStatusDialog`, `EmployeeProfileHeader`, role-aware panel links; loading/error/empty; responsive. |
| Backend | PASS | `EmployeeDirectoryView`, `EmployeeCreateSerializer`, `EmployeeUpdate360`, `EmployeeStatus`, `EmployeeInvitation`, `EmployeeDetail`, `search_employees`, `create_employee_with_temporary_password`, `change_employment_status`, `update_employee`, `assert_employee_edit`. |
| Database | PASS | `User`, `EmployeeProfile`, `BranchMembership`, `EmployeeInvitation`, `AuditLog`; existing migration checks; production read-only list + profile checked; no production mutation. |
| Security | PASS | MANAGER assigned-branch scope; object authorization; no IDOR/BOLA; no role escalation; no mass assignment `role`, `branch_id`, `is_active`, `telegram_id`; no cross-branch; `change_role` OWNER only; `assign_branch(MANAGER)` OWNER only; temporary-password restriction preserved. |
| Production | PASS for render/read + navigation | `/manager/employees`, `/manager/employees/{id}`, `/manager/employees?search`, responsive, real API data, `Manager` test account; production CRUD intentionally not performed. |
| Test evidence | PASS | `test_employee_360`, `test_invitations`, `test_password_auth`, `test_recruitment_isolation`, `test_security`, `test_role_architecture`, `managerRecruitment` separate, `EmployeeOnboardingDialog`, frontend `employee360`, full suites. |
| Remaining issues | NONE in verified scope | `EmployeeDirectoryView.post` has temporary-password backend support but current Manager dialog uses invitation. `EmployeeStatusDialog` initializes from current `employee.profile.employment_status`. No unverified hidden tracking. Real Telegram `BLOCKED`. |

### 3. Employee Onboarding

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS (code/local API); `PARTIAL` real Telegram | Create + temporary password + invitation + first-login + Telegram identity link + employee membership + branch validation + audit; no public registration; no OWNER/MANAGER creation; no arbitrary Telegram claiming. Real Telegram client remains `BLOCKED`. |
| UI | PASS | `EmployeeOnboardingDialog`, `useCreateEmployee`, `useInviteEmployee`, `EmployeeInvitationView`, `InvitationStatus`, invitation URL/raw token display inside secure dialog; error toast; no secret in report. |
| Backend | PASS | `EmployeeDirectoryView.post`, `create_employee`, `create_employee_with_temporary_password`, `EmployeeInvitation`, `EmployeeInvitationView`, `InvitationStatusView`, `TelegramAuthView`, `issue_invitation`, `link_telegram_identity`, `revoke_invitation`, `validate_invitation`, `PasswordLoginView`, `FirstLoginPasswordView`. |
| Database | PASS | `EmployeeInvitation.token_hash`, `expires_at`, `used_at`, `revoked_at`, `created_by`, `branch`, `employee`; `accounts.0007`, `accounts.0009`, `accounts.0010`; `must_change_password`, `temporary_password_expires_at`; `makemigrations --check`; production `migrate`. |
| Security | PASS | SHA-256 token hash; one-time atomic consumption; replay; expiry; revocation; reissue; branch + role checks; no silent identity reassignment; HMAC Telegram `initData`; no `initDataUnsafe`; phone number not identity proof; rate limiting; safe logging; secrets only env. |
| Production | `PARTIAL`; real Telegram `BLOCKED` | Production code + migration verified; real Telegram Mini App invitation flow not run on Desktop/Android/iOS; no real Telegram client. Phone + Password API itself verified with real Manager JWT; production seeded login verified in checkpoint. |
| Test evidence | PASS code/local; `BLOCKED` real third-party | `test_invitations`, `test_password_auth`, `test_telegram_auth_api`, `test_employee_360`, `test_security`, `manager` tests; `test_invitations` expired/revoked/reused/no duplicate/no reassignment/owner rejection/foreign branch; full suites. |
| Remaining issues | Real Telegram E2E only in verified scope | `EMPLOYEE_ONBOARDING.md` stale `GAP` contradicted by current code. `TelegramAuthView` without invitation token can call `resolve_telegram_user`, but it creates no privileged roles; current Manager uses `invitation_token`. Real bot hosting + real client `BLOCKED`. |

### 4. Attendance

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Check-in/out, late, worked minutes, breaks, corrections, pending/review/closed/rejected, approvals/reject, notes, GPS verification, calculations, attendance history, `Employee 360`, reports. |
| UI | PASS | `AttendancePage`, `CheckInPanel`, `ApprovalsPage`, `AttendanceHistory`, `BreakControl`, `EmployeeAttendance`, `Reports`; `Location` notice states GPS only for explicit check-in/check-out; loading/error/empty. |
| Backend | PASS | `CheckInView`, `CheckOutView`, `PendingEventsListView`, `AttendanceEventApprovalView`, `AttendanceRejectView`, `BreakStartView`, `BreakEndView`, `SessionCalculationsView`, `AttendanceSummaryView`, `AttendanceReportView`, `LatenessReportView`, `WorkedTimeReportView`, `ShiftCoverage`, policy/geofence. |
| Database | PASS | `AttendanceRecord`, `AttendanceEvent`, `AttendanceEventStatus`, `AttendanceRecordStatus`, `AttendanceBreak`, event approvals; local test DB + production read-only DB; `calculate_worked_minutes`, `calculate_late_minutes`. |
| Security | PASS | Branch + employee scope; event object permission; Manager only assigned branches; no IDOR; no cross-branch; audit; no hidden tracking. |
| Production | PASS render/read | `/manager/attendance`, `/manager/approvals`, `/manager/dashboard`, responsive; production `AttendanceReportView` + DB match; no check-in/out mutation. |
| Test evidence | PASS | `test_attendance_models`, `test_attendance_services`, `test_break_workflow`, `test_celery_tasks`, frontend `attendance`, `break`, `geolocation`, full suites. |
| Remaining issues | NONE verified; real device GPS `BLOCKED` outside unit/code verification | No continuous tracking; explicit GPS check-in/check-out only; real Telegram/GPS device test not available. |

### 5. Work Schedule

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Shifts create/list/detail/update as implemented, cancel/assign, schedules, templates, conflicts, overlap protection, active filter, date filters, employee/branch scope, monthly schedules, publishing/closing as existing, shift history. |
| UI | PASS | `ShiftsPage`, `Manager` `/manager/schedules`, `/manager/shifts`, schedule filters, forms, empty/loading/error; `active shifts` KPI. |
| Backend | PASS | `ShiftListView`, `ShiftCreateView`, `ShiftDetailView`, `ShiftCreate`, scheduling services `create_shift`, `_scoped_shifts`, `_assert...`, `ShiftStatus`, `MonthlySchedule`, `ShiftTemplate`, conflict handling, `active` query. |
| Database | PASS | `Shift`, `MonthlySchedule`, `ShiftTemplate`, exclusion `sched_shift_no_overlap`, unique constraints, branch via `schedule__branch`, migration check; production read-only. |
| Security | PASS | Manager assigned branch; `branch_id` rechecked; employee eligibility; no foreign shift access; no IDOR; no escalation; no cross-branch. |
| Production | PASS render/read | `/manager/schedules`, `/manager/shifts`, `/manager/compensation`, responsive; production `ShiftListView?active=true` + DB match `0`; no shift mutation. |
| Test evidence | PASS | `test_scheduling_models`, `test_scheduling_active_shifts`, `test_celery_tasks`, frontend `shifts`, full backend + `managerDashboard`. |
| Remaining issues | NONE verified | `Active shifts` means currently in progress `SCHEDULED`, not merely scheduled today. |

### 6. Task Management

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Create, list, filter, search/filter/sort as implemented, detail, update, assignment, reassign, checklist, comments, submission, review, approve/reject, complete, cancel, overdue, priorities, categories, task history, notifications. |
| UI | PASS | `TaskManagementPage`, `TaskDashboard`, `TaskDetail`, `TaskForm`, `TaskFilters`, `TaskTable`, checklist/comment components, `MyTasks`, employee/manager scoped links fixed; responsive. |
| Backend | PASS | `apps.tasks.api`, `TaskManagement`, `TaskDashboard`, `TaskDetail`, `TaskCreate`, `TaskUpdate`, `Assignment`, `Checklist`, `Comments`, workflow services `publish_task`, `start_task`, `submit_task`, `verify_task`, `reject_task`, `cancel_task`, `reassign`, `notify_task_event`. |
| Database | PASS | `Task`, `TaskAssignment`, `Checklist`, `Comment`, `TaskHistory`, statuses, unique assignment, due fields; local tests + production read-only + DB match. |
| Security | PASS | `assert_task_manage`, `assert_branch_manage`, branch membership, employee self-scope, assignee validation, no IDOR/cross-branch, no mass assignment `branch`, `created_by`, `verified_by`, `role`; audit. |
| Production | PASS render/read + navigation | `/manager/tasks`, `/manager/tasks/dashboard`, `/manager/tasks/{id}`, responsive; production no runtime error; task open/detail checked; no task mutation. |
| Test evidence | PASS | `test_tasks_api`, `test_tasks_domain`, `test_analytics`, `managerDashboard`, frontend `tasks`. |
| Remaining issues | NONE verified | Real per-button production mutation intentionally not run; local automated tests cover action calls; no fabricated task data. |

### 7. Payroll

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS code/local; `PARTIAL` production populated payroll | Salary `MONTHLY`/`HOURLY`, `DRAFT`/`ACTIVE`, period `DRAFT→CALCULATED→PENDING_APPROVAL→APPROVED→CLOSED`, `calculate`, `submit`, `approve`, `close`, `reopen`, corrections/reversals, payroll records, details, employee history/summary, reports, `Decimal`. |
| UI | PASS | `PayrollPage`, `PayrollDetail`, `PeriodForm`, `SalaryManagement`, `Adjustments`, `MyCompensation`, `CompensationDashboard`, `PayrollReport`; correct panel-scoped `PayrollPage` navigation; `/manager/payroll`, `/manager/compensation/payroll`, `/manager/compensation/payroll/{id}`. |
| Backend | PASS | `SalaryListView`, `SalaryCreate`, `SalaryActivate`, `PayrollPeriod*`, `PayrollRecord*`, `PayrollReportView`, `CompensationReportView`, `apps.compensation.services.payroll`, `calculate_period`, `approve_period`, `close_period`, `reopen_period`, `apps.compensation.services.adjustments`. |
| Database | PASS schema + empty production; `PARTIAL` production amounts | `SalaryProfile`, `PayrollPeriod`, `PayrollRecord`, `CompensationAdjustment`, `CompensationPolicy`, `DecimalField`, snapshots, unique constraints; `gross_amount`, `net_amount`, `bonus_total`, `deduction_total`, `worked_minutes`, `overtime_minutes`, `salary_snapshot`, `calculation_details`; `migrate`. Production test period `DRAFT`, `records=0`; `gross/net=null`, not proof of production-populated amounts. |
| Security | PASS | `assert_compensation_access(view/manage/approve/admin)`, Manager assigned branch, `visible_periods`, `visible_payroll_records`, `visible_adjustments`, `visible_salaries`; no IDOR/cross-branch; no financial mass assignment; `close/reopen` OWNER; `approve` separate approver + cannot approve own; `approve` self check; audit; no client recalculation. |
| Production | `PARTIAL`; empty verified | `/manager/payroll`, `/manager/compensation/payroll`, period detail, responsive; production API + DB match `null`/0 for test branch; `/health`. No production payroll `calculate/submit/approve/close` performed; no payroll formula changed. |
| Test evidence | PASS local; `PARTIAL` production | `test_compensation_api`, `test_compensation`, `test_payroll_flow_api`, `test_adjustment_flow_api`, frontend `compensation`, backend `Decimal` tests; full backend `280`. |
| Remaining issues | Production-populated payroll not independently checked; no formula invented | If production has no `APPROVED`/`CLOSED`, KPI `—`; current production test has `DRAFT`, no records. Real payroll lifecycle test on staging remains recommended. |

### 8. Bonuses

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Create `BONUS`, list filtered `adjustment_type=BONUS`, `DRAFT`, `submit`, `approve`, `reject`, `reverse`, `cancel` as implemented, effective date, reason, currency, branch, employee, payroll period, audit; approved/closed payroll handling. |
| UI | PASS | `/manager/bonuses`, `AdjustmentsPage` filtered `BONUS`, `AdjustmentForm` locked `BONUS`, title `Bonuslar`, `Yangi bonus`, `lockedAdjustmentType=BONUS`, empty/error/loading; no `DEDUCTION` mixing. |
| Backend | PASS | `AdjustmentListView`, `AdjustmentCreateSerializer`, `AdjustmentDetail`, `AdjustmentAction`, `create_adjustment`, `submit`, `approve`, `reject`, `reverse`, `cancel`; `AdjustmentType.BONUS`. |
| Database | PASS | `CompensationAdjustment`, `AdjustmentType`, `AdjustmentStatus`, `amount>0`, `reason`, `currency`, `approved_by`, `approved_at`, `reverses`, payroll period; filter query test. |
| Security | PASS | `visible_adjustments`, `assert_compensation_access`, branch + employee scope, approve separate, no IDOR/cross-branch, no amount tampering after approved, reversal rather than rewriting, audit. |
| Production | PASS render/read; no production mutation | `/manager/bonuses`, responsive; production read-only; no test `BONUS` created in production. |
| Test evidence | PASS | `test_adjustment_type_filter_separates_bonus_and_deduction`, `test_adjustment_flow_api`, `managerAdjustments`, full suites. |
| Remaining issues | NONE verified | `Bonus` means backend `BONUS`, not separate recruitment `CandidateStatus`. |

### 9. Penalties

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Backend `DEDUCTION` adjustments; create, list, approve/reject/reverse etc.; UI `/manager/penalties` filtered `DEDUCTION`, title `Jarimalar`, `Yangi jarima`, locked `DEDUCTION`. |
| UI | PASS | `AdjustmentsPage` per-page type; no unrelated `BONUS`; independent `Bonuslar` + `Jarimalar` + `Avanslar` routes. |
| Backend | PASS | `AdjustmentListView?adjustment_type=DEDUCTION`, `create_adjustment`, action endpoints; `AdjustmentType.DEDUCTION`. |
| Database | PASS | `CompensationAdjustment.adjustment_type=DEDUCTION`, `amount`, `reason`, status, reversal; no separate `PENALTY` enum; filter query test. |
| Security | PASS | Branch + employee + action scope; no IDOR/cross-branch; no privilege escalation; reversal for corrections; audit. |
| Production | PASS render/read; no production mutation | `/manager/penalties`, responsive; production read-only. |
| Test evidence | PASS | `managerAdjustments`, backend `test_adjustment_type_filter_separates_bonus_and_deduction`, `test_adjustment_flow_api`. |
| Remaining issues | Terminology | Backend calls `DEDUCTION`, UI calls it `Jarima`. There is no separate `PENALTY` type. |

### 10. Advances

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | **MISSING** | No advance create/list/edit/approve/repayment; no `Advance` model, migration, service, API, payroll deduction formula, period tracking, audit type, or report. |
| UI | `PARTIAL` honest boundary; no operational UI | `/manager/advances` exists and renders `Avanslar hozircha ulanmagan`; **no longer lists unrelated BONUS/DEDUCTION**; explicitly says separate advance settlement business rule is not confirmed; no invented formula. |
| Backend | **MISSING** | No `/api/v1/compensation/advances` or other advance endpoint; no `AdjustmentType.ADVANCE`; `AdjustmentType` only `BONUS`,`DEDUCTION`. |
| Database | **MISSING** | No advance table/column; `PayrollRecord` has aggregate `deduction_total`, not separate advance provenance. No schema change made. |
| Security | N/A for absent feature; boundary safe | No data exposed; no hidden implementation; no unrelated data on `/manager/advances`. |
| Production | `PARTIAL` honest empty render verified | `/manager/advances`, responsive, no runtime error; production only checks page, no advance API claim. |
| Test evidence | `managerAdjustments` verifies no unrelated adjustments on `/manager/advances`; full suites verify no regression. |
| Remaining issues | Requires explicit business specification before implementation | Amount, effective date, repayment schedule, payroll effect, caps, approval, reversal, currency, audit, payroll formula must be confirmed. **Do not invent formulas.** |

### 11. Recruitment

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | **PARTIAL** | `Candidate` create/list/detail/update (`PATCH`) + `status` transitions + `notes`, `phone`, `position`, `full_name`, `branch`, `created_by`, `created_at`, `id`; statuses `NEW`,`REVIEWING`,`INTERVIEW`,`APPROVED`,`REJECTED`,`HIRED`; `status`,`search`,`branch_id` filters; `audit`. |
| UI | `PARTIAL` | `ManagerRecruitmentPage`: create + list + per-candidate `Select` status + validation + loading/error/empty + toast; **not** full name split, edit of other fields, separate comments, attachments, interview scheduling, reports, recruitment export, delete/deactivate. |
| Backend | `PARTIAL` | `apps.recruitment`, `Candidate`, `CandidateStatus`, `CandidateSerializer`, `CandidateWriteSerializer`, `CandidateListView`, `CandidateDetailView`, `POST`, `GET`, `PATCH`; URLs `/api/v1/recruitment/candidates/`, `/api/v1/recruitment/candidates/{pk}/`. |
| Database | `PARTIAL`; production schema verified | `recruitment_candidate`, `recruitment.0001_initial`, `candidate_branch_status_idx`, status check; production `migrate` says applied/no migrations; production read-only list checked; local create/list/detail/PATCH test. |
| Security | PASS verified scope | OWNER all, MANAGER own branches only, `_visible`, `_assert_branch`, foreign `branch` `PATCH` check, foreign candidate `404`, disallowed `POST branch` `403`, invalid status `400`, no `User` creation, no OWNER/MANAGER escalation, `created_by` read-only, branch `PATCH` rechecked; audit `candidate.created`,`candidate.updated`. |
| Production | `PARTIAL` | `/manager/recruitment`, responsive, render/read; local CRUD verified; no production candidate mutation. |
| Test evidence | PASS verified scope | `backend/tests/api/test_recruitment_isolation.py`, `managerRecruitment.test.tsx`, `test_role_architecture`, `test_security`, full suites. |
| Remaining issues | Requirements must not be invented | No `DELETE`, no candidate→employee conversion (`HIRED` does not create `User`; convert only through protected `EmployeeOnboarding` + `issue_invitation` if business requires); no first/last split; no separate comment/attachment model; no interview scheduling; no recruitment report; no field-level status transition matrix; no explicit per-field status history beyond append-only audit events `candidate.updated` containing current `status`. |

### 12. Notification Center

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | `PARTIAL`: in-app `PASS`; Telegram `BLOCKED` | `list`, `unread`, `unread-count`, `markRead`, `markAllRead`, per-user preferences, `type_label`, `branch`, `created_at`, body; `unread` uses API `UnreadCount`, not first-page count; profile + Manager header bell → `/manager/notifications`. |
| UI | PASS in-app | `NotificationsPage`, `NotificationPreferencesCard`, `SettingsPage`, `ManagerHeader`, read + read-all + per-channel checkbox + empty/error/loading + responsive. `channels=IN_APP,PUSH,EMAIL,SMS`; actual delivery backend for Telegram uses `PUSH`. |
| Backend | PASS code; `BLOCKED` production delivery | `NotificationListView`, `UnreadCountView`, `MarkReadView`, `MarkAllReadView`, `PreferenceListView`, `PreferenceUpdateView`, `apps.notifications.delivery`, `services.create_notification`, `transaction.on_commit`, Celery `deliver_notification`, aiogram `Bot.send_message`. |
| Database | PASS schema + in-app; production delivery not verified | `Notification`, `NotificationPreference`, `read_at`, `status`, `retry_count`, `error_category`, `telegram_message_id`, `delivered_at`; migrations incl. `notifications.0003`; `notifications.0001`, applied production `migrate`. No secrets in DB reports. |
| Security | PASS | `recipient=request.user`; no IDOR; `MarkRead` + `MarkAllRead` user scope; no payload leakage; `payload` irrelevant; `PUSH` preference; no sensitive logs; safe error category; token from `TELEGRAM_BOT_TOKEN`; no arbitrary chat ID; recipient `telegram_id`; no hidden tracking. |
| Production | `PARTIAL`; real Telegram `BLOCKED` | In-app `/manager/notifications`, responsive, production read + buttons verified; `/health`. `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL` presence verified `true`; `TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot` (`@MarioPizzaWorktimeBot`); no token value printed. Real `Bot.get_me` passes `username_match=true`, `is_bot=true`. `@MarioPizzaWorktimeBot`, `Mario Pizza WorkTime` checked in source/checkpoint. `BOT_NOT_CONFIGURED` would occur if token were absent, but it is configured; real `send_message` not verified. |
| Test evidence | PASS code/mocked; `BLOCKED` real | `test_notification_delivery`, `test_celery_tasks`, `test_invitations`, frontend notifications/settings, full suites. Mocked aiogram `AsyncMock` test `test_delivery_success_marks_sent`; retry/idempotency tests; `send_shift_reminders_no_duplicates`, `send_pending_approval_notifications_no_duplicates`, `send_attendance_status_notifications`. |
| Remaining issues | Real third-party verification | Real Telegram `send_message`, real recipient `chat_id`, real Mini App, real `Celery` worker, `Celery Beat`, real `Telegram API` message response, actual `TelegramDeliveryResult`, safe real test notification, `Celery retry`, `max retries`, `failed task`, `duplicate concurrent` test remain `BLOCKED`. Real bot `get_me` passed; bot token + username + WebApp URL are configured. |

### 13. Analytics

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | `overview`, `workforce`, `attendance`, `productivity`, `tasks`, `compensation`, `branches`, `trends`, `employee`, branch-scoped period filters, `completion`, `on_time`, `overdue`, `eligible_definition`, `period_status`, `Decimal`, `NULL` vs `0`. |
| UI | PASS | `AnalyticsOverview`, `Workforce`, `Attendance`, `Productivity`, `Task`, `Compensation`, `BranchComparison`, `Employee`, `Reports`, `Recharts`, empty/error/loading; Manager navigation + legacy links corrected. |
| Backend | PASS | `apps.analytics.views`, `apps.analytics.services`, `apps.analytics.serializers`, `scoped_branch_ids`, `parse_period`, `get_manager_branch_ids`, permission `IsManagerOrAbove`. |
| Database | PASS | `Attendance`, `Task`, `Payroll`, `Branch`, `Employee`, `Productivity`; `DB-aggregated` no client authoritative formulas; production read-only match; no financial change. |
| Security | PASS | `scoped_branch_ids`, `_employee_scope`, `is_business_owner`, Manager `get_manager_branch_ids`, `branch_id` rechecked; EMPLOYEE excluded from aggregate compensation; no IDOR/cross-branch. |
| Production | PASS render/read | `/manager/analytics`, `/manager/analytics/*`, `/manager/reports`, `/manager/dashboard`, responsive; no runtime. |
| Test evidence | PASS | `backend/tests/api/test_analytics.py`, `managerDashboard`, `analytics`, production API+DB checks; full `280`. |
| Remaining issues | NONE verified | `overdue_tasks` scope correction documented; `Dashboard` period semantics documented; no claim of periods outside actual query. |

### 14. Reports

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | `Davomat`, `Kechikish`, `Ish vaqti`, `Smena qoplami`, `Unumdorlik`, `date_from`, `date_to`, `branch_id`, filters, `CSV eksport`, period select, report tabs, real aggregations; `ManagerReports`. |
| UI | PASS | `ReportsPage`, `DataTable`, `EmptyState`, `ErrorState`, `LoadingState`, `Recharts`, responsive; `CSV` header + rows + quoting `JSON.stringify`, no secrets. |
| Backend | PASS | `AttendanceReportView`, `LatenessReportView`, `WorkedTimeReportView`, `ShiftCoverage`, `ProductivityReport`, `_records`, `_allowed_branch_ids`, `_parse_filters`, `CompensationReportView`, `PayrollReport`. |
| Database | PASS | `Attendance`, `AttendanceEvent`, `Shift`, `Productivity`, `Payroll`, branch scope; local test DB + production read-only + DB match; CSV content from production test data. |
| Security | PASS | `_allowed_branch_ids`, `_records`, `_scoped`, `get_manager_branch_ids`, `branch_id` rechecked; no cross-branch; no IDOR; no sensitive logs. |
| Production | PASS render/read + CSV content | `/manager/reports`, responsive; production CSV generated `date,present,late,absent,pending,worked_minutes\n"2026-12-07",1,0,0,0,0`; `CSV eksport` click verified. Real OS-level downloaded file was not separately captured; content was captured from generated `Blob`. |
| Test evidence | PASS | `test_attendance_services`, `test_analytics`, `test_compensation_api`, `test_productivity_models`, frontend `features`, `managerDashboard`, production `CSV`. |
| Remaining issues | NONE verified | `CSV` download event instrumented; real client download saving not tested on real Telegram/device. |

### 15. Employee 360

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Profile, edit permitted fields, status, attendance, shifts, breaks, productivity, activity, overview, compensation links, invitation, safe permission flags; period filters; pagination; history preserved. |
| UI | PASS | `EmployeeDetailPage`, `EmployeeProfileHeader`, `EmployeeOverviewCards`, `EmployeeHistorySections`, `EmployeeAttendance`, `EmployeeShift`, `EmployeeBreaks`, `EmployeeProductivity`, `EmployeeActivity`, `EmployeeEditDialog`, `EmployeeStatusDialog`, panel-scoped back/profile/payroll links. |
| Backend | PASS | `EmployeeProfileView`, `EmployeeOverview`, `EmployeeAttendance`, `EmployeeShifts`, `EmployeeBreaks`, `EmployeeProductivity`, `EmployeeActivity`, `EmployeeUpdate360`, `EmployeeStatus`, `EmployeeInvitation`, `calculate_employee_overview`, `activity_timeline`. |
| Database | PASS | `User`, `EmployeeProfile`, `BranchMembership`, `Attendance`, `Shift`, `Break`, `Productivity`, `Audit`, `Payroll`, no history deletion; local test DB + production read-only. |
| Security | PASS | `get_employee_for_user`, `assert_employee_view`, `assert_employee_edit`, assigned branch; no IDOR/cross-branch; no role escalation; `EmployeeUpdate` excludes role/branch/Telegram/privileged fields; `EmployeeRoleView` OWNER only; safe sensitive data. |
| Production | PASS render/read + navigation | `/manager/employees/{id}`, return, responsive; real API data; no production update. |
| Test evidence | PASS | `test_employee_360`, `employee360`, `test_invitations`, `managerLayout`, `EmployeeTable`, full suites. |
| Remaining issues | NONE verified | No location history; no hidden tracking. |

### 16. Settings

| Field | Status | Evidence / remaining issues |
|---|---|---|
| Functional | PASS | Profile read-only identity + `role`, `branch`, `telegram`, `email`, `date_joined`, session info, `notification preferences`, `logout`; role/filial server controlled; correct profile/payroll targets for `OWNER`,`MANAGER`,`EMPLOYEE`. |
| UI | PASS | `SettingsPage`, `NotificationPreferencesCard`, `RoleBadge`, `Panel`, `panelForRole`, session logout, responsive; text corrected to phone + password + official Telegram `initData`, `sessionStorage`, no persistent web-only login. |
| Backend | PASS | `PreferenceListView`, `PreferenceUpdateView`, `set_preference`, `NotificationPreference`, `NotificationChannel`; JWT `logout`, refresh/access revocation; no arbitrary role/branch change. |
| Database | PASS | `NotificationPreference`, JWT `token_blacklist`, `User`, `BranchMembership`; `accounts` migrations; no production preference change. |
| Security | PASS | Authenticated user only; no IDOR; no arbitrary token; no `initDataUnsafe`; no secret in UI/report; logout blacklists refresh if configured; server authorization remains. |
| Production | PASS render/read + navigation | `/manager/settings`, `/manager/notifications`, `/manager/dashboard`, `/manager/employees/{id}`, `/manager/payroll`, `/manager/profile` not claimed for Manager; responsive. `Mening profilim`, `Mening maoshim`, `Bildirishnomalar`, `Chiqish`. |
| Test evidence | PASS | `settings`, `managerLayout`, `authorization`, `roleArchitecture`, `test_notification_delivery`, `test_notifications_models`, full suites; regression `role-panel links`. |
| Remaining issues | NONE verified | Browser QA used injected Manager JWT in ordinary browser for read-only checks; real Mini App login `BLOCKED`. |

---

## 3. Separate finding: Location

**Status: `MISSING`; no hidden tracking.**

- No employee location module, continuous tracking, location history, geolocation consent workflow for background tracking, or location report.
- Existing `CheckInPanel` + `CheckInView` / `CheckOutView` use GPS `latitude`, `longitude`, `gps_accuracy_meters`, `gps_verified`, `distance_meters`, geofence/policy checks only on explicit employee check-in/check-out; no consent-free hidden tracking.
- Requirement says: if no explicit business requirement for employee location monitoring, do not implement; no consent-free hidden tracking. No location feature was added.
- `Branch` geofence + attendance policy APIs exist; they are not live tracking. `Location` remains `MISSING`/`BLOCKED` for any unspecified continuous location monitoring.

---

## 4. Separate finding: Celery production verification

**Real Celery worker + Celery Beat + Telegram delivery test task: `BLOCKED`.**

- `apps.notifications.delivery`, `apps.notifications.tasks`, `apps.tasks.services.notifications`, `transaction.on_commit`, `deliver_notification`, `send_shift_reminders`, `send_pending_approval_notifications`, `send_attendance_status_notifications`, `CELERY`, `Celery`, `Redis`, `Django` code exists.
- Local `test_celery_tasks`, `test_notification_delivery`, task tests passed. `send_shift_reminders` no-duplicate test passes sequential repeat; `deliver_notification` test passes mocked `aiogram`. No real production safe task was created or sent.
- Production read-only check of `railway` `celery-worker` shows `RUNNING`, but `railway inspect ping` was **not** accepted as proof. `celery -A config inspect ping` failed `No module named 'packaging'`. Service logs show `Gunicorn`, not Celery worker startup, `startCommand=null`, and Docker production `CMD` is `gunicorn config.wsgi...`, not `celery -A config worker`.
- `celery-beat` service `RUNNING` does not prove scheduled tasks or worker consumption. `Celery Beat` schedule, real `worker`, real `retry`, `max_retries`, `failed task`, `duplicate` under concurrency, `TelegramAPIError`, `TelegramForbiddenError`, `TelegramNotFound`, `BOT_BLOCKED`, `CHAT_NOT_FOUND`, `NETWORK`, `TELEGRAM_API`, `NO_CHAT_ID`, `BOT_NOT_CONFIGURED`, `SENT`, `FAILED`, `retry_count`, `error_category`, real `telegram_message_id` remain unverified.
- `Celery worker` infrastructure misconfiguration is documented, not silently patched. Real bot hosting `telegram-bot` provisioning previously failed on Railway Free plan `BLOCKED`. No token/secret was printed.
- `send_pending_approval_notifications` not every notification uses Telegram; only code paths with `send_telegram=True` attempt it.

---

## 5. Production verification evidence

### Deployment and migration

- **Frontend:** `https://mario-pizza-worktime.vercel.app`, Vercel production `Mario Pizza WorkTime`, current production alias. `MarioPizzaWorkTime` bot button target documented in checkpoint; no real bot test.
- **Backend:** `https://backend-production-208b90b9.up.railway.app`, Railway project `3801a18e-8cc3-4357-a2b3-58b9b7f51c94`, service `6f5e5b63-b654-4dda-96ed-3645d3b145d6`, environment `840913f1-1ef2-4830-a7d0-3fce2a8cccbc`, production.
- **Source pushed:** `main`, no PR merge. `DESIGN.md` no diff. No secrets in commits/report. No production data deletion. No production business CRUD test.
- **Migration:** `python manage.py migrate --noinput` production `No migrations to apply`; `recruitment.0001_initial` already applied; `makemigrations --check --dry-run` `No changes detected`. No schema migration added in this phase. `recruitment` applied; no `Location` or `Advance` schema invented.
- **Health:** `GET /health/` `200` + `{"status":"ok","service":"mario-pizza-worktime"}`. `GET /health` returns `301`, `Location:/health/`. `GET /api/schema/` `200`; `GET /api/docs/` `200`; `GET /api/schema` + `/api/docs` `301`. `/api/schema` generated + `spectacular --validate` local `PASS`.
- **CORS:** `CORS` exact origins preserved; `Vercel` `https://mario-pizza-worktime.vercel.app`, `CORS_ALLOWED_ORIGINS`, `TELEGRAM_WEBAPP_URL`; no wildcard claim. Production browser API calls from Vercel verified. No CSP/HSTS/frame-ancestors production hardening claim.

### Manager real JWT + API + DB

- Real `MANAGER` test account `test_manager`, test phone `+998900000002`, test Manager seeded account; phone + password API `POST /api/v1/auth/password/login/` returns `200`, `role=MANAGER`, `branch_ids`, `access`, `refresh`. Password not printed in report. `must_change_password` test account already ready.
- `Manager` role + `BranchMembership(role=MANAGER,is_active=true)`; test branch `ccc44c38-431b-4a12-a6f0-cb68f897e632`, `TEST COMPANY — Markaziy`.
- **Production KPI vs PostgreSQL read-only, `today=2026-12-07`, test branch scope:**

```text
present=1          DB=1          API=1
late=0             DB=0          API=0
absent=0           DB=0          API=0
total_employees=3  DB=3          API=3
active_employees=3 DB=3          API=3
tasks=1            DB=1          API=1
completed=0        DB=0          API=0
overdue=0          DB=0          API=0
active_shifts=0    DB=0          API=0
Filiallar soni=1   DB=1          API=1
attendance_records=1
tasks_branch=1
employees_branch=3
payroll=null/0     DB=null/0     API=null/0   (no APPROVED/CLOSED payroll)
recent_activity=0  DB=0          API=0        (no branch-scoped AuditLog in test data)
```

- `Branch` `attendance_records`, `tasks`, `employees`, `attendance`, `payroll`, `payroll period`, `PayrollRecord`, `recruitment`, `Candidate`, `AuditLog`, `Notification`, `EmployeeInvitation`, `Shift`, `Task` read-only checks in verified scope. No test `Candidate` created in production. No `Attendance`, `Task`, `Shift`, `Payroll`, `Compensation`, `Candidate`, `Employee`, `Notification`, `Invitation`, `Branch`, `Role`, `Membership`, `User` production records created/updated/deleted. Login audit records may be appended by normal login; no business data changed.
- Production `DRAFT` payroll period `d2d64f97...`, period `2026-12-01..2026-12-07`, `records=0`; not triggered. `PayrollRecord` Decimal fields verified in schema + local tests; no production-populated amounts claimed.

### Manager routes, UI, permissions, responsive

**Rendered production Manager routes** (no `Unexpected Application Error`, no `/login` regression, MANAGER header shown): `dashboard`, `employees`, `employees/{id}`, `attendance`, `schedules`, `shifts`, `approvals`, `tasks`, `tasks/dashboard`, `tasks/{id}`, `payroll`, `compensation`, `compensation/payroll`, `compensation/payroll/{id}`, `bonuses`, `penalties`, `advances`, `recruitment`, `reports`, `settings`, `notifications`, `branches`, `productivity`, `analytics`.
**Required 12 `/manager/*` navigation routes:** `dashboard`, `employees`, `attendance`, `schedules`, `tasks`, `payroll`, `bonuses`, `penalties`, `advances`, `recruitment`, `reports`, `settings`.
**`MANAGER_NAVIGATION`:** 12 items. No roles/panels added. `/manager/notifications` exists and header opens it; `/manager/notifications` production verified.
**Legacy route checks corrected:** `EmployeeTable`, `EmployeeDetail`, `PayrollPage`, `TaskManagementPage`, `TaskDashboardPage`, `MyTasks`, `Settings` no longer route Manager through `/employees`,`/compensation`,`/tasks`,`/owner`,`/employee` incorrectly; shared pages use `panelForRole`.

**Interaction checks:** `Employee` name opens `/manager/employees/{id}`; `Ro‘yxatga qaytish` returns `/manager/employees`; `EmployeeDetail` production render; `TaskTable` opens `/manager/tasks/{id}`; `Payroll` `Batafsil` opens `/manager/compensation/payroll/{id}`; `Bildirishnomalar` opens `/manager/notifications`; `Mening profilim` `/manager/employees/{id}`; `Mening maoshim` `/manager/payroll`; `Chiqish`; `CSV eksport`; `Recruitment` create + status `Select` + list; `Bonus` + `Penalty` create form type locked; `Advances` honest empty; `Notifications` read controls + preferences rendered.

**Responsive production:** `1440`, `768`, `375`; `scrollWidth <= innerWidth+2`; `no overflow`; no runtime `Unexpected Application Error`; no console `level=error`. **39 checks** across 13 routes + **3** key route responsive checks earlier. **21** routes rendered. **1440 / 768 / 375** explicitly checked. `375px` uses height `812`, `768/1440` height `900`.

**Cross-panel RBAC:** Manager attempt `/owner/dashboard`, `/owner/audit-logs`, `/employee/dashboard`, `/owner/*`, `/employee/*` redirects `/manager/dashboard`. Manager can only `MANAGER` panel. Backend checks remain authoritative. `OWNER` + `EMPLOYEE` full frontend + backend regression passed; no intentional OWNER/EMPLOYEE changes except shared panel-safe links and notifications unread source; no test failures.

---

## 6. Security + branch isolation matrix

- **Authentication:** JWT access + refresh rotation, logout blacklist, `PasswordSetupAwareJWTAuthentication`, restricted `pwd_setup`, `must_change_password`, `Phone+Password`, official Telegram HMAC `initData`, no `initDataUnsafe`, no unknown `telegram_id` claiming. No `SMS OTP`, no `PhoneOTP`, no OWNER/MANAGER self-creation. `closed registration`.
- **Authorization:** `IsOwner`, `IsManagerOrAbove`, `is_business_owner`, `Role.MANAGER`, `Role.OWNER`, `Role.EMPLOYEE`, `PanelGuard`, `RolePanelGuard`, `canManage` UI only + backend authority. No role sent by frontend is trusted. `role`, `branch_id`, `employee_id`, `employee`, `branch`, `created_by`, `approved_by`, `is_active`, `is_superuser`, `telegram_id`, `permissions`, `mass assignment` cannot escalate.
- **Branch scope:** `get_manager_branch_ids`, `get_active_branch_ids`, `get_assigned_branch_ids`, `_scoped_shifts`, `_visible`, `_allowed_branch_ids`, `visible_employees`, `visible_periods`, `visible_payroll_records`, `visible_adjustments`, `visible_salaries`, `_employee_scope`, `scoped_branch_ids`, `assert_branch_manage`, `assert_task_manage`, `assert_employee_edit`, `assert_compensation_access`, `assert_branch`, `_assert_branch`. OWNER all; MANAGER assigned only; EMPLOYEE self only. `branch_id` from request always rechecked server-side. No activeBranch trusted.
- **Object scope:** `get_employee_for_user`, `_employee_or_404`, `_visible(...).filter(pk)`, `CandidateDetailView.get_object`, `TaskDetail`, `AttendanceEvent`, `Notification`, `PayrollPeriod`, `PayrollRecord`, `Salary`, `Adjustment`, `Shift`, `EmployeeInvitation`, `recipient=request.user`, `created_by`. Foreign/unknown ids `403` where required or `404` no leakage; disallowed branch `403`.
- **Negative tests:** IDOR, BOLA, cross-branch read/write, foreign `branch`, `employee`, `payroll`, `task`, `attendance`, `notification`, `candidate`, `shift`, `invitation`, role escalation to `OWNER`/`MANAGER`, creation `OWNER`/`MANAGER`, arbitrary `role`, mass assignment, `branch_id` override, inactive account, `Candidate` `ADVANCE`, invalid status. `test_security`, `test_role_architecture`, `test_recruitment_isolation`, `test_invitations`, `test_compensation_api`, `test_tasks_api`, `test_employee_360`, `test_owner_panel`, `test_notification_delivery`, `managerAdjustments`, `managerRecruitment`, `managerLayout`.
- **Audit:** append-only `AuditLog`, `record_audit_event`, `Candidate`, `Employee`, `Payroll`, `Adjustment`, `Attendance`, `Task`, `Scheduling`, `Invitation`, `Role`, `Status`, `Branch`, `Notification` as implemented; no audit log editing/deletion; `ManagerAuditLogSerializer` strips `payload`; OWNER full payload; `Candidate` status history limited to `candidate.created`,`candidate.updated`, not a separate full history table.
- **Sensitive data:** no `TELEGRAM_BOT_TOKEN`, `JWT`, `access`, `refresh`, `password`, `temporary_password`, `initData`, `hash`, `secret`, `key`, `CSRF`, `cookie`, `session`, raw `Telegram` payload printed in report; no secrets in source changes; `.env` ignored. Audit `payload` not exposed to Manager. Notifications don't log raw sensitive payload. Production checks didn't print token.

---

## 7. Automated regression + static checks + production checks

### Backend

```text
pytest                                  PASS  280 passed
manage.py check                         PASS  0 issues
makemigrations --check --dry-run        PASS  No changes detected
ruff check .                            PASS
ruff format --check .                   PASS  210 files already formatted
manage.py spectacular --validate        PASS  (pre-existing warnings only; no validation errors)
migrate --noinput (production)          PASS  No migrations to apply
```

**Tests added/expanded:** `test_scheduling_active_shifts.py`, `test_analytics::test_overdue_tasks_are_not_limited_to_created_at_period`, `test_compensation_api::test_adjustment_type_filter_separates_bonus_and_deduction`, `test_owner_panel::test_manager_audit_*`, `test_recruitment_isolation` create/list/detail/PATCH/invalid/foreign + existing branch isolation. No test weakened, no check deleted, no database test data removed. One obsolete test `test_audit_log_owner_only` was renamed/expanded to `test_audit_log_scoped_access` because MANAGER safe branch-scoped read was intentionally added; no assertion silently removed without replacement.

**OpenAPI warnings:** pre-existing `PasswordSetupAwareJWTAuthentication` extension, unresolved type hints, `Route`/schema warnings; `spectacular --validate` exits `PASS`. No hidden `OpenAPI` errors. `OpenAPI(0)` means validation error count 0, not zero warnings.

### Frontend

```text
tsc --noEmit                            PASS
eslint .                                PASS
prettier --check                        PASS
npm test                                PASS  75 passed
npm run build / vite build              PASS  (pre-existing Zod/Rollup comments + session chunk warnings only)
npm audit                               PASS  0 vulnerabilities
```

**Tests added:** `managerDashboard.test.tsx`, `managerRecruitment.test.tsx`, `managerAdjustments.test.tsx`, `managerLayout` notification + pagination regressions, `Settings` panel-safe links. Existing test `test_audit_log...` backend only. No test removed.
**Build command:** `npm run build`, `vite`, `tsc`.
**Full verification:** `npm run typecheck`, `npm run lint`, `npm run format`, `npm run format:check`, `npm test`, `npm run build`; backend `check`, `makemigrations`, `migrate`, `ruff`, `ruff format`, `pytest`, `spectacular`.

### Regression scope

- OWNER panel full tests + Manager cross-panel + shared `Adjustments`, `Settings`, `Employee`, `Task`, `Payroll`, `Reports`, `Notifications`, `Recruitment`; no role count expansion; no UI panel removal.
- EMPLOYEE panel full tests + `MyTasks`, `MyCompensation`, `EmployeeLayout`, `EmployeeDashboard`, `Settings`, `Notifications`, `RolePanelGuard`; no EMPLOYEE role weakening; no `Location` addition.
- Payroll `Decimal` unchanged; attendance calculations unchanged; task formulas unchanged; scheduling formulas unchanged; notification formulas unchanged; migration untouched except verifying `recruitment.0001` already applied; no invented recruitment/advance/location business rules.
- `mini-app/DESIGN.md` **not modified**; `git diff --exit-code mini-app/DESIGN.md` no diff. No color/layout/spacing/typography redesign. Current checkpoint records current `DESIGN.md` SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`; requested original `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764`; **no verified original backup/source-of-truth**; not restored or reconstructed. `DESIGN.md` original mismatch is pre-existing `BLOCKED`, not claimed `PASS` against `709b...`.
- Git `status` checked; only intended source/test/report files changed; no `.env`, secrets, caches, `dist`, production dumps, test data. No production backup/restore attempted. No `DROP`, `reset`, data deletion, `git reset`, `git checkout` data restore, `migrate reset`, `flush`, `delete`, production `seed`, `cleanup` of production data.

---

## 8. Changes made in this final verification phase

1. **Dashboard `ManagerDashboard`:** all required KPIs; `today`; total/active employees; `present`/`late`/`absent`; `pending`; `tasks`/`completed`/`overdue`; `payroll` `gross`/`net`/`bonus`/`deduction`/`employees`; `active_shifts`; `branchStats`; `recent_activity`; empty/loading/error; responsive.
2. **Backend `ShiftListView`:** `active=true`, `SCHEDULED`, `start__lte=now`, `end__gt=now`, branch-scoped `count`; tests.
3. **Backend `analytics.tasks`:** `overdue` no longer restricted by `created_at`; test.
4. **Backend audit:** Manager safe branch-scoped read; `payload={}` for Manager; OWNER full; `branch_id`; test; `recent_activity`.
5. **Recruitment:** no rewrite; verify + test `Candidate` `POST`/`GET`/`PATCH` + status + invalid + foreign + branch; add status `Select`; create validation; `onError`; reset. No advance/location/conversion invention.
6. **Adjustments:** `/manager/bonuses` filtered `BONUS`; `/manager/penalties` filtered `DEDUCTION`; `AdjustmentForm` locked type; `/manager/advances` honest `MISSING`; no unrelated data. `Advances` remains missing, not faked.
7. **Panel-safe navigation:** `EmployeeTable`, `EmployeeDetail`, `Payroll`, `Task`, `MyTasks`, `Settings` use correct `panelForRole` targets; Manager `/manager/*`, OWNER `/owner/*`, EMPLOYEE `/employee/*`.
8. **ManagerHeader:** notifications target `/manager/notifications`.
9. **Notifications:** `unread` uses `/notifications/unread-count`; no false first-page count.
10. **Employee onboarding types:** `employeeApi.create` complete payload + `temporary_password`, no runtime escalation; `useInviteEmployee` `onError`; type correction.
11. **Settings:** actual phone+password + Telegram `initData` session text; correct profile/payroll targets.

---

## 9. Remaining issues and `BLOCKED` / `MISSING`

### `MISSING`

1. **Advances:** no model/API/UI operations; `/manager/advances` honest empty. Business formula + schema + payroll integration + approval + repayment + audit must be specified. No invented advance.
2. **Location:** no location monitoring module; no hidden tracking. Only explicit check-in/check-out GPS. No consent-free location. Requirement for continuous location monitoring not confirmed.
3. **Recruitment extras:** separate comments/attachments, interview scheduling, recruitment reports, employee conversion, deletion/deactivation, explicit transition matrix, separate status history, first/last name splitting not implemented unless existing requirement proves needed. `HIRED` doesn't create `User`; protected onboarding remains separate.
4. **Other unimplemented recruitment requirements in earlier checkpoint** are not claimed: no recruitment `Candidate` attachment storage, no `Vacancy`, no interview `Meeting`, no `CandidateComment`, no report export.

### `PARTIAL`

1. **Recruitment** `PARTIAL`, not `PASS`, for complete recruitment lifecycle; verified scope `Candidate` CRUD + status + isolation + audit only.
2. **Notifications** in-app `PASS`, real Telegram `BLOCKED`; not every event uses Telegram; `PENDING_APPROVAL` currently in-app only.
3. **Payroll** code `PASS`, production `PARTIAL`; no approved/closed production records; no production payroll lifecycle test.
4. **Dashboard** complete for explicitly verified KPIs; no claim `ALL` other OWNER-only analytics for Manager beyond scoped routes; payroll semantics documented.
5. **EmployeeOnboarding** code/local `PASS`, real Telegram `BLOCKED`.
6. **DESIGN.md** current work unchanged; original `709b...` not verified/restored; current checkpoint hash `865a...`; no reconstruction from memory.

### `BLOCKED`

1. Real Telegram Desktop / Android / iOS Mini App login, invitation, notification; real Telegram `initData`, real `chat_id`, real bot `send_message`.
2. Production bot token `TELEGRAM_BOT_TOKEN`, `@MarioPizzaWorktimeBot`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL`, real bot `Mario Pizza WorkTime`, `@MarioPizzaWorktimeBot`, `telegram-bot`, `aiogram` bot service hosting. No secrets printed. `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBAPP_URL` presence `true`; `TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot`; real `Bot.get_me` `PASS`. `telegram-bot` service `MISSING`; `webhook_url_set=false`; `BOT_NOT_CONFIGURED` possible only if token is removed; no claimed `SENT`.
3. **Celery worker + Celery Beat + real safe test task**, `celery inspect ping`, worker start command + `packaging`, `Celery` + `aiogram` + `Telegram`, `Celery` retries/failed tasks/duplicate concurrency; production Celery worker finding documented. No claim `Celery` `PASS`.
4. **PostgreSQL production backup + retention + restore into separate test DB + recovery verification + recovery docs**; no restore, no backup claim. No production data deletion.
5. Real `X_FRAME_OPTIONS`, `CSP frame-ancestors`, `HSTS`, secure `session`, `cookie`, real `XSS`, `CSRF`, `CORS`, `Telegram WebView`, `CSP`, `XSS`, `production` hardening verification not fully completed; no claim.
6. Original `DESIGN.md` backup / original `709b...` source-of-truth not verified; current work did not modify it.
7. Real `EMPLOYEE` + `OWNER` production login with real Telegram + real phone+password Manager production CRUD; read-only production + full regression only; no real mutating production test on production business data.
8. `Location`, `Advance`, `Recruitment extras`, `Telegram attachment` etc. not `BLOCKED` due temporary code; `MISSING` vs `BLOCKED` as listed. No fabricated `PASS`.
9. `Celery` `send_pending_approval_notifications` real production schedule not verified; `Celery Beat` not verified.

### Final verdict

**`PARTIAL`.** Manager panel’s verified modules are functional with backend authorization + branch isolation, real APIs, database checks, UI, responsive, tests, production read-only verification, and scoped gap fixes. The panel is **not** marked `PRODUCTION READY`, because `Advance` and recruitment extras are `MISSING`, recruitment is `PARTIAL`, and real Telegram, Celery worker/beat, backup/restore, original DESIGN backup, and real-device/production-mutation verification remain `BLOCKED`. No unverified `PASS` claims are made.
