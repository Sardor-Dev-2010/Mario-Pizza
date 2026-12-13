# API Integration Map — Phase 4

All frontend API access goes through `src/services/api/client.ts` and paths in
`src/services/api/endpoints.ts`. No endpoint string is duplicated in components.
Backend serializers are the source of truth; TypeScript interfaces in `src/types/api.ts`
mirror them.

| Module | Endpoint | Method | Auth / scope | Frontend service |
|---|---|---|---|---|
| Auth | `/api/v1/auth/telegram/` | POST | anonymous, raw `initData` | `authApi.telegram` |
| Auth | `/api/v1/auth/refresh/` | POST | anonymous, JSON refresh | `session.ts` (single-flight) |
| Auth | `/api/v1/auth/logout/` | POST | anonymous, refresh blacklist | `authApi.logout` |
| Auth | `/api/v1/auth/me/` | GET | Bearer | `authApi.me` |
| Employees | `/api/v1/auth/employees/` | GET | Bearer, branch-scoped | `employeesApi.list` |
| Employees | `/api/v1/auth/employees/{id}/` | GET | Bearer, scoped | `employeesApi.detail` |
| Employees | `/api/v1/auth/employees/{id}/update/` | PATCH | admin only, safe fields | `employeesApi.update` |
| Branches | `/api/v1/branches/` | GET | Bearer, membership-scoped | `branchesApi.list` |
| Branches | `/api/v1/branches/{id}/` | GET | authorized branches | `branchesApi.detail` |
| Branches | `/api/v1/branches/{id}/geofences/` | GET | authorized branches | `branchesApi.geofences` |
| Branches | `/api/v1/branches/{id}/policies/` | GET | authorized branches | `branchesApi.policies` |
| Attendance | `/api/v1/attendance/summary/` | GET | Bearer, own | `attendanceApi.summary` |
| Attendance | `/api/v1/attendance/records/` | GET | own / branch / all | `attendanceApi.records` |
| Attendance | `/api/v1/attendance/records/{id}/` | GET | scoped | `attendanceApi.record` |
| Attendance | `/api/v1/attendance/events/pending/` | GET | manager/admin | `attendanceApi.pendingEvents` |
| Attendance | `/api/v1/attendance/check-in/` | POST | Bearer, GPS + idempotency | `attendanceApi.checkIn` |
| Attendance | `/api/v1/attendance/check-out/` | POST | Bearer, own session | `attendanceApi.checkOut` |
| Attendance | `/api/v1/attendance/events/{id}/approve/` | POST | manager of branch | `attendanceApi.approve` |
| Attendance | `/api/v1/attendance/events/{id}/reject/` | POST | manager of branch | `attendanceApi.reject` |
| Attendance | `/api/v1/attendance/{id}/breaks/start\|end/` | POST | manager of branch | `attendanceApi.startBreak/endBreak` |
| Attendance | `/api/v1/attendance/{id}/calculations/` | GET | scoped | `attendanceApi.calculations` |
| Shifts | `/api/v1/shifts/` | GET | own / branch / all | `shiftsApi.list` |
| Shifts | `/api/v1/shifts/create/` | POST | manager via domain service | `shiftsApi.create` |
| Shifts | `/api/v1/shifts/templates/`, `/schedules/` | GET | scoped | `shiftsApi.templates/schedules` |
| Productivity | `/api/v1/productivity/metrics/`, `/results/`, `/snapshots/` | GET | scoped | `productivityApi.*` |
| Reports | `/api/v1/reports/{attendance,lateness,worked-time,shift-coverage,productivity}/` | GET | scoped, server-computed | `reportsApi.*` |
| Notifications | `/api/v1/notifications/` | GET | Bearer, own | `notificationsApi.list` |
| Notifications | `/api/v1/notifications/unread-count/`, `/read-all/`, `/{id}/read/` | GET/POST | Bearer, own | `notificationsApi.*` |
| Notifications | `/api/v1/notifications/preferences/{channel}/` | PUT | Bearer, own | `notificationsApi.updatePreference` |

## Notes

- `initDataUnsafe` is never used as proof. Raw `initData` only.
- Access token: memory + `sessionStorage`; refresh token: `sessionStorage` plus a
  `localStorage` mirror (`mpwt.refresh.persisted`) used only to restore a session in a new tab.
  No tokens are put in URLs or logs. Backend does not currently support HttpOnly cookies —
  trade-off documented in `src/services/api/session.ts`.
- All 401 responses (except auth endpoints) are coordinated through one refresh operation.
- Client route guards are UX-only; backend permissions are authoritative.
- Selected branch is validated against `branch_ids` from `/auth/me/` and reset if stale.
