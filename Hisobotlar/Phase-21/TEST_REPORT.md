# Tests — Phase 21
Backend **265 passed** (254 baseline + 11 phone-auth tests): normalization, known/unknown phone, inactive employee, correct/incorrect/expired/reused OTP, resend cooldown, max attempts, API JWT issuance, no duplicate user, backend role. Frontend **67 passed**.
`check` clean, `makemigrations --check` clean, `ruff` clean, OpenAPI 0 errors, `tsc`, `eslint`, `prettier`, `vite build` PASS. Production `/health` 200; production phone request → 503 (no SMS provider) as designed.
BLOCKED: real SMS provider credentials; real Telegram client E2E; production delivery verification. No test removed or assertion weakened.
