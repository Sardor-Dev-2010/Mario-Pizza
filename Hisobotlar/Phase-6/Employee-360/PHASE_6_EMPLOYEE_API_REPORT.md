# PHASE 6 — Employee 360 API Report

Base: `/api/v1/employees/`. All endpoints require JWT `Authorization: Bearer <access>`.
Legacy `/api/v1/auth/employees/` list/detail/update remain for backward compatibility.

| Endpoint | Method | Scope | Description |
|---|---|---|---|
| `/employees/` | GET | self / managed branches / all (admin) | Directory: `search`, `branch_id`, `role`, `employment_status`, `is_active`, `ordering`, `date_from`, `date_to`, page/page_size. Server-side filtering, sorting and pagination. |
| `/employees/{id}/` | GET | scoped | Profile: identity, telegram connection state, memberships, position, hire date, phone, employment status. |
| `/employees/{id}/overview/` | GET | scoped | Real metrics for explicit period: worked minutes/hours, attendance days, late arrivals/minutes, absences, completed shifts, break minutes, average, `has_data`. |
| `/employees/{id}/attendance/` | GET | scoped | Paginated, date/status filtered attendance rows with server-computed check-in/out, worked, break and late durations. |
| `/employees/{id}/shifts/` | GET | scoped | Paginated shift history with branch and template. |
| `/employees/{id}/breaks/` | GET | scoped | Paginated break history; read-only. |
| `/employees/{id}/productivity/` | GET | scoped | Existing productivity results only; historical values never rewritten. |
| `/employees/{id}/activity/` | GET | scoped | Chronological events from AuditLog + real domain records (check-in/out, breaks, shifts, memberships). |
| `/employees/{id}/update/` | PATCH | manager (own branches) / admin | Allowlisted fields: `full_name`, `email`, `phone`, `position`, `notes`. Role/permission fields are ignored; every change is audited. |
| `/employees/{id}/status/` | PATCH | manager (policy) / admin | `status` ∈ ACTIVE/INACTIVE/SUSPENDED/TERMINATED + optional `reason`. Validated, audited, synchronizes `is_active`, preserves history. |
| `/employees/{id}/role/` | PATCH | admin only | `role` ∈ EMPLOYEE/MANAGER/ADMIN, audited. |

## Error contract
- 400 — serializer/validation failure (safe detail message).
- 401 — missing/expired JWT.
- 403 — authenticated but not authorized (manager outside branch; employee editing others).
- 404 — employee outside the caller's visible scope (no data leak).
- 429 — global throttling.

## Data integrity
- Worked duration: approved checkout − approved check-in − unpaid breaks (existing domain service).
- Lateness: `max(0, approved check-in − shift start − grace period)` (existing domain service).
- Pending/rejected sessions never counted as worked time; open sessions never counted as completed shifts.
- Cross-midnight and branch timezone semantics come from existing models/services.
- Snapshots and AuditLog entries are append-only.

## OpenAPI
`manage.py spectacular` generation verified after all additions. Serializers use `extend_schema` with documented filters and response shapes.
