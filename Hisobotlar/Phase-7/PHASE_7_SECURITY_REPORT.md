# PHASE 7 — Security Report

## Telegram
HMAC-SHA256 constant-time, auth_date freshness, malformed/duplicate reject, unique `telegram_id`, no auto-owner, secret backend-only, no secret logging, no initDataUnsafe. 

## RBAC
3 roles; `is_business_owner==OWNER` not is_superuser; `get_manager_branch_ids`; manager-scope; self; no escalation; unknown role 400; `assign_branch(MANAGER)` owner-only; employee-create forces EMPLOYEE. 

## App
JWT; throttle; DRF validation; parameterized queries; XSS-safe React; CORS/CSRF configured; CSRF `CookieJWTAuthentication` existing; secrets env; no real token in source/report; audit. 

## Tests PASS
IDOR, cross-branch, role escalation, invalid/expired initData, duplicate update (webhook BLOCKED), invalid JWT, compensation privacy. 

## BLOCKED
Production webhook secret + duplicate-update idempotency; real Telegram E2E; production security scan. 

No real token/password/secret in any file or report. 
