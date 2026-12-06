# PHASE 6 — Compensation API Report

Base: `/api/v1/compensation/`. JWT Bearer required. Throttling and domain error contract inherited from the existing API.

| Endpoint | Method | Scope | Description |
|---|---|---|---|
| `/policy/?branch_id=` | GET | branch viewers | Effective compensation policy and `is_complete` flag |
| `/policy/?branch_id=` | PUT | admin only | Explicit currency, proration, minutes/hour, rounding, overtime config |
| `/salaries/` | GET / POST | scoped / manage | Paginated agreements; search, branch, status filters; create effective-dated agreement |
| `/salaries/{id}/` | GET / PATCH | scoped / manage | Detail; only DRAFT editable |
| `/salaries/{id}/activate/` | POST | manage | Activate draft; expire previous record without overwriting |
| `/adjustments/` | GET / POST | scoped / manage | Paginated bonuses/deductions with employee, branch, status, type and date filters |
| `/adjustments/{id}/` | GET | scoped | Detail |
| `/adjustments/{id}/submit|approve|reject|reverse/` | POST | manage/approve | Full adjustment state machine; self-approval blocked; reversal creates compensating entry |
| `/payroll-periods/` | GET / POST | scoped / manage | Paginated periods; create draft for authorized branch |
| `/payroll-periods/{id}/` | GET | scoped | Detail with record count |
| `/payroll-periods/{id}/calculate|submit|approve|close|reopen/` | POST | manage/approve/admin | Validated state transitions, idempotent calculation, separate approval and closing |
| `/payroll-records/` | GET | scoped | Paginated immutable snapshots; period/employee/branch filters |
| `/payroll-records/{id}/` | GET | scoped | Snapshot detail including salary and calculation JSON |
| `/employees/{id}/history/` | GET | own / manager / admin | Employee payroll history; employees see only themselves |
| `/employees/{id}/summary/` | GET | own only | Own net/bonus/deduction totals |
| `/reports/summary|branches|payroll/` | GET | manager/admin | DB-aggregated payroll reports; employees denied |

## Error contract
400 validation · 401 unauthenticated · 403 unauthorized · 404 not found/scoped away · 409 conflict or `ConfigurationRequiredError` (financial policy missing).

## Financial behavior
- Every monetary field is `DecimalField`; no floats anywhere.
- Salary is resolved by effective date; old agreements are never overwritten.
- Payroll uses the existing attendance service for approved worked minutes; pending/rejected sessions are excluded; paid breaks count as work, unpaid breaks do not.
- Only APPROVED adjustments enter payroll; approved entries are never edited — corrections use reversal entries.
- Snapshots of salary and policy data are stored on each payroll record; closed payroll is immutable.
- Calculation is idempotent, transactional and audited; duplicate employee/period records are prevented by a database constraint.
- Missing currency, proration or overtime multiplier raises `ConfigurationRequiredError` — no fallback values.

## OpenAPI
`manage.py spectacular` succeeds with all endpoints, filters and schemas documented.
