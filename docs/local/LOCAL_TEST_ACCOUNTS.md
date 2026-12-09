# Local-only test accounts

This surface is **not for production**. It does not create real customers, payroll data, or production test employees. The existing `seed_test_accounts` command creates local test data only when run against a local development database; it refuses production unless an operator explicitly passes `--confirm-production`, which must not be used for this local test.

## Start local testing

1. From `backend`, run migrations and `python manage.py seed_test_accounts`. The command is idempotent. `FACE_CONSENT_TEXT_PATH` in `config.settings.development` points at `docs/legal/BIOMETRIC_CONSENT_UZ.md`.
2. From `mini-app`, start Vite with `VITE_LOCAL_TEST_MODE=true`. This extra browser login is registered only when Vite `DEV` is true; production builds cannot enable it.
3. The app uses the existing phone + password login API. Biometric consent, enrollment, and check-in remain separate: no account has consent granted by the seed command.

## Three seeded accounts

The UI has a `+998` prefix; enter the national number shown below. API clients can send the full number shown in parentheses.

| Role | National phone | Full phone | Password |
|---|---|---|---|
| OWNER | `900000001` | `+998900000001` | `OwnerTest@2026` |
| MANAGER | `900000002` | `+998900000002` | `ManagerTest@2026` |
| EMPLOYEE | `900000003` | `+998900000003` | `EmployeeTest@2026` |

These are known local-only test credentials, not secrets. Do not reuse them in production.

## Face testing

- The current repository uses `MockFaceAdapter`. It verifies that consent + enrollment + a non-empty in-memory frame are present; it does **not** perform real facial recognition, liveness, anti-spoofing, or prove that the frame is the same person.
- An EMPLOYEE can review the supplied consent text, explicitly check consent, enroll, and scan from `/employee/face`.
- Check-in at `/employee` or `/employee/attendance` first confirms location, then asks the employee to scan their own face. A manual check-in sends no face frame and remains subject to authorized manual review.
- Refusal/withdrawal stops biometric processing, triggers idempotent deletion of app-owned biometric artifacts, and leaves attendance/payroll history intact.
- This local test does not establish production readiness or legal compliance. Biometric consent wording, retention, model assets, third-party licenses, and refusal handling require legal review.
