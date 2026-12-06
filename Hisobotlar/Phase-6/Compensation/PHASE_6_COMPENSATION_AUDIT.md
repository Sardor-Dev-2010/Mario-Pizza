# PHASE 6 — Compensation Management Audit (Stage 1)

Date: 2026-12-05. No code changed before this audit.

## Baseline
| Check | Result |
|---|---|
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| Root app dirs | `backend/`, `mini-app/` |
| Accounts migration graph | 0001–0004 applied; no pending migrations |
| Backend tests | 159 passed |
| Frontend tests | 41 passed |

## Reusable existing components
- `accounts.User`, `accounts.EmployeeProfile` (position, hire_date, employment_status, phone), `accounts.BranchMembership` (branch, role, is_active).
- `branches.selectors.get_active_branch_ids`, `get_manager_branch_ids` — branch scoping.
- `attendance.services.calculate_worked_minutes`, `calculate_late_minutes`, `get_session_calculations` — authoritative attendance math; must be reused, not duplicated.
- `attendance.selectors` — approved check-in/out, active break.
- `scheduling.models.Shift` — scheduled minutes and multi-branch assignment.
- `audit.services.record_audit_event` + append-only `AuditLog` — reuse for all sensitive financial actions.
- `common.api.paginated_response`, DRF serializers/views, `common.exceptions.domain` — API conventions.
- Frontend Employee 360 feature (`features/employees/`) — identity, branch and access-control conventions; shared Card/Table/Badge/Dialog/feedback.

## Gaps
| ID | Gap | Severity | Plan |
|---|---|---|---|
| C6-01 | No salary, adjustment, payroll period or payroll record models | P0 | Add a new `apps/compensation/` Django app with additive migration |
| C6-02 | No currency / salary type / proration / rounding / overtime configuration | P0 | Add `CompensationPolicy` per branch; payroll calculation BLOCKED until policy complete — no invented values |
| C6-03 | No approval workflow for adjustments/payroll | P1 | Explicit state machines in services, audit every transition |
| C6-04 | No self-approval prevention | P1 | Service rule: approver must differ from creator; admin-only close/reopen |
| C6-05 | No payroll snapshot / immutability | P1 | Store salary + policy snapshots JSON on each PayrollRecord; closed periods immutable |
| C6-06 | No reversal workflow | P1 | Compensating approved entry linked via `reverses` FK; no edits/deletes of approved entries |
| C6-07 | No employee self-service compensation | P1 | Own-record-only read endpoints + Employee 360 integration |
| C6-08 | No compensation reports | P2 | Read-only aggregated endpoints reusing payroll records |

## Unresolved business decisions (must not be invented)
1. **Currency** — no existing configuration. Policy must declare it; calculation blocked until set.
2. **Salary type and base amount** — per employee agreement, entered by authorized user.
3. **Monthly proration method** — calendar days / scheduled working days / full period only. Configurable per branch; blocked until set.
4. **Hourly conversion** — minutes-per-hour and rounding mode/places configurable (technical conversion, not a financial rate).
5. **Overtime** — disabled by default; if enabled, multiplier must be explicitly configured. Overtime minutes derived from approved worked minutes minus scheduled minutes, never guessed.
6. **Late/absence monetary deductions** — NOT implemented automatically. Only explicitly approved deduction adjustments may reduce payroll.
7. **Bonus rules** — productivity score is NOT converted into money automatically. Only approved bonus adjustments.
8. **Approval authority** — manager proposes/approves within assigned branches; admin approves/closes/reopens. Self-approval forbidden.
9. **Multi-branch employees** — payroll record is created per (employee, payroll period branch); employee's active membership in that branch is required.
10. **Holiday handling** — no holiday calendar exists; out of scope and must not be fabricated.

## Risks
- Money must use `DecimalField` everywhere; no float.
- Duplicate payroll records must be prevented by DB `UniqueConstraint`.
- Approved/closed records must be immutable at service and DB level where possible.
- Mutation endpoints must be branch-scoped and audited.

## Module tracker
| Module | Status |
|---|---|
| Employee 360 | COMPLETE |
| Compensation Management | IN PROGRESS |
| Task Management | NOT STARTED |
| Advanced Analytics | NOT STARTED |
| Recruitment | NOT STARTED |
