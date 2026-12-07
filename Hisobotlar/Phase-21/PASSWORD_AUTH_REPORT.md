# Phone + Password Authentication — Phase 21 (replaces OTP login)
Status: IMPLEMENTED + TESTED + PRODUCTION endpoint verified. SMS OTP is NOT the login method.
Login page replaced: +998 phone, password with show/hide, "Kirish", loading/error. Phone-only first step and OTP screen removed from the UI. Telegram remains an additional environment button only inside Mini App.
Endpoints: `POST /api/v1/auth/password/login/`, `POST /api/v1/auth/password/first-login-change/`, `POST /api/v1/auth/password/reset/{employee_id}/`. Normalized E.164 phone lookup on `User.phone` (unique), Django `check_password`, inactive/suspended rejected, temp expiry enforced, rate limited. JWT access+refresh issued by existing `issue_user_tokens`.
Manager create employee now generates a cryptographically secure temporary password (`secrets.token_urlsafe(18)`), stores only Django hash, sets `must_change_password=True` and `temporary_password_expires_at` (72h), returns raw temp password ONCE in the create response with a secure copy action.
Production: `POST password/login/` with unknown phone → 403 generic detail (verified on Railway). Migration 0009 applied.
