# Tests — Phase 20
Backend **254 passed** (240 baseline + 4 delivery + 10 invitation tests). Frontend **67 passed**. `manage.py check` 0, `makemigrations --check` clean, `ruff` clean, `spectacular` 0 errors, `tsc`/`eslint`/`prettier`/`vite build` PASS.
Tests: manager issues invite + token hashed; manager cannot invite other branch; invitation only EMPLOYEE; expired/revoked/reused rejected; link to correct employee; no duplicate account; no identity reassignment; existing Telegram link blocks invite; invitation API scoped (404 outside branch).
BLOCKED (not claimed): real Telegram Desktop/Android/iOS login; real production onboarding roundtrip; Telegram bot hosting (Railway free plan).
