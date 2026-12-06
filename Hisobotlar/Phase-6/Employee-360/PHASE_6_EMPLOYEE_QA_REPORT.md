# PHASE 6 — Employee 360 QA Report

## Commands actually executed

### Backend
| Command | Result |
|---|---|
| `manage.py check` | 0 issues |
| `manage.py makemigrations --check --dry-run` | No changes detected |
| `pytest --collect-only` | 159 tests collected |
| `pytest -q` | **159 passed** |
| `ruff check .` | All checks passed |
| `ruff format --check .` | 144 files formatted |
| `manage.py spectacular` | Schema generated OK |

### Frontend
| Command | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (0 errors/warnings) |
| `npm run format:check` | PASS |
| `npm test` | **41 passed** (8 files) |
| `npm run build` | PASS (3.25s) |
| `npm audit` | 0 vulnerabilities |

### Integration (real HTTP against Docker backend)
| Endpoint | Status |
|---|---|
| `GET /api/v1/employees/` | 200 |
| `GET /api/v1/employees/{id}/` | 200 |
| `GET /api/v1/employees/{id}/overview/` | 200 |
| `GET /api/v1/employees/{id}/attendance/` | 200 |
| `GET /api/v1/employees/{id}/activity/` | 200 |
| `GET /api/schema/` | 200 |

## Backend Employee 360 tests (21 new)
Directory search by name/ID, filters (branch/role/status), sorting, pagination, other-branch hiding, profile self/other/admin access, overview real-data calculations, pending/rejected exclusion, lateness with grace, all history endpoints, activity from real records, manager profile update with audit, mass-assignment prevention, employee/manager negative edit tests, status transition + is_active sync + audit, invalid status, admin-only role change, empty overview, snapshot immutability.

## Frontend Employee 360 tests (7 new)
Directory render with filters, empty state, profile render with all sections for manager, edit controls hidden from employee, insufficient-data state, edit form validation + API save, status transition confirmation.

## Regression
All pre-existing tests (138 backend, 34 frontend) still pass. No tests skipped, weakened or removed.

## Known limitations
- Real Telegram E2E remains blocked (no token in environment; earlier Phase 5 checklist).
- Profile photo is not stored; initials fallback is used per DESIGN.md.
- Search by employee ID uses the UUID primary key; no separate human-readable code was introduced.
- Employee self-profile is reachable via Settings → "Mening profilim"; the directory itself stays manager/admin-only.
