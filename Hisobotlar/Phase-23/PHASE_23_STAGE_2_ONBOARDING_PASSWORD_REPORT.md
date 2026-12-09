# PHASE 23 — 2-bosqich hisoboti: Xodim onboarding va bir martalik parol

Sana: 2026-12-08. Kod bosqichi bajarildi. Keyingi bosqich boshlanmadi.

## Nima qilindi

### Backend

- Mavjud `create_employee_with_temporary_password()` ulanmagan shaklda emas, **`POST /api/v1/employees/` haqiqiy javobi** `temporary_password` ni qaytarishini tasdiqladi. Frontend shu qiymatni bir marta ko‘rsatadi.
- Cryptographically secure temporary password mavjud `generate_temporary_password()`, `assign_temporary_password()`, `must_change_password`, 72 soat `temporary_password_expires_at`, `complete_first_login()`, `validate_new_password()`, `PasswordResetView`.
- **Eski temporary password darhol invalid**: `assign_temporary_password()` yangi `set_password()`, `must_change_password=true`, `temporary_password_expires_at=now+72h`, `password_version += 1`. Reissue `PasswordResetView` orqali yangi temporary password beradi, eski raw parol tekshirilmaydi.
- **Restricted JWT invalidation**: `User.password_version` additive integer; restricted access tokenlarga `pwd_setup=true`, `pwd_version`. `PasswordSetupAwareJWTAuthentication` shuni joriy `password_version` bilan solishtiradi. `assign_temporary_password`, `complete_first_login`, reset o‘zgarishsida version oshadi. Muddati tugagan/yangi temporary password holatida eski restricted tokenlar ishlamaydi. JWT refresh/logout, normal tokenlar va `pwd_setup=false` login o‘zgarishsiz.
- Migrationlar:
  - `backend/apps/accounts/migrations/0012_user_password_version.py`
  - `backend/apps/accounts/migrations/0013_employeeprofile_additional_phone_and_more.py`
- Video maydonlari:
  - `EmployeeProfile.additional_phone`
  - `EmployeeProfile.birth_date`
  - `EmployeeCreateSerializer.additional_phone`, `.birth_date`
  - `create_employee(... additional_phone, birth_date ...)`
  - output `EmployeeProfile360Serializer.profile.additional_phone`, `.birth_date`
- `additional_phone` `normalize_phone()` orqali tekshiriladi. `birth_date` ixtiyoriy. `hire_date`, `position`, `notes`, `branch`, `phone`, `full_name`, `employee.employee_profile`, department va rol logikasi saqlanadi. `role` kiritish bloklanadi, har doim `EMPLOYEE`.
- Branch isolation saqlanadi: OWNER har filial, MANAGER faqat `get_manager_branch_ids`, EMPLOYEE create yo‘q.

### Frontend

`EmployeeOnboardingDialog` video 2-bobiga moslashtirildi:

- **Ism va familiya**
- **Telefon raqami** `+998`
- **Qo‘shimcha raqam**
- **Tug‘ilgan sana**
- Lavozim, filial, ishga kirgan sana, izoh
- username avtomatik telefon raqamidan, video ko‘rinmasa ham backend shartini qondiradi. Mavjud `username` backend API saqlanadi.
- Success: **"Xodim muvaffaqiyatli qo‘shildi"**.
- **Temporary password ekrani**:
  - raw password faqat lokal state
  - **Copy** `navigator.clipboard.writeText`
  - **"faqat bir marta ko‘rsatiladi"**
  - **"Muddati 72 soat"**
  - birinchi kirishda doimiy parol o‘rnatiladi
  - dialog yopilgach ko‘rib bo‘lmaydi.
- Raw password / raw invitation token **React Query cache**, `localStorage`, `sessionStorage`, URL ga yozilmaydi. `create.reset()`, `invite.reset()`, dialog close clear. Bir martalik lokal ko‘rsatish uchun raw qiymat lokal React state da bo‘ladi va close da tozalanadi.
- Optional Telegram invitation hali qo‘shimcha qilib yaratiladi (Phase 20 saqlanadi); temporary password login `phone + temporary password` uchun alohida va hamkor ishlaydi.
- Reissue:
  - `employeeApi.resetPassword(id)`
  - `useResetEmployeePassword`
  - `EmployeePasswordResetDialog`
  - `EmployeeProfileHeader` da "Parolni qayta berish". Faqat `canEdit` (OWNER/MANAGER, backend ham tekshiradi). Old restricted token invalidation backend tomonda.
- `EmployeeProfileData`, `EmployeeProfileHeader` ga `additional_phone`, `birth_date` ko‘rsatish.
- `mini-app/DESIGN.md` o‘zgarishsiz.

## Testlar

Yangi va qayta ishlangan testlar:

- Backend `tests/api/test_password_auth.py`: `test_manager_creates_employee_with_temporary_password`, reset invalidation, first-login invalidation, reissue scenarios, `test_video_onboarding_fields_and_temporary_password_once`. Shu testlar `PHONE + temporary password` bilan kirishni tasdiqlaydi.
- Frontend `src/test/employeeOnboarding.test.tsx`: video fieldlari, temporary password, copy, shown-once + 72h + first login warning, `create.reset` / `invite.reset`, no persistent storage, validation.
- `EmployeePasswordResetDialog` + profile action; backend test existing `test_auth_jwt_flow`, `test_password_auth`, `test_invitations`.
- Qayta tekshiruv `tests/api/test_password_auth.py`, `test_auth_jwt_flow`, `test_invitations`, `employee360`, `roleArchitecture`, `features`, keyin full regression.

**To‘liq natija:** backend **367 passed**; frontend **134 passed**. `ruff check`, `ruff format --check`, `npm typecheck`, `lint`, `format`, `format:check`, `build`, `manage.py check`, `makemigrations --check`, `spectacular --validate` **Errors: 0**, migration checks **No changes detected**.

## Fayllar

- `backend/apps/accounts/models.py`, `services/password_auth.py`, `services/employee.py`, `employee_serializers.py`, `employee_views.py`, `password_auth_views.py`, `common/auth.py`
- `backend/apps/accounts/migrations/0012_user_password_version.py`, `0013_employeeprofile_additional_phone_and_more.py`
- `mini-app/src/features/employees/components/EmployeeOnboardingDialog.tsx`, `EmployeePasswordResetDialog.tsx`, `EmployeeProfileHeader.tsx`, `EmployeeDetailPage.tsx`
- `mini-app/src/features/employees/api/employee.api.ts`, `hooks/employee.queries.ts`, `types/index.ts`, `services/api/endpoints.ts`

## Qolgan

- Face verification skipped per foydalanuvchi.
- Videoning keyingi 8 bobi (smena/jadval/hisobot va boshqa payroll/jarima/bonus ekranlari) shu bosqichga kirmagan, keyingi tasdiqlangan bosqichlarda.
- Biometric policy matni Face skipped bo‘lgani uchun shart emas.
- Production’ga hali deploy/migration qilinmadi; test xodim yaratilmadi; hech narsa o‘chirilmadi.

**Xulosa:** PHASE 23 to‘liq COMPLETE emas; 2-bosqich lokal regression va quality gates bilan tugallangan.
