# PHASE 6 — Tasks QA Report

## Commands executed
| Command | Result |
|---|---|
| `manage.py check` | 0 issues |
| `manage.py makemigrations --check --dry-run` | No changes detected |
| `pytest --collect-only` | 212 tests collected |
| `pytest -q` | **212 passed** |
| `ruff check .` / `ruff format --check .` | PASS |
| `manage.py spectacular` | Schema generated OK |
| `npm run typecheck` / `lint` / `format:check` | PASS |
| `npm test` | **54 passed** (10 files) |
| `npm run build` | PASS |
| `npm audit` | 0 vulnerabilities |

## Real HTTP smoke (Docker backend, JWT)
`/tasks/` 200 · `/tasks/dashboard/` 200 · `/tasks/reports/summary/` 200 · `/me/tasks/` 200 · nonexistent UUID 404.

## Browser QA
20 routes × 2 breakpoints (375 / 1440) = 40 checks: 0 console errors, 0 error pages, 0 horizontal overflow. Screenshots in `Hisobotlar/Phase-6/QA-Screenshots/`. Login → dashboard verified; dev-login gated by DEBUG + ENABLE_DEV_LOGIN.

## New tests
- Domain (13): create validation, branch authority, assignment duplicate/eligibility/reassignment history, manager-only edits, required checklist, submission, verification, rejection/resubmission, self-verification block, unassigned access, cancellation, comments/audit, notifications, publish requires assignee.
- API (10): create with assignees+checklist, employee create denied, list scope/filter, IDOR, workflow, checklist enforcement, comments/history, dashboard/reports, my tasks, unauthenticated.
- Frontend (7): My Tasks, manager dashboard, empty state, detail sections, checklist completion, comment submission, employee action hiding.

## Limitations
- Real Telegram E2E still requires credentials (external blocker).
- Reminder window is a single configurable 24h policy; no multi-step reminder schedule.
- Task metrics are operational only — never used for payroll or bonuses.
