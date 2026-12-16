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

## 5. 2026-12-15 yakuniy regressiya tekshiruvi

### Tasdiqlangan avtomatik dalillar

| Tekshiruv | Natija | Dalil / izoh |
|---|---|---|
| Backend testlar | **PASS: 475** | `docker compose exec -T backend python -m pytest --tb=short -ra`; 54.39s. 30 ta PyJWT test kaliti uzunligi warning’i bor. |
| Backend lint | **PASS** | `ruff check .` — All checks passed. |
| Backend format | **PASS** | `ruff format --check .` — 275 files already formatted. |
| Django system check | **PASS** | 0 issue. |
| Migration drift | **PASS** | `makemigrations --check --dry-run` — No changes detected. |
| Frontend lint | **PASS** | `npm run lint`. |
| Frontend format | **PASS** | `npm run format:check`. |
| Frontend production build | **PASS, ogohlantirish bilan** | `npm run build`; asosiy JS chunk 523.30 kB (minified), 500 kB tavsiyasidan yuqori. |
| Frontend testlar | **PASS: 196** | `npm test`; 41 test fayli, 196 test. Dastlab eski payroll tugma nomi bitta testni yiqitdi; test dialog tasdig‘ini tekshiradigan qilib yangilandi. Log: `/tmp/opencode/crm-dec15-tests-final.log`. |
| Git whitespace tekshiruvi | **PASS** | `git diff --check` — chiqish yo‘q. |

### Uch rol bo‘yicha brauzer sweep

Chrome’da mavjud test akkauntlari bilan har rolning router manbalaridan olingan yo‘llari ko‘rildi. Har bir yo‘l 360, 375, 390, 414, 768, 820, 1024, 1280 va 1440px kengliklarda tekshirildi.

| Rol | Yo‘l × viewport | Overflow, sahifa xatosi yoki HTTP xatosi | <44px ko‘rinadigan boshqaruv |
|---|---:|---:|---:|
| OWNER | 39 × 9 = 351 | 0 | 0 |
| MANAGER | 32 × 9 = 288 | 0 | 0 |
| EMPLOYEE | 16 × 9 = 144 | 0 | 0 |
| **Jami** | **783** | **0** | **0** |

Dalil fayllari: `/tmp/opencode/owner-results.json`, `manager-results.json`, `employee-results.json`; screenshotlar `/tmp/opencode/` ichida. Tekshiruv `mini-app/src/app/router/index.tsx` dagi route’lardan olingan. Bu sweep UI ochilishi, console/page xatolari, 4xx/5xx javoblari, gorizontal overflow va ko‘rinadigan touch target o‘lchamini qamraydi; barcha biznes mutatsiyalarini bajarmaydi.

### Tasdiqlangan kod tuzatishlari

- Attendance hisobotida ochiq sessiyalar alohida sanaladi; noto‘g‘ri filial ID, sana yoki teskari sana oralig‘i 400 validatsiya oladi.
- Shift coverage filialning lokal sanasidan foydalanadi, bekor qilingan smenani chiqaradi va bitta davomat yozuvini bir kunda bittadan ortiq smenaga qo‘shmaydi.
- Payroll davr lifecycle’i payroll yozuvlari statusi bilan birga yangilanadi; qayta ochishda tasdiq/yopilish metama’lumoti tozalanadi. UI qayta hisoblashni tasdiqlash dialogi bilan himoyalaydi.
- Jonli GPS rozilik berilgan ochiq sessiyada interval bilan yuboriladi; sessiya yopilsa yoki almashtirilsa eskirgan callback yuborilmaydi.
- Moliya XLSX eksportida avans ushlanmasi jarimadan ajratiladi; sana validatsiyasi va CSV escaping tuzatildi.
- Lokal sana onboarding va payroll kabi sanalarda UTC kun siljishini oldini oladi; mobil interaktiv elementlar 44px minimumga yetkazildi.

### Cheklovlar va ochiq bandlar

- Firefox bilan to‘liq panel sweep bajarilmagan. WebKit ishga tushmadi (`libicudata.so.74` yo‘q); Safari va Edge tekshiruvi bajarilmagan.
- Screen-reader sinovi bajarilmadi; avtomatik brauzer sweep’i WCAG AA to‘liq muvofiqligini tasdiqlamaydi.
- Barcha tashqi ta’sirli biznes oqimlari (check-in/out, payroll yuborish/tasdiqlash, eksport, CRUD) brauzerda bajarilmadi. Ular uchun backend/frontend testlar mavjud bo‘lgan joyda ishlatildi; real ma’lumotni o‘zgartiruvchi amallar sinov doirasiga kiritilmadi.
- Keyingi interfeys o‘zgarishlari va takroriy sinov natijalari [video tahlilida](VIDEO_UI_2026-12-15.md) keltirilgan.
- Build’dagi 500 kB chunk tavsiyasi va test konfiguratsiyasidagi 27-byte JWT HMAC key warning’lari qoldi; bu ish doirasida bundle arxitekturasi yoki auth sozlamasi o‘zgartirilmadi.
- 222 ta tarixiy `Hisobotlar/**/*.md` faylning har birini mazmunan qayta ko‘rib chiqish bu yakuniy regressiya bosqichida tugallanmagan. Tarixiy audit matnlari alohida finding sifatida joriy kod haqiqatiga tenglashtirilmadi.

### Ishchi daraxt holati

Tekshiruv paytida kod o‘zgarishlari commit qilinmagan va push qilinmagan. `mini-app/DESIGN.md` o‘zgartirilmagan. `panel-screenshots/` tekshiruvdan oldin ham untracked edi; o‘chirilmadi.
