# PHASE 6 — Tasks API Report

Base: `/api/v1/`. JWT Bearer required. All endpoints use drf-spectacular schemas and `common.api.paginated_response`.

| Endpoint | Method | Scope | Description |
|---|---|---|---|
| `/tasks/` | GET / POST | scoped / manager+admin | Server-side `search`, `branch_id`, `status`, `priority`, `employee_id`, `date_from`, `date_to`, `ordering`; pagination; create with assignees + checklist |
| `/tasks/dashboard/` | GET | scoped | Real counts: total, open, in_progress, submitted, completed, overdue |
| `/tasks/reports/summary|branches|employees/` | GET | manager/admin (summary scoped) | Operational aggregates, no payroll link |
| `/tasks/{id}/` | GET / PATCH | scoped / manager+admin | Detail with assignments, checklist, comments; manager-only eligible-field edits |
| `/tasks/{id}/publish|start|submit|verify|reject|cancel/` | POST | state machine | Validated transitions; reject requires reason; no unrestricted PATCH status |
| `/tasks/{id}/assignments/` | GET / POST | scoped / manager+admin | Assignment list; unique per employee; branch membership validated |
| `/tasks/{id}/reassign/` | POST | manager+admin | Preserves old assignment as CANCELLED |
| `/tasks/{id}/checklist/` | GET / POST | scoped / manager+admin | Checklist list with caller's completion state; manager adds items |
| `/tasks/{id}/checklist/{item_id}/complete/` | POST | assigned employee | Per-assignment checklist progress |
| `/tasks/{id}/comments/` | GET / POST | task viewers | Branch/assignment-scoped comments |
| `/tasks/{id}/history/` | GET | task viewers | Append-only AuditLog entries for the task |
| `/me/tasks/` | GET | own only | Employee's assigned tasks with status filter |
| `/me/tasks/{id}/` | GET | own only | Own assigned task detail |

## State machine
`DRAFT → OPEN → IN_PROGRESS → SUBMITTED → COMPLETED`; `SUBMITTED → REJECTED → IN_PROGRESS`; `DRAFT|OPEN|IN_PROGRESS|REJECTED → CANCELLED`; COMPLETED/CANCELLED immutable.

## Validation / errors
400 validation (title, deadline, missing required checklist, rejection reason), 401 unauthenticated, 403 unauthorized, 404 out-of-scope UUID, 409 invalid transition or duplicate assignment.

## Notifications
Reuse `apps.notifications` (`NotificationType.TASK_*`) with 24h dedupe; assignees, submitters' managers and completion/cancellation recipients. Celery `send_task_deadline_reminders` with configurable `TASK_REMINDER_HOURS` (default 24), bounded retries and idempotency.
