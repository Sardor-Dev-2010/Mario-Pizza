# Browser QA — Mario Pizza WorkTime (local dev, 2026-12-06)

Target: `http://localhost:5173` (Vite dev in Docker), API `http://localhost:8000`.

## Smoke Test
- 17 routes checked at 375 / 768 / 1440 px — **0 console errors, 0 error pages, 0 horizontal overflow**.
- Auth flow: development login (`dev_manager`) → dashboard; logout → login page; re-login → dashboard. PASS.
- Backend `/health/`, `/api/schema/`, `/api/docs/`: 200.

## Fixed defects found during QA
| ID | Defect | Severity | Fix |
|---|---|---|---|
| QA-01 | Desktop sidebar/content stacked vertically: main content appeared below a large empty area | P0 | `AppShell` root → `lg:flex-row`; sidebar `lg:min-h-dvh` |
| QA-02 | Desktop quick-nav had a visible horizontal scrollbar and clipped active item | P1 | `flex-wrap` instead of `overflow-x-auto` |
| QA-03 | Three compensation pages crashed: `(branches.data ?? []).map is not a function` (paginated response treated as array) | P0 | Use `asRows()` in all compensation pages |
| QA-04 | Docker container lacked `@hookform/resolvers` → dynamic import 500 on compensation pages | P0 | `npm ci` inside container and restart mini-app |
| QA-05 | Dev-login tokens were not stored in the session module → subsequent API calls 401 | P0 | Call `setTokens()` in dev-login handler |
| QA-06 | Employee status shown as raw English (`ACTIVE`) | P2 | Uzbek labels |
| QA-07 | Bottom-nav labels truncated without tooltip | P2 | `title` attribute on each tab |

## Interactions
- Sidebar nav clicks: Davomat, Xodimlar, Hisobotlar, Maosh boshqaruv, Bosh sahifa — all routed correctly.
- No dead links observed.

## Visual
- 1440: sidebar + content side by side, 4 stat cards per row, two-column content grid.
- 768: adaptive two-column grid, bottom tab bar.
- 375: stacked cards, bottom tab bar, no overflow.
- Screenshots: `Hisobotlar/Phase-6/QA-Screenshots/`.

## Accessibility
- 0 unnamed buttons, 0 unlabeled form fields.
- `:focus-visible` ring present.
- Only sub-44px element is the `sr-only` skip link (expands on focus) — acceptable.
- Automated checks only; full screen-reader pass not performed.

## Verdict
**SHIP WITH FIXES → all found fixes applied and re-verified.** No remaining blockers in the local dev environment.
Real Telegram E2E still requires credentials; development login is intentionally gated by `DEBUG` + `ENABLE_DEV_LOGIN` and is unavailable in production.
