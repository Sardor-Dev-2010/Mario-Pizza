# PHASE 6 — Compensation Security Report

## Authorization matrix (backend-enforced, negative-tested)
| Action | Employee | Manager | Admin |
|---|---|---|---|
| Own compensation | Yes | Yes | Yes |
| Other employee salary | No (403/404) | Assigned branches only | Yes |
| Create salary | No | Assigned branches | Yes |
| Propose bonus/deduction | No | Assigned branches | Yes |
| Approve/reject/reverse adjustment | No | Assigned branches, not self | Yes |
| View payroll periods/records | No | Assigned branches | All |
| Calculate/submit payroll | No | Assigned branches | Yes |
| Approve payroll | No | Not self | Yes |
| Close/reopen payroll | No | No | Yes |
| Aggregate reports | No (403) | Assigned branches | All |
| Configure financial policy | No | No (403) | Yes |

## Controls
- `assert_compensation_access(actor, branch, level)` in selectors is called by every service before any mutation or read; querysets are additionally scoped (`visible_salaries`, `visible_adjustments`, `visible_periods`, `visible_records`).
- IDOR attempts return 404/403; IDs are UUID path converters; filters are validated by serializers.
- `update_salary()` uses an allowlist; role/privileged identity fields cannot be mass-assigned.
- Self-approval is forbidden for adjustments, payroll approval and reversals (tests verify 400/403).
- Sensitive actions write append-only `AuditLog` entries: salary created/activated/updated/expired, adjustment created/submitted/approved/rejected/reversed, period created/calculated/submitted/approved/closed/reopened.
- No salary data is exposed to employees other than their own payroll history/summary.
- Closed payroll and approved adjustments are immutable at service level; corrections use reversal entries.
- All money uses `DecimalField`; DB constraints enforce positive adjustment amounts, non-empty reasons/currencies, valid states, unique employee/period records and unique branch/period ranges.
- No secrets or financial values are logged.

## Test evidence
`tests/unit/test_compensation.py` (19) and `tests/api/test_compensation_api.py` (11) include negative authorization, self-approval, duplicate, currency mismatch, immutability, missing-policy and privacy cases. Full suite 189 passed.

## Residual risks
- Policy values (currency, proration, overtime multiplier) are operator-supplied; incorrect configuration produces incorrect payroll. The UI labels policy completeness and calculation refuses to proceed when incomplete.
- Holiday calendars and statutory leave are not modelled; no rule was invented.
- Monthly overtime has no formula; calculation is blocked if overtime is enabled and a monthly employee has overtime minutes.
