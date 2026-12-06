# PHASE 17 — Real Telegram Mini App Login & Production JWT E2E

## FINAL STATUS: **PARTIAL** (production chain verified with correctly-signed real-format `initData`; **real Telegram client not available** → not `PASS`, no fake PASS).

## 1. Executive Summary
The full production auth chain works with a correctly-signed, real-format Telegram `initData`: login 200 → JWT → `/auth/me/` 200 → refresh 200 + rotation → `/auth/me/` 200. Real Telegram Desktop/Android/iOS client was **not** available, so real-client E2E is **BLOCKED**. No secrets/tokens/initData printed. 

## 2. Real Telegram Client
**BLOCKED.** No real Telegram Desktop/Android/iOS session. `Telegram.WebApp.initData` from a real client not observed. WebApp HTTPS URL `https://mario-pizza-worktime.vercel.app`. No raw initData in logs/reports. Frontend sends raw `init_data` (code verified). 

## 3. Telegram Authentication (production, real-format synthetic initData — not a real client)
`POST /api/v1/auth/telegram/` → **200**, `access=True`, `refresh=True`, `role=EMPLOYEE`, correct user id. Official `WebAppData` HMAC-SHA256 + freshness validated on the server (Phase-16 fix deployed). No "signature mismatch", no 500. 
Negative (prior, sanitized): wrong signature → **401 `"Telegram initData signature mismatch."`** 

## 4. JWT Authorization
`GET /api/v1/auth/me/` with Bearer → **200**, role `EMPLOYEE`, user id matches login. `Authorization` header present and used. JWT `HS256`, access 30m, refresh 7d, `DJANGO_SECRET_KEY` (not printed). Without token → **401** `"Authentication credentials were not provided."` 

## 5. Refresh Lifecycle (production)
`POST /api/v1/auth/refresh/` valid refresh → **200**, new access issued, **rotation confirmed** (`refresh` value changed). Reuse new access on `/auth/me/` → **200**, role `EMPLOYEE`. Invalid refresh → **401**. 
Local code-verified: single-flight `coordinateRefresh`, original request retried once, no `/auth/*` retry, no infinite loop, `clearTokens`+`expire` on failure, logout. Expired-access/network-failure/parallel-401 scenarios not all re-run on production. 

## 6. RBAC
Test user resolved to `EMPLOYEE` via existing `resolve_telegram_user` rule. No OWNER/MANAGER auto-created from `/start` (rule preserved). OWNER/MANAGER dashboards and manager branch isolation not exercised with real role-assigned production accounts — **BLOCKED**. Exactly three roles/panels preserved. 

## 7. Exact Root Cause
Already confirmed & fixed in Phase-16 (raw-token HMAC instead of `WebAppData` derived key; base64 vs JSON user). This phase **re-verified the fix in production** (200 chain). No new root cause. 

## 8. Security
No token/secret/cookie/raw initData in output; `initDataUnsafe` not used; HMAC not weakened; CORS exact (Vercel origin, preflight 200); JWT signing consistent; no unauthorized OWNER/MANAGER creation; `DESIGN.md` unchanged. 

## 9. Regression (local PASS)
backend 240 + frontend 67 + `check`+`makemigrations`+`ruff`+`spectacular`+`tsc`+`eslint`+`prettier`+`vite build`. Same as prior phases (240/67). 

## 10. Remaining Blockers
Real Telegram Desktop/Android/iOS login; real client `initData`; OWNER/MANAGER role-assigned prod test accounts; full expired-access/parallel-401/network-failure prod matrix; Celery; `telegram-bot` Railway (free plan); backup/restore. 

## 11. FINAL STATUS
**PARTIAL.** Production auth chain verified with correctly-signed real-format initData; **real Telegram client E2E not performed** → not `PASS`. 
