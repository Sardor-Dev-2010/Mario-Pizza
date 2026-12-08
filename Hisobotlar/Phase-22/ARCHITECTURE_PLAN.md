# PHASE 22 — Architecture Plan (Department / DayOff / Advance)

Status: approved working plan written after the full pre-implementation audit.
Nothing in this file invents business rules silently: every ambiguous point is
recorded under "Recorded ambiguities" with the chosen safe default.

## 1. Audit findings that shaped the design

- No `Department`, `DayOff` or `Advance` model/serializer/view/URL exists anywhere
  in `backend/` or `mini-app/` — all three modules are greenfield.
- `EmployeeDirectorySerializer.get_department()` hard-returns `None`
  ("No department column exists; never infer it"). A real relation is added now.
- `/manager/advances` currently renders `AdjustmentsPage` with an explicit
  "not implemented" branch; it is replaced by the real Advance page.
- Reusable building blocks (no duplicates created):
  - RBAC: `common/permissions/permissions.py` (`IsOwner`, `IsManagerOrAbove`),
    `common/permissions/roles.py`, `branches/selectors.get_manager_branch_ids`.
  - Scoping pattern: recruitment `_visible()` / `_assert_branch()`.
  - Audit: `audit/services.record_audit_event` on every critical transition.
  - Pagination: `common/api.paginated_response` + `StandardPagination`.
  - Analytics scoping: `analytics/services.scoped_branch_ids` (reused verbatim).
  - Payroll: `compensation/services/payroll.py` sums `CompensationAdjustment`
    rows with `status=APPROVED`, `effective_date` inside the period and matching
    currency. **No payroll formula is changed in this phase.**
  - App skeleton: `apps/recruitment/` (models/api_views/urls/apps/migrations).

## 2. Backend modules

### 2.1 `apps/departments`

Model `Department(BaseModel)`:
- `name` (120), `description` (blank), `branch` FK `branches.Branch`
  (`null=True` = company-wide department, `PROTECT`), `is_active` (default True).
- Constraints:
  - `UniqueConstraint(branch, name) WHERE is_active AND branch IS NOT NULL`
    — active name unique per branch.
  - `UniqueConstraint(name) WHERE is_active AND branch IS NULL`
    — active global names unique too.
  - index `(branch, is_active)`.
- Soft delete only: `DELETE /{id}/` sets `is_active=false`. No hard delete API.

Employee integration (additive, nullable — no backfill, no auto-assignment):
- `EmployeeProfile.department` FK → `Department`, `null=True`,
  `on_delete=SET_NULL`. Migration adds a nullable column only.
- `PATCH /api/v1/employees/{id}/update/` gains optional `department_id`
  (UUID or `null`); validated: department must be active, and when the
  department is branch-bound the employee must have an active membership in
  that branch. Assignment is audited.
- `EmployeeDirectorySerializer` now returns real `department` (name) plus new
  `department_id`, `department_name`, `branch_id`, `branch_name`.
- `MeView` profile (`UserProfileSerializer`) gains `department_id`,
  `department_name`, `branch_id`, `branch_name` (self view only).

API ` /api/v1/departments/ `:
- `GET` list — `search`, `branch_id`, `is_active`, `ordering` (whitelist),
  pagination.
- `POST` create; `GET/PATCH/DELETE /{id}/`.
- RBAC: permission `IsAuthenticated + IsManagerOrAbove` (EMPLOYEE → 403).
  - OWNER: global (any branch, including `branch_id=null`).
  - MANAGER read: own branches + global (`branch IS NULL`) departments.
  - MANAGER write: `branch_id` required and must be in own branches;
    cannot create/modify global departments.

### 2.2 `apps/dayoffs`

Model `DayOff(BaseModel)`:
- `employee` (User, PROTECT), `branch` (PROTECT), `department` (nullable
  snapshot, SET_NULL), `start_date`, `end_date`, `day_off_type`
  (`REGULAR | PAID_LEAVE | UNPAID_LEAVE | SICK_LEAVE`), `status`
  (`PENDING | APPROVED | REJECTED | CANCELLED`, default PENDING), `reason`,
  `created_by`, `reviewed_by`, `reviewed_at`.
- Check constraints: `end_date >= start_date`, status/type enums, index
  `(employee, start_date)`, `(branch, status)`.

Workflow rules (backend is the authority):
- Create: any authenticated user for **self**; MANAGER/OWNER also for employees
  of scoped branches. Employee must have an active membership in `branch`.
  Overlapping request (same employee, status PENDING/APPROVED, date ranges
  intersect) → 409.
- PATCH only while `PENDING` (creator, branch manager, or OWNER).
- `approve` / `reject`: `PENDING` only; actor must be OWNER or manager of the
  branch; **an actor cannot review their own leave request** (employee==actor
  blocked). Sets `reviewed_by/at`, audited.
- `cancel`: `PENDING` or `APPROVED`; allowed for creator, the employee
  themself, branch manager, or OWNER. `REJECTED/CANCELLED` are terminal.
- **Shift-conflict rule (recorded decision):** approving is blocked while the
  employee has an overlapping `SCHEDULED` shift — the manager must fix the
  schedule first. DayOff never mutates shifts or attendance itself.
- Reverse guard: creating/updating a shift is blocked when it overlaps an
  employee's `APPROVED` day-off (`scheduling/services` gets one guard call).
- Attendance: **zero writes**. Attendance/coverage/payroll calculations are
  untouched; conflicts are prevented at the source, so an approved day-off can
  never coexist with a scheduled shift or produce phantom absences.
- No blanket Saturday/Sunday defaulting; dates always come from the request.

API `/api/v1/day-offs/`: `GET/POST`, `GET/PATCH /{id}/`,
`POST /{id}/approve|reject|cancel/` with filters `employee_id`, `branch_id`,
`department_id`, `status`, `day_off_type`, `date_from`, `date_to` (range =
overlap semantics), `search`, `ordering`, pagination. EMPLOYEE scope is forced
to `self` server-side (filters cannot widen it).

### 2.3 `apps/advances`

Model `Advance(BaseModel)`:
- `employee`, `branch` (PROTECT), `department` (nullable snapshot, SET_NULL),
  `amount` Decimal(14,2) `> 0`, `currency` (non-empty), `advance_date`,
  `description`, `status` (`PENDING | APPROVED | REJECTED | PAID | CANCELLED`),
  `created_by`, `approved_by`, `approved_at`, `payroll_period`
  (FK `compensation.PayrollPeriod`, SET_NULL), `payroll_adjustment`
  (FK `compensation.CompensationAdjustment`, SET_NULL, **unique**), `paid_at`.
- Check constraints: `amount > 0`, `currency != ""`, status enum.

Workflow:
- `POST` create → PENDING: MANAGER (own-branch employee only) or OWNER.
  EMPLOYEE cannot create (history-only). Currency = branch compensation policy
  currency when a policy exists (mirrors adjustments `_currency` rule).
- `PATCH` only while `PENDING` (creator/branch manager/OWNER).
- `approve`/`reject`: `PENDING` only; manager-of-branch or OWNER; **cannot
  approve own request** (`employee == actor` blocked).
- `cancel`: `PENDING`/`APPROVED` only; `PAID` is terminal.
- `mark-paid`: `APPROVED → PAID`, `select_for_update`, one transaction.
  - Optional `payroll_period_id`: must belong to the same branch, not `CLOSED`,
    and contain `advance_date`; currency must match the period.
  - When linked: create **one** `CompensationAdjustment`
    (`DEDUCTION`, `APPROVED`, `effective_date=advance_date`,
    `payroll_period=…`, `reason="Avans …"`) and store it in
    `advance.payroll_adjustment` (unique) — the existing payroll engine then
    deducts it exactly once on every recalculation. No formula changes.
  - Idempotency: status guard + `select_for_update` + unique adjustment FK.
  - Paid without period = paid outside payroll (cash); payroll untouched.
- Audit event on every transition.

API `/api/v1/advances/`: `GET/POST`, `GET/PATCH /{id}/`,
`POST /{id}/approve|reject|mark-paid/` with filters `employee_id`,
`branch_id`, `department_id`, `status`, `date_from`, `date_to`,
`payroll_period`, `search`, `ordering`, pagination. EMPLOYEE → own history
only (server-forced).

### 2.4 Analytics (no duplicate endpoints)

Three new read-only endpoints reusing `scoped_branch_ids`:
- `GET /api/v1/analytics/departments/` — per-department employee counts,
  attendance records, worked minutes, task totals/completions (only where data
  exists), branch comparison rows, `unassigned_employees`.
- `GET /api/v1/analytics/day-offs/` — totals by status/type, days, branch and
  department distribution, date trend (by `start_date`), pending review count.
  Range filter = overlap semantics.
- `GET /api/v1/analytics/advances/` — totals by status (count + amount),
  branch/department/employee distribution, date trend (by `advance_date`),
  payroll relation: `linked_*` (has `payroll_adjustment`) vs `external_*`
  (never shown as a payroll deduction), per-period sums.
- Permission: manager-or-above (EMPLOYEE → 403). Amounts serialized as
  strings (Decimal safety).

Frontend: three pages `/owner|manager/analytics/{departments,day-offs,advances}`
reusing `AnalyticsKpiCard`, `StatusChart`, `TrendChart`,
`BranchPerformanceChart`, `AttendanceDonutChart`, `ChartTooltip`,
`ChartLegend`, `AnalyticsFilters`.

## 3. Frontend

- Routes added to `ownerRoutes` / `managerRoutes` / `employeeRoutes`:
  - owner+manager: `departments`, `day-offs`, `advances`,
    `analytics/departments`, `analytics/day-offs`, `analytics/advances`
  - employee: `day-offs`, `advances` (own scope; department shown on dashboard)
- Nav: `navigation/owner.ts`, `navigation/manager.ts` gain
  Bo'limlar / Dam olish / Avanslar; `app/navigation.ts` gains the same for
  EMPLOYEE (panelPath prefixes). Mobile tab list unchanged.
- Pages (BranchesPage pattern: DataTable + Dialog + react-query + toast):
  - `features/departments/pages/DepartmentsPage.tsx` (owner+manager)
  - `features/dayoffs/pages/DayOffsPage.tsx` with `mode="manage"|"self"`
  - `features/advances/pages/AdvancesPage.tsx` with `mode="manage"|"self"`
  - analytics pages under `features/analytics/pages/`
- Every page: loading / error / empty states, debounced search, filters,
  pagination, form validation, confirmation dialogs for destructive/status
  actions, toasts, responsive (1440/768/375).
- API layer: `services/api/{departments,dayoffs,advances}.ts`, paths only in
  `services/api/endpoints.ts`. Types in `types/api.ts`.
- `/manager/advances` placeholder branch removed → real Advance page.

## 4. Recorded ambiguities → safe defaults

1. **Day-off type semantics** — only existence of REGULAR/PAID/UNPAID/SICK is
   required; no payroll/attendance effect is derived from the type (unconfirmed
   business policy). Stated openly in reports.
2. **Department branch nullable** — `branch_id=null` means company-wide;
   managers may read but not write global departments.
3. **Department assignment** — via employee update endpoint with validation;
   never auto-assigned in migrations or seeds.
4. **Shift-conflict** — approval blocked while a scheduled shift overlaps;
   shift creation blocked by approved day-off. No silent schedule rewriting.
5. **Advance ↔ payroll** — deduction enters payroll only when the paid advance
   is linked to an open payroll period; created as an APPROVED adjustment so
   existing formulas stay untouched. Parity note: like manual deductions, a
   deduction larger than gross will make payroll calculation fail loudly
   (`ConflictError`) — no silent change to that existing behaviour.
6. **Review separation** — nobody approves their own leave/advance request.
7. **Notifications** — not added (not required by the phase brief); existing
   notification types are untouched.

## 5. Test & quality gates

- Backend: model/serializer/API/RBAC/IDOR/status-transition/payroll-integration/
  analytics/edge tests per module + full regression (baseline 281 passed).
- Frontend: component/form/role/filter tests per module + full regression
  (baseline 77 passed / 17 files), tsc, eslint, prettier, vite build, npm audit.
- `manage.py check`, `makemigrations --check`, `migrate --plan`,
  `ruff check`, `ruff format --check`, `spectacular --validate`.
