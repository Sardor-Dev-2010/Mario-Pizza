# OWNER Design System Audit

**Scope:** locked `mini-app/DESIGN.md` (not modified), OWNER layout/sidebar/header, page components, shared UI primitives, tables, forms, charts, and responsive screenshots from Playwright MCP.
**DESIGN.md SHA-256:** `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — unchanged.

## Palette and core tokens

`DESIGN.md:28-36` defines ice `#F2F6FF`, mist `#E8F0FF`, white `#FFFFFF`, fog `#E2E8F2`, powder `#D7E4FF`, periwinkle `#A9BBF8`, cornflower `#6679E8`, indigo `#4F5FCB`, ink `#252B3B`. The implementation consistently uses Tailwind token names (`bg-background`, `bg-mist`, `border-fog`, `text-ink`, `text-indigo`) in OWNER pages. No new business role or conflicting brand color was found.

## Findings

| ID | File / location | Issue | Severity | Impact | Recommendation |
|---|---|---|---|---|---|
| D-01 | `app/layouts/OwnerLayout.tsx:26` | Mobile bottom nav shows 5 of 19 entries; no grouped overflow. | HIGH | Most OWNER functions unreachable on phone. | Responsive drawer with grouped sections. |
| D-02 | `app/layouts/OwnerSidebar.tsx:12` | Sidebar hidden below `md`. | HIGH | Same as D-01. | Add accessible toggle + focus trap. |
| D-03 | `app/navigation/owner.ts:23-43` | 19 flat nav items without section headings. | MEDIUM | High cognitive load, finance/workforce items scattered. | Group by business domain per proposal. |
| D-04 | `app/layouts/OwnerHeader.tsx:16` | Breadcrumb built from `startsWith`, not route metadata. | MEDIUM | Overlapping paths can show wrong parent. | Generate breadcrumbs from route definitions. |
| D-05 | `OwnerDashboardPage.tsx:90-154` vs `AnalyticsOverviewPage.tsx:57-99` | Same KPI/chart composition duplicated with different filters. | MEDIUM | Visual inconsistency and drift. | Shared KPI/chart components; distinct page responsibilities. |
| D-06 | `features/analytics/pages/AnalyticsOverviewPage.tsx` and 9 subpages | Analytics views exist but are invisible in nav; only scattered `AnalyticsLink`s. | HIGH | Designed screens are effectively orphaned. | Add Analytics group. |
| D-07 | `components/ui/*`, multiple pages | Icon-only buttons rely on `aria-label` inconsistently; not every icon button was verified by automated axe in this audit. | MEDIUM | Potential WCAG 2.2 AA gap. | Run axe-core over all OWNER routes and fix labels/focus order. |
| D-08 | Design tokens | `DESIGN.md` says status must use icon + word + fill, never color alone. Browser snapshots show badges with icons and words; no status-by-color-only failure observed. | INFO | Pass. | Preserve in restructure. |
| D-09 | Screenshots `evidence/owner-dashboard-1440.png`, `-768.png`, `-375.png` | Visual regression has **no committed baseline** for Phase 24. | MEDIUM | Cannot claim visual PASS objectively. | Commit baseline screenshots before redesign; compare after implementation. |
| D-10 | Screenshots at 375px | Dashboard content compresses; bottom nav occupies 5 slots only. | MEDIUM | Navigation and dense tables need explicit mobile behavior. | Define mobile table/card patterns in implementation plan. |
| D-11 | `features/compensation/pages/*`, `AdjustmentsPage.tsx` | Table/list pages use varied pagination: none, client-side, fixed `page_size=100`. | MEDIUM | Inconsistent density and data visibility. | One shared paginated table pattern. |
| D-12 | `features/dayoffs/pages/DayOffsPage.tsx:54`, `AdvancesPage.tsx:64` | Role logic bug changes form visibility for OWNER, not a pure style issue but visible UI inconsistency. | HIGH | OWNER sees employee-style form state. | Use `isManagerRole`. |
| D-13 | `OwnerRecruitmentPage.tsx`, `OwnerAuditLogsPage.tsx` | Empty states are present; no skeleton nuance verified. | LOW | Acceptable; consistent with `EmptyState`. | Keep. |
| D-14 | `DESIGN.md:72-80` | Optional semantic green/amber/red status extension is off by default; no evidence it was enabled. | INFO | Pass. | Do not enable without approval. |

## Web Interface Guidelines spot checks

`file:line` findings from the fetched guidelines:

- `mini-app/src/app/layouts/OwnerSidebar.tsx:12` — hidden mobile navigation without an accessible replacement.
- `mini-app/src/app/layouts/OwnerLayout.tsx:26` — mobile nav truncates destinations; deep state not URL-addressable for hidden sections.
- `mini-app/src/app/layouts/OwnerHeader.tsx:35-37` — navigation state written to URL but ignored by target page.
- `mini-app/src/features/owner/pages/OwnerRecruitmentPage.tsx:24,28` — endpoint strings outside the central registry, not a WIG rule but a project rule violation.
- `mini-app/src/features/reports/pages/ReportsPage.tsx:101-125` — CSV export is a mutating download action; no confirmation needed, but ensure keyboard/focus parity in restructure.
- `mini-app/src/features/analytics/pages/*` — URL-synced date/branch filters are a positive pattern to preserve.

No committed baseline exists, so visual regression status is **INCONCLUSIVE**, not PASS.
