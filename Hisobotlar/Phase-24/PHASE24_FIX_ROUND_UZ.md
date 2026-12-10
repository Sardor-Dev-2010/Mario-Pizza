# PHASE24 — Ketma-ket ishlash va tuzatishlar (O‘zbekcha hisobot)

**Sana:** 2026-12-10
**Repo:** `mini-app/` + `backend/` faqat
**Verification baseline:** `mini-app/DESIGN.md` SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — o‘zgarmagan.
**Production test ma’lumotlari:** tegilmagan; faqat lokal test bazasidagi o‘z test yozuvlarimiz yaratilib, keyin o‘chirildi. Haqiqiy test Telegram xabari ham o‘chirildi.

---

## 1. Qanday talablar bajarildi

### 1.1 Playwright MCP nima uchun ishlamayotganini tuzatdik

**Topilgan ildizi sabablar (faqat diagnostika emas, tuzatildi):**

1. **Eski konteyner kopiyasi:** `localhost:5173` Vite konteyneri `/app` ichidagi eski kodni serverlayotgan edi; bizning repo `mini-app` o‘zgarishlari ko‘rinmasdi. Konfliktli portlar; background shell `SIGTERM` bilan o‘ldirilgan edi.
   - **Yechim:** repo kodidan alohida lokal test stack: frontend `5174`, backend `8001`, `VITE_LOCAL_TEST_MODE=true`, `VITE_API_BASE_URL=http://localhost:8001/api/v1`, `FACE_CONSENT_TEXT_PATH=docs/legal/BIOMETRIC_CONSENT_UZ.md`. Process `setsid nohup` bilan o‘chib ketmasligi uchun ishga tushirildi. Oldingi konteynerlarga tegilmadi; o‘z processlarimizni ajratildi.
   - **Playwright MCP:** `tools.playwright.*` orqali real login (`+998900000001` / `OwnerTest@2026`, local test account) → session tokenlar bilan `/owner/*` tekshirildi. Boshlang‘ich `Face ID` 500 `FACE_CONSENT_TEXT_PATH` bo‘lmasligi lokal test stack sozlamasi bilan hal qilindi (repo kodida `development.py` standarti allaqachon `docs/legal/BIOMETRIC_CONSENT_UZ.md`; hujjat qayd etadi: alohida lokal server env berish kerak).
   - Muhit (dotenv) fayllar himoyalangan edi — repo env fayllariga tegilmadi.

2. **Sessiya holati:** `restoreTokens` + `restore()` sinovlari. Sabab `sessionStorage` faqat bitta tabda; endi `localStorage` bilan qayta tiklash.

**Repo darajasidagi o‘zgarishlar:** sessiya tuzatishlari + testlar; alohida “Playwright MCP” repo patchi shart emas edi. Playwright MCP bilan yakuniy sweep: **har bir panel + bo‘lim, desktop + phone, screenshots**, `Hisobotlar/Phase-24/evidence/final-sweep/` (164 PNG). Avtomatik tekshiruvlar: `horizontalOverflowPx`, `consoleErrors`, `badResponses`, `stuckLoading`, `h1`, `errorAlerts`. Sweep natijasi: konsol xatolari/horizontal overflow/stuck loading 0; topilgan `/employee/tasks/dashboard` crash tuzatildi. **Diqqat:** bu model rasm kiritishni qo‘llamaydi; screenshotlar odam ko‘rinishi uchun saqlandi, piksel-visual tekshiruv qilinmadi; avtomatik DOM+OCR video tekshiruvi ishlatilgan. Axe-core, screen reader, keyboard va Core Web Vitals to‘liq emas (oldingi PHASE24 cheklovi saqlanadi).

### 1.2 `/home/SardorDev2010/Downloads/Mario-Pizza.mp4` video tahlili

- Video **417.66 soniya (6 daqiqa 57 soniya)**, 1920×1080, 30 fps; to‘liq `ffmpeg` bilan o‘qildi. **Audio streami yo‘q** (`ffprobe`: faqat `video`); transkripsiya shu sababli kerak emas/amalga oshmadi.
- **Frame’lar:** 15 soniyalik + zich 5 soniyalik frame extraction; **OCR (tesseract)**; contact sheet. **Videoni piksel-darajada “ko‘rib” chiqish imkoniyati yo‘q** (model rasm kiritishni qo‘llamaydi); quyidagi tuzatishlar foydalanuvchi talablari + haqiqiy brauzer + kod tekshiruvlari asosida amalga oshirildi; video ko‘rsatkichi ekranlarini ko‘rinish uchun emas, tuzatish uchun ishlatilgan.
- Videoda kuzatilgan Face ID bo‘limi faqat “Face ID” sarlavhasi edi; **Face ID online kuzatuv** paneli joriy appda yo‘q ekani kod + brauzer tekshiruvi bilan tasdiqlandi va yangi panel qo‘shildi.
- Alohida “takroriy bug” ro‘yxatidagi Face ID, bot, sessiya, dashboard, maosh/avans masalalari shu fix round bo‘yicha ishlandi.

### 1.3 Face ID online monitoring panel (OWNER)

**Backend:** `GET /api/v1/face/status/` — `IsAuthenticated` + `IsOwner`; OWNER bo‘lmaganlarga 403. Javob faqat xavfsiz metadatalar:
- `service_online`, `adapter` (**`MockFaceAdapter` — real model/spoof-resistance emas**), `consent_text_loaded`, `checked_at`;
- `total_employees`, `enrolled_count`, `consent_granted_count`, `consent_active_count`;
- `today` `VERIFIED / INCONCLUSIVE / REJECTED / NOT_RUN`; `total_results`, `last_verification_at`;
- `recent` (oxirgi 8): `employee_name`, `status`, `liveness_status`, `reason`, `created_at`.

**Hech qanday biometrik shablon, raw kadr, `template_reference`, consent hash qaytarilmaydi.** Test `test_face_status_api.py` bu kafolatlarni tekshiradi.

**Frontend:** `FaceMonitoringPanel` — `/owner/face` OWNER sahifasi; har **10 soniyada** `faceApi.getStatus()`; Online/Offline; real raqamlar; oxirgi tekshiruvlar; “Hali tekshiruvlar yo‘q”; `Real kamera/model testi alohida talab qilinadi; kadrlar saqlanmaydi.` Yasama metrikalar yo‘q; xatolik holatida Offline + aniq xabar.
**Legal cheklovlar:** biometrik matn **“Loyiha — huquqiy tekshiruv va tasdiqlash talab qilinadi”**; `legally compliant`, `fully compliant`, production-ready, real spoof-resistant **da’vo qilinmaydi**; huquqshunos tasdiqi kutilmoqda.

### 1.4 Bot bildirishnomalari (Telegram polling + Celery)

**Tekshirilgan zanjir:** `create_notification` / `safe_create_notification` → `transaction.on_commit` → `deliver_notification.delay` → Celery `deliver_notification` → aiogram `Bot.send_message`; type/preference; `NotificationPreference` `PUSH`; `recipient.telegram_id`; idempotent `PENDING → SENT/FAILED`; retry `MAX_ATTEMPTS=3`; permanent `BOT_BLOCKED`, `CHAT_NOT_FOUND`; `BOT_NOT_CONFIGURED`, `NO_CHAT_ID`, `TELEGRAM_API`, `NETWORK`; SENT `telegram_message_id`, `delivered_at`.
**Amalda tekshirildi:** lokal test Celery worker + real `TELEGRAM_BOT_TOKEN` (mavjud, hech qayerda chop etilmadi); mavjud telegram_id’li test userga test xabari → `SENT`, `telegram_message_id` berildi; keyin **xabar va test yozuvlari o‘chirildi**. Bu sandbox test; production `runbot` + Celery + token + chat + PUSH preference shart. Production deploy tekshirilmadi (tasdiq kutilmoqda).
**Topilgan haqiqiy konfiguratsiya xatosi va tuzatildi:** production `docker-compose.production.yml` `telegram-bot` servisi **umuman `environment` olmagan edi**. Qo‘shildi: `DJANGO_SECRET_KEY`, `DJANGO_SETTINGS_MODULE`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, Postgres, Redis/Celery, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_URL: ""` (polling; webhook emas); `DJANGO_ENV=production`. `docker compose config` tekshirildi. Production compose faqat base+production birlashuvi bo‘lsa, telegram-bot uchun env aniq berilishi shart. **Bot xabar kelmasa tekshirilsin:** token, `telegram-bot` jarayoni, `celery-worker`, broker, `telegram_id`, PUSH, `Failed` `error_category`, bot `/start`, chat `/start`, webhook o‘chirilgan. User disabled PUSH bo‘lsa xabar ketmaydi.

### 1.5 Web session persistence (ikkinchi login / ikkinchi visit / yangi tab / reload)

**Ildizi sabab:** `sessionStorage` faqat tab-session; ikkinchi login/visitda refresh token yo‘q; hamda `ROTATE_REFRESH_TOKENS=True`, `BLACKLIST_AFTER_ROTATION=True`. Qo‘shimcha multi-tab poyga: ikki tab eski token bilan refresh; yutqazgan tab `clearTokens()` barcha sessionni tozalab yuborishi mumkin; per-tab `sessionStorage` eski token `getRefresh()` ustunligini o‘zgartirishi mumkin.

**Tuzatishlar `session.ts` / `auth.ts`:**
- `mpwt.refresh.persisted` `localStorage`; `mpwt.refresh` `sessionStorage`; `mpwt.access` `sessionStorage` + memory; `setTokens` ikkalasiga refresh yozadi.
- `restoreTokens` refresh mavjud bo‘lsa restore; `restore()` `coordinateRefresh()` → `authApi.me()`.
- `getRefresh` tartibi: shared `localStorage` → per-tab `sessionStorage` → memory (fresher shared token).
- `performRefresh` xatoda, agar boshqa tab tokenni aylantirib qo‘ygan bo‘lsa, yangi token bilan **bitta retry**; faqat token haqiqatan o‘zimizniki va boshqasi yangisini o‘rnatmagan bo‘lsa `clearTokens`; concurrent rotation sessionni o‘chirmaydi.
- `restore()` `getRefresh()` bo‘lsa shared tokenni saqlaydi; `clearTokens` logout + expire; hamma storage keylar o‘chadi; `localStorage` bloklanganda safe read/write; hech qanday token URL/log emas.
- **Xavfsizlik halolligi:** backend HttpOnly cookie refresh hozircha yo‘q; `localStorage` refresh XSS dan XSS-safe emas; bu mahsulot kompromissiyasi. **Production tavsiyasi:** backend HttpOnly Secure SameSite refresh cookie + CSRF + server-side rotation reuse detection. Bu production redesign testlanmadi.
**Testlar `authSession.test.tsx`:** restore new tab; reload; clear; shared token; concurrent rotation; persistence. **Browser tekshirildi:** reload; fresh tab; fresh login; ikkinchi login; concurrent tabs; h1 restored. Haqiqiy ikkinchi brauzer profili + production cookie hali emas.

### 1.6 Owner dashboard compactness

**O‘lchov (real Chromium, haqiqiy lokal data):**

| Viewport | Oldingi scrollHeight | Keyin scrollHeight |
|---|---:|---:|
| Desktop 1440×900 | 3222 px | **1014 px** |
| Phone 375×812 | 7996 px | **1597 px** |

**Tuzatish:** KPI 13 → asosiy 8 + “Batafsil ko‘rsatkichlar va filiallar” collapsible; asosiy chartlar 4 → 2; qo‘shimcha chartlar/finance/branch/EmployeeStatistics `<details>`; `space-y-5`→`space-y-4`; grids responsive. **No invented metrics**; faqat oldingi real `analytics`, `reports`, `workforce`, `tasks`, `branches`, `compensation` API’lari; `EMPTY_TEXT`; moliyaviy footnote; horizontal overflow 0.

### 1.7 Payroll + Advance birlashtirildi (OWNER “Ish haqi”)

- `/owner/payroll` **Ish haqi**: payroll periods + **Avanslar** `AdvancesPage embedded`; `Yangi avans`, tasdiqlash, rad etish, to‘langan, payroll period `mark-paid`, filters; **maosh formula/advance ledger o‘zgarmagan**; advance `PENDING→APPROVED→PAID`, one payroll deduction; payroll `APPROVED/CLOSED` formula tegilmadi.
- Nav `Avanslar` **olib tashlandi**; `Coins` import olib tashlandi; **`/owner/advances` route saqlanadi** (backwards compatible); `/manager/advances` saqlanadi; `/owner/compensation*`, `/owner/analytics/advances`, `/owner/compensation/payroll`, `/owner/payroll` qoladi; `/owner/compensation/salaries` alohida qoladi.
- `AdvancesPage` `embedded`; `PageHeader` vs embedded heading.
- Nav soni owner 19→18; test/browser `hasAvanslar=0` nav; `/owner/payroll` Avanslar embedded; `/owner/advances` to‘g‘ridan-to‘g‘ri ishlaydi.

### 1.8 Qo‘shimcha real bug fixlar

- **`/employee/tasks/dashboard`**: employee `tasks/:taskId` `taskId="dashboard"` tufayli backend `/tasks/dashboard/` summaryni `TaskDetailPage` olardi → `assignments.some` crash. Employee `tasks/dashboard` route **`tasks/:taskId` oldidan** qo‘shildi; `assignments ?? []`.
- Xavfsiz rendering; backend RBAC saqlanadi. Faqat real topilgan crash; qolgan PHASE24 findinglar quyida.

---

## 2. Full verification

| Gate | Natija |
|---|---|
| Backend `pytest` | **423 passed** |
| Frontend `vitest` | **153 passed** |
| `tsc --noEmit` | PASS |
| ESLint | PASS |
| Prettier `--check src` | PASS |
| `vite build` | PASS |
| `ruff check apps tests` | PASS |
| `ruff format --check apps tests` | PASS |
| Django `check` | PASS |
| OpenAPI `spectacular --validate` | generated + validated (schema-ok); faqat oldindan bor `PasswordSetupAwareJWTAuthentication` authenticator warnings; `OpenAPI errors 0`, yangi schema `FaceStatusView` qo‘shildi |
| Migrations | **O‘zgarmagan**; shu fix round’da yangi migration qo‘shilmadi |
| DESIGN.md SHA | `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` **o‘zgarmagan** |

**Repo-wide `ruff check .`** HEAD’da ham bor `config/settings/development.py:13 F405 BASE_DIR ... star imports`; faqat bu pre-existing topilma; shu fix round shu xatoni tuzatmadi; `apps tests` lint clean. **Build chunk size warnings** faqat Vite warning; failure emas.

**Browser sweep:** `evidence/final-sweep/*` 164 screenshot; owner + manager + employee; desktop + phone; konsole/h1/overflow/response checks. Qo‘shimcha `/employee/tasks/dashboard` verify. Full test gate after final changes.

---

## 3. Hali ham kerak / qolgan findings (minimal scope sababli tuzatilmadi)

PHASE24 auditdagi quyidagilar bu fix round talablari ichida emas yoki alohida regression test + review talab qiladi; **ishlanmagan haqiqat hisobot**:

1. Global search `/owner/employees?search=` `OwnerHeader` muammosi.
2. `/owner/managers` vs `/owner/employees` duplicate + role filtering `BUG` (audit topilmasi); owner/manager panel role scope alohida tekshirish.
3. Advances/DayOffs `role === "MANAGER"` **audit topilmasi**; bu fix round OWNER Advances review render + backend permissions tekshirdi, lekin DayOffs/Advances form `isManager` semantic refactor qilinmadi (OWNER `isManagerRole` blindly replace **qilinmaydi**; picker + scope kerak).
4. Analytics pages discovery restructure **7 nav groups** (`OWNER_RESTRUCTURE_PROPOSAL`); faqat Avanslar nav merge shu round; analytics nav alias alohida; analytics nav item faqat `/owner/analytics` top-level emas (PHASE24 topilmasi).
5. Pagination (Adjustments/Payroll/Recruitment/Audit/Advances shared table); scrollHeight compactness ≠ table pagination.
6. Inline APIs `endpoints.ts` refactor; `auth/logout` dynamic; advances API boshqa service orqali; `endpoints.face.status` qo‘shildi.
7. `AuditLog` mutable `QuerySet.update()` / append-only enforcement; `event_totals` vs money; payroll `force=True` `UniqueConstraint` `IntegrityError`; advance timing; employee/report scope; `_parse_filters` invalid date 500.
8. Real `FaceAdapter` + real biometric model + liveness + production spoof testing + real camera + legal/privacy review; `MockFaceAdapter` faqat test adapter; real matching claims yo‘q. Face consent document pending legal review.
9. Real bot production test + webhook mode + `FACE_*` notification emitters (NotificationType `FACE_ENROLLMENT`, `FACE_VERIFICATION` mavjud, lekin hozir face service FaceVerificationResult qo‘shadi, alohida telegram event emitter yo‘q); notification preference UI per type.
10. Full axe-core + keyboard + screen reader + Core Web Vitals + visual baseline + photo pixel review. My sweep no baseline; **INCONCLUSIVE** visual regression.
11. Rollback/migration/production deploy; commit/push yoki production **user approval kutilmoqda**.

---

## 4. Relevant changed files

**Backend**
- `backend/apps/faceverification/api_views.py` — `FaceStatusView`.
- `backend/apps/faceverification/urls.py` — `face/status/`.
- `backend/tests/api/test_face_status_api.py` — OWNER-only, real counts, no biometric leak, ordering, recent test.
- `docker-compose.production.yml` — production `telegram-bot` environment (polling).

**Frontend**
- `mini-app/src/services/api/session.ts` — persistent refresh + multi-tab + safe storage.
- `mini-app/src/stores/auth.ts` — restore + conditional clear + logout.
- `mini-app/src/test/authSession.test.tsx` — session tests.
- `mini-app/src/features/faceverification/components/FaceMonitoringPanel.tsx` — Face ID monitoring.
- `mini-app/src/features/faceverification/pages/FaceEnrollmentPage.tsx` — OWNER panel.
- `mini-app/src/services/api/faceverification.ts`, `endpoints.ts` — `getStatus`, `/face/status/`.
- `mini-app/src/features/owner/pages/OwnerDashboardPage.tsx` — compact.
- `mini-app/src/features/compensation/pages/PayrollPage.tsx` — merged Advances.
- `mini-app/src/features/advances/pages/AdvancesPage.tsx` — `embedded`.
- `mini-app/src/app/navigation/owner.ts` — removed separate Avanslar; route `/owner/advances` saqlanadi.
- `mini-app/src/app/router/index.tsx` — employee `tasks/dashboard`.
- `mini-app/src/features/tasks/pages/TaskDetailPage.tsx` — safe `assignments`.

**Evidence** `Hisobotlar/Phase-24/evidence/final-sweep.js` + 164 screenshots; this report.

**Locked** `mini-app/DESIGN.md` untouched.
