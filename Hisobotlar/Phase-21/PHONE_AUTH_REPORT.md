# Phone Authentication — Phase 21
Status: IMPLEMENTED + TESTED; production SMS delivery BLOCKED.
Login page now phone-first: +998 prefix, masking/normalization, "Davom etish", OTP screen, resend countdown (60s), loading/error/success states, Telegram button only as additional path when inside Mini App. Design system unchanged.
Endpoints: `POST /api/v1/auth/phone/request-otp/`, `POST /api/v1/auth/phone/verify-otp/` under `/api/v1/auth/`. E.164 normalization, existing active account lookup only, no account creation, existing JWT access+refresh issued, backend role returned. Redirects OWNER/MANAGER/EMPLOYEE to /X/dashboard.
Provider: `common/sms.py` abstraction (`SMSProvider`, `MemorySMSProvider` tests only, `UnconfiguredSMSProvider`). No real SMS credentials → production request returns **503** ("SMS xizmati hozircha sozlanmagan."), verified on Railway. Telegram bot is NOT used as hidden SMS substitute.
