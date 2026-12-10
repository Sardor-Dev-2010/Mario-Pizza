# OWNER Security Audit

**Scope:** OWNER-facing authentication, JWT, permission classes, object-level authorization, IDOR, sensitive data exposure, audit log, financial and employee personal data access. Read-only source review plus local seeded-account browser checks. This is a scoped architectural security audit, not a full sandboxed vulnerability-hunt run with isolated hunters/verifiers.

## Positive controls observed

- Global authentication uses `PasswordSetupAwareJWTAuthentication`; temporary-password sessions are blocked from business APIs until changed (`common/auth.py:9-28`).
- Roles are exactly `EMPLOYEE`, `MANAGER`, `OWNER`; only OWNER has global business authority (`accounts/models.py:23-32`, `common/permissions/roles.py:12-35`).
- Employee 360 writes use `assert_employee_edit`; role changes are OWNER-only (`accounts/services/employee.py:91-112,238-257`).
- Face endpoints use `assert_employee_view` for arbitrary employee/event IDs (`faceverification/api_views.py:115-119,147-151`).
- Compensation actions call `assert_compensation_access` with manage/approve/admin levels; payroll close/reopen are OWNER-only (`compensation/services/*.py`).
- Audit manager view strips JSON payload; OWNER view returns full payload (`audit/api_views.py:35-57,101-104`).
- Notifications are always filtered by `recipient=request.user` (`notifications/api_views.py:32,47,60-62,81,95,120`).
- Recruitment returns `Candidate.objects.none()` for EMPLOYEE (`recruitment/api_views.py:47`).
- Production settings hard-fail without secret, allowed hosts, CORS origins, and CSRF origins (`config/settings/production.py:13-50`).

## Findings

| ID | File / endpoint | Trust boundary / issue | Severity | Concrete impact | Smallest fix |
|---|---|---|---|---|---|
| S-01 | `backend/apps/attendance/reports.py:32-37,51,84,118,152,195`; `/reports/lateness/`, `/worked-time/`, `/attendance/`, `/shift-coverage/`, `/productivity/` | `IsAuthenticated` only; `_allowed_branch_ids()` gives EMPLOYEE every active branch. | HIGH | An employee can read colleague-level `employee_id`, `employee_name`, `late_minutes`, worked minutes, coverage and productivity. Violates EMPLOYEE=self-only. | Add `IsManagerOrAbove` to report views, or scope EMPLOYEE to `employee=request.user`. |
| S-02 | `backend/apps/analytics/views.py:31`; `analytics/services.py:43-62` | `AnalyticsBase` is `IsAuthenticated`; only compensation and employee-detail are protected. | HIGH | Any employee can read branch-wide overview/workforce/attendance/productivity/tasks/branch-comparison/trends. | Gate aggregate views to manager+; keep self analytics via `/employees/{id}/overview/`. |
| S-03 | `backend/apps/attendance/reports.py:172-183`; `/reports/shift-coverage/` | `checked_in` queryset has no branch or allowed-branch filter. | HIGH | A multi-branch employee’s check-in in branch B counts toward a branch A shift; OWNER coverage KPI is wrong. | Filter by `branch_id__in=_allowed_branch_ids(user)`. |
| S-04 | `backend/apps/attendance/serializers.py:167-188`, `attendance/api_serializers.py:24-49` | Precise `latitude`, `longitude`, accuracy, distance sent to managers via event lists. | MEDIUM | Sensitive employee location history exposed beyond need-to-know. | Use a manager-safe serializer without raw coordinates, or redact for non-self. |
| S-05 | `backend/apps/accounts/password_auth_views.py:136-183`; `/auth/password/reset/{id}/` | Manager receives newly generated temporary password in the HTTP response. | MEDIUM | Credential material crosses to a non-global role; interception/reuse risk. | Deliver through notification/secure channel only; never return the raw secret. |
| S-06 | `backend/apps/accounts/api_views.py:22-31`, `accounts/selectors.py:14-23` | Manager `_visible_employees()` does not require `branch_memberships__is_active=True`. | MEDIUM | Departed/inactive employees and their contact fields remain visible to a manager. | Add `is_active=True` consistently. |
| S-07 | `backend/apps/attendance/reports.py:22-29` | Invalid date query params raise `ValueError` → 500; no range cap. | MEDIUM | Deterministic error/DoS-by-input on OWNER report endpoints. | Validate with domain `ValidationError`, cap to 366 days. |
| S-08 | `backend/apps/compensation/phase23_views.py:51-102`; `/bonuses/`, `/penalties/` | Raw `request.data`, `float(amount)`, unvalidated dates, reason_code coercion. | MEDIUM | Non-serializer write path can bypass validation on financial records. | Use `AdjustmentCreateSerializer` for POST. |
| S-09 | `backend/apps/audit/models.py:9-16,50-56` | `AuditLog.append-only` enforced in Python `save/delete`, but `QuerySet.update()` is not blocked and no DB trigger exists. | MEDIUM | Audit history can be mutated through ORM bulk update. | Override `QuerySet.update()` or add a DB trigger. |
| S-10 | `backend/config/api_urls.py:14`, `accounts/dev_login_views.py:43-50` | Dev login route remains registered; gated by `DEBUG` + `ENABLE_DEV_LOGIN`. | LOW | Misconfiguration with DEBUG=True exposes username/password login. | Remove route in production URLconf or assert DEBUG=False at startup (production settings already force it). |
| S-11 | `backend/apps/accounts/api_views.py:113-115`, `services/employee.py:222-225` | OWNER can set `is_active=False` on self with no guard. | LOW | Self-lockout. | Prevent self-deactivation. |
| S-12 | `backend/apps/compensation/selectors.py:33-34`; `/compensation/policy/` GET | Employee with active membership can read compensation policy config. | LOW | Information disclosure, likely benign but inconsistent with “manager+”. | Gate to manager+ if policy is sensitive. |
| S-13 | `/face/consent/` in running local backend | `ImproperlyConfigured` HTML 500 leaks debug traceback shape in DEBUG environment. | MEDIUM | Internal paths/config visible; consent flow unavailable. | Validate config at startup; return controlled JSON error; disable DEBUG tracebacks outside local. |

## Audit log and financial data

- OWNER `/audit/` returned 200 with 13 paginated results during browser checks; no payload redaction for OWNER (intended global authority).
- Manager view strips `payload`; positive control.
- Financial endpoints (`salaries`, `adjustments`, `ledger`, `payroll`, `reports/summary`) returned 200 to OWNER. Integrity problems (force recalculation, advance-to-payroll timing, ledger `event_totals`) are recorded in `OWNER_API_BACKEND_AUDIT.md` and `OWNER_PANEL_AUDIT_REPORT.md`; they are correctness risks with financial impact, not proven authorization bypasses.

## Explicitly not performed

- No production endpoint was probed.
- No cross-account exploitation using real data was attempted.
- No brute force, token tampering, or destructive mutation was performed.
- No full sandboxed hunter/verifier security-audit run with `findings.json` validators was executed; this report is scoped to the OWNER panel request.
