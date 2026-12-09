# PHASE 23 — Existing system audit

Sana: 2026-12-08. Holat: faqat o‘qish asosida tayyorlandi, kod o‘zgartirilmadi. Yakuniy plan `IMPLEMENTATION_PLAN.md` da.

## 1. Audit doirasi va manbalar

- Backend manbalari: `backend/apps/`, `backend/common/`, `backend/config/`, `backend/bot/`, `backend/tests/`.
- Frontend manbalari: `mini-app/src/`, `mini-app/DESIGN.md`.
- Video: `/home/SardorDev2010/Downloads/Mario-Pizza.mp4`, 417 s, 10 bob. Asosiy kadrlar 30/50/70/90/110/160/180/200/220/240/260/280/300/320 s da ko‘rib chiqildi.
- Qarorlar: `Hisobotlar/Phase-23/DECISIONS.md`.

Video foydalanuvchi tomonidan spec sifatida tasdiqlangan. Uning moliyaviy qoidasi: kunlik daqiqalik narx `5 400 000 / 27 / 8 / 60 = 416,67 so‘m`, 5 daqiqa kechikish `2 083 so‘m` jarima, 60 daqiqa `1 000 so‘m` bonus `60 000 so‘m`, yakuniy `200 000 + 60 000 − 2 083 = 257 917 so‘m`. Foydalanuvchi bu formulani asos qilib, mavjud payrollni audit bilan kengaytirishni tasdiqladi.

## 2. Backend audit

### 2.1 Employee, branch va kirish

Mavjud:

- `User` va ro‘yxatlar: `backend/apps/accounts/models.py:23-28` (`EMPLOYEE/MANAGER/OWNER`), `:35-69` (`username`, `telegram_id`, `phone`, `role`, `must_change_password`, `temporary_password_expires_at`).
- `EmployeeProfile`: `backend/apps/accounts/models.py:79-116`, `department` FK `:94-102`. `BranchMembership` `:119-157`.
- Xodim yaratish: `POST /api/v1/employees/` (`backend/apps/accounts/employee_views.py:120-151`), `EmployeeCreateSerializer` (`employee_serializers.py:265-279`), business xizmat `create_employee()` (`services/employee.py:260-351`) va `create_employee_with_temporary_password()` `:354-359`.
- Bir martalik parol mexanizmi **allaqachon bor**: `services/password_auth.py:14` (`TEMP_TTL = 72 h`), `:40-42` xavfsiz random generatsiya, `:58-65` hash, `:68-83` muddat tekshiruvi, `:86-95` birinchi kirish. Endpointlar `backend/apps/accounts/urls.py:14-23`: `/auth/password/login/`, `/auth/password/first-login-change/`, `/auth/password/reset/{employee_id}/`. Restricted JWT da `pwd_setup` (`password_auth_views.py:42-57`). Throttling va audit mavjud.
- Invitation tizimi Phase 20 dan bor (`EmployeeInvitation`, `services/invitations.py:19-146`, 72 soat), `PhoneOTP` o‘chirilgan (`migrations/0010_...py:14-15`).
- `MeView` (`backend/apps/accounts/views.py:78-95`) va `UserProfileSerializer` (`serializers.py:35-60`) bo‘lim/filial ma’lumotlarini qaytaradi.
- Manager yaratish uchun alohida endpoint yo‘q; OWNER role PATCH (`employee_views.py:323-340`) va branch grant (`services/employee.py:180-204`) orqali amalga oshiriladi.

Natija: video 2-bobidagi xodim yaratish va 6-bobidagi bir martalik parol oqimini **qaytadan yaratish shart emas**. Faqat frontendda parolni bir marta ko‘rsatish va natijani to‘g‘ri ishlatish kerak.

### 2.2 Geofence va geografiya

Mavjud:

- `Branch` (`backend/apps/branches/models.py:16-37`): `name`, `timezone`, `address`, `is_active`.
- `Geofence` `:40-74`: `branch`, `name`, `latitude`, `longitude`, `radius_meters`, `is_active`.
- `AttendancePolicy` `:77-111`: `grace_period_minutes`, `require_gps`, `max_gps_accuracy_meters`, vaqt oralig‘i.
- Xizmatlar: `create_geofence()` va `set_attendance_policy()` (`services.py:69-126`), `assert_branch_access()` `:16-32`.
- Masofa hisobi: `backend/apps/attendance/geo.py:11-19` `haversine_meters`, `:22-51` `find_matching_geofence`, `:54-75` `verify_gps_against_policy`.
- Endpointlar faqat o‘qish uchun: `backend/apps/branches/urls.py:12-20` (`/branches/`, detail, `geofences/`, `policies/`).

Bo‘shliq: geofence va policy yozish endpointlari yo‘q. Spec dagi `latitude/longitude/radius/location_enabled/accuracy_threshold` nomlari mavjud modelda boshqacha (`radius_meters`, `is_active`, `require_gps`, `max_gps_accuracy_meters`). Yangi maydon qo‘shish o‘rniga mavjud modelga yozish API qo‘shish to‘g‘riroq.

### 2.3 Davomat

Mavjud:

- `AttendanceRecord` (`backend/apps/attendance/models.py:35-84`), `AttendanceEvent` `:87-144` (`latitude`, `longitude`, `gps_accuracy_meters`, `gps_verified`, `distance_meters`, `idempotency_key`), `AttendanceApproval` `:147-172`, `BreakRecord` `:175-206`.
- Idempotency va holat mashinasi: `services.py:55-91`, `:94-145`, `:148-193`. Audit `attendance.event.*`.
- GPS tekshiruvi serializer darajasida (`serializers.py:28-57`, `:69-96`); geofence tashqarisida 400 qaytaradi.
- Hisoblashlar: `calculate_worked_minutes`, `calculate_paid_break_minutes`, `calculate_late_minutes`, `get_session_calculations` (`services.py:290-363`).
- Endpointlar `backend/apps/attendance/urls.py:28-75` (`check-in/`, `check-out/`, events, approve/reject, breaks, calculations, reports).

Bo‘shliq: `gps_verified` faqat boolean, `gps_status` yo‘q. Yagona verification record yo‘q. Eventda `verified_by`, `verified_at`, `verification_method`, `verification_status` yo‘q. Mavjud event va approval xizmatlari yangi verification qatlamining asosi bo‘la oladi.

### 2.4 Smena va jadval

`ShiftTemplate`, `MonthlySchedule`, `Shift` mavjud (`backend/apps/scheduling/models.py:13-151`), jumladan overlap `ExclusionConstraint` `:128-138`. Xizmatlar `services.py:24-112`. `publish_schedule` va `close` xizmatlari bor, lekin ularga alohida URL yo‘q. DayOff tasdiqlash smena bilan to‘qnashganda bloklanadi (`apps/dayoffs/api_views.py:401-420`).

### 2.5 Kompensatsiya, bonus, jarima, payroll

Mavjud:

- `AdjustmentType(BONUS/DEDUCTION)` va `AdjustmentStatus(DRAFT/PENDING/APPROVED/REJECTED/CANCELLED)` (`backend/apps/compensation/models.py:37-47`).
- `CompensationAdjustment` `:169-236` bitta modelda bonus va chegirmaga xizmat qiladi, `reverses` orqali tuzatish mavjud.
- `CompensationPolicy`, `SalaryProfile`, `PayrollPeriod`, `PayrollRecord` mavjud. Formula `services/calculator.py:23-127`, status mashinasi `services/payroll.py:102-283`, adjustment workflow `services/adjustments.py:30-199`.
- Endpointlar `backend/apps/compensation/urls.py:23-72`: policy, salaries, adjustments, payroll-periods, payroll-records, employee history, reports.

Bo‘shliq va mos kelmaslik:

- `/api/v1/bonuses/` va `/api/v1/penalties/` yo‘q. `PENALTY` turi yo‘q, faqat `DEDUCTION`. Video 5-bobidagi jarima turlari (kech qolish, tashqariga chiqish, erta ketish) va bonus turlari (PERFORMANCE, KPI va hokazo) uchun tasnif yo‘q.
- `PayrollRecord` da `base_salary_amount` alohida ustun yo‘q; tafsilot JSON ichida satr sifatida (`calculation_details["salary_amount"]`).
- Append-only ledger yo‘q: `CompensationAdjustment.status` joyida o‘zgaradi, tuzatish reversal yozuvi bilan qilinadi.
- Video formulasidagi `27 ish kuni × 8 soat × 60 daqiqa` hisobi mavjud `FULL_PERIOD` proration bilan bir xil emas. Auditsiz formula o‘zgartirish mumkin emas; kengaytirish rejalashtiriladi.

### 2.6 Advance, Department, DayOff

Phase 22 tugallangan va ishlatishga tayyor:

- `Advance` (`backend/apps/advances/models.py:19-93`), statuslar va payroll bog‘lanishi idempotent, `payroll_adjustment` unique. Endpointlar `advances/urls.py`. 8 ta test qo‘shimcha qilingan.
- `DayOff` (`backend/apps/dayoffs/models.py:15-88`), overlap, smena konflikti, attendance yozish yo‘q. Endpointlar `dayoffs/urls.py`.
- `Department` (`backend/apps/departments/models.py:14-49`), soft delete, xodimga bog‘lanish `EmployeeProfile.department`. Endpointlar `departments/urls.py`.

Bu modullarni qayta yaratmaymiz. Video 6-bobi (avans berish) va 7-bobi (xodim ko‘rinishi) uchun ularni kengaytiramiz.

### 2.7 RBAC, audit, xatolik va Telegram

Mavjud:

- `common/permissions/roles.py:12-35`, `common/permissions/permissions.py:27-159`, `get_manager_branch_ids` (`branches/selectors.py:22-34`).
- `record_audit_event` (`apps/audit/services.py:8-27`), `AuditLog` append-only (`apps/audit/models.py:9-56`).
- Domain xatoliklar va HTTP xaritalash (`common/exceptions/domain.py:4-29`, `common/api.py:17-31`), pagination (`common/pagination/pagination.py:6-9`).
- Telegram: `aiogram==3.34.0` (`requirements/base.txt:8`), `bot/main.py:21-36`, handlerlar start/help/profile/onboarding, HMAC auth (`services/telegram_auth.py:17-30`), `POST /api/v1/auth/telegram/`.
- Bildirishnomalar: `NotificationType` (`apps/notifications/models.py:9-18`), `create_notification(send_telegram=True)` (`services.py:15-49`), Celery `deliver_notification` (`delivery.py:33-103`) with retry va idempotency.

Bo‘shliq: verification, enrollment, OTP, bonus, penalty va payroll uchun NotificationType yo‘q. Bot handlerlari faqat to‘rtta. Railway’da `telegram-bot` servisi yo‘q, webhook `url_set=false` (Phase 22 hisoboti). Foydalanuvchi webhook sozlashga ruxsat berdi.

### 2.8 Testlar

Backend testlari `backend/tests/api/` va `backend/tests/unit/` da, fixtures fayl ichida, `pytestmark = pytest.mark.django_db`, `APIClient`. PHASE 22 oxirida **349 passed**. Face, unified verification, GPS status, geofence write va bonus/penalty endpointlari uchun test yo‘q. Mavjud patternlar qayta ishlatiladi.

## 3. Telegram, analytics va face texnologiyasi

### 3.1 Telegram

Mavjud zanjir to‘liq: `create_notification(send_telegram=True)` (`backend/apps/notifications/services.py:15-49`) kommitdan keyin Celery `deliver_notification` ga yuboradi (`delivery.py:33-103`), u aiogram `send_message` orqali yuborib, `telegram_message_id`, `delivered_at`, `retry_count` va xato toifasini yozadi. HMAC autentifikatsiya `services/telegram_auth.py:17-30` da.

Bo‘shliq:

- `NotificationType` (`apps/notifications/models.py:9-18`) da verification, enrollment, OTP, bonus, penalty va payroll turlari yo‘q.
- Bot faqat polling rejimida (`bot/main.py:39-54`). Repositoryda webhook sozlash kodi yoki skripti yo‘q (`setWebhook` bo‘yicha qidiruv faqat hisobotlarda).
- Railway’da `telegram-bot` servisi yo‘q, `webhook url_set=false`, real `send_message` tasdiqlanmagan (Phase 22 hisobotlari).
- `docker-compose.production.yml:48-55` da servis bor, lekin u Railway deploy konfiguratsiyasi emas.

Foydalanuvchi bot va webhook sozlashga ruxsat berdi. Bu operatsiya alohida bosqichda, tasdiqlangandan keyin bajariladi.

### 3.2 Analytics

Mavjud endpointlar `backend/apps/analytics/urls.py:22-38`: overview, workforce, attendance, productivity, tasks, compensation, branches, employee detail, trends va Phase 22 departments/day-offs/advances. Umumiy filter faqat `date_from`, `date_to`, `branch_id` (`views.py:23-27`, frontend `types/index.ts:117-122`). `RateCard` va `AttendanceDonutChart` dagi `unavailableLabels` (`AnalyticsShared.tsx:79-88`, `:206-245`) ma’lumot yo‘qligini `0` sifatida ko‘rsatmaslik uchun ishlatilishi mumkin.

Bo‘shliq: face va GPS verification muvaffaqiyat/xato sonlari, manual review statistikasi, department/employee filterlari yo‘q. GPS faqat APPROVED eventlardagi `gps_verified=True` hisoblanadi (`services.py:110-119`), rad etilgan va tekshiruvdagi holatlar hisobga olinmaydi.

### 3.3 Face texnologiyalari taqqoslamasi

Dalillar manbalar bilan keltiriladi. `[S]` manbada bor, `[U]` topilmadi, `[I]` tavsiya.

| Texnologiya | Aniqlik signali | Liveness | Hisoblash | Litsenziya | Xulosa |
|---|---|---|---|---|---|
| InsightFace 2.1 | `[S]` NIST FRVT 1:1 VISA 2021 birinchi o‘rin; `[U]` FAR/FRR raqami yo‘q | `[S]` ixtiyoriy RGB liveness addon, `is_live`, `live_score`, `liveness_threshold=0.8`; `[S]` rasmiy hujjat buni ishlab chiqarish kafolati deb atamaydi | `[S]` ONNX Runtime, CPU yoki CUDA, on-prem | `[S]` kod MIT, **modellar notijorat tadqiqot uchun**; `(I)` tijoriy foydalanish uchun vendor litsenziyasi shart | Kuchli nomzod, lekin litsenziya to‘sig‘i bor |
| DeepFace | `[S]` LFW Facenet512 + RetinaFace 98.4 foiz; `[U]` FAR/FRR yo‘q | `[U]` PAD yo‘q, detector oddiy yuz topish bilan teng emas | `[S]` ONNX/TF/PyTorch | `[S]` kod MIT, o‘ralgan modellarning litsenziyasi alohida tekshiriladi | Moslashuvchan, lekin PAD yo‘q |
| dlib / face_recognition | `[S]` LFW 99.38 foiz; `[U]` FAR/FRR yo‘q | `[U]` PAD yo‘q | `[S]` CPU, ixtiyoriy CUDA | `[S]` kod MIT, modellar CC0; `[S]` face_recognition oxirgi release 2018 | Modellar tijoriy uchun qulay, lekin kutubxona eski |
| MediaPipe Face Mesh | `[S]` 468 yoki 478 landshaft, real vaqt | `[U]` sertifikatlangan PAD yo‘q, ko‘z qimirlatish kabi heuristic mumkin | `[S]` qurilma ustida, yengil | `[S]` Apache 2.0 | Faqat kadr sifati/geometriya uchun, tasdiqlovchi emas |
| OpenCV passiv liveness | `[S]` LBP Replay-Attack da taxminan 15 foiz HTER; `[S]` harakat/ko‘z qimirlatish video replay va maskalarga zaif | `[I]` sertifikatsiyasiz spoof-resistant deb bo‘lmaydi | `[S]` CPU | `[S]` Apache 2.0 | Eksperimental signal sifatida |
| AWS Rekognition Face Liveness | `[S]` iBeta 30107-3 Level 1/2 da 100 foiz TRR va TAR, vendor e’lon qilgan; `[U]` umumiy FAR/FRR yo‘q | `[S]` to‘liq boshqariladigan PAD challenge | `[S]` tashqi xizmat, qurilma talablari bor | `[S]` pullik, ma’lumot infratuzilmadan chiqadi | Taqqoslash uchun, tanlangan yo‘nalish emas |

Manbalar: InsightFace README va liveness hujjati, DeepFace README/benchmarklari, face_recognition va dlib manbalari, MediaPipe hujjatlari, OpenCV litsenziyasi, anti-spoofing tadqiqotlari, AWS Face Liveness hujjatlari va narxlari. To‘liq havolalar tadqiqot natijasida keltirilgan.

Tavsiya etiladigan arxitektura: `VerificationBackend` protokoli (`enroll`, `verify`, `health_check`), natija `decision ∈ {MATCH, NO_MATCH, INCONCLUSIVE}`, `liveness ∈ {PASS, FAIL, UNKNOWN, NOT_RUN}`, `provider`, `model_version`. `liveness != PASS` bo‘lsa natija `INCONCLUSIVE` hisoblanadi va manager review ga yuboriladi, avtomatik tasdiqlash yo‘q. Thresholdlar o‘z xodimlari va qurilmalarida o‘lchab belgilanadi; vendor raqamlari tizim kafolati deb yozilmaydi.

Muhim blok: Celery worker da `No module named 'packaging'` muammosi hal qilinmasa, face inference va bildirishnomalar ishlamaydi.

## 4. Frontend audit

### 4.1 Dizayn va tokenlar

`mini-app/DESIGN.md` o‘zgarishsiz, SHA256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`. `git diff` bo‘sh. Tokens `tailwind.config.ts:12-91` va `globals.css:10-111` da. Ranglar: `indigo`, `ink`, `fog`, `ice`, `mist`, `powder`, `brand-*`, `cornflower`, `late-*`, `off-*`, `ok-*`. Tipografiya: `text-label/caption/sub/stat/title`. Shaplar: `rounded-card/input/btn/pill`, `shadow-1/2`, `max-w-page`.

Mavjud muammolar (DESIGN.md ga tegmasdan tuzatiladi):

- `globals.css:66-67` `--ok` va `--ok-bg` ikkalasi `st-present-bg` ga teng. `StatusBadge` va `StatCard` present holatida indigo ustiga indigo chiqadi (`badge.tsx:17`, `card.tsx:50`), DESIGN.md:101 ga zid.
- Issiq qizil `text-red-500` besh joyda (`ManagerHeader.tsx:67`, `OwnerHeader.tsx:63`, `OwnerSidebar.tsx:35`, `input.tsx:35`, `CompensationComponents.tsx:704`, `NotificationsPage.tsx:149`) DESIGN.md:18 va :303 ga zid.
- `rounded-table` ishlatilgan (`data-display/index.tsx:50`), lekin `tailwind.config.ts:88` da yo‘q.
- Chart ranglari oltita (`AnalyticsShared.tsx:197-204`), DESIGN.md:146 da maksimum to‘rtta.

Gradient, glass, dekorativ emoji yoki marketing uslubidagi em dash topilmadi. `globals.css:1-4` da locked DESIGN.md uchun Hallmark waivers allaqachon yozilgan.

### 4.2 Route va navigatsiya

Router `src/app/router/index.tsx`: `RoleRedirect` `:62-74`, `guarded()` `:76-80`, `ownerRoutes` `:83-133`, `managerRoutes` `:135-167`, `employeeRoutes` `:169-185`, `panelRoutes()` `:187-209`. Guardlar UX uchun, backend avtoritet (`AuthGuard.tsx:11-44`, `RolePanelGuard.tsx:11-43`).

Mobil tab cheklovi bor: `ManagerLayout.tsx:41-56` va `OwnerLayout.tsx:22-39` faqat `slice(0, 5)`. Yangi Phase 23 elementlari 5-indeksdan keyin qo‘yilishi kerak. Employee `AppShell.tsx:106-137` besh fixed tab ishlatadi.

`/manager/bonuses` va `/manager/penalties` hozir bir xil `AdjustmentsPage` ni ko‘rsatadi (`index.tsx:149-150`); uning ichidagi "Avanslar hozircha ulanmagan" shoxchasi o‘lik kod (`AdjustmentsPage.tsx:42-52`).

### 4.3 Xodim yaratish va parol

`EmployeeOnboardingDialog.tsx` asosiy forma. Maydonlar: `full_name`, `username`, `phone`, `position`, `branch_id`, `hire_date`, `notes` (`:25-33`). Faqat to‘rttasi tekshiriladi. Video 30-soniyasida «Qo‘shimcha raqam qo‘shish» va `Tug‘ilgan sana` (dd.mm.yyyy) ko‘rsatilgan; ular hozirgi frontend formada yo‘q.

Oqim: `useCreateEmployee` → `employee.employee_id`, keyin `useInviteEmployee` → `invitation_url`. Backend `temporary_password` va `raw_token` qaytarsa ham (`employee.api.ts:58,69`), UI ularni ko‘rsatmaydi (`:123-127` da faqat invitation URL). `navigator.clipboard` hech qayerda ishlatilmaydi. Copy button, bir marta ko‘rsatish ogohlantirishi va 72 soat muddat UI da yo‘q.

### 4.4 Profil, davomat kamera va geolocation

`EmployeeHistorySections.tsx:47-237` besh tarix bo‘limi bor, moliyaviy tarix yo‘q. `compensationApi.employeeHistory/employeeSummary` faqat o‘z panelida ulangan.

`CheckInPanel.tsx:23-188` GPS olish, tasdiqlash dialogi va idempotency qiladi. Server masofani hisoblaydi, frontendga radius ichida/outside chipi, metrda masofa, accuracy ogohlantirishi va alohida retry yo‘q. `useGeolocation` (`hooks/index.ts:13-69`) mavjud, `GpsBadge`, `formatDistance`, `branchesApi.geofences/policies` va `AttendancePolicy` tiplari qayta ishlatishga tayyor.

Kamera va yuz bilan bog‘liq hech qanday kod yo‘q (`getUserMedia`, canvas, face, liveness bo‘yicha qidiruv bo‘sh). Telegram Mini App location API ham ishlatilmaydi.

### 4.5 Kompensatsiya va hisobot

`AdjustmentsPage.tsx` BONUS/DEDUCTION bo‘yicha filter qiladi. `AdjustmentForm` da sabab erkin matn, tayyor jarima sabablari yo‘q. Approve inline tugma, reject dialogi `note: ""` yuboradi. `PayrollRecordTable` ustunlari video dagi "Maosh (Baza emas) / Ish kun / Ishlangan soat / Jami ish haqqi (Hisoblangan) / Oylik jarima va uning asosi" ga mos kelmaydi.

`MyCompensationPage.tsx` va `PayrollDetailPage.tsx` xodimga moliyaviy ma’lumot ko‘rsatadi, lekin "Kunlik tafsilot" dagi jarima summasi, berilgan avans, jami va qolgan yo‘q.

### 4.6 Test va dizayn tekshiruvi

Vitest, 23 test fayli. `helpers.tsx`, `setup.ts`, `geolocation.test.tsx`, `attendance.test.tsx`, `managerAdjustments.test.tsx`, `phase22Analytics.test.tsx` patternlari tayyor. Face, bir martalik parol ko‘rsatish, rozilik va ruxsatli rasm uchun test yo‘q.

Hallmark/frontend-design/humanizer nuqtai nazaridan: gradient, glass, emoji ikonka yoki reklama ohangida em dash yo‘q, lekin issiq qizil rang, ierarxiyasiz stat-card gridlari va kartochka ichidagi kartochka muammolari bor. Yangi Phase 23 ekranlarida ularni qo‘shish mumkin emas.

## 5. Yig‘indi

| So‘rov | Holat |
|---|---|
| Employee/Branch/Attendance/Shift/Schedule/Payroll/Advance/Department/DayOff | Mavjud, qayta yaratilmaydi |
| Bonus va Penalty | `CompensationAdjustment` ichida `BONUS/DEDUCTION`, alohida turlar/status/endpoint yo‘q |
| Geofence | Model va xizmat bor, yozish API yo‘q |
| Face verification | Yo‘q, yangi modul kerak |
| Unified verification record | Yo‘q |
| Bir martalik parol | Backend bor, frontend ko‘rsatmaydi |
| Telegram | Kod zanjiri bor, bot servisi va webhook yo‘q |
| Analytics | 12 endpoint bor, yangi verification metrikalari yo‘q |
| Dizayn | Qulflangan, SHA o‘zgarmagan |

## 6. Keyingi qadam

`IMPLEMENTATION_PLAN.md` tayyorlandi. Har bir bosqich foydalanuvchi tasdiqidan keyin boshlanadi. Biometrik siyosat matni olinmaguncha Face bosqichi boshlanmaydi.
