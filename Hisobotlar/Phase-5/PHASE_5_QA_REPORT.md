# PHASE 5 — QA Report

## Test commands and results

### Backend (settings: development, local PostgreSQL)
| Command | Result |
|---|---|
| `python manage.py check` | PASS — 0 issues |
| `python manage.py makemigrations --check --dry-run` | PASS — No changes detected |
| `pytest -q` | **138 passed** |
| `ruff check .` | PASS |
| `ruff format --check .` | PASS — 135 files |
| `manage.py spectacular --file …` | PASS |

### Frontend
| Command | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (0 errors, 0 warnings) |
| `npm run format:check` | PASS |
| `npm test` | **34 passed** (7 files) |
| `npm run build` | PASS (3.2s) |
| `npm audit` | 0 vulnerabilities |

### Infrastructure
| Check | Result |
|---|---|
| `docker compose config --quiet` | PASS |
| `docker compose -f docker-compose.yml -f docker-compose.production.yml config --quiet` | PASS |
| `docker compose ps` | 7 services Up; db/redis/backend healthy; bot idle without token |
| `curl /health/` | 200 `{"status":"ok"}` |
| `curl /api/schema/`, `/api/docs/` | 200 |
| `curl localhost:5173` | 200 |
| PostgreSQL pg_dump → restore into disposable DB | PASS (row counts matched) |

## Role test matrix

### EMPLOYEE
| Scenario | Coverage |
|---|---|
| Telegram login | Unit test: success / failure / missing initData / browser fallback |
| Dashboard | `features.test.tsx` renders live summary |
| Check-in / check-out | `attendance.test.tsx`: confirmation, GPS, pending, duplicate prevention |
| Attendance history | Rendered via dashboard/attendance pages; contract tests for records endpoint |
| Shift calendar | `ShiftsPage` list rendering via route; contracts for `/shifts/` |
| Productivity | `ProductivityPage` chart + table (lazy chunk) |
| Notifications | `features.test.tsx` list/empty state |
| Profile | `auth.test.tsx` settings page |
| Logout | `auth.test.tsx` clears store and blacklists refresh |

### MANAGER
| Scenario | Coverage |
|---|---|
| Login / branch selection | Auth + authorization tests; branch store validation tests |
| Dashboard | `features.test.tsx` manager counters |
| Attendance monitoring | Contract tests for scoped records |
| Approval queue | `features.test.tsx` pending event with GPS; security tests for approve |
| Approve / reject / review | Backend service tests + API tests |
| Break start / end | `test_break_workflow.py` (7 tests) + `break.test.tsx` (3 tests) |
| Shift management | API contract test for creation path via domain service |
| Employee list/detail | `features.test.tsx` + contract tests |
| Branch information | `features.test.tsx` + branch detail 404 test |
| Reports | Contract tests for all 5 endpoints |
| Notification preferences | `settings.test.tsx` (2 tests) |

### ADMIN
| Scenario | Coverage |
|---|---|
| Dashboard / routes | Role navigation tests include ADMIN menus |
| Branch & employee management | Contract tests with admin scope; UI shared with manager |
| Attendance / approvals / shifts / productivity / reports | Same endpoints and permission bypass verified by backend tests |
| Notifications / settings | Shared components |

## Security test matrix
| Scenario | Result |
|---|---|
| Unauthenticated request → 401 | PASS |
| Expired JWT → 401 | PASS |
| Invalid refresh → 401; throttle → 429 | PASS |
| Employee accessing manager endpoint → 403 | PASS |
| Manager accessing unrelated branch → 403 / 404 | PASS |
| Inactive membership → 403 | PASS |
| IDOR via branch/event ID swap → denied | PASS |
| Invalid Telegram initData → 401 | PASS |
| Expired Telegram initData → 401 | PASS |
| Duplicate attendance request → idempotent | PASS (service tests) |
| Duplicate break request → idempotent | PASS (service tests) |
| Telegram auth throttle → 429 | PASS |

## Known limitations
- Real Telegram E2E: **BLOCKED** — no real bot token/client (`PHASE_5_TELEGRAM_E2E_CHECKLIST.md`).
- Production-scale backup restore and off-host storage: not tested (local disposable DB only).
- No live cloud deployment was performed.
- Performance figures are from local build only; no production load test.
