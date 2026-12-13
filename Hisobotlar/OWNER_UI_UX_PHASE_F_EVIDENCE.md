# OWNER UI/UX — Phase F accessibility va interaction dalillari

**Sana:** 2026-12-13
**Commit:** `885b97e`

## Klaviatura va fokus

| Tekshiruv | Natija | Dalil |
|---|---|---|
| Skip-link matni | PASS | `Asosiy mazmunga o‘tish`, `href="#main"` |
| Skip-link fokusi | **Tuzatildi** | Endi `document.activeElement` = `MAIN#main` (oldin `BODY`) |
| Dialog ochilish fokusi | PASS | `BUTTON` (Yopish) |
| Escape va fokus qaytishi | PASS | `Yangi filial` tugmasiga qaytadi |
| Fokus halqasi | PASS | 3px cornflower, oldingi hisobotlarda o'lchangan |
| Tab / Shift+Tab | PASS | skip → sidebar → content |

## Chart accessibility

- Analytics sahifasida `role="img"` = 3, `aria-label` bilan = 3.
- Barcha chartlarda legend va tooltip mavjud; ma'lumot jadvali ham ko'rsatiladi.

## 200% zoom va responsive

- 464 kombinatsiya (29 × 16 viewport): gorizontal overflow **0**.
- 720px CSS kenglik (200% zoom ekvivalenti) o'lchovida toshish **0** (oldingi hisobot).
- Tablet 820px da Vazifalar jadvali 7 ustun bilan saqlanadi, ichki scroll indikatori bor (P3 qabul qilingan).

## Dark mode

**Yuborilmagan.** Runtime tekshiruv: `.dark` qo'shilganda `h1` rangi `rgb(37,43,59)` (ink), fon mos emas.
`DESIGN.md` bo'yicha optional future feature; alohida kelishuvsiz qo'shilmadi.

## Screen reader

Orca binary mavjud (`/usr/bin/orca`), lekin nutq chiqishini avtomatik olish va talqin qilish imkoni yo'q.
DOM/accessibility snapshot tekshiruvi bajarildi; bu **real screen reader sinovi deb hisoblanmaydi**.

## Cross-browser

| Brauzer | Natija |
|---|---|
| Google Chrome | PASS (dashboard, analytics, tasks@820, reports@375, face) |
| Firefox 1572 | PASS (ayni 5 sahifa) |
| WebKit 2388 | BLOCKED — `Target page, context or browser has been closed` |
| Edge | NOT AVAILABLE |

## UX perf

- LCP ≈ 620 ms, CLS = 0 (PerformanceObserver, dashboard).
- Isbotlangan render/animatsiya muammosi yo'q; keraksiz optimizatsiya qilinmadi.

## Tuzatilgan P2/P3

- Audit filtri: to'liq amal nomi bo'yicha izoh + real API datalist.
- Audit sanasi: `formatDateTime`.
- Diagramma va jadval status yorliqlari: `statusLabel()` (o'zbekcha).
- Jadvaldagi yo'q qiymatlar: neytral `—` (0 bilan farqlash uchun).
- Bildirishnoma checkbox rangi: `accent-red-500` → `accent-indigo` (DESIGN.md).
- Kanallar nomlari o'zbekcha; Sozlamalarga kanonik havola qo'shildi (tugmalar olinmadi).
