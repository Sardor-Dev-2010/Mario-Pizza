# OWNER Analytics Report

## Scope

OWNER retains independent `OwnerLayout`, `/owner/*`, all branch + employee analytics. OWNER only can see all `scoped_branch_ids`; `branch_id` can narrow but cannot widen. Backend `is_business_owner`, not `is_superuser` alone in application checks. No EMPLOYEE or MANAGER panel removed. `role=OWNER`. No `DESIGN.md` change.

## `OwnerDashboardPage` real KPIs

- `totalBranches`, `activeBranches`, `employees`, `active_employees`, `managers`, `todayPresent`, `todayLate`, `todayAbsent`, `todayPending`, `approval_rate`, `completion_rate`, `overdue_tasks`, `new_hires`.
- `onTime`, `donutRows`, `AttendanceDonutChart`, `AttendanceTrendChart`, `TaskStatusChart`, `WorkforceChart`, `BranchPerformanceChart`, `EmployeeStatistics`.
- `Payroll` `gross`, `net`, `bonuses`, `deductions`; only `APPROVED` + `CLOSED`; `null` `—`; no `DRAFT`, no `revenue`, no `profit`, no `rentability`, no `expenses`, no invented `0`.
- `BranchComparison` `employees`, `attendance_records`, `present`, `late`, `absent`, `attendance_rate`, `worked_minutes`, `worked_hours`, `tasks`, `task_completed`.
- `Employee Statistics` shared `EmployeeStatistics` `CSV`, filters, pagination, `check_in/out`, `schedule`, `attendance`, `branch`, `position`, `department` empty `—`.

## `AnalyticsOverviewPage` (`/owner/analytics` + `/manager/analytics` shared; OWNER verified)

- **Filters now connected**: `AnalyticsFilters params={filters} onChange={setFilters}`. `date_from`, `date_to`, `branch_id`; query key includes filters; server `scoped_branch_ids`.
- `AttendanceReport`, `AttendanceDonutChart`, `AttendanceTrendChart`, `TaskStatusChart`, `EmployeeStatistics`, `overview`, `tasks`.
- `AttendanceRate` remains backend `Attendance` `approval_rate` `present + rejected`, not `no schedule`; `DayOff` not invented. `onTime=present-late` is for chart only and **not** claimed as backend formula. `present`, `late`, `absent`, `pending` are separate actual fields.
- `Dam olish kunidagilar`, `Ish vaqti hali kelmagan`, `DayOff`, `NotScheduled`, `Bo‘lim`, `Discharged`, `Location`, `Revenue`, `Profit` `MISSING`, not fabricated.

## Other OWNER analytics

- `WorkforceAnalyticsPage`: `total_employees`, `active_employees`, `inactive_employees`, `new_hires`, `by_employment_status`, `WorkforceChart`, `DataTable`, `MISSING departures`; no `Ishdan chiqqanlar` fabrication. `EmploymentStatus.TERMINATED` is not equal verified per-day `DayOff`.
- `AttendanceAnalyticsPage`: `approval_rate`, `approved_check_ins`, `approved_check_outs`, `gps_verified_events`, `StatusChart`, `DataTable`, `StatusRow`, `employees`, `count`.
- `TaskAnalyticsPage`: `completion_rate`, `on_time_rate`, `overdue_tasks`, `average_completion`, `eligible_definition`, `StatusChart`, empty/error/loading.
- `BranchComparisonPage`: `BranchPerformanceChart` + `DataTable`, `Filial` filter, branch `branch_id`.
- `CompensationAnalyticsPage`: `Money`, `employees`, `gross`, `net`, `bonuses`, `deductions`, `period_status_rows`, `APPROVED` + `CLOSED`.
- `ProductivityAnalyticsPage`: only existing `ProductivityResult`, `ProductivitySnapshot`, `metric_rows`, `snapshot_count`, no invented KPI.
- `EmployeeAnalyticsView` / `EmployeeAnalytics` + `EmployeeHistory` + `EmployeeOverview` scoped `EmployeeAnalyticsView`, `calculate_employee_overview`, `task_total`, `task_completed`, `worked_minutes`, `worked_hours`, `late`, `absent`, `completed`, `break`, `average`, `scheduled`. Branch filtering fixed.
- `ReportsPage`: `Attendance`, `Lateness`, `WorkedTime`, `Coverage`, `Productivity`, `CSV`, `date`, `branch`, `empty`, `error`, `loading`, `recharts`. CSV header + `JSON.stringify`, no secrets. No `CSV` claim for `EmployeeStatistics` real OS saving beyond generated `Blob`, tested content.

## Business logic

No formula invented. `AttendanceReport` `present`, `late`, `absent`, `pending`, `worked_minutes`, `calculate_late_minutes`, `calculate_worked_minutes`. `present` includes `late`; `late` subset; `absent` means `REJECTED`, not every scheduled no-show. `DayOff`, `not_yet_scheduled`, `department`, `departures`, `revenue`, `profit`, `expenses`, `rentability`, `location`, `attachments`, `advance`, `recruitment analytics` not available. `Decimal` untouched. `Period` `monthBounds.from` + `today`, `Payroll` `APPROVED` + `CLOSED`; `null` vs `0`. Date range max 366 in backend `parse_period`; invalid/foreign `branch_id` rejected.
