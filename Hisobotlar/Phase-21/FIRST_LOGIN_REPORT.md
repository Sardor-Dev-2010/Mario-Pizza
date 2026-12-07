# First Login Password Setup
Status: IMPLEMENTED + TESTED.
If `must_change_password=True`, login returns `restricted: true` plus a JWT with claim `pwd_setup=True`. Custom DRF authentication `PasswordSetupAwareJWTAuthentication` rejects that token on every business endpoint (401) but permits `POST /api/v1/auth/password/first-login-change/`. Frontend redirects to "Yangi parol yarating" screen and RolePanelGuard blocks dashboards while setup is pending.
Validation: min 10 chars, common-password rejection, confirmation match, Django `validate_password`. On success: new Django hash, `must_change_password=False`, temp expiry cleared, fresh unrestricted JWT issued, audit event `auth.password.first_login_changed`. Temporary password cannot be reused after change.
Manager reset issues a NEW temporary credential (never silently replaces a permanent password) and requires first-login change again.
