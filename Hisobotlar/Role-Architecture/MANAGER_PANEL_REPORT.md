# MANAGER Panel — `/manager/*`

Filial menejeri. Faqat biriktirilgan filiallar. `ManagerLayout`. `/manager/dashboard`. 

## Routes
dashboard, employees(+:id), attendance, approvals, shifts, branches, productivity, compensation(+adjustments/payroll/:id), tasks(+dashboard/:id), analytics(+branches), reports, notifications, settings.

## `ManagerDashboardPage`
Reuses `ManagerDashboard` (not rewritten). Branch Overview, Workforce, Operations, scoped Compensation, scoped Analytics.

## Employee creation
`POST /api/v1/employees/`: only own branches; role ignore→EMPLOYEE; MEMBER; audit. Can't create MANAGER/OWNER; can't assign other branch; can't change roles.

## Scope
`get_manager_branch_ids`; cross-branch → 403; no global; no OWNER. UI `RolePanelGuard panel="manager"`.
