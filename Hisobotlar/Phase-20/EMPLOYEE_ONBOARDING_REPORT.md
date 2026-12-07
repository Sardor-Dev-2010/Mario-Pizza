# Employee Onboarding — Phase 20
Status: IMPLEMENTED + TESTED (PARTIAL: real Telegram client & bot hosting BLOCKED).
Flow: Manager /manager/employees -> "Xodim qo'shish" dialog -> POST /api/v1/employees/ (role forced EMPLOYEE, branch validated) -> POST /employees/{id}/invitation/ -> secure one-time token + https://t.me/<bot>?startapp=<token> -> Mini App initData -> POST /auth/telegram/ with invitation_token -> link to EXISTING employee -> EMPLOYEE dashboard.
New: `EmployeeInvitation` model (token_hash unique, expires_at, used_at, revoked_at), migration 0007 applied on Railway; services `issue_invitation`, `validate_invitation`, `link_telegram_identity`, `revoke_invitation`; API `EmployeeInvitationView` (POST/DELETE) + `InvitationStatusView`; frontend dialog + invitation status in directory serializer.
Branch restriction backend-enforced; manager cannot invite outside assigned branches. No duplicate account created on linking.
