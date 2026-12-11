# EMPLOYEE PHASE 1 AUDIT

**Sana:** 2026-12-11
**Qamrov:** faqat EMPLOYEE paneli. Kod o‘zgartirilmadi.
**Usul:** route/komponent/API kodini o‘qish + oldingi phase’larda o‘tkazilgan haqiqiy brauzer testlari (375px, 1440px) + API javoblari.

## Xulosa

| Holat | Soni |
| ----- | ---- |
| To‘liq ishlaydi | 8 sahifa |
| Qisman (nuqson yoki yetishmayotgan UX) | 4 sahifa |
| Kritik xato | 1 (Filiallar) |

Kritik muammo: EMPLOYEE panelida filial yaratish tugmasi ko‘rinadi, backend esa rad etadi (403).

---

## 1. Dashboard — `/employee/dashboard`

- **Komponent:** `features/dashboard/pages/EmployeeDashboard.tsx`
- **API:** `useAttendanceSummary()`, `productivityApi.results({ page_size: 5 })` — real backend, mock yo‘q.
- **Ishlaydi:** salomlashish, joriy holat, ishlangan vaqt, keyingi smenalar, o‘qilmagan xabar, check-in paneli, bugungi smena, unumdorlik, bo‘lim, oxirgi davomat. “Batafsil��� dialoglari ochiladi/yopiladi, fokus qaytadi (brauzerda tasdiqlangan).
- **Xato:** sana `Intl.DateTimeFormat("uz-UZ", …)` bilan chiqariladi va brauzerda **“Bugun: M12 11”** ko‘rinadi (o‘zbekcha oy nomi chiqmaydi).
- **Nomuvofiqlik (tekshirish kerak):** dashboardda “O‘qilmagan xabar 5”, bildirishnomalar sahifasida “0 ta o‘qilmagan xabar” kuzatildi.
- **Bo‘sh holat:** smena yo‘q, unumdorlik yo‘q, davomat yo‘q holatlari matn bilan qoplangan.

## 2. Davomatim — `/employee/attendance`

- **Komponent:** `AttendancePage` + `CheckInPanel`, `BreakControl`, `AttendanceHistory`
- **API:** attendance summary, calculations, check-in/check-out, break actions.
- **Ishlaydi:** geolokatsiya dialogi real koordinatalarni ko‘rsatadi; yuz skaneri kamerasi ochiladi; check-in va qo‘lda tekshiruv 201 qaytaradi (P0 tuzatilgandan keyin); GPS xatolari 6 kasrga normalizatsiya qilinadi; rad etilgan holatlar tushunarli xabar bilan.
- **Sinlanmagan:** tanaffus boshlash/tugatish va to‘liq check-out tsikli (tasdiqlangan check-in kerak).
- **RBAC:** backend `record.employee_id != request.user.pk` bo‘lsa 403 (kodda tasdiqlangan).

## 3. Mening smenalarim — `/employee/shifts`

- **Komponent:** `ShiftsPage`
- **API:** `shiftsApi.list`, hamda xodim uchun kerak bo‘lmagan `employeesApi.list`, `shiftsApi.templates`, `branchesApi.list` so‘rovlari ham ishlaydi.
- **Ishlaydi:** oy filtri, smena tafsiloti, bo‘sh holat.
- **Kamchilik:** xodim smena yarata olmaydi, lekin sahifa yaratish dialogi va unga tegishli so‘rovlarni ham yuklaydi (keraksiz API yuki va chalkash kod).
- **RBAC:** yaratish tugmasi xodimga ko‘rinmaydi.

## 4. Filiallar — `/employee/branches`

- **Komponent:** `BranchesPage` (barcha panellar bilan umumiy)
- **API:** `branchesApi.list`, `detail`, `create`.
- **Ishlaydi:** filial tafsiloti dialoglari (policy/geofence tuzatilgandan keyin), 6 kasrli ko‘rsatish.
- **KRITIK:** “Yangi filial” tugmasi xodimga ko‘rinadi va forma to‘ldirilganda “Yaratish” faollashadi; backend esa faqat OWNER ga ruxsat beradi (`is_business_owner`), xodim uchun 403.
- **RBAC:** ro‘yxat va tafsilot `get_active_branch_ids(request.user)` bilan cheklangan (kodda tasdiqlangan).

## 5. Mening maoshim — `/employee/compensation/me`

- **Komponent:** `MyCompensationPage`
- **API:** `useMyCompensationSummary(user.id)`, `useMyCompensationHistory(user.id)`
- **Ishlaydi:** real summary (jami, bonus, chegirma) va tarix jadvali.
- **RBAC:** backend `EmployeeCompensationSummaryView` boshqa xodim ID siga **403** qaytaradi (kodda tasdiqlangan).
- **UX kamchilik:** ma’lumot yo‘qligi `0 UZS` ko‘rinishida; “hisob-kitob yo‘q” va “haqiqatan 0” farqlanmaydi.

## 6. Mening avanslarim — `/employee/advances`

- **Komponent:** `MyAdvancesPage`
- **API:** `advancesApi.list`, `advancesApi.act(id, "cancel")`
- **Ishlaydi:** qidiruv, holat filtri, bekor qilish tasdiqlash oynasi.
- **RBAC:** backend xodimga avans yaratishni **taqiqlaydi** (`Employees cannot create advances.`). Shuning uchun “yangi so‘rov” tugmasi yo‘qligi to‘g‘ri.
- **UX kamchilik:** bo‘sh holat sababni tushuntirmaydi (avans menejer/egasi tomonidan beriladi).

## 7. Mening dam olishlarim — `/employee/day-offs`

- **Komponent:** `MyDayOffsPage`
- **API:** `dayOffsApi.list`, `create`, `act(id, "cancel")`
- **Ishlaydi:** E2E tasdiqlangan — so‘rov yaratildi (POST 201), holat `PENDING`, bekor qilindi (`CANCELLED`), qidiruv va holat filtrlari ishladi.
- **Kamchilik:** sana maydonlarida minimal cheklovlar faqat backendda; bo‘sh sana uchun xabar bor (“Boshlanish va tugash sanalari majburiy”).

## 8. Mening vazifalarim — `/employee/tasks/my`

- **Komponent:** `MyTasksPage` + `TaskDetailPage`
- **API:** `tasksApi.myTasks`, `detail`, `action`, `checklist`, `addComment`
- **Ishlaydi:** standart filtr tuzatilgan (endi barcha holatlar); vazifa ochildi → `Boshlash` → checklist → `Tekshirishga yuborish` (SUBMITTED) → OWNER tasdiqladi (COMPLETED) — to‘liq tsikl API bilan tasdiqlangan.
- **Dublikat route:** `/employee/tasks` va `/employee/tasks/my` bir xil sahifani ochadi.

## 9. Unumdorlik — `/employee/productivity`

- **Komponent:** `ProductivityPage`
- **API:** `productivityApi.results`, `productivityApi.metrics`
- **Ishlaydi:** oy filtri, real bo‘sh holat (“Ko‘rsatkich yo‘q”).
- **Kamchilik:** ma’lumot yo‘qligida sabab va keyingi qadam haqida ko‘rsatma yo‘q.

## 10. Yuz tekshiruvi — `/employee/face`

- **Komponent:** `FaceEnrollmentPage` + `FaceEnrollmentPanel`
- **API:** consent, template upload, verify (mock adapter bilan)
- **Ishlaydi:** rozilik checkboxi bo‘lmasa “Rozilik beraman” disabled; “Rozilik bermayman / qayt” ishladi.
- **Xato:** rozilik hujjati **xom Markdown** ko‘rinishida chiqadi (`# MARIO PIZZA…`, `**Hujjat holati:**`), formatlanmagan.
- **Sinlanmagan:** rozilik berish/qaytarib olish, yuz namunasi yuklash/o‘chirish (biometrik amallar audit paytida atayin bajarilmadi).
- **Cheklov:** haqiqiy yuz tekshiruvi `MockFaceAdapter`; liveness yo‘q.

## 11. Bildirishnomalar — `/employee/notifications`

- **Komponent:** `NotificationsPage`
- **API:** list, unreadCount, preferences, markRead, markAllRead, updatePreference
- **Ishlaydi:** ro‘yxat, o‘qilgan belgilash, kanal sozlamalari (SMS switch API bilan 200 qaytardi).
- **Dublikat:** kanal sozlamalari `SettingsPage` dagi `NotificationPreferencesCard` bilan ikki joyda takrorlanadi.

## 12. Profil va sozlamalar — `/employee/settings`

- **Komponent:** `SettingsPage`
- **API:** auth store, branches, notification preferences
- **Ishlaydi:** profil ma’lumoti, filiallar, kanal sozlamalari, chiqish.
- **Dublikat route:** `/employee/profile` ham shu sahifani ochadi; `/employee/compensation` va `/employee/compensation/me` ham bir xil.

---

## Umumiy arxitektura kuzatuvlari

- **Panellar ajratilgan:** EMPLOYEE sahifalarida `RolePanelGuard` va backendda rol tekshiruvlari mavjud; own-data scoping `_visible(request.user)`, `filter(recipient=request.user)`, `visible_tasks(user)` kabi filtrlarda (kodda tasdiqlangan).
- **Mobil layout:** 375px da 12 sahifada toshish yo‘q, namunali 64 sahifa skanida gorizontal toshish 0; 1440px da sidebar 248px, overflow yo‘q.
- **Dublikat route’lar (legacy alias):** `/tasks` ↔ `/tasks/my`, `/compensation` ↔ `/compensation/me`, `/profile` ↔ `/settings`. Deep-link uchun foydali, lekin hujjatlashtirish kerak.
- **Navigatsiya guruhlari** hozir «Asosiy / Davomat / Tashkilot / Moliya / Vazifalar / Tizim»; Phase 4 talab qilgan «Ish vaqti / Mening ishlarim / Moliya / So‘rovlar / Profil» tartibi emas.

## Topilgan muammolar (ustuvorlik)

| # | Muammo | Daraja | Phase |
| - | ------ | ------ | ----- |
| 1 | Xodimga “Yangi filial” tugmasi ko‘rinadi, backend 403 | **P0** | 2 |
| 2 | Dashboard sanasi “M12 11” | **P1** | 4 |
| 3 | Yuz rozilik hujjati xom Markdown | **P1** | 3 |
| 4 | Maoshda “hisob-kitob yo‘q” va “0” farqlanmaydi | P1 | 5 |
| 5 | Bildirishnoma sozlamalari ikki joyda takrorlanadi | P1 | 5 |
| 6 | Avans/dam olish bo‘sh holatlarida sabab yo‘q | P2 | 5 |
| 7 | Smenalar sahifasida xodimga keraksiz API so‘rovlari | P2 | 4 |
| 8 | Dashboard “o‘qilmagan 5” va bildirishnoma “0” nomuvofiqligi | Tekshirish kerak | 6 |
| 9 | Dublikat route’lar hujjatlashtirilmagan | P2 | 4 |

## PHASE 2 uchun tayyorlik

Phase 2 uchun asosiy ishlar: (1) xodimga filial yaratish tugmasini yashirish, (2) filial scope’ini yana bir bor brauzerda tasdiqlash, (3) policy xatosining regressiya testlarini saqlash, (4) xodimning owner/manager amallariga urinishini backend testlari bilan tasdiqlash, (5) own-data endpointlarini tekshirish.

Holat: **Phase 1 tugadi.** Phase 2 ga o‘tish mumkin.
