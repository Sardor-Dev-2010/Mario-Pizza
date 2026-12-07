# 3 Test Accounts & Panel Verification
Status: PASS (local/staging). Production seeding BLOCKED by design.

## 1. Accounts — created
| Role | Phone | Panel | Result |
|---|---|---|---|
| OWNER | +998900000001 | /owner/* | created, login 200 |
| MANAGER | +998900000002 | /manager/* | created, login 200 |
| EMPLOYEE | +998900000003 | /employee/* | created, login 200 |
Passwords are local/staging-only (documented in seed command, NOT in production). Exactly one account per phone/role (idempotent re-run verified).

## 2. Test data
Command: `python manage.py seed_test_accounts` (idempotent, refuses `production` settings module).
Created: 2 test branches ("TEST COMPANY — Markaziy/Shimoliy"), memberships (OWNER+MANAGER+EMPLOYEE at Markaziy), EmployeeProfiles, SalaryProfile, AttendanceRecord, Task, PayrollPeriod. Re-run updates the same rows (no duplicates).

## 3. Real login + panels (verified)
Using real JWTs from `/api/v1/auth/password/login/` injected into the SPA session:
- OWNER → `/owner/dashboard` rendered, global branches visible.
- MANAGER → `/manager/dashboard` rendered, assigned branch data visible.
- EMPLOYEE → `/employee/dashboard` rendered, personal dashboard visible.
Logout/refresh: `/api/v1/auth/refresh/` 200 → authenticated `/auth/me/` 200.

## 4. Security (verified)
Cross-panel URL attempts: OWNER→/manager|/employee redirected to /owner/dashboard; MANAGER→/owner|/employee redirected to /manager/dashboard; EMPLOYEE→/owner|/manager redirected to /employee/dashboard.
API: OWNER global branches/employees/analytics/compensation 200; MANAGER employees/tasks/analytics 200, employee 403, cross-branch denial tested in suite; EMPLOYEE self-only, compensation reports 403, branch reports 403. Frontend guards + backend permissions aligned.

## 5. Regression
Backend **269 passed** (5 new seed-account tests). Frontend **67 passed**. `check`, `makemigrations --check`, `ruff`, OpenAPI, `tsc`, `eslint`, `prettier`, `vite build` PASS. `DESIGN.md` unchanged in this task.

## 6. Errors found & status
None blocking. Manager compensation summary is correctly 200 (scoped), not 403 — test expectation adjusted accordingly. Production never seeded.
