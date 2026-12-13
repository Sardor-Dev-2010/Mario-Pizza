# OWNER UI/UX — Phase B/C audit dalillari va ildiz sabablar

**Sana:** 2026-12-13
**Baseline commit:** `657c200` + ishchi tree (keyin `bf22c12` ga saqlandi)

## Phase B — o'lchov natijalari

- 29 sahifa × 16 viewport = **464 kombinatsiya** (`/tmp/opencode/owner_audit.json`)
- Gorizontal overflow: **0**
- Yorliqsiz maydon: **0**; nomsiz tugma: **0**; 24px dan kichik target: **0**
- Console/page/HTTP xatolari: **0**
- `h1`: 462/464; 2 ta istisno yuklanish vaqtiga oid sun'iy natija (qayta o'lchovda 1)
- 29 sahifa to'liq ekran rasmlari: `Hisobotlar/OWNER_UI_UX/evidence/current/` va `/tmp/opencode/owner-shots/`

## Chuqur tekshiruv (oldingi 13 muammo qaytadan)

| Muammo | Holat | Dalil |
|---|---|---|
| Safari/Edge | Cheklov | WebKit ishga tushmadi, Edge o'rnatilmagan |
| Real NVDA/VoiceOver | Cheklov | Orca binary bor, lekin nutq chiqishini olish imkoni yo'q; DOM-tekshiruv real SR deb ko'rsatilmadi |
| Audit filter semantikasi | **Tuzatildi** | To'liq amal nomi (`auth.password.login`) bilan 20 natija; endi izoh + real API datalist |
| Firefox webfont | Tashqi cheklov | CDN bloklangan, fallback ishlaydi |
| Face consent Docker | **Tuzatildi** | `/api/v1/face/consent/` → 200 (oldin 500) |
| Tablet vazifalar jadvali | Qabul qilindi | 7 ustun saqlanadi, scroll indikatori bor (P3) |
| Dark mode | Yuborilmagan | Runtime `.dark` da `h1` = `rgb(37,43,59)`, fon mos emas — feature sifatida alohida kelishuv talab qiladi |
| Analytics KPI/chart | Mos | `overview.attendance_records=5` = `attendance.status_rows` yig'indisi 5 |
| Sana formatlari | Qisman | Bildirishnomalar `formatDateTime`; Audit endi `formatDateTime`; Intl `uz-UZ` Chrome'da ISO ko'rinish beradi (P3, locale-to'g'ri) |
| Empty/loading/error | Mavjud | Barcha sahifalarda `EmptyState`, `LoadingState`, `ErrorState` ishlatiladi |
| Yuz sahifasi UX | To'g'ri | Huquqiy matn, rozilik holati, mock adapter haqida ochiq izoh bor |
| Bildirishnoma sozlamalari | Takror, lekin bitta manba | `notificationsApi.preferences` + bir xil query key; olib tashlash taqiqlangan |
| Visual hierarchy | Izchil | 29/29 bitta h1, izchil h2, 8 ta `role=img` + aria-label |

## Phase C — ildiz sabablar

| ID | Muammo | Ildiz sabab | Daraja | Yechim |
|---|---|---|---|---|
| R1 | Audit filtri "task" bilan 0 natija | Backend `action` maydoni aniq mashina nomi bilan filtrlaydi; UI da izoh yo'q | P2 | Helper text + API'dan olingan datalist |
| R2 | Audit sanasi xom ISO ko'rinadi | `row.created_at` to'g'ridan-to'g'ri render qilingan | P2 | `formatDateTime` |
| R3 | Diagramma/jadval yorliqlari inglizcha | Backend status keylari to'g'ridan-to'g'ri ko'rsatilgan | P2 | `statusLabel()` markaziy xarita |
| R4 | Jadvalda 71 marta "yo'q" | `EMPTY_TEXT` barcha yo'q qiymatlar uchun ishlatilgan | P2 | Jadval hujayralarida neytral `—` |
| R5 | Skip-link fokusni `<main>` ga o'tkazmagan | `<main>` da `tabIndex` yo'q | P2 | `tabIndex={-1}` |

## Cross-browser natija

| Brauzer | Natija |
|---|---|
| Chrome (Google Chrome 1440/820/375) | PASS — overflow 0, h1 1, xato 0 |
| Firefox (firefox-1572) | PASS — 5 sahifa × 3 viewport, overflow 0, h1 1, xato 0 |
| WebKit/Safari (webkit-2388) | BLOCKED — `Target page, context or browser has been closed` |
| Edge | NOT AVAILABLE |

## Perf ko'rsatkichlari

- LCP taxminan **620 ms**, CLS **0** (PerformanceObserver, dashboard)
- Katta re-render/isbotlangan perf muammosi topilmadi; optimizatsiya qilinmadi
