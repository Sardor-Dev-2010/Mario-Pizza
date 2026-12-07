# OTP Security — Phase 21
`PhoneOTP` model (migration 0008): phone, code_hash, expires_at (5m), attempts, consumed_at, resent_count. Only HMAC-SHA256 hash of `SECRET_KEY:phone:code` stored; raw code never in DB/logs. `secrets.randbelow` 6-digit generation.
Request: 60s resend cooldown; generic response for known/unknown numbers (no enrollment disclosure); no OTP record for unknown phone; provider checked before lookup so unconfigured provider cannot leak enrollment; previous active OTPs invalidated.
Verify: 6-digit format, `select_for_update` atomic consume, max 5 attempts, constant-time HMAC compare, OTP reuse/replay blocked, expired rejected, user must be active existing account, no new User created.
Rate limit: `PhoneOTPThrottle` scope `phone_otp` = 10/min per IP on both endpoints. JWT signing key unchanged. No role/branch from frontend trusted.
