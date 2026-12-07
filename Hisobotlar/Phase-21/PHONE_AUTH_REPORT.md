# Phone + Password Auth (final)
SMS OTP **removed entirely** (request-otp/verify-otp endpoints 404, PhoneOTP model deleted via migration 0010, service/view/provider/tests deleted).
Login: phone (+998) + password only. Telegram section **hidden in browser UI**; official initData/HMAC, invitation linking and bot commands remain functional in Mini App (not removed).
Backends: /auth/password/login/, /auth/password/first-login-change/, /auth/password/reset/{id}/. Migration 0009 applied, 0010 applied. Production /health 200, otp endpoint 404.
