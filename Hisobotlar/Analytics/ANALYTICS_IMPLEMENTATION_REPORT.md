# Analytics Implementation Report

## Audit

Current OWNER + MANAGER analytics were re-audited before changes. Existing `AnalyticsOverview`, `Workforce`, `Attendance`, `Productivity`, `Task`, `Compensation`, `BranchComparison`, `Employee`, `Reports`, `ManagerDashboard`, `OwnerDashboard`, `AnalyticsShared`, `apps.analytics`, `apps.attendance`, `apps.scheduling`, `apps.tasks`, `apps.compensation`, `apps.branches`, and `apps.accounts` were reused. No analytics framework rewrite, no schema invention, no mock production data, no payroll formula change, no role/panel change, no `DESIGN.md` change.

Reference `/home/SardorDev2010/Downloads/Mario-Pizza.mp4` was available. Frames at 100/110/120 and 330/340/350 seconds were extracted. Direct image input is unsupported, so frames were inspected through OCR. Relevant reference structure observed: `Xodimlar statistikasi`, donut + KPI layout, date/filters, `Ishga vaqtida kelganlar`, `Ishga kelmagan`, `Ishga kech qolgan`, `Dam olish kunidagilar`, `Ishdan ketgan`, `Barcha xodimlar`, `Hisobotni olish`, table columns `Ism va familiya`, `Filial`, `Bo‘lim`, `Lavozim`, `Ish vaqti`, `Keldi`, `Ketdi`, `Davomat`. Sample names/numbers in reference were not copied.

## Shared components added/expanded

- `AttendanceDonutChart`: segmented Recharts `PieChart` + `Cell`, `innerRadius` + `outerRadius`, center `total`, `totalLabel`, `label`, `value`, interactive `ChartTooltip`, `ChartLegend`, empty state, `unavailableLabels`; no fabricated slices.
- `AttendanceTrendChart`: `LineChart` `on_time`, `late`, `absent`, `pending`; date label; real `AttendanceReport` rows.
- `BranchPerformanceChart`: `BarChart` `employees`, `attendance_rate`, `late`, `tasks`, `worked_hours`, plus table support; `branch_name`.
- `TaskStatusChart`: alias/reusable wrapper over `StatusChart`, real `status`, `count`.
- `WorkforceChart`: `BarChart` `employment_status`, `count`.
- `AnalyticsKpiCard`, `AnalyticsDateFilter`, `ChartTooltip`, `ChartLegend`.
- `EmployeeStatistics`: reusable `DataTable`; server `search`, `date`, `branch`, `attendance_status`, `page`, `page_size`, `ordering`; columns `full_name`, `branch`, `department`, `position`, `schedule_start/end`, `check_in`, `check_out`, `attendance`, `worked_minutes`; `CSV eksport`; `LoadingState`, `ErrorState`, `EmptyState`, pagination; honest `department=null`.
- `EmployeeDirectorySerializer` adds `check_in`, `check_out`, `schedule_start`, `schedule_end`, `attendance`, `branch`, `department`, `position`; `check_in/out` use only `APPROVED` check-in/out; `department` returns `null`, no inferred value.
- `EmployeeDirectoryView` attendance query now applies `branch_id`, allowed `branch_id__in`, `work_date` bounds, branch `CLOSED` etc. scope; `search_employees` supports `attendance_status`, including `NO_RECORD`; no other-branch `_phase6_records`.
- `BranchComparison` adds `present`, `late`, `absent`, `attendance_rate`, `worked_minutes`, `worked_hours`, `task_completed` in addition to `employees`, `attendance_records`, `tasks`, `branch_*`.
- `EmployeeAnalytics` passes `branch_ids` to `calculate_employee_overview`, `task_total`, `task_completed`; `calculate_employee_overview` accepts optional `branch_ids`; other existing Employee 360 calls remain unfiltered only when `branch_ids=None`.

## OWNER implemented

See `OWNER_ANALYTICS_REPORT.md`. No OWNER-only other branch leakage. `EmployeeAnalytics` formerly checked employee membership but computed all-branch records; confirmed leak fixed + regression test.

## MANAGER implemented

See `MANAGER_ANALYTICS_REPORT.md`. Manager uses `get_manager_branch_ids` + `scoped_branch_ids` + `_scoped` + `_visible` + `_assert_branch`; server rechecks `branch_id`, not frontend `activeBranch`. No extra panel/role.

## `MISSING` / `PARTIAL`

- `Day off` / `Dam olish kunidagilar`: `MISSING`. No `DayOff`, `Leave`, `Holiday`, `Weekend`, or per-day schedule-off table. No `day_off=0`, no inferred weekend, no fabricated category. `DayOff` chart slot rendered `ma’lumot yo‘q`, not `PASS`.
- `Bo‘lim` / `department`: `MISSING`. `EmployeeProfile` has `position`, not department; `department=null`, table `—`, CSV empty. Requirement met visually without inventing schema, not functional `PASS`.
- `Not scheduled` / `not_yet_scheduled`, explicit `checked_out` as separate donut category, `Dam`, `Ishdan ketgan`: `PARTIAL`. `check_out` + `CLOSED` + `check_out` time + `status=CLOSED` + `checked_out` employee query can show checked-out where approved; no separate schedule-off/not-scheduled breakdown. `checked_out` isn't invented from no check-in.
- `Location`: `MISSING`. No continuous tracking. `CheckInPanel` GPS only on explicit check-in/check-out; no hidden location.
- Revenue, expense, profit, rentability, sales: `MISSING`. No source; no fabricated financial chart. Payroll `APPROVED`/`CLOSED` only; `DRAFT` not shown as paid; `null` not converted to `0`.
- Recruitment analytics + advance analytics remain `MISSING`. Productivity uses existing results only.
- Real Celery/Telegram/bot + backup/restore + real Telegram + visual regression baselines remain `BLOCKED` as system-wide. No claim real Telegram delivery.

## No changes

No `mini-app/DESIGN.md`. No `EMPLOYEE` panel changes. No OWNER/MANAGER role changes. No `SMS OTP`, no `PhoneOTP`. Phone + Password + official Telegram `initData` + JWT + HMAC unchanged. No `Celery` formula changes. No database migration added. No mock. No secrets.
