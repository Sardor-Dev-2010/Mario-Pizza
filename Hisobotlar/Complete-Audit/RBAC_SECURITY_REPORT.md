# RBAC & Security
Exactly 3 roles/panels. is_business_owner == OWNER only; manager via BranchMembership(MANAGER); employee self. `get_manager_branch_ids` requires MANAGER role. Django is_superuser is technical only.
Security verified: no secret in source/logs/reports, environment files ignored by git, HMAC official (WebAppData + line-feed), JWT HS256, CORS exact origins (no wildcard), CSRF origins, no public DB/Redis ports, IDOR/cross-branch/escalation tests PASS, OpenAPI 0 errors.
BLOCKED: real Telegram client; X_FRAME/CSP real-WebView verification.
