# Role Security Report — strict 3 roles

## Frontend UX-only
`RolePanelGuard`+`AuthGuard`. backend authoritative. cross-panel blocked. unknown role→employee + no global. logout `queryClient.clear`. No ADMIN/SYSTEM_ADMIN/etc. 

## Backend
`is_business_owner==OWNER`; not `is_superuser`. Django superuser technical admin only. Manager branch scope; employee self. `EmployeeCreateSerializer` strips role; `create_employee` forces EMPLOYEE + own branch. `change_role` owner-only + `Role.values`. `EmployeeRoleSerializer` choices=3. Unknown role→400. 

## IDOR / cross-branch / escalation (tests PASS)
- manager can't view/edit other branch; manager can't create branch; manager can't `change_role`.
- manager can't create MANAGER/OWNER/ADMIN; created→EMPLOYEE own branch.
- employee self-only; compensation/tasks-reports→403.
- `tests/api/test_role_architecture.py`, `test_rbac_permissions`, `test_employee_360`, analytics IDOR.
- `tasks/services/reports.py` `_scoped`, `is_business_owner`, not EMPLOYEE-only-block. 

## Real HTTP
OWNER compensation 200; EMPLOYEE 403; OWNER branches/employees 200; employee self 200; `/health` `/api/schema` `/api/docs` 200. No JWT/secret in source/reports. 

## Django admin
`is_staff`/`is_superuser` technical; NOT business scope. No 4th panel.
