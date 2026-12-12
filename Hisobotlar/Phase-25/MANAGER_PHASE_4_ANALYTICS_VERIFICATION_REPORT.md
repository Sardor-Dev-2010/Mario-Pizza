# MANAGER PHASE 4 ANALYTICS VERIFICATION REPORT

**Sana:** 2026-12-12
**Boshlang‘ich commit:** `159fb27`
**Qamrov:** faqat MANAGER paneli. OWNER/EMPLOYEE panellariga tegilmadi. `DESIGN.md` tegilmadi.
**Kod o‘zgarishi:** **yo‘q** (faqat 1 ta yangi backend regression test + hujjat va dalillar).

## 1–4. To‘rtta analytics sahifasi: KPI jadvali

Davr: `2026-12-01…2026-12-31`, `Test MANAGER`, `get_manager_branch_ids()` = 1 filial.
API javoblari: `phase4/analytics-four-api.json`, `phase4/analytics-branches-api.json`.
Mustaqil DB hisobi: `phase4/analytics-four-db.json` (ORM so‘rovlari, `manage.py shell`).

### 1. Avanslar analitikasi — `/manager/analytics/advances`

API manbasi: `GET /api/v1/analytics/advances/`. Backend: `apps/analytics/phase22_services.py::advances` + `services.py`.

| KPI | API qiymati | DB qiymati | Natija |
| --- | ----------- | ---------- | ------ |
| total_advances | 0 | 0 | MOS |
| total_amount | 0.00 | 0 | MOS |
| status_rows (5 holat) | barcha 0 | barcha 0 | MOS |
| payroll_linked_count | 0 | 0 | MOS |
| cash_paid_count | 0 | 0 | MOS |
| payroll_deduction_total | 0.00 | modelda alohida saqlanmaydi — faqat `payroll_adjustment` bog‘lanishi bor | MOS (0) |
| employee_count | 0 | 0 | MOS |

Formula: `Advance.objects.filter(branch_id__in=ids, advance_date__gte=start, advance_date__lte=end)`; summa `Sum("amount")`; payroll bog‘lanishi `exclude(payroll_adjustment__isnull=True)`; naqd `status=PAID & payroll_adjustment__isnull=True`. Payroll deductionning alohida DB maydoni yo‘q — u avansning bog‘lanishidan olinadi, shu sabab alohida yozuv sifatida ko‘rsatilmadi.

### 2. Filiallar taqqoslama — `/manager/analytics/branches`

API manbasi: `GET /api/v1/analytics/branches/comparison/` (dastlab `/analytics/branches/` sinovida 404 bo‘ldi — to‘g‘ri endpoint shu). Backend: `apps/analytics/services.py::branch_comparison`.

| KPI | API qiymati | DB qiymati | Natija |
| --- | ----------- | ---------- | ------ |
| filiallar soni | 1 qator | 1 | MOS |
| employees | 3 | 3 | MOS |
| attendance_records | 4 | 4 | MOS |
| present (CLOSED) | 2 | 2 | MOS |
| late | 0 | 0 | MOS |
| absent (REJECTED) | 2 | 2 | MOS |
| attendance_rate | 50 | 50 | MOS |
| worked_minutes | 1.04 | 1.04 | MOS |
| worked_hours | 0.02 | 0.02 | MOS |
| tasks | 3 | 3 | MOS |
| task_completed | 1 | 1 | MOS |

Formula: `calculate_worked_minutes(record)` va `calculate_late_minutes(record)` yordamida hisoblanadi (DB da `worked_minutes` ustuni yo‘q — vaqt hodisalardan kelib chiqadi). Mustaqil DB hisobi aynan shu xizmat funksiyalari bilan bajarildi.

### 3. Bo‘limlar analitikasi — `/manager/analytics/departments`

API manbasi: `GET /api/v1/analytics/departments/`. Backend: `phase22_services.py::departments`.

| KPI | API qiymati | DB qiymati | Natija |
| --- | ----------- | ---------- | ------ |
| total_departments | 0 | 0 | MOS |
| total_employees | 0 | 0 (bo‘limga biriktirilgan profil yo‘q) | MOS |
| face_verified | 0 | 0 | MOS |
| gps_verified | 4 | 4 | MOS |
| manual_review | 0 | 0 | MOS |
| attendance_trend | 2 kun (07.12, 11.12) | 2 ta CLOSED yozuv | MOS |

**Hisoblash xatosi yo‘q.** Dastlabki mustaqil hisobda `gps_verified=2` chiqqan edi — sabab men noto‘g‘ri filtr ishlatganman (`verification_method` va record sanasi bo‘yicha). Backend formulasiga ko‘ra `gps_verification_status=VERIFIED_INSIDE` va `event.occurred_at__date` bo‘yicha qayta hisoblaganda **4** chiqdi va API bilan mos keldi. Bu audit usuli xatosi edi, ilova xatosi emas.

Bo‘lim yo‘qligi: `0` va “ma’lumot yo‘q” ajratilgan — API `rows: []`, `total_departments: 0`, UI empty state ko‘rsatadi.

### 4. Dam olish analitikasi — `/manager/analytics/day-offs`

API manbasi: `GET /api/v1/analytics/day-offs/`. Backend: `phase22_services.py::dayoffs`.

| KPI | API qiymati | DB qiymati | Natija |
| --- | ----------- | ---------- | ------ |
| total_requests | 1 | 1 | MOS |
| total_days | 2 | 2 | MOS |
| approved_days | 0 | 0 | MOS |
| pending_days | 0 | 0 | MOS |
| status_rows CANCELLED | count 1, days 2, employees 1 | 1, 2, 1 | MOS |
| status_rows PENDING/APPROVED/REJECTED | 0 | 0 | MOS |
| type_rows REGULAR | 1 | 1 | MOS |
| trend | 1 kun (20.12) | 1 | MOS |

Kunlar formulasi: `(end_date - start_date).days + 1`, faqat mavjud `DayOffStatus` qiymatlari. Yangi status yaratilmadi.

**Jami: 4 sahifa bo‘yicha 24 KPI tekshirildi, 24/24 MOS.**

## 5. Grafik va CSV tekshiruvi

- Har bir sahifada kamida 1 ta `recharts` SVG (filiallar taqqoslamasida 6 ta) render qilindi; grafik ma’lumotlari yuqoridagi KPI jadvali bilan bir API javobidan.
- Sana oralig‘i o‘zgarishi (`2026-11-01…30`) barcha 4 endpoint uchun **200** va yangilangan javob qaytardi.
- Bo‘sh ma’lumot: avanslar/bo‘limlar sahifalarida `rows: []` va matnli empty state; dam olish va filiallarda real ma’lumot.
- **CSV eksport bu 4 analytics sahifasida mavjud emas** (Hisobotlar sahifasida mavjud va Phase 1 da haqiqiy CSV yuklangan).
- Noto‘g‘ri mo‘ljallangan grafik/KPI tafovuti topilmadi.

## 6. Sana va filial filtrlari

| Sahifa | o‘z filiali | boshqa filial | noto‘g‘ri UUID | noyabr davri |
| ------ | ----------- | ------------- | -------------- | ------------ |
| advances | 200 | 403 | 403 | 200 |
| branches/comparison | 200 | 403 | 403 | 200 |
| departments | 200 | 403 | 403 | 200 |
| day-offs | 200 | 403 | 403 | 200 |

Dalil: `phase4/scope-and-date-filter.json`.

## 7. Telegram integratsiyasi holati

**BLOCKED.** Joriy MANAGER akkauntida `telegram_id: null` (`/auth/me/` jonli javobi). Xavfsiz test chat ID va test mijozi yo‘q; real foydalanuvchilarga xabar yuborish taqiqlangan. Mock natija PASS deb hisoblanmaydi.

Kerakli shartlar: test bot tokeni, test chat ID, Telegram test mijozi, va xabarning `delivered_at` holatini tekshirish.

## 8. Kanal sozlamalari UX xulosasi

`NotificationsPage` ga tegilmadi (umumiy komponent). Hujjatlangan taklif: **Sozlamalar** — yagona tahrirlash joyi; **Bildirishnomalar** — faqat holatni ko‘rsatish. Ikkala joy ham bitta backend holatiga ulangan (Phase 2 da cross-check qilingan).

## 9. Regression testlar

Yangi test: `backend/tests/api/test_phase22_analytics_api.py::test_manager_analytics_scope_and_date_filter_regression` — 4 parametr (advances, branches/comparison, departments, day-offs), har biri uchun: 200 / boshqa filial 403 / o‘z filiali 200 / buz-uq ID 403 / sana filtri 200 va javobda `date_from`/`date_to`. Eski testlar o‘chirilmadi yoki zaiflashtirilmadi: fayl 6 → **10 test** bo‘ldi, hammasi o‘tdi.

## 10. Test natijalari (yangi yugurish)

| Tekshiruv | Natija |
| --------- | ------ |
| Frontend Vitest | **35 fayl / 183 test PASS** |
| Backend pytest | **442 test PASS** (4 ta yangi regression test bilan) |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |
| RBAC / branch scope | 403/200 natijalari yuqorida |

## 11. Ochiq muammolar

| # | Muammo | Daraja |
| - | ------ | ------ |
| 1 | Telegram yetkazish sinalmadi (chat ID yo‘q) | P2 (BLOCKED) |
| 2 | CSV eksport analytics sahifalarida yo‘q (faqat Reports da) | P3 |
| 3 | Kanal sozlamalari ikkala sahifada tahrirlanadi (umumiy komponent) | P3 |

## 12. Yakuniy verdict

**PARTIAL.** To‘rtta analytics sahifasining 24 KPI si API va mustaqil DB hisobi bilan to‘liq mos, filial/sana filtrlari xavfsiz, yangi regression test qo‘shildi. Telegram integratsiyasi xavfsiz test akkaunti yo‘qligi sabab BLOCKED; COMPLETE uchun uni yopish kerak.
