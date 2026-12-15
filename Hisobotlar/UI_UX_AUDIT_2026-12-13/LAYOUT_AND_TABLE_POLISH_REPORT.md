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

- Davomat modulining qolgan qismi: `/owner/attendance` analitika sahifasi va `/owner/face` (yuz tekshiruvi) premium ko‘rinishi.
- Vazifalar moduli sahifalari (`/owner/tasks`, `/owner/tasks/dashboard`, vazifa tafsiloti).
- `Keldi/ketdi` bo‘yicha Telegram chat-ID bildirishnomalari va Face ID oqimi (funksional ish, hozircha tegilmagan).
- EMPLOYEE panelining qolgan sahifalari va yakuniy to‘liq 3-panel supershot tekshiruvi.

## O‘zgargan fayllar

`mini-app/src/app/{navigation.ts, layouts/ModuleTabs.tsx}`, `components/data-display/index.tsx`, `components/ui/{badge.tsx, feedback.tsx}`, `features/advances/pages/AdvancesPage.tsx`, `features/analytics/components/AnalyticsShared.tsx`, `features/analytics/pages/AnalyticsOverviewPage.tsx`, `features/attendance/pages/ApprovalsPage.tsx`, `features/dashboard/pages/ManagerDashboard.tsx`, `features/employees/components/{EmployeeFilters.tsx, EmployeeTable.tsx}`, `features/employees/pages/EmployeesPage.tsx`, `features/finance/pages/FinancePage.tsx`, `features/owner/pages/OwnerDashboardPage.tsx`, `features/settings/pages/SettingsPage.tsx`, `test/managerDashboard.test.tsx`, `utils/labels.ts`.
