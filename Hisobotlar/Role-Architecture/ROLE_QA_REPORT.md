# Role QA Report

## Commands (PASS)
| | |
|---|---|
| `pytest` | **240 passed** |
| `manage.py check` / `makemigrations --check` | PASS |
| `ruff check` / `format` | PASS |
| `spectacular --validate` | 0 errors |
| `migrate accounts` 0006 | OK, 4 legacy→EMPLOYEE review |
| Vitest | **67 passed** |
| `tsc` / `eslint` / `prettier` / `build` / `npm audit` | PASS |

## Strict-3 verification
- `Role.values == [EMPLOYEE,MANAGER,OWNER]`; `BranchRole==[MEMBER,MANAGER]`.
- No `Role.ADMIN/SYSTEM_ADMIN`, `BranchRole.ADMIN`, `"ADMIN"/"DIRECTOR"/"SUPER_ADMIN"/"ROOT"`, extra panel/layout. 
- only `OwnerLayout`/`ManagerLayout`/`EmployeeLayout`.
- `/owner/dashboard`,`/manager/dashboard`,`/employee/dashboard`. 

## Browser QA (hadisa + fixlar)
Ortiqcha `/owner`-style `/X` works + `/X/dashboard`. `/employee/tasks/my`. Manager scope. 

## Honest limits
Local sandbox DB; not production. Browser QA read-only local dev-login. No load test. Katta screenshot pack from prior run kept in `Screenshots/`.
