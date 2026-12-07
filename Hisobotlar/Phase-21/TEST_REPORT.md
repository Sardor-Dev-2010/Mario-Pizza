# Tests — Phase 21 (password auth)
Backend **275 passed** (baseline + 10 password-auth tests): manager creates employee with temp password/hash/expiry, duplicate phone rejected, first login restricted and dashboard API blocked (401), successful password change and permanent login, wrong/weak password, expired temp, inactive employee, reset, normalization, Telegram regression.
Frontend **67 passed**. `check`, `makemigrations --check`, `ruff`, OpenAPI 0 errors, `tsc`, `eslint`, `prettier`, `vite build` PASS.
Production verified: Railway `/health` 200, `POST /auth/password/login/` → 403 generic for unknown phone; Vercel frontend redeployed. Real production end-to-end with actual employee credentials: BLOCKED (no credentials provided in chat).
