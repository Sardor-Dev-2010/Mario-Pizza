# OWNER Page-by-Page Functional Audit

**Date:** 2026-12-10
**Method:** source inspection + read-only Playwright MCP navigation of every static OWNER route with seeded OWNER credentials. No form submit, approve, delete, check-in or payment action was exercised.

## Legend

- **OK** = page rendered, expected heading, no console error or 4xx/5xx during page load.
- **PARTIAL** = page rendered but a load-time API failed, or business logic is duplicated/suspect.
- **NOT TESTED** = dynamic ID route requiring a real record; source-reviewed only.
- **EMPTY** = valid empty state, not a defect by itself.

## Static OWNER routes

| # | Route | Component | Primary API | Browser status | Findings / severity |
|---:|---|---|---|---|---|
| 1 | `/owner/dashboard` | `OwnerDashboardPage.tsx` | `analytics/overview`, `workforce`, `branches/comparison`, `compensation/reports/summary`, `tasks/dashboard`, `reports/attendance`, `branches/` | OK | KPI cards real; no date/branch filter; overlaps analytics overview (MEDIUM). Revenue/profit/rentability explicitly “ma’lumot mavjud emas” (LOW). |
| 2 | `/owner/branches` | `BranchesPage.tsx` | `branches/`, `branches/{id}/` | OK | Create + detail; no search/pagination; N+1 counts in serializer (MEDIUM). |
| 3 | `/owner/departments` | `DepartmentsPage.tsx` | `departments/` | OK (EMPTY) | CRUD + debounced search + filters + client pagination; no server pagination (LOW). |
| 4 | `/owner/day-offs` | `DayOffsPage.tsx` | `day-offs/` | OK (EMPTY) | CRUD + approve/reject/cancel; OWNER misclassified by `role === "MANAGER"` (HIGH). |
| 5 | `/owner/advances` | `AdvancesPage.tsx` | `advances/` | OK (EMPTY) | CRUD + mark-paid; OWNER misclassified by `role === "MANAGER"` (HIGH); advance-to-payroll mismatch risk (CRITICAL backend). |
| 6 | `/owner/bonuses` | `AdjustmentsPage.tsx` | `compensation/adjustments/` | OK | Same component as penalties/adjustments; no pagination (MEDIUM). |
| 7 | `/owner/penalties` | `AdjustmentsPage.tsx` | `compensation/adjustments/` | OK | Same as above; dead advances branch in component (LOW). |
| 8 | `/owner/employees` | `EmployeesPage.tsx` | `employees/`, `branches/` | OK | Real server pagination; global `?search=` ignored (HIGH). |
| 9 | `/owner/managers` | `EmployeesPage.tsx` | same as #8 | OK | Duplicate of #8 with no manager preset (HIGH). |
| 10 | `/owner/attendance` | `AttendancePage.tsx` | `attendance/summary/`, `face/consent/` | **PARTIAL** | Renders as self-service “Davomatim” (HIGH IA); `GET /face/consent/` returned **500** (HIGH). |
| 11 | `/owner/approvals` | `ApprovalsPage.tsx` | `attendance/events/pending/` | OK | Approval queue; unread count real; no pagination on uncapped backend list (MEDIUM). |
| 12 | `/owner/shifts` | `ShiftsPage.tsx` | `shifts/`, `shifts/templates/` | OK (EMPTY) | Create shift with Zod validation; no server pagination. |
| 13 | `/owner/schedules` | `ShiftsPage.tsx` | `shifts/schedules/` | OK (EMPTY) | Same component as #12 (MEDIUM). |
| 14 | `/owner/productivity` | `ProductivityPage.tsx` | `productivity/results`, `metrics` | OK | Read-only; top-12 slice; no pagination (LOW). |
| 15 | `/owner/compensation` | `CompensationDashboardPage.tsx` | `compensation/reports/summary`, `compensation/policy/` | OK | Policy editor; hardcoded defaults 60/27/8 (MEDIUM). |
| 16 | `/owner/payroll` | `PayrollPage.tsx` | `compensation/payroll-periods/` | OK | Period lifecycle; no pagination; force recalculation backend CRITICAL. |
| 17 | `/owner/compensation/salaries` | `SalaryManagementPage.tsx` | `compensation/salaries/` | OK | Create/activate; search; no server pagination. |
| 18 | `/owner/compensation/adjustments` | `AdjustmentsPage.tsx` | `compensation/adjustments/` | OK | Duplicate of #6/#7 (MEDIUM). |
| 19 | `/owner/compensation/payroll` | `PayrollPage.tsx` | same as #16 | OK | Alias of #16 (MEDIUM). |
| 20 | `/owner/tasks` | `TaskManagementPage.tsx` | `tasks/`, `tasks/dashboard/` | OK | Filters, create, actions, Zod validation. |
| 21 | `/owner/tasks/dashboard` | `TaskDashboardPage.tsx` | `tasks/dashboard/` | OK (EMPTY) | Submitted queue; no explicit empty state (LOW). |
| 22 | `/owner/analytics` | `AnalyticsOverviewPage.tsx` | `analytics/overview`, `tasks/`, `reports/attendance/` | OK | URL-synced filters; not in nav (HIGH); overlaps dashboard (MEDIUM). |
| 23 | `/owner/analytics/departments` | `DepartmentsAnalyticsPage.tsx` | `analytics/departments/` | OK (EMPTY) | Not in nav. |
| 24 | `/owner/analytics/day-offs` | `DayOffsAnalyticsPage.tsx` | `analytics/day-offs/` | OK (EMPTY) | Not in nav. |
| 25 | `/owner/analytics/advances` | `AdvancesAnalyticsPage.tsx` | `analytics/advances/` | OK (EMPTY) | Not in nav. |
| 26 | `/owner/analytics/workforce` | `WorkforceAnalyticsPage.tsx` | `analytics/workforce/` | OK | “Ishdan chiqqanlar soni: ma’lumot mavjud emas” — real null, not a mock (LOW). |
| 27 | `/owner/analytics/attendance` | `AttendanceAnalyticsPage.tsx` | `analytics/attendance/` | OK | Not in nav. |
| 28 | `/owner/analytics/productivity` | `ProductivityAnalyticsPage.tsx` | `analytics/productivity/` | OK | Not in nav. |
| 29 | `/owner/analytics/tasks` | `TaskAnalyticsPage.tsx` | `analytics/tasks/` | OK | Not in nav. |
| 30 | `/owner/analytics/compensation` | `CompensationAnalyticsPage.tsx` | `analytics/compensation/` | OK | Not in nav; EMPLOYEE blocked in backend service. |
| 31 | `/owner/analytics/branches` | `BranchComparisonPage.tsx` | `analytics/branches/comparison/` | OK | Not in nav. |
| 32 | `/owner/reports` | `ReportsPage.tsx` | `reports/attendance|lateness|worked-time|shift-coverage|productivity` | OK | Five tabs + CSV; report date parsing can 500 on malformed input (HIGH). |
| 33 | `/owner/notifications` | `NotificationsPage.tsx` | `notifications/` | OK | Fixed `page_size=50`; no pagination (LOW). |
| 34 | `/owner/audit-logs` | `OwnerAuditLogsPage.tsx` | `/audit/` inline | OK | Filters action/date; no pagination; inline endpoint string (MEDIUM). No DB index on audit filters (MEDIUM). |
| 35 | `/owner/recruitment` | `OwnerRecruitmentPage.tsx` | `/recruitment/candidates/` inline | OK (EMPTY) | Status update only; no create; no error toast; inline string (MEDIUM). |
| 36 | `/owner/face` | `FaceEnrollmentPage.tsx` | `face/consent/`, `face/enrollment/` | **PARTIAL** | `GET /face/consent/` returned **500** (HIGH); consent UI cannot load in tested environment. |
| 37 | `/owner/settings` | `SettingsPage.tsx` | auth store, notification preferences | OK | Shared with all panels; no domain-specific owner settings (LOW). |

## Dynamic OWNER routes (source-reviewed, not browser-tested)

| Route | Component | Expected API | Status | Note |
|---|---|---|---|---|
| `/owner/employees/:employeeId` | `EmployeeDetailPage.tsx` | `employees/{id}/`, overview, attendance, shifts, breaks, productivity, activity, compensation history | NOT TESTED | Requires a real employee UUID; comprehensive 360 view in source. |
| `/owner/tasks/:taskId` | `TaskDetailPage.tsx` | `tasks/{id}/`, checklist, comments, history | NOT TESTED | Requires a real task UUID. |
| `/owner/compensation/payroll/:periodId` | `PayrollDetailPage.tsx` | `compensation/payroll-records/?payroll_period_id=` | NOT TESTED | Requires a real period UUID; fixed `page_size=100`. |
| `/owner` bare root | `OwnerDashboardPage.tsx` | dashboard APIs | NOT TESTED separately | Router index element; equivalent to `/owner/dashboard`. |

## Result classification

- **Fully working (browser):** 35/37 static routes.
- **Partially working:** 2/37 — `/owner/attendance`, `/owner/face` (both hit the 500 consent endpoint).
- **Not working in tested environment:** `GET /api/v1/face/consent/`; no OWNER route failed to navigate.
- **Empty states:** valid and intentional on 10 pages with no seeded domain data.
- **Mocks/hardcoded KPI data:** none found. Hardcoded labels/constants exist (27/8 fallbacks, UZS, penalty codes) and are documented in `OWNER_API_BACKEND_AUDIT.md`.
