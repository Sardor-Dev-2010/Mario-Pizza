# JWT HttpOnly migration plan (P0 done, P1 pending approval)

Status: **plan only**. Token storage has NOT been changed. `localStorage` /
`sessionStorage` code stays until the owner approves P1.

## Current state

- SimpleJWT (`backend/config/settings/base.py`): access 30 min, refresh 7 days,
  rotation + blacklist after rotation, HS256.
- Login endpoints return `access` and `refresh` in the JSON body:
  `/auth/telegram/`, `/auth/password/login/`, `/auth/password/first-login-change/`,
  `/auth/dev-login/`.
- `/auth/refresh/` and `/auth/logout/` read `refresh` from the body.
- Frontend (`mini-app/src/services/api/session.ts`): access in `sessionStorage`,
  refresh in `sessionStorage` + `localStorage` (`mpwt.refresh.persisted`).
  Three fetch paths send the Bearer header: `client.ts`, `finance.ts`,
  `session.ts` (refresh).
- `CORS_ALLOW_CREDENTIALS = False` in production.
- P0 characterization tests: `backend/tests/api/test_auth_p0_contract.py`
  (body tokens, Bearer required, no auth cookies today).

## Risk

Any XSS can read the 7-day refresh token and take over the account. There is no
server-side "read receipt" and no revoke-all-sessions endpoint. Telegram opens
the Mini App inside a WebView; cross-site cookies require
`SameSite=None; Secure`, and some Telegram Desktop/WebKitGTK versions have had
cookie bugs. Moving to cookies adds CSRF as a new attack surface.

## Phased plan

### P1 - dual write (next, needs approval)

- New env flag `AUTH_COOKIE_MODE` (`off` default).
- Login/first-login/dev/telegram responses additionally set an HttpOnly,
  Secure (production), `SameSite` refresh cookie; body keeps `refresh`.
- `/auth/refresh/` and `/auth/logout/` accept the cookie first, body second.
- Frontend adds `credentials: "include"` but keeps storage writes.
- Flip P0 assertions: cookie present, body still present.
- Rollback: unset flag, redeploy previous bundle; blacklist data untouched.

### P2 - cookie preferred

- Frontend stops writing refresh to storage when the cookie is confirmed.
- Retire cross-tab rotation heuristics.
- Keep body fallback for old webviews.

### P3 - cutover

- Remove `refresh` from bodies; set `CORS_ALLOW_CREDENTIALS=True` with a strict
  origin allowlist; enable CSRF for cookie-authenticated unsafe methods.
- Update all auth tests and the frontend session tests together.

### P4 - optional access token move

- Access token in memory only or an HttpOnly cookie + CSRF token endpoint.
- Largest XSS win, largest compatibility risk.

## Exact files affected

- Backend: `config/settings/{base,production}.py`, `common/auth.py`,
  `config/api_views.py`, `apps/accounts/{views,password_auth_views,dev_login_views,serializers}.py`,
  `apps/accounts/services/tokens.py`.
- Frontend: `services/api/{session,client,auth,finance}.ts`, `stores/auth.ts`,
  `features/auth/pages/LoginPage.tsx`.
- Tests: `backend/tests/api/test_auth_*.py`, `test_telegram_auth_api.py`,
  `test_security.py`, `test_password_auth.py`, `test_frontend_contracts.py`,
  `mini-app/src/test/authSession.test.tsx`, `auth.test.tsx`.

## Test plan

- Cookie attributes per environment (`HttpOnly`, `Secure`, `SameSite`).
- Refresh with cookie only / body only / both / neither.
- Rotation, blacklist, logout, multi-tab refresh.
- CSRF rejection for cookie-authenticated unsafe requests.
- Telegram initData login still works (no regression).
- Restricted first-login token (`pwd_setup`) still blocked from business APIs.
- Real Telegram WebView on Android/iOS/Desktop (operator).

## Rollback

Every phase is a feature flag. Disable the flag and redeploy the previous bundle
and serializers. No migration or data change is involved, so rollback is safe.

## Approval gate

Do not start P1 until the owner approves the cookie name, domain, SameSite
policy, CSRF strategy and the Telegram WebView test plan.
