# OWNER Panel Full Architecture & UX Audit Report

**Date:** 2026-12-10
**Scope:** OWNER panel only: routes, navigation, pages, frontend API services, backend endpoints/serializers/permissions/services, database models, design system, security, and read-only browser verification. Manager and employee panels were exercised only to verify their navigation does not break.
**Source ref:** local working tree at `bac566e` (clean before this report; `DESIGN.md` SHA `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`).
**Constraint:** audit only. No product code, migration, existing endpoint, existing page, `DESIGN.md`, manager or employee code was changed. Reports and evidence were created under `Hisobotlar/Phase-24/`.

## Executive result

The OWNER panel has **40 explicit child routes plus a `dashboard` alias = 41 route entries** under `/owner` (`mini-app/src/app/router/index.tsx:85-136,209-212`). The OWNER sidebar has **19 unique navigation entries** (`mini-app/src/app/navigation/owner.ts:23-43`). Ten analytics routes exist but have no sidebar entry. The surface is feature-rich but structurally confusing: multiple aliases render the same component, compensation/finance functions are split across four locations, and the dashboard overlaps the analytics overview.

Browser QA on 2026-12-10 proved all 37 tested static OWNER routes render and all 19 sidebar links navigate correctly. The only reproducible HTTP failure is **`GET /api/v1/face/consent/` returning 500** on `/owner/attendance` and `/owner/face` in the running local backend: `ImproperlyConfigured: FACE_CONSENT_TEXT_PATH does not point to a file`. All other checked OWNER endpoints returned 200. Tests are green (backend 419, frontend 149), and the production build passes.

The most important issues are not cosmetic: global search is broken, managers page is a duplicate, mobile navigation exposes only 5 of 19 sections, several list pages ignore backend pagination, two payroll/advance paths can disagree, and EMPLOYEE role can read branch-wide reports/analytics through APIs. The proposed restructure in `OWNER_RESTRUCTURE_PROPOSAL.md` preserves every capability while assigning one owner page per business function.

## Inventory summary

| Layer | Count | Evidence |
|---|---:|---|
| OWNER explicit child routes | 40 | `mini-app/src/app/router/index.tsx:85-136` |
| OWNER dashboard alias | 1 | `router/index.tsx:209-212` |
| OWNER unique sidebar links | 19 | `mini-app/src/app/navigation/owner.ts:23-43` |
| Analytics routes without sidebar link | 10 | `router/index.tsx:112-130` vs `navigation/owner.ts:23-43` |
| Legacy flat redirects to OWNER dashboard | 30 | `router/index.tsx:218-249` |
| OWNER-only pages | `managers`, `audit-logs`, `compensation/salaries`, several analytics | `router/index.tsx:84-137` vs `139-191` |
| Backend domains consumed | auth/me, employees, branches, departments, attendance, reports, shifts, productivity, compensation, tasks, analytics, day-offs, advances, audit, recruitment, face, notifications | `mini-app/src/services/api/*`, `mini-app/src/features/**/api/*` |

## Cross-cutting findings

| ID | File / route / endpoint | Issue | Severity | Impact | Recommendation |
|---|---|---|---|---|---|
| F-01 | `mini-app/src/app/layouts/OwnerHeader.tsx:35-37`; `mini-app/src/features/employees/pages/EmployeesPage.tsx:21-27` | Global search navigates to `/owner/employees?search=...`, but the page never reads `useSearchParams()`; the query is ignored. | HIGH | Primary global search silently does nothing. | Read `search` from URL into the employee filter and keep it URL-synced. |
| F-02 | `router/index.tsx:92,94` | `/owner/managers` and `/owner/employees` render the same `EmployeesPage` with no `role=MANAGER` preset. | HIGH | Duplicate navigation node and no real manager view. | Either preset `role=MANAGER` on the managers route or rename/rebill the route to a real manager coverage view. |
| F-03 | `mini-app/src/app/layouts/OwnerLayout.tsx:26`; `OwnerSidebar.tsx:12` | Mobile bottom nav shows only 5 of 19 items; sidebar is desktop-only. | HIGH | 14 OWNER sections are unreachable on a phone. | Add a responsive drawer or grouped “More” sheet containing all 19 destinations. |
| F-04 | `navigation/owner.ts:23-43`; `router/index.tsx:112-130` | Ten analytics routes are not in OWNER navigation. | HIGH | Analytics cannot be discovered except via three deep links. | Add a single grouped Analytics section with all ten subpages. |
| F-05 | `router/index.tsx:95-96`; `features/attendance/pages/AttendancePage.tsx:44-47,76-83` | `/owner/attendance` renders the self-service “Davomatim” check-in page. | HIGH | OWNER cannot see team attendance from the main attendance entry. | Move self check-in out of OWNER navigation; provide a team attendance view backed by `/attendance/records/` + `/attendance/events/pending/`. |
| F-06 | `router/index.tsx:90,91,103`; `AdjustmentsPage.tsx:25-28` | Bonuses, penalties, and compensation adjustments are one page distinguished only by pathname. | MEDIUM | Same component, three nav entries, unclear ownership. | Keep one “Compensation adjustments” page with a typed tab/filter; route bonuses/penalties to filtered views. |
| F-07 | `router/index.tsx:101,104,105` | `/owner/payroll` and `/owner/compensation/payroll` are identical aliases. | MEDIUM | Duplicate route, duplicate nav path. | Keep one canonical URL; leave the legacy alias as a redirect. |
| F-08 | `OwnerDashboardPage.tsx:90-154` vs `AnalyticsOverviewPage.tsx:57-99` | Dashboard and analytics overview repeat the same KPI cards/charts. | MEDIUM | Duplicate code and semantic drift; dashboard has no filters while analytics does. | Dashboard = current-state + actions; Analytics = filtered historical analysis. Share a KPI component, not the whole page. |
| F-09 | `OwnerRecruitmentPage.tsx:24,28`; `OwnerAuditLogsPage.tsx:28` | Inline API strings bypass `endpoints.ts` (`client.ts:1` rule). | MEDIUM | Endpoint drift risk. | Move `/recruitment/candidates/*` and `/audit/` into the central registry. |
| F-10 | `OwnerRecruitmentPage.tsx`, `OwnerAuditLogsPage.tsx`, `AdjustmentsPage.tsx`, `PayrollPage.tsx` | Backend returns paginated results, but pages read only `results` with no pagination controls. | HIGH | Silent truncation on larger datasets. | Add server-side pagination using the existing `StandardPagination` envelope. |
| F-11 | `DayOffsPage.tsx:54,175,179,455`; `AdvancesPage.tsx:64,206` | `role === "MANAGER"` instead of `isManagerRole(role)` misclassifies OWNER. | HIGH | OWNER is shown employee-style selectors and skips branch requirements. | Use the shared `isManagerRole` helper for OWNER+MANAGER. |
| F-12 | `backend/apps/compensation/services/payroll.py:104-130,228-244` | `force=True` recalculation creates duplicate `PayrollRecord` rows against the `(period, employee)` unique constraint (`compensation/models.py:328-330`). | CRITICAL | Forced recalculation fails at the DB layer. | Use `update_or_create` or explicitly delete/replace records inside a transaction; add a regression test for `force=True`. |
| F-13 | `backend/apps/advances/api_views.py:497-507,512-532` | Marking an advance paid against an already CALCULATED/APPROVED payroll period creates an approved deduction after payroll was computed. | CRITICAL | Payroll record and advance analytics disagree about the same money. | Reject or require period re-computation when period status is beyond DRAFT. |
| F-14 | `backend/apps/attendance/reports.py:22-29` | Bare `date.fromisoformat()` on query params; invalid dates return HTTP 500. | HIGH | Easy unauthenticated-by-form 500 through OWNER report filters. | Wrap parse with domain `ValidationError` and cap date range like analytics does. |
| F-15 | Rendering only | `GET /api/v1/face/consent/` returned 500 in the running local backend for OWNER face/attendance pages: `FACE_CONSENT_TEXT_PATH does not point to a file`. | HIGH | Biometric consent UI cannot load; check-in shows generic message. | Verify the deployed backend process has the repo path/env var; add startup validation and an API health check. |
| F-16 | `OwnerRecruitmentPage.tsx:26-30` | Status update mutation has no `onError` handling. | MEDIUM | Failed update looks like success/no-op. | Add toast + rollback/refetch on error. |

## Page status summary

- **Working without a reproducible browser defect:** 35 of 37 tested static OWNER routes rendered with correct headings and no console/network failures: dashboard, branches, departments, day-offs, advances, bonuses, penalties, employees, managers, approvals, shifts, schedules, productivity, compensation, payroll, compensation/salaries, compensation/adjustments, compensation/payroll, tasks, tasks/dashboard, all 10 analytics routes, reports, notifications, audit-logs, recruitment, settings.
- **Partially working:** `/owner/attendance` and `/owner/face` render, but `GET /face/consent/` returns 500 in the running environment. Several list pages render but silently truncate due to missing pagination.
- **Not working in the tested environment:** the face-consent data request itself (HTTP 500). No OWNER page failed to navigate.
- **Not browser-tested:** dynamic routes requiring real IDs (`employees/:employeeId`, `tasks/:taskId`, `compensation/payroll/:periodId`) and the `/owner` bare root alias; they are present in the router and covered by source review.

## Final answers

1. **Routes:** 40 explicit OWNER child routes + 1 `dashboard` alias = 41 route entries; plus `/owner` layout root.
2. **Main navigation sections:** 19 unique sidebar links.
3. **Overlapping sections:** employees/managers; payroll/compensation-payroll; bonuses/penalties/adjustments; shifts/schedules; dashboard/analytics-overview; recruitment/audit cards duplicated in manager dashboard.
4. **Fully working:** 35 of 37 browser-tested static routes.
5. **Partially working:** `/owner/attendance`, `/owner/face` (consent API 500); list pages with missing pagination.
6. **Not working:** `GET /api/v1/face/consent/` in the running local backend.
7. **Problematic APIs:** `/face/consent/` (500); reports invalid-date 500; `/bonuses|penalties/` raw-data writes; payroll `force` path; response envelope inconsistencies.
8. **Duplicated/misused models:** ProductivityResult vs ProductivitySnapshot; Adjustment vs Ledger; Advance vs Adjustment; duplicated verification state; payroll snapshot JSON vs columns; phone/role/status duplication.
9. **Recommended structure:** seven groups — Overview, Organization, Workforce, Finance, Operations, Analytics, System — with one canonical page per function.
10. **Fix first:** broken global search, managers duplicate, mobile nav reachability, missing analytics nav, OWNER self-attendance page, face-consent 500, missing pagination, payroll force/advance-payroll integrity, employee report/analytics scope.
