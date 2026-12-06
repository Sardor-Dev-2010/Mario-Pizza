# EMPLOYEE Panel — `/employee/*`

Self-service. `EmployeeLayout`. `/employee/dashboard`. 

## Routes
dashboard, attendance, shifts, tasks(+my/:taskId), productivity, compensation(+me), profile/settings, notifications, branches. 

## `EmployeeDashboardPage`
Reuses `EmployeeDashboard`. My Attendance, My Shifts, My Tasks, My Productivity, My Profile, Notifications, My Compensation. 

## Scope
Only self; no management UI; no other employees; compensation self. 403 backend. UI `RolePanelGuard panel="employee"`; no ADMIN/owner features.

## Mobile
Responsive; min touch targets; Design System; DESIGN.md unchanged.
