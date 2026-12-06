# PHASE 6 — Employee 360 Repository Audit (Stage 1)

Audit date: 2026-12-05. No code changed before this audit.

## Baseline
| Check | Result |
|---|---|
| Root application directories | `backend/`, `mini-app/` only (plus docs/CI/infra, `Hisobotlar/`) |
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| Django check / migrations | clean / no pending changes |
| Backend tests | 138 passed |
| Frontend tests | 34 passed |
| TS / ESLint / Prettier / build | clean |

## Existing building blocks to reuse
- `accounts.User` — authoritative identity (UUID PK, username, telegram_id, full_name, email, role, is_active, date_joined).
- `accounts.EmployeeProfile` — already has `position`, `hire_date`, `notes` (job title/hire date exist).
- `accounts.BranchMembership` — branch assignment + branch role; active membership drives scoping.
- `branches.selectors` — `get_active_branch_ids`, `get_manager_branch_ids`.
- `attendance.services` — `calculate_worked_minutes`, `calculate_late_minutes`, `get_session_calculations`, `create_attendance_record`, `submit_attendance_event`, `approve_event`, break services.
- `attendance.selectors` — approved check-in/out, active break.
- `scheduling.models.Shift`, `productivity.models`, `audit.models.AuditLog` (append-only) + `audit.services.record_audit_event`.
- API conventions: thin `APIView`s, serializers, `common.api.paginated_response`, `extend_schema`, scoped permissions.
- Frontend: feature folders, TanStack Query, Zustand stores, shared UI (DataTable, Card, Badge, Dialog, feedback), RHF+Zod.

## Gaps found for Employee 360
| ID | Finding | Severity | Fix plan |
|---|---|---|---|
| E6-01 | No employment status beyond `is_active`; no phone field; no profile photo field | P1 | Add compatible fields on `EmployeeProfile` (`employment_status`, `phone`) with CHECK constraint + default ACTIVE; keep `is_active` synchronized via service |
| E6-02 | Employee directory exists at `/auth/employees/` but lacks sorting, ID search, and 360 metrics | P1 | Add `/api/v1/employees/` directory with server-side search/sort/filter/pagination; keep legacy aliases |
| E6-03 | No centralized Employee 360 overview service | P1 | Add `apps/accounts/services/employee_360.py` reusing attendance/scheduling services; single-pass aggregation |
| E6-04 | No history endpoints for attendance/shifts/breaks/productivity scoped per employee | P1 | Add dedicated read endpoints with permissions + pagination |
| E6-05 | No activity timeline from real records | P1 | Build from AuditLog + real domain records (events, breaks, shifts, memberships) |
| E6-06 | Profile update is admin-only, no manager branch-scoped edit, no audit, mass-assignment risk | P0 | Add service with explicit allowlist, permissions, transaction + AuditLog |
| E6-07 | No status transition endpoint/validation/audit | P1 | Add validated transition service + endpoint + AuditLog |
| E6-08 | No employee detail route in frontend | P1 | Add `/employees/:employeeId` with all sections |
| E6-09 | No tests for Employee 360 RBAC/IDOR/history calculations | P1 | Add backend negative + positive tests, frontend tests |

## Risks / decisions
- Do not add a second employee identity model.
- Do not duplicate attendance duration logic.
- Keep `AuditLog` append-only.
- No destructive DB operations; migration must be additive/backward-compatible.
- Future modules (Compensation, Tasks, Analytics, Recruitment) get extension points only — no premature implementation.

## Module tracker
| Module | Status |
|---|---|
| Employee 360 | IN PROGRESS |
| Compensation Management | NOT STARTED |
| Task Management | NOT STARTED |
| Advanced Analytics | NOT STARTED |
| Recruitment | NOT STARTED |
