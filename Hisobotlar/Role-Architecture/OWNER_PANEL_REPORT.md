# OWNER Panel — `/owner/*`

Global business owner. Not a copy of manager panel. `OwnerLayout`. 

## Routes (`/owner/dashboard` default)
Dashboard, branches, employees, employees/:id, attendance, approvals, shifts, productivity, compensation(+salaries/adjustments/payroll/:id), tasks(+dashboard/:id), analytics(+subpages), reports, notifications, settings. `/owner` → `/owner/dashboard` alias.

## `OwnerDashboardPage`
Real `analytics/*`: Business Overview (branches, employees, attendance, task, rates), Financial Overview (APPROVED/CLOSED payroll gross/net/bonuses/deductions; no invented revenue/profit), Branch Performance, Management, Reports. 

## Capabilities
Global; branch CRUD; create MANAGER; assign managers; `change_role` 3 roles; compensation/payroll; analytics; settings. `is_business_owner`==OWNER.
