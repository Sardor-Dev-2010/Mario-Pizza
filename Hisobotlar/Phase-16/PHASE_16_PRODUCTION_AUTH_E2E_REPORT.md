# PHASE 16 — Production Authentication E2E Verification & Root Cause

## FINAL STATUS: **PARTIAL** (production validator proven; real authorized login not performed → no root cause claim). NOT `PASS`.

## 1. Executive Summary
Production Telegram auth endpoint reachable, CORS ok, HMAC-SHA256 validation **active**. Real authorized login **not** performed (no real Telegram client + no credentials shared). Exact user-facing 401 root cause **not confirmed** — not invented. 

## 2. Production Environment
Backend `https://backend-production-208b90b9.up.railway.app`; frontend `https://mario-pizza-worktime.vercel.app`; `TELEGRAM_BOT_TOKEN` set on Railway backend (not printed), `TELEGRAM_BOT_USERNAME=MarioPizzaWorktimeBot`, `TELEGRAM_WEBAPP_URL=https://mario-pizza-worktime.vercel.app`, `DEBUG=false`, `DJANGO_SECRET_KEY` set (not printed). 

## 3. Telegram Authentication Results (real production request, sanitized)
`POST /api/v1/auth/telegram/` with malformed `init_data` → **401 `{"detail":"Telegram initData signature mismatch."}`**. 
→ proves: request reaches backend; `TELEGRAM_BOT_TOKEN` present (else "not configured"); HMAC-SHA256 validator active; CORS ok. 
Real `initData` not available → **BLOCKED**. `auth_date` freshness code verified; not real tested. `initDataUnsafe` not used. 

## 4. JWT Authorization Results
`/api/v1/auth/me/` unauth → **401 `{"detail":"Authentication credentials were not provided."}`** (CORS preflight 200). `Authorization` header presence — not observed from real login. JWT `HS256`,access `30m`,refresh `7d`,`SIGNING_KEY=DJANGO_SECRET_KEY` (both prod; not printed). User identity/role mapping code verified. **No real valid JWT test.** 

## 5. Refresh Flow (code-verified; not full prod exercised)
single-flight `coordinateRefresh`; 401→refresh→retry once; `/auth/*` not retried; no infinite; `clearTokens`+`expire`; no token URL/log. Valid/expired/invalid/parallel/network/logout cases code-covered, **not all real-prod run**. 

## 6. RBAC (code+regression)
OWNER/MANAGER/EMPLOYEE; exactly 3 panels; manager-EMPLOYEE-only; branch isolation; no escalation; no unauthorized self-reg. Not re-tested via real production accounts. 

## 7. Exact 401 Root Cause
**Confirmed for the synthetic request:** signature mismatch ⇒ HMAC validator works. **User's exact 401 NOT proven.** Candidates: real `initData` hash vs prod bot token mismatch; `auth_date` >300s; missing/expired JWT; `is_active`. **Do not claim.** 

## 8. Root Cause Fix
**None applied** (strict rule: no change without evidence). Prior phases only: `TELEGRAM_BOT_TOKEN` set on Railway backend, `||` fix, `X_FRAME`/WebApp resilience, `sync_to_async`. 

## 9. Security Verification
No token/secret/cookie/raw initData in report/logs; CORS exact (preflight 200, no wildcard); `initDataUnsafe` not used; HMAC not weakened; no bypass; `DESIGN.md` unchanged. 

## 10. Regression (local PASS; compared to Phase-14/15 unchanged)
backend 240 + frontend 67 + `check`+`makemigrations`+`ruff`+`spectacular`+`tsc`+`eslint`+`prettier`+`vite build`. 3 rol/3 panel. 

## 11. Remaining Blockers
Real Telegram client + `initData`; authorized test login; sanitized Network evidence (which endpoint, `detail`, Authorization YES/NO, refresh fired); exact root cause; Celery; `telegram-bot` Railway; backup. 

## 12. FINAL STATUS
**PARTIAL.** **Not `PASS`.** Production validator proven; real login not performed; root cause not invented. 

## Need (sanitized; no secrets)
From deployed Vercel Network for failed request: `method`,`url`,`status`,`detail`,`Authorization present`,`origin`,`refresh fired`. Which `/auth/telegram`/`/auth/me`/`/auth/refresh`. 
