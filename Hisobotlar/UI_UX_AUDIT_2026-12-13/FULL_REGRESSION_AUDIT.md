# FULL BUSINESS FLOW REGRESSION AUDIT

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY (mutatsiyalar tekshirilmadi)
**Avtomatik regressiya:** backend `pytest` **PASS (444)**, frontend `vitest` **PASS (184)**.

## 1. Jarayonlar bo'yicha

| Jarayon | Entry | UI (bu sessiyada) | API | Backend natija | Yakuniy holat | Permission | Xato boshqaruvi | Holat |
|---|---|---|---|---|---|---|---|---|
| Authentication (3 rol) | `/login` | Login/logout | `/auth/password/login` | 200 | Dashboard | To'g'ri | Toast | **PASS** |
| Token refresh | API client | - | refresh | - | - | - | - | **NOT TESTED** |
| Parol reset | Login | - | `employees/:id` | - | - | OWNER/MANAGER | - | **NOT TESTED** |
| Employee management | `/employees` | Ro'yxat + dialog validatsiyasi | `GET employees` | 200 | Jadval | OWNER/MANAGER | Toast | **PARTIAL** (create/update NOT TESTED) |
| Employee detail 360 | `/employees/:id` | Ochilmadi | - | - | - | - | - | **NOT TESTED** |
| Branch management | `/branches` | Ro'yxat + dialog | `GET branches`, `GET geofences` | 200 | Jadval | OWNER | - | **PARTIAL** |
| Department | `/departments` | Dialog + Analitika link | `GET departments` | 200 | Analitika | OWNER/MANAGER | - | **PARTIAL** |
| Attendance | `/attendance` | Sahifa | `GET attendance...` | 200 | Ro'yxat | Rol | - | **PARTIAL** (check-in/out NOT TESTED) |
| Shift management | `/shifts` | Dialog | `GET schedules` | 200 | Jadval | Rol | - | **PARTIAL** |
| Face verification | `/face` | Sahifa ko'rindi | `GET face/status` | 200 | Holat | Rol | - | **PARTIAL** (consent/enroll NOT TESTED - huquqiy) |
| Tasks | `/tasks` | Sahifa + dialog | `GET tasks` | 200 | Jadval | Rol | - | **PARTIAL** (bajarish NOT TESTED) |
| Notifications | `/notifications` | Sahifa | `GET notifications` | 200 | Ro'yxat | Rol | - | **PARTIAL** (o'qilgan qilish NOT TESTED) |
| Payroll | `/payroll` | Sahifa + ConfirmDialog | `GET payroll-periods` | 200 | Davrlar | MANAGER/OWNER | Toast | **PARTIAL** (calculate/approve NOT TESTED) |
| Bonuses/Penalties | `/bonuses` | Dialog | `GET adjustments` | 200 | Jadval | MANAGER/OWNER | - | **PARTIAL** |
| Advances | `/advances` | Dialog | `GET advances` | 200 | Jadval | Rol | - | **PARTIAL** |
| Day-off requests | `/day-offs` | Sahifa | `GET day-offs` | 200 | Jadval | Rol | - | **PARTIAL** |
| Analytics | 12 sahifa | Barcha nav sahifalari | `GET analytics/*` | 200 | Chart/KPI | Rol | - | **PARTIAL** (KPI formulasi [V]) |
| Reports | `/reports` | Sahifa | `GET reports` | 200 | Ro'yxat | MANAGER/OWNER | - | **PARTIAL** (export NOT TESTED) |
| Settings | `/settings` | Sahifa | `GET preferences` | 200 | Formalar | Rol | - | **PARTIAL** (save NOT TESTED) |
| Telegram integration | tashqi | Brauzerda yopilgani tasdiqlandi | initData HMAC | - | - | - | - | **PARTIAL** (HMAC flow NOT TESTED) |

## 2. Nima uchun mutatsiyalar tekshirilmadi

Topshiriq `IMMUTABLE CONSTRAINTS`: database mutation, production ma'lumotlarini o'zgartirish taqiqlangan.
Avvalgi sessiyada payroll "Yuborish" tasodifan bosilib, 2 ta davr `PENDING_APPROVAL` holatiga o'tgan -
bu qayta takrorlanmadi.

## 3. Avtomatik test qamrovi

- Backend 444 test: autentifikatsiya, RBAC, payroll qoidalari, attendance, tasks, notifications va boshqa biznes qoidalari.
- Frontend 184 test: nav, rol arxitekturasi, sahifa renderlari, RBAC, cache izolyatsiyasi.
- **E2E (Playwright) testlar yo'q** - real brauzer oqimlari faqat qo'lda.

## 4. UNKNOWN biznes qoidalar

| Savol | Manba kerak |
|---|---|
| Payroll proration davomatga bog'lanadimi? | `backend/apps/compensation/services/payroll.py` |
| Tasdiqlanmagan davomat maoshga ta'sir qiladimi? | `attendance` + `compensation` servislari |
| Manager payroll'ni tasdiqlay oladimi? | `compensation/views.py` permission |
| Face mock lokalda qanday ishlaydi? | `faceverification` adapter |

Bu javoblar taxmin qilinmadi - UNKNOWN deb belgilandi.
