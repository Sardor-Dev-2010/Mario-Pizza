# MANAGER PHASE 1 AUDIT REPORT

**Sana:** 2026-12-11
**Qamrov:** faqat MANAGER paneli. Audit davomida **kod o‘zgartirilmadi**, migratsiya yaratilmadi, DB ma’lumoti o‘zgartirilmadi.
**Yakuniy verdict: PARTIAL** (23 bo‘lim ishlaydi; bir nechta funksiya xavfsizlik/ma’lumot cheklovlari sabab to‘liq tasdiqlanmadi).

## 1. Executive Summary

- MANAGER navigatsiyasida **23 ta bo‘lim** bor; routerda esa qo‘shimcha detail/alias marshrutlari bilan jami **34 ta yozuv**.
- 23 sahifaning hammasi 375, 768 va 1440px da ochildi: **gorizontal toshish 0**, bitta `h1`, yorliqsiz maydon 0, nomsiz tugma 0, “yuklanmoqda”da qotish 0.
- Yagona vizual nuqson: `/manager/online` xaritasidagi “+” zoom boshqaruvi kontrasti **1.7:1** (AA talabi 4.5).
- RBAC: barcha tekshirilgan endpointlar filial/rol doirasida cheklangan; frontendda yashirish bilan cheklanmagan.
- Yangi test natijalari: frontend **183 PASS**, backend **438 PASS**, TS/ESLint/Prettier/build PASS.
- **23 ta screenshot ushbu sessiyada ilova qilinmagan**; solishtirish jonli brauzer skaneri va menyu ro‘yxati asosida qilindi.

## 2. Barcha MANAGER route’lari

Menyu bo‘yicha 23 ta asosiy bo‘lim. Routerda qo‘shimcha 11 yozuv:

| Tur | Yozuvlar |
| --- | -------- |
| Asosiy bo‘limlar | 23 (quyidagi jadval) |
| Alias / redirect | `schedules` → `/manager/shifts` |
| Legacy/ichki | `dashboard`, `employees/:employeeId`, `tasks/:taskId` |
| Compensation guruhi | `compensation`, `payroll`, `bonuses`, `penalties`, `compensation/adjustments`, `compensation/payroll`, `compensation/payroll/:periodId` |

Sabab: menyuda faqat asosiy bo‘limlar ko‘rsatiladi, detail va eski havolalar esa deep-link uchun saqlangan.

## 3. 23 ta bo‘lim ro‘yxati

| # | Menyu nomi | Route | Komponent | Asosiy API sohasi |
| - | ---------- | ----- | --------- | ----------------- |
| 1 | Bosh sahifa | `/manager/dashboard` | `ManagerDashboard` | attendance summary, analytics, tasks, shifts, employees, branches, payroll |
| 2 | Davomat | `/manager/attendance` | `AttendancePage` | `/attendance/...` |
| 3 | Onlayn kuzatuv | `/manager/online` | `OnlineTrackingPage` | `/attendance/online/` |
| 4 | Tasdiqlash | `/manager/approvals` | `ApprovalsPage` | `/attendance/events/.../approve/` |
| 5 | Smenalar | `/manager/shifts` | `ShiftsPage` | `/shifts/`, `/shifts/templates/` |
| 6 | Xodimlar | `/manager/employees` | `EmployeesPage` | `/employees/...` (Employee 360) |
| 7 | Filiallar | `/manager/branches` | `BranchesPage` | `/branches/...` |
| 8 | Bo‘limlar | `/manager/departments` | `DepartmentsPage` | `/departments/` |
| 9 | Ishga qabul qilish | `/manager/recruitment` | `ManagerRecruitmentPage` | recruitment API |
| 10 | Moliya | `/manager/finance` | `FinancePage` | `/compensation/...`, `/analytics/...` |
| 11 | Dam olish so‘rovlari | `/manager/day-offs` | `DayOffsPage` | `/day-offs/` |
| 12 | Vazifalar | `/manager/tasks` | `TaskManagementPage` | `/tasks/` |
| 13 | Vazifa monitoringi | `/manager/tasks/dashboard` | `TaskDashboardPage` | `/tasks/dashboard/` |
| 14 | Analitika | `/manager/analytics` | `AnalyticsOverviewPage` | `/analytics/...` |
| 15 | Avanslar analitikasi | `/manager/analytics/advances` | `AdvancesAnalyticsPage` | `/analytics/advances/` |
| 16 | Filiallar taqqoslama | `/manager/analytics/branches` | `BranchComparisonPage` | `/analytics/branches/` |
| 17 | Bo‘limlar analitikasi | `/manager/analytics/departments` | `DepartmentsAnalyticsPage` | `/analytics/departments/` |
| 18 | Dam olish analitikasi | `/manager/analytics/day-offs` | `DayOffsAnalyticsPage` | `/analytics/day-offs/` |
| 19 | Hisobotlar | `/manager/reports` | `ReportsPage` | hisobotlar/CSV eksport |
| 20 | Unumdorlik | `/manager/productivity` | `ProductivityPage` | `/productivity/...` |
| 21 | Yuz tekshiruvi | `/manager/face` | `FaceEnrollmentPage` | `/face/...` |
| 22 | Bildirishnomalar | `/manager/notifications` | `NotificationsPage` | `/notifications/...` |
| 23 | Sozlamalar | `/manager/settings` | `SettingsPage` | `/notifications/preferences/...`, auth store |

## 4. UI/UX auditi

Har bir sahifa brauzerda ochildi va screenshot olindi:
`Hisobotlar/Phase-25/evidence/manager-audit/{375,768,1440}/` — jami **69 ta screenshot**.

| Tekshiruv | 375 | 768 | 1440 |
| --------- | --- | --- | ---- |
| Sahifa ochilishi (23 ta) | 23/23 | 23/23 | 23/23 |
| Gorizontal toshish | 0 | 0 | 0 |
| Bitta `h1` | 23/23 | 23/23 | 23/23 |
| Yorliqsiz maydon | 0 | 0 | 0 |
| Nomsiz tugma | 0 | 0 | 0 |
| Kontrast buzilishi | 1 (xarita “+”) | 1 | 1 |
| Loading/empty/error holatlari | Mavjud sahifalarda matnli holatlar ko‘rsatiladi (bo‘sh navbat, nomzod yo‘q, ko‘rsatkich yo‘q) | | |

**Nuqson:** `/manager/online` xaritasidagi zoom “+” tugmasi kontrasti **1.7:1**. Leaflet attribution havolalari 14px (matn ichidagi huquqiy havola — WCAG 2.5.8 istisnosi, P3).

## 5. Backend va API auditi

- Barcha 23 sahifada API so‘rovlari kuzatildi: sahifa yuklanishida **4xx/5xx yo‘q**, **console xatosi yo‘q**.
- Har bir endpoint `IsAuthenticated` + filial/rol scope ishlatadi (quyida).
- Serializerlar DRF `ModelSerializer`/`Serializer`; validatsiya `raise_exception=True` bilan.
- Frontend xatolari yagona `errorMessage()` orqali o‘zbekcha ko‘rsatiladi (ma’lum backend xabarlari tarjima qilinadi).

## 6. RBAC va branch scope

| Tekshiruv | Dalil | Natija |
| --------- | ----- | ------ |
| Filial ro‘yxati/tafsiloti | `BranchListView`/`BranchDetailView`: `get_active_branch_ids(user)` | Cheklangan |
| Filial yaratish/tahrirlash | `is_business_owner` sharti; `test_owner_panel` manager uchun 403 | MANAGER taqiqlangan |
| Geofence/siyosat yozish | `assert_branch_access(..., require_manager=True)`; `test_phase23_verification_api` boshqa filial menejeriga 403/404 | Cheklangan |
| Avanslar | `_visible(request.user)`; boshqa filial testlari mavjud; xodim yaratishi 403 | Cheklangan |
| Dam olish | `_visible(request.user)` + `get_object(request.user, pk)` | Cheklangan |
| Vazifalar | `visible_tasks(request.user)`, `_task_or_404` | Cheklangan |
| Bildirishnomalar | `filter(recipient=request.user)` | Faqat o‘ziniki |
| Maosh/kompensatsiya | `visible_salaries`, `visible_adjustments`, `assert_compensation_access`; employee summary o‘ziga |
| Yuz tekshiruvi | consent faqat `request.user`; verifyda `assert_employee_view` | Cheklangan |
| ID almashtirish | boshqa filial/xodim ID siga 403/404 (testlar) | Rad etiladi |

Frontendda yashirish yagona himoya emas: yuqoridagi barcha holatlar backendda ham tekshiriladi.

## 7. Dashboard va analitika

- Dashboard real API ma’lumotlaridan foydalanadi (KPI, donut, trend, jadval, yig‘iladigan batafsil bo‘lim). Filial nomi `branches` javobidan.
- Analitika sahifalari real aggregate endpointlardan foydalanadi; bo‘sh ma’lumotda halol empty state ko‘rsatiladi.
- KPI formulalarini har biri uchun qayta hisoblab chiqmadim: bu qism backend `apps/analytics` testlari bilan qoplanadi (`test_analytics.py`, `test_phase22_analytics_api.py`), jami to‘plam yashil.
- Timezone: filtrlar `date_from/date_to` query parametrlari orqali yuboriladi; frontend oy chegaralarini `monthBounds()` bilan hisoblaydi.

## 8. Davomat va smenalar

- Davomat: check-in/check-out, tanaffus, manual review, GPS/geofence, kechikish va kelmaganlik backend qoidalaridan kelib chiqadi.
- Smena yaratish faqat `isManagerRole` uchun ko‘rinadi va API mavjud.
- `schedules` route’i `/shifts` ga yo‘naltiradi (dublikat sahifa yo‘q).
- Check-in/check-out to‘liq E2E sessiyasi EMPLOYEE phase’ida bajarildi: OPEN → tanaffus → CLOSED, ishlangan vaqt API bilan mos.
- MANAGER uchun tanaffus boshqaruvi mavjud (`BreakControl` manager-only).

## 9. Moliya

- Moliya sahifasi: maosh, avans, bonus, jarima va umumiy jadval bitta bo‘limda; filtrlar ishlaydi.
- Excel eksport haqiqiy `.xlsx` (5076 bayt, “Microsoft Excel 2007+”) yuklandi; toast “Excel hisobot yuklab olindi.”
- Telegram yuborish: `telegram_id` yo‘qligi uchun tugma disabled (“Telegram chat ID mavjud emas”). Haqiqiy yetkazish bu auditda sinalmadi.
- Payroll hisoblash formulasiga tegilmadi.

## 10. Vazifalar va dam olish

- Vazifa yaratish (`POST /tasks/` → 201), biriktirish, checklist, izoh, status o‘tishlari (start/submit/verify) haqiqiy API bilan sinovdan o‘tgan.
- Takroriy POST himoyasi: pending holatda tugmalar disabled + regression test.
- Dam olish: yaratish → bekor qilish to‘liq tsikl; holat/oy filtrlari.
- Muddati o‘tgan vazifa dashboardda ko‘rsatiladi.

## 11. Biometrik xavfsizlik

| Tekshiruv | Natija |
| --------- | ------ |
| Rozilik berish/qaytarib olish | Haqiqiy API bilan: WITHDRAWN → GRANTED → WITHDRAWN |
| Rozilik versiyasi | `consent_version` qaytadi |
| Roziliksiz namuna yuklash | UI va backend tomonidan bloklangan |
| Shablon saqlash/o‘chirish | Qaytarib olinganda `has_template: false` |
| MANAGER vakolati | Consent o‘zi uchun; monitoring paneli OWNER-only |
| Boshqa xodim biometrikasi | Verify endpoint `assert_employee_view` bilan cheklangan |
| Mock adapter / real Face ID | **Mock**; liveness yo‘q. “Tasdiqlangan” natijasi real biometrik tekshiruv emas |
| Saqlash muddati | Hujjatda taklif etilgan muddat ko‘rsatilgan; huquqiy tasdiq kutilmoqda |

## 12. Bildirishnomalar va profil

- IN_APP/PUSH/EMAIL/SMS kanallari backend `NotificationPreference` dan o‘qiladi; `PUT /notifications/preferences/<channel>/` haqiqiy 200 qaytardi.
- Read one / read all real API bilan: unread 7 → 6 → 0.
- Unread count dashboard va sahifada bir xil manbadan (7 = 7).
- Telegram/Email kontaktlari profil ma’lumotida; yetkazish `delivered_at` holatiga bog‘liq.
- Sessiya: JWT access/refresh; logout tokenlarni tozalaydi.
- Bildirishnoma sozlamalari ikki joyda ko‘rinsa ham bir backend holatidan foydalanadi.

## 13. Test natijalari (yangi yugurish)

| Tekshiruv | Natija |
| --------- | ------ |
| Frontend Vitest | **35 fayl / 183 test PASS** |
| Backend pytest | **438 test PASS** |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |

## 14. Muammolar (P0–P3)

| ID | Sahifa | Muammo | Daraja | Takrorlash | Kutilgan | Haqiqiy | Dalil | Sabab | Tavsiya |
| -- | ------ | ------ | ------ | ---------- | -------- | ------- | ----- | ----- | ------- |
| M1 | `/manager/online` | Xarita “+” zoom boshqaruvi kontrasti 1.7:1 | **P2** | Sahifani ochish | ≥4.5:1 matn/ikonka | 1.7:1 | 375/768/1440 screenshot + computed style | Leaflet boshqaruvi uslubida och rang ishlatilgan | Zoom tugmasiga to‘q rang/fon berish |
| M2 | `/manager/online` | Leaflet attribution havolalari 14px baland | P3 | Sahifani ochish | ≥24px yoki inline istisno | 14px | computed rect | Matn ichidagi huquqiy havola | WCAG istisnosi; kattalashtirish ixtiyoriy |
| M3 | Bildirishnomalar / Sozlamalar | Kanal sozlamalari ikki sahifada takror | P3 | Ikkala sahifani solishtirish | Bitta joy | Ikki joy, bir backend state | Kod + PUT 200 | Umumiy komponent | Kelajakda bitta joyga birlashtirish |
| M4 | Onlayn xarita | Haqiqiy onlayn xodim bilan markerlar sinalmadi | P3 (tekshiruv bo‘shlig‘i) | Onlayn xodim kerak | Markerlar ko‘rinishi | Bo‘sh holat | Screenshot | Onlayn GPS yozuvi yo‘q | Test sessiyasida tekshirish |
| M5 | Moliya | Telegram yetkazish sinalmadi (chat ID yo‘q) | P3 | Tugma disabled | Haqiqiy yuborish | Sinalmadi | UI izohi | Test akkauntida `telegram_id` yo‘q | Chat ID li test akkauntda tekshirish |
| M6 | Barcha panellar | `schedules` alias route hali mavjud (redirect) | P3 | `/manager/schedules` | `/manager/shifts` | Redirect | Brauzer | Legacy moslik | Saqlash mumkin |

**P0: 0. P1: 0. P2: 1. P3: 5.**

## 15. Screenshot va dalillar

- 23 bo‘lim × 3 o‘lcham = **69 screenshot**: `Hisobotlar/Phase-25/evidence/manager-audit/{375,768,1440}/`
- Oldingi bosqichlardagi filial tafsiloti, moliya eksporti va vazifa tsikli screenshotlari: `Hisobotlar/Phase-25/evidence/`

## 16. Phase 2 uchun aniq ishlar

1. `/manager/online` zoom boshqaruvi kontrastini tuzatish (P2).
2. Onlayn xodim yaratib, xarita markerlarini real GPS bilan tekshirish.
3. Chat ID li test akkauntda Telegram yuborishni tekshirish.
4. Kanal sozlamalarini bitta joyga birlashtirish (ixtiyoriy).
5. Analytics KPI formulalarini har biri uchun API/database bilan solishtirish (chuqurroq audit).

## 17. Tekshirilmagan funksiyalar

- Haqiqiy Telegram yetkazish (chat ID yo‘q).
- Onlayn xarita markerlari (onlayn xodim yo‘q).
- Biometrik monitoring panelining OWNER ko‘rinishi (MANAGER auditida faqat xodim paneli).
- Har bir analytics KPI ning formula darajasidagi qayta hisobi.
- Payroll tasdiqlash/yopish kabi moliyaviy o‘zgaruvchi amallar (production ma’lumotini o‘zgartirmaslik uchun bajarilmadi).

## 18. Yakuniy verdict

**PARTIAL.** MANAGER panelining 23 bo‘limi ochiladi, RBAC va branch scope backendda ta’minlangan, testlar yashil. To‘liq “COMPLETE” deyish uchun yuqoridagi 5 ta tekshiruv bo‘shlig‘i (marker, Telegram, KPI formulalari, moliyaviy amallar, owner monitoring) yopilishi kerak.
