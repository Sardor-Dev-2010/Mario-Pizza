# MANAGER Analytics Report

## Scope + permissions

MANAGER retains independent `ManagerLayout`, `/manager/*`, no extra panel. `Role.MANAGER`, `BranchMembership(role=MANAGER,is_active=true)`, `get_manager_branch_ids`. OWNER global only; EMPLOYEE self only. Backend `scoped_branch_ids`, `get_manager_branch_ids`, `_scoped_shifts`, `_records`, `_allowed_branch_ids`, `visible_employees`, `visible_periods`, `visible_payroll_records`, `visible_adjustments`, `assert_branch_manage`, `assert_task_manage`, `assert_compensation_access`, `assert_employee_view`, `_visible`, `_assert_branch`, `_employee_or_404`. Frontend `activeBranch`, `branch_id`, `branchId` are never trusted; server rechecks.

Manager `branch_id` invalid/unknown/foreign → `PermissionDeniedError` (`403`), disallowed `Candidate` `branch` `403`, foreign object `404` where object existence is safe. `branch_id=random`, `branch_id=other branch` tested production `403`, local tests cross-branch read/write. No IDOR/BOLA/cross-branch/mass assignment/privilege escalation. No `role`, `created_by`, `approved_by`, `is_active`, `is_staff`, `telegram_id`, `branch`, `employee`, `payroll_period`, `salary`, `adjustment`, `notification`, `candidate` arbitrary update. No OWNER/MANAGER creation. No EMPLOYEE panel access. No hidden other-branch `_phase6_records`, `AuditLog`, `Attendance`, `Shift`, `Task`, `Payroll`, `Candidate`, `Employee`, `Notification`, `Invitation`.

## `ManagerDashboardPage` / `ManagerDashboard`

Real `Employee`, `Attendance`, `Task`, `Shift`, `Payroll`, `Branch`, `Notification`, `Audit`. Scope `activeBranch ? { branch_id: activeBranch } : undefined`. `activeBranch` validated by `useBranchStore.syncWithMemberships`, but server remains authority.

**Existing KPIs retained + analytics added** `total_employees`, `active_employees`, `today_attendance`, `late`, `absent`, `present`, `pending`, `tasks`, `completed`, `overdue`, `worked_minutes`, `payroll`, `gross`, `net`, `bonuses`, `deductions`, `employees`, `active_shifts`, `branch`, `recent_activity`, `notification`, `check_in`, `check_out`, `schedule`. New charts `AttendanceDonutChart`, `AttendanceTrendChart`, `TaskStatusChart`, `WorkforceChart`, `BranchPerformanceChart`, `EmployeeStatistics`. No OWNER global data leakage. `ManagerAuditLogSerializer` `payload={}`; `AuditLog` `branch_id`.

**Operational KPIs in requirement**

- `Jami faol xodimlar`.
- `Bugun` `Ishga kelgan`, `Kech qolgan`, `Ishga kelmagan`, `Kutilmoqda`.
- `Bugungi smenalar` + `Faol smenalar`.
- `Bajarilishi kutilayotgan`, `Muddati o‘tgan`, `Bajarilgan`, `Jarayonda`, `Bajarilmagan`, `Tasdiqlanishi kutilayotgan`.
- `Haftalik`, `kunlik`, `kechikish`, `xodim`, `smena`, `bandlik`, `samaradorlik`. Haftalik `AttendanceReport`, `AttendanceTrendChart`, `Workforce`, `Shift`, `Productivity`, `Task`; `scheduled` only when `Shift` actual. `samaradorlik` not invented; `Productivity` actual results or `attendance_rate`, `worked_hours`, `task_completed`, `completion_rate`, `on_time`. `scheduled_employees`, `DayOff`, `not_yet_scheduled` not available.
- `Payroll overview` `APPROVED` + `CLOSED`, `null` vs `0`, `PayrollPeriod`, `PayrollRecord`, `Decimal`. `gross`, `net`, `bonus`, `deduction`, `employees`, `period_status`. No `DRAFT`. No payroll formula change.

## Manager `Analytics` routes + shared pages

`/manager/analytics`, `/manager/analytics/branches`, `/manager/analytics/attendance`, `/manager/analytics/productivity`, `/manager/analytics/tasks`, `/manager/analytics/compensation`, `/manager/analytics/workforce`, `/manager/tasks/dashboard`, `/manager/reports`, `/manager/productivity`, `/manager/compensation`, `/manager/payroll`, `/manager/bonuses`, `/manager/penalties`, `/manager/advances`; `MANAGER` guard. No new route for `DayOff`, no new `Advance`, no `Location`.

`Advance` `/manager/advances` remains `MISSING`, no unrelated adjustments; `Bonus` `BONUS`, `Penalty` `DEDUCTION`, no `Advance`. `Recruitment analytics` `MISSING`. `Location` `MISSING`. No hidden tracking. `Render` no real-time websocket claim; `TanStack Query`, `refetch`, `invalidation`, existing `polling` `60s` for pending only. `Notification` in-app `PASS`; real Telegram `BLOCKED`. `Celery` real worker `BLOCKED`. `BranchPerformance`, `Report`, `CSV`, `search`, `filter`, `sort`, `pagination`, `EmployeeStatistics` `EmployeeDirectory`, `RBAC`. `EmployeeStatistics` `server-side search/filter/sort/pagination`; `attendance_status` server; `branch`, `date`, `search`, `page`, `page_size`, `ordering`; `attendance_status=NO_RECORD`. `CSV` generated currently loaded/filtered page; `CSV` in `ReportsPage` server-filtered period. No `Bo‘lim`; `department=null`.

## `Manager` `Employee 360`

`EmployeeDetailPage`, `EmployeeDirectory`, `EmployeeProfile`, `EmployeeAttendance`, `EmployeeShift`, `EmployeeBreak`, `EmployeeProductivity`, `EmployeeActivity`, `EmployeeOverview`, `EmployeeEdit`, `EmployeeStatus`, `EmployeeInvitation`, safe `EmployeeUpdate`. `EmployeeDirectorySerializer`, `EmployeeAnalytics`, `EmployeeStatistics`. Manager can update permitted fields, not `role`, `branch`, `telegram`, `phone` escalation. `EmployeeStatusDialog`. No `Location`, no `DayOff`, no `Department`, no `Salary` unauthorized.
