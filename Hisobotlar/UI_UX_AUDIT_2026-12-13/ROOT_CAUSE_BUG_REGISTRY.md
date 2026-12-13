# ROOT CAUSE BUG REGISTRY

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Commit:** `dd919c7`
**Jami:** 19 bug + 1 muhit ta'siri · **P0 0 · P1 1 · P2 5 · P3 13**
**Tuzatilgan:** 3 · **Bloklangan:** 3 · **Ochiq:** 13
**Phase 0 yangilanishi:** `PROC-003` qo'shildi (force recalculate approved payroll).

## 1. P1 - Critical/High

### PROC-001 - Payroll'ni yaratuvchi o'zi tasdiqlay olmaydi
- **Kuzatilgan:** bitta OWNER davr yaratib `submit` qilgach `approve` bosilsa, backend rad etadi.
- **Kutilgan:** bitta administratorli tashkilot ham davrni yakunlay olishi yoki UI aniq aytishi kerak kim tasdiqlaydi.
- **Reproduksiya:** OWNER → `/owner/payroll` → davr yaratish → hisoblash → Yuborish → Tasdiqlash.
- **Root cause (TASDIQLANGAN):** `backend/apps/compensation/services/payroll.py:329-330` - `if period.created_by_id == actor.pk: raise ValidationError("You cannot approve payroll you created.")`. Bitta OWNER bo'lsa, tasdiqlovchi subyekt yo'q.
- **Dalil:** yuqoridagi kod; QA'da ikki davr `PENDING_APPROVAL` holatida qoldi.
- **Ta'sirlangan:** OWNER/MANAGER payroll, `/owner/payroll`, `/manager/payroll`, `PayrollPage`.
- **Minimal fix:** (a) UI'da "Bu davrni siz yaratgansiz - tasdiqlash uchun ikkinchi administrator kerak" ko'rsatish; yoki (b) OWNER uchun audit yozuvi bilan tasdiqlashga ruxsat; yoki (c) MANAGER'ga tasdiqlashni yuklash. Biznes qoidasi egasi bilan kelishilishi shart.
- **Regressiya xavfi:** O'RTACHA - vazifalar ajratilishi (separation of duties) buzilmasin.
- **Tekshirish usuli:** unit test: bir OWNER bilan approve; ikki foydalanuvchi bilan approve.

## 2. P2 - High

### PROC-002 - `PENDING_APPROVAL` dan chiqish yo'li yo'q
- **Kuzatilgan:** noto'g'ri `submit` qilingan davrni qaytarishning qo'llab-quvvatlanadigan yo'li yo'q.
- **Kutilgan:** tasdiqlashdan oldin bekor qilish yoki qaytarish (audit bilan).
- **Reproduksiya:** davrni yuborish → holat `PENDING_APPROVAL` → "Qayta ochish" ko'rinmaydi.
- **Root cause (TASDIQLANGAN):** `reopen_period` faqat `CLOSED → DRAFT` (`payroll.py:364-374`); `_transition` kutilgan holatni qat'iy talab qiladi.
- **Ta'sirlangan:** payroll UI va API.
- **Minimal fix:** `withdraw` (PENDING→CALCULATED) amali + audit; yoki OWNER override. UI ConfirmDialog allaqachon bor (`8eeb73f`).
- **Regressiya xavfi:** o'rtacha - audit yaxlitligi.
- **Tekshirish:** unit test holat o'tishlari.

### UI-EMPLOYEE-001 - EMPLOYEE uchun `tasks/dashboard` route ochiq [UNCONFIRMED]
- **Kuzatilgan:** `router/index.tsx:191` EMPLOYEE blokida `tasks/dashboard` route bor, nav'da yo'q.
- **Kutilgan:** manager darajasidagi monitoring xodimga ochilmasligi kerak.
- **Root cause (UNCONFIRMED):** backend `tasks/dashboard` ruxsatiga bog'liq; tekshirilmadi.
- **Minimal fix:** agar backend 403 bersa - route'ni olib tashlash yoki `/employee/tasks/my` ga redirect; agar ma'lumot ko'rinsa - SEC darajasiga ko'tarish.
- **Tekshirish:** EMPLOYEE token bilan API'ga so'rov.

### PROC-003 - Tasdiqlangan davrni `force` bilan qayta hisoblash
- **Kuzatilgan:** `POST /compensation/payroll-periods/<id>/calculate/ {"force": true}` `APPROVED` yoki `PENDING_APPROVAL` davrni ham qayta hisoblab, holatini `CALCULATED` ga qaytaradi; `approved_by`/`approved_at` tozalanmaydi.
- **Kutilgan:** tasdiqlangan davr faqat rasmiy qayta ochish orqali o'zgarishi kerak.
- **Root cause (TASDIQLANGAN):** `payroll.py:109-117` - `CLOSED` bloklanadi, ammo `APPROVED/PENDING` faqat `not force` bo'lganda bloklanadi; keyin `locked.status = CALCULATED` (260-qator).
- **Ta'sir:** moliyaviy ma'lumot yaxlitligi, audit izi; MANAGER o'z filialida bajarishi mumkin.
- **Minimal fix:** `force` ni faqat `DRAFT/CALCULATED` uchun ruxsatlash; yoki `APPROVED/PENDING` uchun `reopen` talab qilish.
- **Regressiya xavfi:** o'rtacha.
- **Tekshirish:** unit test: APPROVED + force → 409.

### NAV-004 - MANAGER "Maoshlar" o'lik havola [FIXED]
- **Root cause:** manager routerida `compensation/salaries` yo'q edi.
- **Fix:** `8eeb73f` da route qo'shildi; brauzerda tasdiqlandi.

### UX-001 - Payroll amallari tasdiqlashsiz [FIXED]
- **Root cause:** `PayrollPeriodTable` to'g'ridan-to'g'ri `onAction` chaqirardi.
- **Fix:** `8eeb73f` da `ConfirmDialog`; brauzerda "Bekor qilish" bilan sinovdan o'tdi.

## 3. P3 - Low (jamlangan)

| ID | Muammo | Root cause | Holat | Dalil |
|---|---|---|---|---|
| NAV-001 | `/owner/attendance` = `/owner/analytics/attendance` | Bitta komponent ikki route'da | Ochiq | `router:98,123-125` |
| NAV-002 | `/payroll` = `/compensation/payroll` | Bitta komponent ikki route'da | Ochiq | `router` |
| NAV-003 | Bonus/Jarima/Tuzatish 3 nomda | URL bo'yicha filtr | Ochiq (dizayn) | `AdjustmentsPage:25-28` |
| STATE-001 | `GET /auth/me/` ikki marta | `StrictMode` dev effect | Ochiq (dev ehtimoli) | `main.tsx:11-13`, backend log |
| STATE-002 | `branches` turli query key'lar | Nomuvofiq kalitlar | Ochiq [V] | `grep queryKey` |
| HARDCODE-001 | `/manager/advances` yo'li shared sahifada qattiq yozilgan | Mutation from old panel | Ochiq | `AdjustmentsPage:27` |
| COPY-001 | "Maosh shartnomali" nomi g'alati | Tarjima | Ochiq | `/owner/compensation/salaries` h1 |
| PERF-001 | Asosiy chunk 506KB | Vendor chunking yo'q | Ochiq | `dist/index-*.js` |
| SEO-001 | `robots.txt` noto'g'ri (Lighthouse) | Fayl yo'q/noto'g'ri | Ochiq | Lighthouse |
| A11Y-001 | Dark mode kontrasti buzilgan | Yarim implementatsiya | Bloklangan | `globals.css:115` |
| A11Y-002 | Real screen reader sinovi yo'q | Muhit | Bloklangan | Orca speech harness yo'q |
| COMPAT-001 | WebKit/Edge tekshirilmagan | Muhit | Bloklangan | - |
| A11Y-003 | Qidiruv inputida `id`/`name` yo'q | Eski markup | **FIXED** | `8eeb73f` |

## 4. Muhit ta'siri (bug emas)

**DATA-001:** QA paytida "Yuborish" bosilishi bilan 2 ta payroll davri `CALCULATED → PENDING_APPROVAL` bo'ldi
(`e277e6cc-…`, `2aa889d1-…`). Qo'llab-quvvatlanadigan qaytarish yo'li yo'q; foydalanuvchi qoldirishni tanladi.
Lokal demo ma'lumoti.

## 5. Statistika

| Ko'rsatkich | Qiymat |
|---|---|
| Jami bug | 19 |
| Root cause tasdiqlangan | 15 |
| Root cause tasdiqlanmagan (UNCONFIRMED) | 2 (UI-EMPLOYEE-001, STATE-002) |
| Muhit/qaror cheklovi | 2 (A11Y-002, COMPAT-001) + A11Y-001 (bloklangan qaror) |
| Tuzatilgan | 3 |
| Ochiq | 13 |

> Phase 0: `UI-EMPLOYEE-001` tekshirildi - EMPLOYEE `/tasks/dashboard/` API 200 qaytardi, lekin faqat o'z vazifalari agregati (total=1 = tasks list count). Xavfsizlik buzilishi **isbotlanmadi**; UI ortiqcha route sifatida P3 ga tushirildi.
> Phase 0: `STATE-002` tekshirildi - turli key'lar turli parametrlarga to'g'ri mos keladi, **rad etildi**.
