# OWNER API & Backend Audit

**Scope:** every backend endpoint consumed by OWNER pages, plus permissions, serializers, services, and models behind them. Read-only.
**Global settings evidence:** `backend/config/settings/base.py:130-146` (pagination 20/max 100, throttles, `IsAuthenticated` default), `common/auth.py:9-28`, `common/permissions/roles.py:12-35`.

## Endpoint inventory (OWNER-facing)

| Frontend page | Method / path | Backend view | Serializer | Permission / scope | Model(s) | Status |
|---|---|---|---|---|---|---|
| Dashboard / Analytics | GET `/analytics/overview/` (alias `/analytics/`) | `analytics/views.py:40` | `OverviewSerializer` | `IsAuthenticated`; owner global | User, AttendanceRecord, Task | OK 200 |
| Analytics | GET `/analytics/workforce/` | `views.py:49` | `WorkforceSerializer` | `IsAuthenticated`; owner global | User, EmployeeProfile, BranchMembership | OK 200 |
| Analytics | GET `/analytics/attendance/` | `views.py:57` | `AttendanceSerializer` | as above | AttendanceRecord, Event | OK 200 |
| Analytics | GET `/analytics/productivity/` | `views.py:66` | `ProductivitySerializer` | as above | ProductivityResult/Snapshot | OK 200 |
| Analytics | GET `/analytics/tasks/` | `views.py:75` | `TaskSerializer` | as above | Task | OK 200 |
| Analytics | GET `/analytics/compensation/` | `views.py:84` | `CompensationSerializer` | EMPLOYEE blocked in service; owner global | PayrollRecord | OK 200 |
| Analytics | GET `/analytics/branches/comparison/` | `views.py:95` | none (array) | owner global | AttendanceRecord | OK 200, bare array |
| Analytics | GET `/analytics/trends/` | `views.py:117` | none (array) | owner global | multiple | OK 200, bare array |
| Departments analytics | GET `/analytics/departments/` | `phase22_views.py:28` | Phase22 serializer | OWNER/MANAGER inline gate | Department | OK 200 |
| Day-offs analytics | GET `/analytics/day-offs/` | `phase22_views.py:39` | Phase22 serializer | OWNER/MANAGER | DayOff | OK 200 |
| Advances analytics | GET `/analytics/advances/` | `phase22_views.py:48` | Phase22 serializer | OWNER/MANAGER | Advance | OK 200 |
| Reports | GET `/reports/attendance/` | `attendance/reports.py:50` | inline dict | `IsAuthenticated`; **EMPLOYEE branch-wide** | AttendanceRecord | OK 200 |
| Reports | GET `/reports/lateness/` | `reports.py:83` | inline dict | as above | AttendanceRecord, User | OK 200; privacy issue |
| Reports | GET `/reports/worked-time/` | `reports.py:117` | inline dict | as above | AttendanceRecord | OK 200; privacy issue |
| Reports | GET `/reports/shift-coverage/` | `reports.py:151` | inline dict | as above | Shift, AttendanceRecord | OK 200; cross-branch bug |
| Reports | GET `/reports/productivity/` | `reports.py:194` | inline dict | as above | ProductivityResult | OK 200 |
| Branches | GET/POST `/branches/` | `branches/api_views.py:31` | `BranchListSerializer`, `BranchWriteSerializer` | GET scoped; POST OWNER | Branch | OK |
| Branches | GET/PATCH `/branches/{id}/` | `api_views.py:75` | `BranchDetailSerializer` | GET scoped; PATCH OWNER | Branch, Geofence, Policy | OK |
| Branches | GET/POST `/branches/{id}/geofences/`, `/policies/` | `api_views.py:120,217` | geofence/policy serializers | manager/owner writes | Geofence, AttendancePolicy | GET OK; writes not API-tested |
| Departments | GET/POST `/departments/` | `departments/api_views.py:76` | `DepartmentSerializer` | `IsManagerOrAbove` | Department | OK |
| Departments | GET/PATCH/DELETE `/departments/{id}/` | `api_views.py:161` | same | branch write scope | Department | OK |
| Employees | GET/POST `/employees/` | `accounts/employee_views.py:63` | `EmployeeDirectorySerializer` | OWNER global / MANAGER branch / EMPLOYEE self | User, Profile, Membership | OK |
| Employees | GET `/employees/{id}/` + history routes | `employee_views.py:156-279` | 360 serializers | `assert_employee_view` / `assert_employee_edit` | User, Attendance, Task | OK |
| Employees | PATCH `/employees/{id}/status|role/`, invitation routes | `employee_views.py:302,325`, `invitation_views.py:24` | status/role/invitation serializers | OWNER-only role; manager branch | User, EmployeeInvitation | OK |
| Attendance | GET `/attendance/records/`, `/summary/`, `/events/pending/` | `attendance/api_views.py:54,151,103` | attendance serializers | self / manager branch / owner global | AttendanceRecord/Event | OK |
| Attendance | POST check-in/out, approve/reject, breaks | `attendance/views.py:44,112,169`, `api_views.py:124` | request serializers | self + object-level manager checks | Attendance*, Break, Approval | OK in tests; not exercised in browser |
| Shifts | GET `/shifts/`, `/templates/`, `/schedules/` | `scheduling/api_views.py:34,137,156` | scheduling serializers | self/branch/owner | Shift, Template, Schedule | OK |
| Shifts | POST `/shifts/create/` | `api_views.py:87` | `ShiftCreateSerializer` | manager/owner via service | Shift | OK in tests |
| Productivity | GET `/productivity/metrics|results|snapshots/` | `productivity/api_views.py:20,38,81` | productivity serializers | self for results/snapshots | Productivity* | OK |
| Compensation | GET/PUT `/compensation/policy/` | `compensation/views.py:77` | `PolicyUpdateSerializer` | PUT OWNER; GET any active member | CompensationPolicy | OK; inconsistent empty shapes |
| Compensation | GET/POST `/compensation/salaries/`, `/adjustments/`, `/ledger/` | `views.py:112,212,336` | respective serializers | `visible_*` selectors | SalaryProfile, Adjustment, Ledger | OK |
| Compensation | GET/POST `/compensation/payroll-periods/`, `/records/` | `views.py:417,506` | payroll serializers | service gates | PayrollPeriod, PayrollRecord | OK; force path broken |
| Compensation | GET/POST `/bonuses/`, `/penalties/` | `phase23_views.py:105,121` | `AdjustmentSerializer` for GET only | `visible_adjustments` | Adjustment | **POST bypasses serializer** |
| Compensation | GET `/compensation/reports/{summary,branches,payroll}/` | `views.py:601` | inline | EMPLOYEE blocked | PayrollRecord | OK 200 |
| Tasks | GET/POST `/tasks/`, `/tasks/dashboard/`, `/tasks/reports/{name}/` | `tasks/views.py:66,371,379` | task serializers | `visible_tasks`, report role gates | Task, Assignment | OK |
| Tasks | GET/PATCH/POST `/tasks/{id}/...` | `views.py:151-321` | task serializers | `task_for_user`, workflow services | Task, Checklist, Comment, AuditLog | OK |
| Day-offs | GET/POST `/day-offs/`, actions | `dayoffs/api_views.py:192,283,367` | `DayOffWriteSerializer` | self/manager/owner | DayOff, Shift | OK |
| Advances | GET/POST `/advances/`, actions incl. `mark-paid` | `advances/api_views.py:206,292,355` | `AdvanceWriteSerializer` | self/manager/owner; reviewer check | Advance, Adjustment, Period | OK; payroll mismatch risk |
| Audit | GET `/audit/` | `audit/api_views.py:60` | `AuditLogSerializer` (OWNER), `ManagerAuditLogSerializer` | OWNER/MANAGER inline | AuditLog | OK 200, paginated |
| Recruitment | GET/POST/PATCH `/recruitment/candidates/` | `recruitment/api_views.py:57,95` | Candidate serializers | OWNER all / MANAGER branch / EMPLOYEE none | Candidate | OK 200, paginated |
| Face | GET/POST `/face/consent/`, POST `/face/consent/withdraw/` | `faceverification/api_views.py:85,103` | `BiometricConsentSerializer` | self | BiometricConsent | **500 in running environment** |
| Face | GET/POST `/face/enrollment/`, POST `/face/verify/` | `api_views.py:112,140` | face serializers | `assert_employee_view` | FaceEnrollment, FaceVerificationResult | Source OK; mock adapter |
| Notifications | GET/POST `/notifications/...` | `notifications/api_views.py:24-120` | notification serializers | recipient=self | Notification, Preference | OK |

## Functional / correctness findings

| ID | Endpoint / file | Issue | Severity | Impact | Recommendation |
|---|---|---|---|---|---|
| A-01 | `/face/consent/`; `apps/faceverification/consent.py:10-19` | Running backend has no valid `FACE_CONSENT_TEXT_PATH`; endpoint raises `ImproperlyConfigured` → 500. | HIGH | OWNER/MANAGER/EMPLOYEE face UI fails to load; attendance page logs errors. | Set the env/path at deploy/start and return a controlled 503/empty state instead of HTML 500. |
| A-02 | `/reports/*`; `attendance/reports.py:22-29` | `date.fromisoformat()` unguarded; malformed `date_from` → HTTP 500; no range cap. | HIGH | Easy 500 from filter input. | Validate to domain error + cap range. |
| A-03 | `/reports/shift-coverage/`; `reports.py:172-183` | `checked_in` queryset has no branch filter. | HIGH | Cross-branch contamination in OWNER coverage numbers. | Apply `_allowed_branch_ids()` to the checked-in queryset. |
| A-04 | `/bonuses/`, `/penalties/`; `phase23_views.py:51-102` | Raw `request.data`, `float(amount)`, string dates, reason_code coerced to `OTHER`. | HIGH | Two write paths with different validation; invalid data can enter Adjustment. | Route through `AdjustmentCreateSerializer`. |
| A-05 | `/compensation/payroll-periods/{id}/calculate/?force=true`; `services/payroll.py:104-130,228-244` | Creates rows violating `(payroll_period, employee)` unique constraint. | CRITICAL | Forced recalculation fails. | `update_or_create` in a transaction; add `force=True` test. |
| A-06 | `/advances/{id}/mark-paid/`; `api_views.py:497-507` | Allows linking to CALCULATED/PENDING_APPROVAL/APPROVED period; deduction is not in existing payroll record. | CRITICAL | Two OWNER KPIs disagree. | Reject non-DRAFT periods or force recomputation. |
| A-07 | `/compensation/ledger/`; `views.py:395-413` | `event_totals` sums every positive status-transition row; not a net amount. | HIGH | Misleading financial total. | Sum only final/approved effects or rename metric. |
| A-08 | `/compensation/policy/`; `views.py:83-90` | Returns `[]` with no branch, `null` with no policy, object otherwise; schema says `{200: None}`. | MEDIUM | Inconsistent client contract. | One envelope always. |
| A-09 | `/analytics/` vs `/analytics/overview/` | Duplicate alias; frontend uses only overview. | LOW | Dead endpoint. | Keep alias as redirect/deprecate. |
| A-10 | `/auth/employees/*` vs `/employees/*` | Duplicate employee CRUD; old client service has no importers. | LOW | Two authorities for the same data. | Remove dead client service; document legacy API deprecation. |
| A-11 | Most list endpoints | Mixed paginated envelope vs bare arrays (`geofences`, `policies`, `templates`, `schedules`, `pending events`, preferences, reports). | MEDIUM | Clients cannot assume shape. | Standardize on `paginated_response` where lists can grow. |
| A-12 | `BranchListSerializer.get_employee_count/get_geofence_count`; `branches/api_serializers.py:68-72` | N+1 per branch. | MEDIUM | Slow branch list at scale. | Annotate counts in queryset. |
| A-13 | `analytics/services.py:241-285`, `phase22_services.py:89-95` | Per-record/per-employee Python loops re-query policies and attendance. | MEDIUM | Analytics latency grows with data. | Prefetch/annotate or batch policy lookups. |
| A-14 | `AuditLog` model | No DB indexes for filtered, date-ordered OWNER audit list. | MEDIUM | Slow audit page as table grows. | Add composite indexes on `(action,-created_at)`, `(entity_type,-created_at)`. |
| A-15 | `compensation/models.py:214-239`, `productivity/models.py:113-128` | No DB uniqueness for duplicate adjustments; ProductivityResult has no uniqueness at all. | HIGH | Duplicate financial/productivity rows inflate aggregates. | Add constraints; migrate only after audit of existing rows. |

## Response shape examples verified in browser

- `GET /analytics/overview/` → 200 object with `employees`, `active_employees`, `attendance_records`, `approval_rate`, `tasks`, `completion_rate`, `overdue_tasks`, `date_from`…
- `GET /analytics/branches/comparison/` → 200 bare array (3 rows).
- `GET /audit/` → 200 paginated object (`count`, `next`, `previous`, `results`; 13 results).
- `GET /recruitment/candidates/` → 200 paginated object with 0 results.
- `GET /reports/*` → 200 object with `rows` (and date fields for attendance).
- `GET /face/consent/` → **500 text/html** `ImproperlyConfigured`.

No production endpoint was probed; all checks used the local seeded environment.
