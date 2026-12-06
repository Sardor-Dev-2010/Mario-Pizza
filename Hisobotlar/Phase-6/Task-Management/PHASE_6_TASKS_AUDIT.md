# PHASE 6 — Task Management Audit (Stage 1)

Date: 2026-12-06. No code changed before this audit.

## Baseline
| Check | Result |
|---|---|
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| Existing apps | accounts, branches, scheduling, attendance, productivity, notifications, audit, compensation |
| Backend tests | 189 passed |
| Frontend tests | 47 passed |

## Reusable components
- `accounts.User`, `EmployeeProfile`, `BranchMembership` — identity and branch assignment; `get_active_branch_ids`, `get_manager_branch_ids` for scoping.
- `audit.services.record_audit_event` + append-only `AuditLog` — all significant task events.
- `notifications.models.Notification`, `notifications.services.create_notification`, `NotificationPreference`, Celery task conventions with idempotency (`_notification_exists`) — no second notification engine needed.
- `common.api.paginated_response`, `extend_schema`, DRF serializers/views, `common.exceptions.domain` — API conventions.
- Frontend: `features/employees`, `features/compensation`, shared Card/Table/Badge/Dialog/feedback, TanStack Query hooks, RHF+Zod schemas, Zustand stores, router/navigation.

## Gaps
| ID | Gap | Plan |
|---|---|---|
| E7-01 | No task/assignment/checklist/comment models | New `apps/tasks/` app with additive migration |
| E7-02 | No explicit workflow matrix | Service-enforced state machine: DRAFT→OPEN→IN_PROGRESS→SUBMITTED→COMPLETED; SUBMITTED→REJECTED→IN_PROGRESS; cancellations from DRAFT/OPEN/IN_PROGRESS/REJECTED |
| E7-03 | No task notification types | Additive `NotificationType` choices; reuse `create_notification` and Celery `on_commit` idempotent tasks |
| E7-04 | No task API | Task directory, workflow, assignments, checklist, comments, history, dashboard, reports, `/me/tasks/` |
| E7-05 | No task UI | My Tasks, Task Management, Task Detail, Task Dashboard pages |
| E7-06 | No RBAC/IDOR tests for tasks | Negative tests for employee self-verification, cross-branch access, mass assignment |

## Decisions
- Multiple assignees supported via `TaskAssignment`; employee cannot be assigned twice to the same task (DB unique constraint).
- Checklist items are task-level; per-assignee progress tracked via `TaskChecklistProgress` so required items are enforced per employee.
- Comments are visible only to users who can see the task.
- TaskEvent timeline not created: AuditLog already provides append-only history and is queried for task history.
- No link to payroll/bonuses; task metrics are operational only.
- Reminder policy: single configurable deadline reminder (24h before due), idempotent; documented explicitly.

## Module tracker
| Module | Status |
|---|---|
| Employee 360 | COMPLETE |
| Compensation Management | COMPLETE |
| Task Management | IN PROGRESS |
| Advanced Analytics | NOT STARTED |
| Recruitment | NOT STARTED |
