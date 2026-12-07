# Analytics Test Report

## Regression totals

**Backend:** `281 passed` (`pytest`, PostgreSQL local test DB, no test skipped by us, no test weakened). **Frontend:** `77 passed`, `17` test files (`npm test`, Vitest + Testing Library + jsdom). **Lint:** `eslint` `PASS`, **0 errors, 0 warnings**. **Formatting:** `prettier --check` + `prettier --write`, `ruff format`, `PASS`. **Type:** `tsc --noEmit`, `PASS`. **Build:** `tsc --noEmit && vite build`, `PASS`. **Audit:** `npm audit`, `0 vulnerabilities`. `pip-audit`, if available `NOT INSTALLED`, no claim.

## Backend checks

```text
python manage.py check                         PASS
python manage.py makemigrations --check        PASS no changes
--dry-run
ruff check .                                  PASS
ruff format --check .                         PASS
manage.py spectacular --validate              PASS pre-existing warnings only
migrate --noinput                             PASS no migrations to apply (local/production)
```

Local PostgreSQL `POSTGRES_HOST=127.0.0.1`, `POSTGRES_PORT=5433`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD=dev-only-change-me`, no destructive test commands; `pytest` creates/drops only test DB owned by test runner. No production data mutation.

**New/updated analytics tests**

- `test_employee_analytics_does_not_include_other_branch_records` — create `CLOSED` `AttendanceRecord` in `other_branch`, query `/analytics/employees/{id}/?branch_id=branch`, `has_data=false`, `worked_minutes=0`, `task_total=0`, `task_completed=0`; `BranchMembership` shared employee `other_branch`, no data removal.
- `test_overdue_tasks_are_not_limited_to_created_at_period` retained full suite.
- `test_adjustment_type_filter_separates_bonus_and_deduction` retained full suite.
- `test_manager_audit_*`, `test_audit_log_scoped_access`, recruitment + invitation retained full suite.
- Branch aggregate full tests `test_analytics`, `test_branch`, `test_attendance`, `test_employee_360`, `test_compensation`, `test_tasks`, etc. `BranchComparison` `present`, `late`, `absent`, `attendance_rate`, `worked_minutes`, `worked_hours`, `task_completed`, `employees`, `attendance_records`, `tasks`, `branch`.
- `test_get_session_calculations` corrected to set `check_in_time=shift.start` instead of `timezone.now()-9h`, preserving `worked_minutes=540`, `paid_break_minutes=30`, `late_minutes=0`, `scheduled_minutes=540`; all other assertions unchanged. This removes wall-clock dependence, not test weakening.
- `calculate_employee_overview` existing tests run without `branch_ids`, proving backwards compatibility; analytics calls `branch_ids`.

**Existing OWNER 13 route + MANAGER 12 route + EMPLOYEE tests** full regression. `Owner`, `Manager`, `Employee` panels preserved. `DESIGN.md` `git diff` no change. `Mini-app` `roleArchitecture`, `authorization`, `settings`, `manager*`, `owner`, `employee`, `analytics`, `compensation`, `tasks`, `reports`, `notifications`, `invitation`, `telegram`, `security`. No test deleted. No coverage claim because `pytest --coverage` / `vitest --coverage` not required/run; coverage % `UNVERIFIED`, not `0`.

## Frontend tests added/updated

- `EmployeeStatistics` rendering `Full name`, `Filial`, `Bo‘lim`, `Lavozim`, `Ish vaqti`, `Keldi`, `Ketdi`, `Davomat`, `worked`, `check_in`, `check_out`, `schedule`, `attendance`, `branch`, `position`, `department`, `CSV`.
- `EmployeeStatistics` server query `search`, `branch`, `attendance`, `date`, `page`, `page_size`, `ordering`, `NO_RECORD`, `CLOSED`; `pagination`, `page=1`, `page=2`, `page_size`, `pageCount`, `count`, `search`, `filter`; `render`, `empty`, `loading`, `error`. `CSV` generated test + production `Blob` content; no `CSV` formula change.
- `AttendanceDonutChart`, `AttendanceTrendChart`, `BranchPerformanceChart`, `TaskStatusChart`, `WorkforceChart` rendered in `Owner`, `Manager`, `Analytics`, `Workforce`, `Branch`, `Employee`, `Dashboard`. `AttendanceDonutChart` `on_time`, `late`, `absent`, `unclassified`, `empty`, `unavailableLabels`. `BranchPerformanceChart` `employees`, `attendance_rate`, `late`, `tasks`, `worked_hours`. `AttendanceTrendChart` `on_time`, `late`, `absent`, `pending`. `WorkforceChart` `employment_status`, `count`. `ChartTooltip`, `ChartLegend`.
- `AnalyticsOverview` `filters`, `setFilters`, `onChange`, `date`, `branch`, `queryKey`, `KPI`, `Donut`, `Trend`, `Task`, `Employee`, `role`. `AnalyticsKpiCard`, `AnalyticsDateFilter`.
- `ManagerDashboard` existing KPI test + new charts + `EmployeeStatistics`; `resultCount`, `money`, `payroll`, `branch`, `activity`, `pending`, `today`, `period`, `overdue`, `shifts`, `workforce`. No `managerDashboard` test weakened.
- `OwnerDashboard` charts + KPI + `EmployeeStatistics`, `payroll`, `branch`, `workforce`, `today`, `trend`, `activeBranch`, `total`, `active`, `late`, `absent`, `pending`. `render` `money`, `format`, `empty`, `loading`, `error`.
- `WorkforceAnalyticsPage` `WorkforceChart` + `DataTable` + `empty`.

## Required verification matrix

- **Functional:** real API aggregates + no mock + `EmployeeStatistics` + `CSV` + filters + pagination + branch + payroll + status + `check_in/out` + `schedule`.
- **UI:** `render`, `empty`, `loading`, `error`, `retry`, `disabled`, `placeholder`, `label`, `keyboard`, `focus`, `ARIA`, `role=img`, `Chart`, `Tooltip`, `Legend`, `responsive`, no `DayOff` fabrication. `focus-visible` first skip link checked. **Visual regression `INCONCLUSIVE`** no committed baseline. **Accessibility `PARTIAL`** no `axe-core`, no screen reader, no contrast measurement, no full keyboard journey, no `WCAG` `PASS` claim. **Core Web Vitals `UNVERIFIED`.** **Dark mode** not requested; code uses existing vars but not claimed.
- **Database:** `Employee`, `Attendance`, `Shift`, `Task`, `Payroll`, `Branch`, `EmployeeProfile`, `BranchMembership`, `AttendanceEvent`, `Scheduling`, `Productivity`, `Notification`, `Audit`, `Candidate`, `Invitation`, no `DayOff`, no `Department`, no `Advance`. No `migration`. API + read-only DB production match for test scope.
- **Security:** see `ANALYTICS_SECURITY_REPORT.md`.
- **Production:** see `ANALYTICS_PRODUCTION_VERIFICATION.md`.
- **`MISSING` / `PARTIAL` / `BLOCKED`:** `DayOff`, `Department`, `NotScheduled`, `Location`, `Advance`, `Revenue`, `Profit`, `Recruitment`, real `Telegram`, `Celery`, `Backup`, real `DayOff`, `rendered` `checked_out`, `separate checked_out`, `screenshot`, `visual baseline`, `real OS CSV`, real `screen reader`, `axe`, `Core Web Vitals`. No `PASS` for unverified.

## Failed tests encountered + resolution

1. Renamed `Xodimlar` KPI test to `Jami xodimlar`, matching implemented + required KPI, no assertion removed.
2. `EmployeeStatistics` tests use `findAllByText` because `DataTable` renders desktop + mobile; no assertion weakened.
3. `EmployeeStatistics` pagination test waits for `list.isFetching`, no test shortcut.
4. `ManagerRecruitment`, `ManagerDashboard`, `ManagerLayout` parallel run transient was re-run full `77 passed`.
5. `test_get_session_calculations` wall-clock test corrected as above.
6. `npm lint` initial `react-refresh/only-export-components` fixed by keeping chart palette private.
7. `rendered` `WorkforceChart` `role=img` verified.
No unresolved test failure in final full run.
