# OWNER Panel Restructure Proposal

**Status:** proposal only. No route, component, navigation, endpoint or model was changed in this audit phase.
**Principle:** preserve every current capability; assign one canonical owner page per business function; reduce navigation from 19 flat items to 7 labeled groups; keep old URLs as redirects where users may have bookmarks.

## Recommended information architecture

| Group | Purpose | Canonical pages | Merge / redirect | Keep separate |
|---|---|---|---|---|
| **A. Overview** | Current state + immediate actions | `/owner/dashboard` (current state, branch filter, today, pending approvals, quick actions) | Move historical KPI charts to Analytics; share KPI components, not whole page | Dashboard stays distinct from Analytics |
| **B. Organization** | Who and where | `/owner/branches`, `/owner/employees`, `/owner/managers`, `/owner/departments` | `managers` becomes a real filtered manager view or a named filter on employees | Branches and Departments stay separate |
| **C. Workforce** | Time and availability | `/owner/team-attendance` (new team view), `/owner/schedules`, `/owner/day-offs`, `/owner/recruitment` | Current `/owner/attendance` self check-in moves to personal area; `/owner/shifts` and `/owner/schedules` merge or clearly split; `/owner/face` moves to System | Day-offs and Recruitment stay separate |
| **D. Finance** | Money lifecycle | `/owner/compensation` (policy), `/owner/payroll`, `/owner/compensation/salaries`, `/owner/adjustments` (typed tabs), `/owner/advances` | Bonuses/Penalties → filtered adjustment tabs; `/owner/compensation/payroll` → redirect to `/owner/payroll`; payroll detail under `/owner/payroll/{id}` | Payroll, Salaries, Advances stay separate because each has a distinct lifecycle |
| **E. Operations** | Work execution and operational reports | `/owner/tasks`, `/owner/tasks/dashboard`, `/owner/reports` | Keep task detail under `/owner/tasks/{id}` | Reports stay separate from Analytics |
| **F. Analytics** | Filtered historical analysis | `/owner/analytics` + 9 subpages, exposed in nav | Bring all existing analytics pages into the sidebar; do not delete any | Analytics ≠ Reports: analytics explains trends; reports export row-level operational data |
| **G. System** | Trust, notifications, preferences | `/owner/notifications`, `/owner/audit-logs`, `/owner/face`, `/owner/settings` | Face moves from a floating top item into System | Audit and Face stay separate |

**Result:** 7 groups, 19+ existing capabilities preserved, 10 previously hidden analytics pages become reachable, and duplicate route aliases become redirects.

## Canonical URL decisions

| Current URL(s) | Canonical URL | Action |
|---|---|---|
| `/owner`, `/owner/dashboard` | `/owner/dashboard` | `/owner` redirects. |
| `/owner/payroll`, `/owner/compensation/payroll` | `/owner/payroll` | Legacy path redirects. |
| `/owner/compensation/payroll/:periodId` | `/owner/payroll/:periodId` | Redirect + keep old path as alias for one release. |
| `/owner/bonuses`, `/owner/penalties`, `/owner/compensation/adjustments` | `/owner/adjustments?type=BONUS|DEDUCTION|ALL` | Tabs/filters on one page. |
| `/owner/shifts`, `/owner/schedules` | `/owner/schedules` with two tabs: shifts/templates/monthly | Keep old URLs as filter tabs. |
| `/owner/employees`, `/owner/managers` | `/owner/employees?role=ALL|MANAGER` | Manager link preselects role. |
| `/owner/attendance` (self page) | Personal attendance route outside OWNER nav; new `/owner/team-attendance` | Do not delete self check-in; stop exposing it as OWNER’s team attendance. |
| `/owner/face` | `/owner/face` under System | Keep as biometric consent/enrollment, rename label “Biometrik”. |

## Implementation plan (to be approved before coding)

### Phase 1 — navigation shell (lowest risk)

**Files:** `mini-app/src/app/navigation/owner.ts`, `mini-app/src/app/layouts/OwnerSidebar.tsx`, `mini-app/src/app/layouts/OwnerLayout.tsx`, `mini-app/src/app/layouts/OwnerHeader.tsx`, tests in `mini-app/src/test/`.

1. Replace flat `OWNER_NAVIGATION` with `OWNER_NAVIGATION_GROUPS` containing the seven groups above; keep every current destination.
2. Render grouped sidebar sections with semantic `<nav>`, `<ul>`, `<li>` and stable `data-testid`s.
3. Add an accessible mobile drawer; keep bottom bar limited to Overview, Organization, Workforce, Finance, Analytics, with a “Ko‘proq” entry for System.
4. Fix global search: `EmployeesPage` reads `useSearchParams()` and populates the existing search field.
5. Generate breadcrumbs from group metadata, not `startsWith`.
6. Tests: assert 7 groups, 19+ destinations, all links resolve, mobile drawer contains all destinations, global search query is applied, breadcrumbs for nested finance routes.

### Phase 2 — route canonicalization and deduplication

**Files:** `mini-app/src/app/router/index.tsx`, affected page components and tests.

1. Convert `/owner` to redirect; keep `/owner/dashboard` canonical.
2. Convert `/owner/compensation/payroll` to redirect; keep `/owner/payroll`.
3. Add `/owner/adjustments?type=...` and redirect old bonus/penalty/adjustment routes with query params.
4. Merge shifts/schedules into tabbed `/owner/schedules`; preserve old paths as redirects with `tab=`.
5. Add real manager filter on `/owner/employees?role=MANAGER`; redirect `/owner/managers`.
6. Add `/owner/team-attendance` backed by real scoped attendance endpoints; move self check-in component out of OWNER nav.
7. Tests: route table snapshot, no dead aliases, each canonical page mounts once, role filter applied.

### Phase 3 — finance and data correctness gates

**Files:** `backend/apps/compensation/services/payroll.py`, `backend/apps/advances/api_views.py`, `backend/apps/compensation/phase23_views.py`, `backend/apps/attendance/reports.py`, matching tests.

1. Fix `force=True` payroll recalculation with `update_or_create` in a transaction; add regression test.
2. Block advance `mark-paid` into non-DRAFT payroll periods or force recomputation.
3. Route `/bonuses|penalties/` POST through `AdjustmentCreateSerializer`.
4. Validate report dates with domain errors and cap ranges.
5. Add branch filter to shift-coverage check-ins.
6. Tests for all five fixes; do not delete or weaken existing tests.

### Phase 4 — pagination and state consistency

**Files:** `OwnerAuditLogsPage.tsx`, `OwnerRecruitmentPage.tsx`, `AdjustmentsPage.tsx`, `PayrollPage.tsx`, `PayrollDetailPage.tsx`, `NotificationsPage.tsx`, `ReportsPage.tsx`.

1. Use the backend `{count,next,previous,results}` envelope with a shared paginated table component.
2. Sync filters, tabs, pagination and date ranges into query params.
3. Keep loading/error/empty states and `aria-live` for async updates.
4. Tests: page 2 navigation, filter+page persistence in URL, empty/error states.

### Phase 5 — permissions and sensitive data

**Files:** `backend/apps/attendance/reports.py`, `backend/apps/analytics/views.py`, `backend/apps/accounts/api_views.py`, `backend/apps/accounts/selectors.py`, serializers.

1. Gate report/analytics aggregate views to manager+ or self-scope EMPLOYEE.
2. Add active membership filters to manager-visible employees.
3. Manager-safe event serializer without raw GPS coordinates.
4. Add regression tests for OWNER global, MANAGER branch, EMPLOYEE self.

### Phase 6 — design-system alignment

**Files:** shared UI components and page layouts.

1. Commit baseline screenshots at 1440/768/375 before visual changes.
2. Use one shared KPI card, table, filter bar, and pagination pattern.
3. Preserve DESIGN.md tokens; do not enable optional semantic colors without approval.
4. Run axe-core and keyboard walkthrough on all seven groups.

## Acceptance criteria

- Every current OWNER capability remains reachable.
- Seven labeled navigation groups appear in sidebar and mobile drawer.
- All 10 analytics pages have navigation entries.
- Duplicate canonical routes are reduced to redirects; no function is deleted.
- Global search applies its query.
- All growing list pages paginate from backend envelopes.
- CRITICAL/HIGH backend correctness and security issues from this audit have failing-then-passing regression tests.
- Backend and frontend suites remain green; no test deleted or weakened.
- `mini-app/DESIGN.md` SHA remains `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.

## Recommended execution method

Native execution in a single session is appropriate for Phase 1–2 because the tasks share route/navigation interfaces and must stay consistent. Phase 3–5 should use fresh review per backend correctness/security fix. No implementation has started; approval is required first.
