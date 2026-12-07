# Security — Phase 20
Tokens: `secrets.token_urlsafe(32)`; only SHA-256 hash stored; raw returned once in API response, never logged; unique token_hash; single-use via used_at; 72h expiry; revocation; atomic select_for_update consumption; audit events `employee.invitation.issued`, `employee.telegram.linked`, `employee.invitation.revoked`. Rate limiting on Telegram auth endpoint (`TelegramAuthThrottle`) preserved.
No role escalation: role from client ignored; manager scoped by BranchMembership; invitation only for EMPLOYEE; no automatic OWNER/MANAGER creation; no silent Telegram identity reassignment.
No secrets/tokens in reports. DESIGN.md not modified.
