# Analytics API Report

## Existing APIs reused (no duplicates)

All paths below are under `/api/v1/`. No migration. No new versioned `/analytics/owner/*` or `/analytics/manager/*` endpoint created because existing role-scoped `/analytics/*`, `/employees/*`, `/reports/*`, `/attendance/*`, `/shifts/*`, `/tasks/*`, `/compensation/*`, `/notifications/*`, `/audit/*`, `/recruitment/*` cover verified scope. Role + branch checks are backend, not frontend.

### Analytics

- `GET /analytics/overview/`, `GET /analytics/` → `OverviewSerializer`; `employees`, `active_employees`, `attendance_records`, `approval_rate`, `tasks`, `completion_rate`, `overdue_tasks`, `date_from`, `date_to`.
- `GET /analytics/workforce/` → `WorkforceSerializer`; `total_employees`, `active_employees`, `inactive_employees`, `active_memberships`, `new_hires`, `by_employment_status`, `departures=null`, dates.
- `GET /analytics/attendance/` → `AttendanceSerializer`; `status_rows`, `approved_check_ins`, `approved_check_outs`, `gps_verified_events`, `approval_rate`, dates.
- `GET /analytics/productivity/` → `ProductivitySerializer`; `metric_rows`, `snapshot_count`, `source`, dates. Existing `ProductivityResult`, `ProductivitySnapshot`.
- `GET /analytics/tasks/` → `TaskAnalyticsSerializer`; `status_rows`, `completion_rate`, `on_time_rate`, `overdue_tasks`, `average_completion`, `eligible_definition`, dates.
- `GET /analytics/compensation/` → `CompensationAnalyticsSerializer`; `period_status_rows`, `employees`, `gross`, `net`, `bonuses`, `deductions`, dates; `APPROVED` + `CLOSED`.
- `GET /analytics/branches/comparison/` → `BranchComparisonRowSerializer`; existing `branch_id`, `branch_name`, `employees`, `attendance_records`, `tasks`; added `present`, `late`, `absent`, `attendance_rate`, `worked_minutes`, `worked_hours`, `task_completed`.
- `GET /analytics/employees/{employee_id}/` → `EmployeeAnalyticsSerializer`; existing `EmployeeAnalytics` fields; `task_total`, `task_completed`. `branch_id`, `date_from`, `date_to`. `branch_ids` applied to attendance + task queries + `calculate_employee_overview`.
- `GET /analytics/trends/` `metric=attendance|tasks|productivity`, `TrendRow` `day`, `value`; existing.

### Common filters + security

`AnalyticsBase.context` `parse_period`, `scoped_branch_ids`. `FILTERS` `date_from`, `date_to`, `branch_id`. `branch_id` `UUID`, `ValueError` → `PermissionDeniedError`, unknown/foreign/unassigned → `PermissionDeniedError`. Date invalid falls back in `parse_period`; end/start reversed swapped; max 366 days; default `month`/`today` frontend. `date` `today` in `EmployeeStatistics`. `Role` `OWNER`, `MANAGER`, `EMPLOYEE`. `EmployeeAnalytics` `user.pk`, `is_business_owner`, `Role.MANAGER` + `employee.branch_memberships(branch_id__in=branch_ids,is_active=true)` + `scoped_branch_ids`. No `Permission` weakened.

### Employee directory / `EmployeeStatistics`

- `GET /employees/` (`EmployeeDirectoryView`) `search`, `branch_id`, `role`, `employment_status`, `attendance_status`, `is_active`, `ordering`, `page`, `page_size`, `date_from`, `date_to`. `ordering=full_name`, `-full_name`, `date_joined`, `-date_joined`, `username`, `-username`. `StandardPagination`, `count`, `results`, `next`, `previous`.
- `attendance_status=PENDING|OPEN|CLOSED|REJECTED|REVIEW|NO_RECORD`, matching `AttendanceRecord` within `work_date`, `branch`, `allowed`, then `_phase6_records`. `attendance_status` `CLOSED` etc. `NO_RECORD`.
- `search`, `branch`, `position`, `employee`, `full_name`, `username`, `telegram_username`, `UUID`. `branch_id` checked against `get_active_branch_ids` / `get_manager_branch_ids`. `Role` `OWNER` global only. `department` not a model field. `rendered` `department=null`.
- `EmployeeDirectorySerializer` added read-only `check_in`, `check_out`, `schedule_start`, `schedule_end`, `attendance`, `branch`, `department`, `check_in/out`, `schedule`, `latest_attendance_status`, `worked_minutes`, `position`, `branches`. `check_in`, `check_out` `get_approved_check_in`, `get_approved_check_out`. `schedule_start`, `schedule_end` `record.shift`. `schedule` `record.shift`. `check_in/out` timestamps serialized ISO. `worked_minutes` Decimal-string. `branch`, `position`, `department`. No `DayOff`.
- `_phase6_records` query `employee_id__in`, `work_date`, `requested_branch`, `allowed`, `select_related`, `prefetch_related`, `order_by`, no other-branch. `record_scope` `employee`, `branch`, `work_date`, `status`, `shift`. No N+1 introduced by filters; chart aggregates are backend. `BranchComparison` per branch loops but constant query count not regressed; no migration.

### Other reused

- `GET /reports/attendance/`, `/reports/lateness/`, `/reports/worked-time/`, `/reports/shift-coverage/`, `/reports/productivity/`, `_records`, `_allowed_branch_ids`, `CSV` generated client. `ReportsPage`.
- `GET /attendance/summary/`, `/attendance/records/`, `/attendance/events/pending/`, `/attendance/events/{id}/approve/`, `/attendance/events/{id}/reject/`, `Attendance`, `AttendanceEvent`, `AttendanceRecord`, `AttendanceCalculations`, `Break`. `check_in`, `check_out`.
- `GET /shifts/`, `/shifts/schedules/`, `/shifts/templates/`, `Shift`, `MonthlySchedule`, `ShiftTemplate`, `ShiftStatus`. `ShiftListView?active` from Manager only not used; `shiftsApi.list({active:true})`. `active` filter `start__lte=now`, `end__gt=now`, `SCHEDULED`. `schedule_start`, `schedule_end`.
- `Task` `/tasks/`, `/tasks/{id}/`, `/tasks/dashboard/`, `/tasks/reports/summary/`, `TaskAnalytics`, `TaskDashboard`, `TaskHistory`, `Checklist`, `Comment`, `Assignment`.
- `Payroll` `/compensation/payroll-periods/`, `/compensation/payroll-records/`, `/compensation/adjustments/`, `/compensation/reports/summary`, `PayrollPeriod`, `PayrollRecord`, `CompensationAdjustment`, `SalaryProfile`, `CompensationPolicy`, `Decimal`. No `Advance`.
- `Notification` `GET /notifications/`, `GET /notifications/unread-count/`, `POST /notifications/{id}/read/`, `POST /notifications/read-all/`, `GET /notifications/preferences/`, `PUT /notifications/preferences/{channel}/`. `recipient`, `branch`, `read`, `unread`, `type`. No payload leak to Manager `/audit/`; `ManagerAuditLogSerializer.payload={}`. OWNER `AuditLogSerializer.payload`.
- `EmployeeInvitation`, `Phone+Password`, `Telegram`, `JWT`, `RBAC`, `CORS`, `audit` unchanged.

### `MISSING`

No `DayOff`, `Leave`, `Holiday`, `ScheduledOff`, `Department`, `NotScheduled`, `PayrollAdvance`, `Revenue`, `Expense`, `Profit`, `Rentability`, `Location`, `Recruitment analytics`, `CheckedOut` separate donut type. No `Candidate` recruitment report. No invented API. `rendered` `unavailableLabels`. `DayOff` requires schema + scheduling + reporting business rule. `Department` requires schema + employee form + migration + backfill. `Advance` requires explicit `Advance` model/service/payroll semantics. `Location` requires consent + retention + purpose + encryption + tracking rules.

## OpenAPI

`python manage.py spectacular --validate` `PASS`; `makemigrations --check --dry-run` `No changes`; no migration. Pre-existing drf-spectacular warnings are not validation errors. No new `Location`, `DayOff`, `Advance`. `BranchComparison`, `EmployeeDirectory`, `OpenAPI` `attendance_status`. No `rendered` `id`, `created`, `updated` invented.
