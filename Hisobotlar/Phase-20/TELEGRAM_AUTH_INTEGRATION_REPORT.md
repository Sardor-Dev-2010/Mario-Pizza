# Telegram Auth Integration — Phase 20
Status: IMPLEMENTED + TESTED; real Telegram client BLOCKED.
Official initData validation preserved (WebAppData derived HMAC + LF-separated data_check_string + auth_date freshness), `initDataUnsafe` never used. `/api/v1/auth/telegram/` accepts optional `invitation_token`; when provided it consumes the invitation and links Telegram ID to the existing employee in one atomic transaction, never creating a new User. If Telegram ID is already linked to another account -> 403. If employee already has a Telegram ID -> invitation cannot be issued. Domain errors mapped to 400/403.
Role redirect preserved: OWNER->/owner/dashboard, MANAGER->/manager/dashboard, EMPLOYEE->/employee/dashboard (backend role is source of truth).
