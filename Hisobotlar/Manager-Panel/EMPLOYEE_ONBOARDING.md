# Employee Onboarding (Manager)
POST /api/v1/employees/ + create_employee(): OWNER any branch, MANAGER own branches only. role forced EMPLOYEE; branch validated; membership MEMBER; audit event. Client role/branch ignored.
resolve_telegram_user: unique telegram_id, deterministic username, EMPLOYEE default, no auto OWNER/MANAGER. Phone is not authentication proof.
GAP: signed one-time invitation token with expiry/hash/replay protection is NOT implemented. Manager creates employee → Telegram user opening Mini App resolves to EMPLOYEE via initData; no explicit invite step. BLOCKED pending business spec.
Duplicate employee: unique (user,branch) active membership; duplicate telegram_id lookup. Tests PASS.
