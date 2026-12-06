# PHASE 5 — Security Report

## 1. Authentication
- Telegram WebApp auth uses **raw `initData`** only (`initData.raw()` from `@tma.js/sdk`). `initDataUnsafe` is never sent as proof.
- Verification: official HMAC-SHA256 over sorted `key=value` fields with bot token; `hmac.compare_digest` constant-time comparison; `auth_date` freshness (300s default, env-configurable); strict payload/user-id validation; inactive users rejected; missing token rejected.
- Replay analysis: within the 300s `auth_date` window a captured payload could be replayed. The official Telegram protection is `auth_date` freshness; adding a custom nonce would deviate from the protocol and break compatibility. **Accepted risk**, bounded by `TELEGRAM_AUTH_MAX_AGE_SECONDS`. Reduce that value in production if lower exposure is desired.
- No raw `initData`, bot token, JWT or user credentials are logged.

## 2. JWT
- HS256, signing key = Django `SECRET_KEY`; access 30 min, refresh 7 days.
- Refresh rotation + blacklist (`rest_framework_simplejwt.token_blacklist`); logout blacklists refresh.
- Frontend: access token in memory + `sessionStorage`, refresh in `sessionStorage`; no `localStorage`, no tokens in URLs/logs. Backend has no HttpOnly-cookie support, so this is the safest compatible option — **XSS can still read sessionStorage**, documented as a trade-off.
- Single-flight refresh: all 401s coordinate through one `coordinateRefresh()`; failure clears local session. Verified by tests.
- Throttling: `auth` scope 30/min on refresh/logout, `telegram` scope 20/min on login (per IP); global anon 120/min, user 600/min. Verified by `tests/api/test_security.py` (21st Telegram attempt and 31st refresh attempt → 429).

## 3. RBAC / IDOR
- Backend is the only authority. `IsAdmin`, `IsManagerOrAbove`, `HasBranchAccess` reused across endpoints; object-level checks resolve the branch from the object (including `event.record.branch`), so a swapped client `branch_id` cannot grant access.
- Employee list/detail/attendance records are scoped to self; manager to managed branches; admin/superuser to all.
- Verified: employee approving an event → 403; manager of another branch approving → 403; inactive membership → 403; branch detail of unrelated branch → 404; unauthenticated → 401.
- Frontend guards are UX-only and never claim authorization.

## 4. CORS / CSRF
- Production requires explicit `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `ALLOWED_HOSTS`; startup fails fast when missing. `CORS_ALLOW_CREDENTIALS=False`.
- `SECURE_CONTENT_TYPE_NOSNIFF=True`, `X_FRAME_OPTIONS=DENY`, `SECURE_REFERRER_POLICY=same-origin`, secure cookies.
- `SECURE_SSL_REDIRECT` / HSTS are opt-in env flags (enable only after HTTPS termination is verified); `TRUST_X_FORWARDED_PROTO` controls proxy header trust.

## 5. Secret management
- `.dockerignore` in both build contexts prevents `.env*`, `.venv`, `node_modules` from entering images.
- No real secret is committed. Templates use explicit placeholders (`backend/PRODUCTION_ENV_TEMPLATE.txt`, `.env.example`).
- Bot token stays backend-side; frontend only receives public `VITE_API_BASE_URL`.

## 6. Security test evidence
`pytest tests/api/test_security.py` → **9 passed**; `npm test` auth/authorization suites cover login, failed login, missing initData, logout, role navigation, invalid branch. Full results in `PHASE_5_QA_REPORT.md`.
