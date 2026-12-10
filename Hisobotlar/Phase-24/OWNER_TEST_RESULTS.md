# OWNER Audit Test Results

**Date:** 2026-12-10
**Environment:** local seeded development stack; backend `localhost:8000` (seeded test accounts), frontend Vite `localhost:5173`. No production URL or production data was touched. Browser automation used Playwright MCP tools via Code Mode, read-only (navigation, clicks, snapshots, screenshots, network/console collection; no form submission, approve/delete/check-in/payment action).

**Auth note:** the local Vite process did not expose `VITE_LOCAL_TEST_MODE` to `import.meta.env`, so browser login used the real seeded password-login API and stored its JWT in `sessionStorage` (`mpwt.access` / `mpwt.refresh`). This is a local harness/env setup detail, not an application defect; no production identity or credential was used. Vitest local-login coverage still passes (149/149).

## Automated gates

```text
Backend pytest:        419 passed (56.94s)
Frontend Vitest:       149 passed (29 files)
Frontend typecheck:    PASS
Frontend ESLint:       PASS
Frontend Prettier:     PASS (format:check)
Vite production build: PASS (non-fatal Rollup comment/chunk-size/session-import warnings)
DESIGN.md SHA-256:     865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a
```

No test was deleted, skipped or weakened for this audit.

## Browser QA — navigation click-through

| Panel | Seed account role | Nav links clicked | Expected URL | Result |
|---|---|---:|---|---|
| OWNER | OWNER | 19 | 19/19 | All matched |
| MANAGER | MANAGER | 15 | 15/15 | All matched |
| EMPLOYEE | EMPLOYEE | 12 | 12/12 | All matched |

Evidence: `evidence/navigation-audit.js`, `evidence/nav-clicks.js`, `evidence/browser-network-requests.txt`, `evidence/browser-console-errors.txt`.

## Browser QA — direct route sweep

| Panel | Static routes visited | Rendered | Console/network failures |
|---|---:|---:|---|
| OWNER | 37 | 37 | `/owner/attendance` and `/owner/face`: `GET /face/consent/` → 500 |
| MANAGER | 29 | 29 | `/manager/attendance` and `/manager/face`: same 500 |
| EMPLOYEE | 15 | 15 | `/employee/dashboard`, `/employee/attendance`, `/employee/face`: same 500 |

Dynamic ID routes were not visited: `/owner/employees/:employeeId`, `/owner/tasks/:taskId`, `/owner/compensation/payroll/:periodId`.

## OWNER API smoke status

Twenty OWNER-facing API endpoints were fetched with the OWNER access token during the browser session:

| Endpoint | Status | Shape |
|---|---:|---|
| `/analytics/overview/` | 200 | object |
| `/analytics/workforce/` | 200 | object |
| `/analytics/attendance/` | 200 | object |
| `/analytics/productivity/` | 200 | object |
| `/analytics/tasks/` | 200 | object |
| `/analytics/compensation/` | 200 | object |
| `/analytics/branches/comparison/` | 200 | array (3 rows) |
| `/analytics/trends/` | 200 | array (1 row) |
| `/analytics/departments/` | 200 | object |
| `/analytics/day-offs/` | 200 | object |
| `/analytics/advances/` | 200 | object |
| `/reports/attendance/` | 200 | object |
| `/reports/lateness/` | 200 | object |
| `/reports/worked-time/` | 200 | object |
| `/reports/shift-coverage/` | 200 | object |
| `/reports/productivity/` | 200 | object |
| `/compensation/reports/summary/` | 200 | object |
| `/tasks/reports/summary/` | 200 | object |
| `/audit/` | 200 | paginated object (13 results) |
| `/recruitment/candidates/` | 200 | paginated object (0 results) |
| `/face/consent/` | **500** | text/html `ImproperlyConfigured` |

Root cause of the 500: the running backend process could not resolve `FACE_CONSENT_TEXT_PATH` to a file. A direct Django shell check with `config.settings.development` resolved the path to `docs/legal/BIOMETRIC_CONSENT_UZ.md` and `_consent_payload()` succeeded, so the defect is in the running process/start configuration, not in the repository code.

## Visual and accessibility evidence

Screenshots saved under `evidence/`:

- `owner-dashboard-1440.png`
- `owner-dashboard-768.png`
- `owner-dashboard-375.png`
- `owner-employees-1440.png`
- `owner-payroll-1440.png`
- `owner-analytics-1440.png`
- `owner-reports-1440.png`
- `owner-face-1440.png`
- `owner-audit-logs-1440.png`
- `owner-settings-1440.png`

**Visual regression:** INCONCLUSIVE — no committed Phase-24 baseline exists; screenshots are new evidence only.
**axe-core:** NOT RUN in this pass.
**Screen reader / full keyboard walkthrough:** NOT RUN; required before UI implementation.
**Core Web Vitals:** NOT MEASURED in this pass; browser QA skill thresholds (LCP <2.5s, CLS <0.1, INP <200ms) remain a future gate.

## Verdict

**Audit verdict:** COMPLETE for the requested read-only source + browser navigation audit.
**Product verdict:** SHIP WITH FIXES. No OWNER route failed to navigate, but one API is broken in the tested environment, several IA/navigation defects are high severity, and backend correctness/security issues require code changes before any restructure is considered complete.

No production deployment was performed. No production test employee or production data was created, modified or deleted.
