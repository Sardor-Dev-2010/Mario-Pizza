# Django admin security configuration

Business roles (OWNER/MANAGER/EMPLOYEE) are separate from Django technical
flags (`is_staff`, `is_superuser`). Admin access is a technical surface, not a
business role. Implemented in this repo:

- `BranchScopedAdmin` scopes every registered business model to the staff
  user's active branches. `is_staff` no longer bypasses scoping; only an
  explicit Django superuser sees all branches.
- `UserAdmin` hides `telegram_id`, `groups`, `user_permissions`, `is_staff`
  and `is_superuser` from non-superusers; `role` and `is_active` are read-only
  for them. Telegram ID is searchable only by superusers.
- Regression tests: `backend/tests/api/test_admin_security.py`.

## Operator configuration (not yet applied in this repo)

### 1. Network restriction (choose one)

Reverse-proxy allowlist (nginx example):

```nginx
location /admin/ {
    allow 203.0.113.10;   # office/VPN egress only
    deny all;
    proxy_pass http://backend:8000;
}
```

Alternatives: expose admin only through a VPN/Tailscale/WireGuard interface,
or put it on an internal-only host. Do not publish the backend port.

### 2. Login throttling

Django admin's login view is not covered by DRF throttles. Recommended:
`django-axes` (FAIL_LOCKOUT: 5 attempts, cooloff 30 min, lockout by IP +
username) or proxy-level `limit_req`. Not installed yet - needs approval.

### 3. MFA

Options (all require a new dependency and enrolment process):
- `django-otp` + `django-otp-totp` TOTP for staff.
- WebAuthn/passkey via a supported library.
- SSO in front of admin (proxy auth) instead of local passwords.

### 4. Audit logging

Django's `LogEntry` records admin changes. Forward logs (JSON) to the
operator's SIEM; alert on failed logins, permission changes and mass deletes.

### 5. Who may be superuser

Only the technical operator account. OWNER users do not need `is_staff` and
must never be made superusers just to manage the business.
