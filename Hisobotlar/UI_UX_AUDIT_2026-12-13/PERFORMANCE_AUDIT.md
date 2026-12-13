# PERFORMANCE AUDIT

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `mini-app/dist` (oxirgi production build), avvalgi real o'lchovlar.

## 1. Bundle hajmi (real fayllar)

| Fayl | Hajm |
|---|---|
| `index-BkK_pGHo.js` (asosiy) | **517 701 B (~506 KB)** |
| `BarChart-BogrXAzu.js` (recharts) | 435 313 B |
| `leaflet-src-UxPA2its.js` | 149 902 B |
| `schemas-BC9aAALS.js` (zod) | 126 546 B |
| `AnalyticsShared-DoILPds8.js` | 67 858 B |
| `index-vkHvPrUg.css` | 27 164 B |
| `CompensationComponents` | 21 035 B |
| Jami `dist` | **1.8 MB** (siqilmagan) |

**Javob:** asosiy chunk 500KB chegarasidan oshadi → Vite ogohlantirishi (PERF-001, P3).

## 2. Code splitting

| Tekshiruv | Natija |
|---|---|
| Route-based lazy loading | **PASS** - `src/app/router/lazy.ts` har sahifani `React.lazy` qiladi |
| Og'ir kutubxonalar alohida chunk | **PASS** - recharts (`BarChart`), leaflet, zod alohida |
| Manual vendor chunking | Yo'q - asosiy chunk React/Router/Query/RHF ni bitta faylda saqlaydi |

## 3. O'lchangan metrikalar

| Metrika | Qiymat | Holat |
|---|---|---|
| LCP (OWNER dashboard) | ~620 ms | PASS (< 2.5s) |
| CLS (OWNER dashboard) | 0 | PASS |
| INP | o'lchanmagan | NOT TESTED |
| Lighthouse Performance score | olinmagan (snapshot rejimida navigatsiya metrikasi yo'q) | NOT TESTED |
| Long tasks | o'lchanmagan | NOT TESTED |
| Memory leak | o'lchanmagan | NOT TESTED |
| API waterfall | o'lchanmagan | NOT TESTED |
| React re-render profiling | qilinmagan | NOT TESTED |

**Taxminiy raqam keltirilmaydi** - faqat real o'lchovlar.

## 4. Kuzatilgan potensial muammolar

| ID | Topilma | Dalil | Daraja |
|---|---|---|---|
| PERF-001 | Asosiy chunk 506KB | build chiqishi | P3 |
| PERF-002 | `StrictMode` tufayli dev'da ikki marta effect/API | `main.tsx`, backend log | P3 (dev) |
| PERF-003 | Chart sahifalarida 680-760px fixed kenglik | CSS audit | P3 [V] |

## 5. Xulosa

```
Bundle:        PARTIAL (route splitting yaxshi, vendor chunking yo'q)
Core Web Vitals: LCP PASS, CLS PASS, INP NOT TESTED
Profiling:     NOT TESTED
```
