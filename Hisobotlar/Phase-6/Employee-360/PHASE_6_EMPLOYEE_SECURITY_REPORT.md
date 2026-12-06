# PHASE 6 — Employee 360 Security Report

## Authorization matrix (verified by negative tests)
| Action | Employee | Manager | Admin |
|---|---|---|---|
| View own profile | Yes | Yes | Yes |
| View another employee | No (404) | Assigned branches only | Yes |
| Edit own permitted fields | No directory access; Settings handles own data | Yes | Yes |
| Edit another employee | No (404) | Assigned branches only | Yes |
| Attendance / history | Own via self-profile | Assigned branches | Yes |
| Productivity | Own permitted data | Assigned branches | Yes |
| Change role | No (403) | No (403) | Yes |
| Change status | No (403/404) | Assigned branches | Yes |

## Controls implemented
- `visible_employees()` / `get_employee_for_user()` restrict every read by role and active branch membership.
- `assert_employee_view()` / `assert_employee_edit()` object-level checks in the service layer; views stay thin.
- `update_employee()` uses an explicit allowlist — `role`, `is_active`, branch permissions and privileged identity fields cannot be mass-assigned (tested).
- `change_role()` is admin-only; `change_status()` validates enum values and synchronizes `is_active`.
- Sensitive operations create `AuditLog` entries: profile update, branch assignment, status transition, role change (append-only model preserved).
- Directory filters cannot escape scope: a `branch_id` outside the manager's memberships returns an empty, scoped queryset.
- All IDs are UUID path converters; invalid UUIDs are rejected by the router; all query params are validated/whitelisted.
- Frontend permission flags are UX-only; backend remains the sole authority. Employees cannot open the directory; they can open only their own profile via Settings.
- No internal security fields (password hashes, permission internals) are serialized.

## Test evidence
`tests/api/test_employee_360.py` — 21 tests including negative IDOR/role/branch cases; full backend suite 159 passed. No authorization test was skipped.

## Residual risks
- Manager status-change policy follows the existing manager branch authority; organizations needing a stricter "admin-only termination" rule should add that business constraint explicitly.
- Employment status is stored on `EmployeeProfile`; `User.is_active` remains the authentication flag and is synchronized by the service only. Direct database edits outside the service could desynchronize them.
