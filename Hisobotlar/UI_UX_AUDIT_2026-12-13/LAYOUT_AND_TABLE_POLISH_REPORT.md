# Layout va jadval dizayni bo‘yicha ish hisoboti

**Sana:** 2026-12-15
**Panellar:** OWNER, MANAGER (tekshirildi), EMPLOYEE (regressiya darajasida)
**Commitlar:** `edf9532` (layout tuzatishlari), `6518c18` (EmptyState + sozlamalar)
**Branch:** `main` (push qilinmagan)

## Foydalanuvchi so‘rovidagi 5 muammo va holati

| # | Muammo | Holat | Yechim |
|---|--------|-------|--------|
| 1 | Hisobotlar bo‘limida ortiqcha "Avanslar" tabi | ✅ Tuzatildi | `navigation.ts` dan nav yozuvi olib tashlandi; `/analytics/advances` marshruti saqlanib qoldi (URL orqali ochiladi) |
| 2 | Diagrammalar takrorlanyapti | ✅ Tuzatildi | OWNER bosh sahifadan 4 ta takror diagramma va filial chart kartasi olib tashlandi; MANAGER panelidan donut+tren juftligi, vazifa/xodim chartlari olib tashlandi; Analitika landingida donut va vazifa charti olib tashlandi (tren yagona noyob seriya) |
| 3 | Bosh sahifalar juda uzun | ✅ Tuzatildi | OWNER `/owner/dashboard` @360px: **2098px → 1589px** (filial ro‘yxati kartasi olib tashlandi, Moliya kartalari mobilda 2×2); Analitika landingida `Xodimlar statistikasi` yopiq `<details>` ichiga olindi (360px da ~3700px qisqardi) |
| 4 | Modul tablari va sahifa sarlavhasi orasidagi masofa | ✅ Tuzatildi | `ModuleTabs` `mb-5` → `mb-7` (28px); faol tab `scrollIntoView` bilan ko‘rinadi (Moliya tabi mobil skrollda ko‘rinmay yotgan edi) |
| 5 | `/owner/employees` jadval dizayni | ✅ Tuzatildi | Umumiy `DataTable`ga o‘tkazildi; sarlavha qatori `bg-ice`; qator hover `transition-colors`; pastda "12 ta xodim · Sahifa 1 / 1" satri; filtrlar mobilda 2 ustunli grid; bo‘sh holatga "Filtrlarni tozalash" CTA |

Qo‘shimcha: `/owner/finance` jadvali qo‘lda yozilgan (mobilda gorizontal skroll) variandan umumiy `DataTable`ga o‘tkazildi; "—" o‘rniga `formatDate`, `formatMoney` va aniq "Ko‘rsatilmagan" matnlari; `Moliya` sahifasi endi kartalar ko‘rinishida mobilga mos.

Davomat moduli: `/owner/shifts` guruh sarlavhalari xom ISO sana o‘rniga o‘qiladigan sana (`15-dekabr, 2026-yil`), holat endi badge, bo‘sh holatda "Smena qo‘shish" CTA. `/owner/online` jadvali umumiy `DataTable`ga o‘tkazildi va bo‘sh holatda "Yangilash" CTA qo‘shildi.

Vazifalar moduli: filtrlar mobilda 2 ustunli grid, nol qiymatli KPI’lar neytral rangda, bo‘sh ro‘yxatda "Yangi vazifa" CTA, filiali yo‘q vazifa uchun aniq "Ko‘rsatilmagan" matni.

Yuz tekshiruvi: oxirgi tekshiruvlar jadvali umumiy `DataTable`ga o‘tkazildi (holat badge bilan, mobilda kartalar), biometrik rozilik uchun umumiy `Checkbox` ishlatildi.

Telegram chat-ID bildirishnomalari: davriy "Tasdiqlash kutilmoqda" topshirig‘i endi faqat filial menejerlariga emas, **barcha faol biznes egalariga** ham xabar yuboradi (har foydalanuvchi uchun takrorlanmas, xodimning o‘ziga yuborilmaydi). Telegram yetkazish o‘zgarishsiz recipientning bog‘langan chat ID’si orqali ishlaydi.

## Navigatsiya qayta qurildi

- OWNER va MANAGER panellari bitta umumiy `PanelSidebar` ishlatadi: har bir modul ochiladi va ichidagi sahifalarni ko‘rsatadi (masalan, **Xodimlar** ostida Filiallar, Bo‘limlar, Ishga qabul qilish).
- Modul nomi o‘z bo‘limi ichida takrorlanmaydi ("Xodimlar ichida Xodimlar" holati olib tashlandi).
- Mobil drawer’dagi bo‘lim tugmalari endi 44px touch target (avval 32px edi).
- "Vazifa analitikasi" Vazifalar blokidan Hisobotlar blokiga ko‘chirildi.
- Owner bosh sahifasidagi davomat KPI matni aylanma diagrammaga (donut) almashtirildi; legenda aniq raqamlarni ko‘rsatadi.

## Jonli joylashuv kuzatuvi (yangi imkoniyat)

- **Xodim tomoni:** Davomat sahifasida "Onlayn kuzatuv" kartasi — ochiq sessiya davomida joylashuvni yoqish/o‘chirish. Har 30 soniyada serverga yuboriladi; o‘chirilganda ma’lumot darhol tozalanadi.
- **Menejer/OWNER tomoni:** `/owner/online` va `/manager/online` sahifalarida yangi (10 daqiqadan eski bo‘lmagan) pinglar "Jonli" badge va xarita markeri sifatida ko‘rinadi; eski pinglar avtomatik yashiriladi.
- Backend: `attendance/<id>/location/` endpoint, `AttendanceRecord`ga joylashuv maydonlari (migratsiya `0003`), 6 ta yangi API test.
- Maxfiylik: faqat xodimning o‘zi o‘z sessiyasi uchun yoqadi, faqat ochiq sessiyada ishlaydi, o‘chirilganda serverdagi koordinatalar tozalanadi.

Jadval bo‘yicha: `AttendancePage` `/employee/attendance` va `/manager/attendance`da, OWNER uchun `/owner/attendance` analitika sahifasidir.


## Sahifalar va viewportlar

Barcha tekshiruvlar haqiqiy brauzerda (Chrome DevTools MCP, `VITE_LOCAL_TEST_MODE=true`):

| Sahifa | Viewportlar | Natija |
|--------|-------------|--------|
| `/owner/dashboard` | 360, 1440 | overflow 0, konsol 0, diagramma 0, docH 1589 @360 / 1067 @1440 |
| `/owner/analytics` | 360, 1440 | 3 bo‘lim qatorni to‘ldiradi (Vazifalar 3 karta @1440), faol diagramma 1, statistika yopiq |
| `/owner/finance` | 360, 1440 | tab→h1 28px, faol tab ko‘rinadi (scrollLeft 246), DataTable 6 ustun, mobil kartalar |
| `/owner/employees` | 360, 1440 | 12 qator, mobil kartalar 12, filtrlar 2 ustun @360, overflow 0 |
| `/owner/settings` | 360, 1440 | `dd` bloklari to‘g‘ri joylashdi, 1440 da 2 karta yonma-yon |
| `/manager/dashboard` | 1440 | diagramma 0, 2×2 KPI, filial jadvali, navbat, faoliyat, davomat jadvali |
| `/owner/approvals` | 360 | bo‘sh holat: 56px doiraviy ikonka + "Yangilash" CTA |

Eslatma: brauzer zoom 0.9 sabab haqiqiy 1440 CSS piksel uchun `emulate` 1296×810×1.111 berildi; mobil 360 esa `360x800x1,mobile,touch`.

## Darvozalar (oxirgi holat)

```
tsc --noEmit:    PASS
eslint .:        PASS
prettier:        PASS
vite build:      PASS (4.0s)
vitest:          39 files / 190 tests PASSED
impeccable detect: [] (o‘zgargan 8 faylda muammo yo‘q)
```

## Qayta ishlatiladigan komponentlar

- `components/ui/feedback.tsx` → `EmptyState`: ikonka endi 56px doiraviy ramkada, `action` (CTA) uchun joy; barcha sahifalardagi bo‘sh holatlar bir xil ko‘rinadi.
- `components/data-display/index.tsx` → `DataTable`: sarlavha qatori fonli, qator hover o‘tishli; desktop jadval + mobil kartalar.
- `app/layouts/ModuleTabs.tsx`: faol tabni avtomatik ko‘rish maydoniga suradi, uzun sarlavhalar bilan ishlaydi.

## Qolgan ishlar (navbat)

- EMPLOYEE panelining qolgan sahifalari va `/owner/attendance` analitika sahifasi.
- Yakuniy to‘liq 3-panel supershot tekshiruvi.
- Backendda bitta muhitga bog‘liq test muvaffaqiyatsiz: `test_biometric_licensing.py` konteynerda `/THIRD_PARTY_NOTICES.md` faylini qidiradi (bu o‘zgarishlarga aloqador emas).

## O‘zgargan fayllar

`mini-app/src/app/{navigation.ts, layouts/ModuleTabs.tsx}`, `components/data-display/index.tsx`, `components/ui/{badge.tsx, feedback.tsx}`, `features/advances/pages/AdvancesPage.tsx`, `features/analytics/components/AnalyticsShared.tsx`, `features/analytics/pages/AnalyticsOverviewPage.tsx`, `features/attendance/pages/ApprovalsPage.tsx`, `features/dashboard/pages/ManagerDashboard.tsx`, `features/employees/components/{EmployeeFilters.tsx, EmployeeTable.tsx}`, `features/employees/pages/EmployeesPage.tsx`, `features/finance/pages/FinancePage.tsx`, `features/owner/pages/OwnerDashboardPage.tsx`, `features/settings/pages/SettingsPage.tsx`, `test/managerDashboard.test.tsx`, `utils/labels.ts`.
