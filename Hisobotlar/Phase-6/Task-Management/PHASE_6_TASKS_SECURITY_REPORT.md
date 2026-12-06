# PHASE 6 — Tasks Security Report

## Authorization matrix (backend-enforced)
| Action | Employee | Manager | Admin |
|---|---|---|---|
| View assigned tasks | Yes | Yes | Yes |
| View branch tasks | No, unless assigned | Assigned branches | All |
| Create task | No | Assigned branches | Yes |
| Assign / reassign | No | Assigned branches | Yes |
| Edit title/priority/deadline | No | Assigned branches | Yes |
| Complete checklist | Own assignment only | According to policy | Yes |
| Submit task | Own assignment only | According to policy | Yes |
| Verify / reject | No | Assigned branches, not self | Yes |
| Cancel | No | Assigned branches | Yes |
| Reports | Own permitted data only | Assigned branches | All |

## Controls
- `visible_tasks()` scopes every list; `assert_task_view`, `assert_task_manage`, `assert_branch_manage` enforce object/branch authority in selectors used by services.
- IDOR: out-of-scope UUID → 404; unassigned employee cannot even view a branch task.
- Employees cannot self-verify; creator cannot verify own task; manager status changes require branch authority.
- No mass assignment: workflow actions are separate endpoints; PATCH allowlist excludes status/assignments/verification fields.
- Duplicate assignments prevented by DB `UniqueConstraint`; reassignment preserves old assignment as CANCELLED (history).
- Required checklist enforced per assignment (`TaskChecklistProgress`); employee cannot complete another's items.
- Cancelled/completed tasks reject edits; cancelled tasks cannot be completed.
- Comments require task view permission and non-empty message.
- All significant transitions write append-only `AuditLog` entries.
- Notifications use the existing engine and preferences; no token logged; no second audit/notification system.
- UUID path converters; all params validated by serializers.

## Test evidence
`tests/unit/test_tasks_domain.py` (13) + `tests/api/test_tasks_api.py` (10), including negative tests: employee create/verify denied, cross-branch create denied, IDOR 404, unassigned start denied, duplicate assignment, required checklist, invalid transitions, immutability. Full backend suite 212 passed.
