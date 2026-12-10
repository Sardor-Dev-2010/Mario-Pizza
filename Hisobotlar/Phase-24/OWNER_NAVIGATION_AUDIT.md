# OWNER Navigation Audit

**Scope:** `mini-app/src/app/navigation/owner.ts`, `OwnerLayout`, `OwnerSidebar`, `OwnerHeader`, router `/owner/*`, legacy `navigation.ts`, and read-only Playwright click-through of all sidebar links.

## Current state

`OWNER_NAVIGATION` contains **19 unique entries** (`navigation/owner.ts:23-43`):

1. Dashboard — `/owner/dashboard`
2. Filiallar — `/owner/branches`
3. Xodimlar — `/owner/employees`
4. Menejerlar — `/owner/managers`
5. Davomat — `/owner/attendance`
6. Ish jadvali — `/owner/schedules`
7. Ish haqi — `/owner/payroll`
8. Vazifalar — `/owner/tasks`
9. Ishga qabul qilish — `/owner/recruitment`
10. Yuz tekshiruvi — `/owner/face`
11. Bo‘limlar — `/owner/departments`
12. Dam olish — `/owner/day-offs`
13. Avanslar — `/owner/advances`
14. Bonuslar — `/owner/bonuses`
15. Jarimalar — `/owner/penalties`
16. Hisobotlar — `/owner/reports`
17. Audit tarixi — `/owner/audit-logs`
18. Bildirishnomalar — `/owner/notifications`
19. Sozlamalar — `/owner/settings`

**Browser result:** all 19 links were clicked with the seeded OWNER account; 19/19 landed on the expected URL. See `evidence/nav-clicks.js` and console/network evidence.

## Findings

| ID | Location | Issue | Severity | Impact | Recommendation |
|---|---|---|---|---|---|
| N-01 | `navigation/owner.ts:23-43` vs `router/index.tsx:112-130` | Ten analytics pages exist but have no navigation entry: `/analytics`, `/analytics/departments`, `/analytics/day-offs`, `/analytics/advances`, `/analytics/workforce`, `/analytics/attendance`, `/analytics/productivity`, `/analytics/tasks`, `/analytics/compensation`, `/analytics/branches`. | HIGH | Whole analytics domain is effectively hidden; only three pages link to a few analytics views. | Add one top-level “Analitika” group containing all ten pages. |
| N-02 | `OwnerLayout.tsx:26` | Mobile bottom nav renders only `OWNER_NAVIGATION.slice(0, 5)`. | HIGH | 14 of 19 sections cannot be reached on a phone. | Replace with a responsive grouped drawer/sheet; keep 4–5 primary actions in the bottom bar. |
| N-03 | `OwnerSidebar.tsx:12` | Sidebar is `hidden md:flex`. No tablet/phone alternative except N-02. | HIGH | Small-screen OWNERs lose core management functions. | Add an accessible hamburger/drawer with `<button aria-label>` and focus management. |
| N-04 | `OwnerHeader.tsx:35-37`, `EmployeesPage.tsx:21-27` | Global search writes `?search=` but the target page keeps filters in local `useState`; the parameter is ignored. | HIGH | Search appears to work but returns the unfiltered list. | Sync `search` with `useSearchParams()` and populate the employee search field on mount/URL change. |
| N-05 | `router/index.tsx:92,94` | `/owner/employees` and `/owner/managers` use the same component with no role preset. | HIGH | Two navigation entries, one behavior; managers view is a mislabeled duplicate. | Preset `role=MANAGER` or replace with a dedicated manager-coverage page. |
| N-06 | `router/index.tsx:90,91,103` | Bonuslar, Jarimalar, and Tuzatishlar all render `AdjustmentsPage`, differing only by `pathname.endsWith(...)` (`AdjustmentsPage.tsx:25-28`). | MEDIUM | User cannot tell which page owns a financial adjustment. | Keep one canonical “Tuzatishlar” page with typed tabs; legacy routes redirect with `type=BONUS/DEDUCTION`. |
| N-07 | `router/index.tsx:101,104` | `/owner/payroll` and `/owner/compensation/payroll` are the same page. | MEDIUM | Duplicate path in the information architecture. | Keep `/owner/payroll`; convert the other to a redirect. |
| N-08 | `router/index.tsx:97,98` | `/owner/shifts` and `/owner/schedules` both render `ShiftsPage`. | MEDIUM | Ambiguous labels and one page. | Split into “Smenalar” (day shifts) and “Oylik jadval” (monthly schedule), or merge labels under one page. |
| N-09 | `router/index.tsx:95-96`, `AttendancePage.tsx:44-47` | OWNER “Davomat” points to the self-service “Davomatim” page. | HIGH | OWNER cannot manage team attendance from the obvious nav entry. | Add a team attendance review page; move self check-in to personal/settings area. |
| N-10 | `navigation.ts:32-138` | Legacy flat navigation coexists with per-panel navigation modules. | LOW | Two sources of truth; future drift. | Mark legacy nav as deprecated or remove after verifying no importers. |
| N-11 | `OwnerHeader.tsx:16` | Breadcrumbs use `startsWith` matching on pathname; overlapping paths (`/compensation` vs `/compensation/payroll`) can label incorrectly. | MEDIUM | Confusing orientation in nested finance sections. | Use route definitions to generate breadcrumbs instead of string prefix matching. |
| N-12 | `OwnerLayout.tsx`, `OwnerSidebar.tsx` | No visible grouping/section headers in the 19-item flat sidebar. | MEDIUM | High cognitive load; related functions scattered (finance in 5 entries, organization in 3). | Group into seven sections with labels; do not remove functions. |

## Proposed grouping (audit recommendation, not applied)

| Group | Current entries | Notes |
|---|---|---|
| Overview | Dashboard | Keep as current-state + actions only. |
| Organization | Filiallar, Xodimlar, Menejerlar, Bo‘limlar | Fix Menejerlar duplicate. |
| Workforce | Davomat (replace with team view), Ish jadvali, Dam olish, Ishga qabul qilish | Move self check-in out. |
| Finance | Ish haqi, Avanslar, Bonuslar, Jarimalar, Tuzatishlar, Maosh shartnomalari, Payroll detail | One canonical page per concern. |
| Operations | Vazifalar, Vazifalar monitoringi, Hisobotlar | Keep reports separate from analytics. |
| Analytics | Analytics overview + 9 domain analytics | Add as a new grouped section. |
| System | Bildirishnomalar, Audit tarixi, Yuz tekshiruvi, Sozlamalar | Face is consent/security, not finance. |

## Browser evidence

- All 19 OWNER nav clicks matched expected URL (`evidence/nav-clicks.js`).
- All 37 static OWNER route direct navigations rendered (`evidence/owner-sweep.js`).
- Manager (15/15) and employee (12/12) nav clicks also matched; no cross-panel redirect observed during the click-through.
- Mobile screenshots: `evidence/owner-dashboard-375.png`, `evidence/owner-dashboard-768.png`; only 5 bottom-nav items are visible.
