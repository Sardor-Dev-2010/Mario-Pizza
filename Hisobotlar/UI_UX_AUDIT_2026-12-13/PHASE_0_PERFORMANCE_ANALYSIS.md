# PHASE 0 - PERFORMANCE ANALYSIS (506 KB chunk)

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · Build konfiguratsiyasi o'zgartirilmadi.
**Manba:** `mini-app/dist/assets` (mavjud production build), `vite.config.ts`, `package.json`.

## 1. Hajmlar

| Fayl | Raw | Gzip | Brotli | Compr. |
|---|---|---|---|---|
| `index-*.js` | **517 701 B** | **160 256 B** | **138 479 B** | ~27% |
| `BarChart-*.js` (recharts) | 435 313 B | 124 972 B | 104 675 B | ~24% |
| `index-*.css` | 27 164 B | 6 414 B | 5 571 B | ~21% |

Vite ogohlantirishi **raw 500 KB** chegarasiga asoslangan; gzip 160 KB. Mobil tarmoqda gzip/brotli hajmi muhimroq.

## 2. Bog'liqlik tarkibi

Aniq bundle attribution source map yoki visualizer talab qiladi - u o'rnatilmagan. Paket **manba** hajmlari (bundle ulushi emas):

| Paket | Manba hajmi |
|---|---|
| react-dom | 7.9 MB |
| zod | 8.1 MB |
| @tanstack/react-query | 2.7 MB |
| react-hook-form | 2.4 MB |
| react-router-dom | 28 KB |
| react | 260 KB |

Faqat ishlatilgan qism bundle'ga kiradi; bu raqamlardan foiz chiqarib bo'lmaydi.

## 3. Code splitting holati

- **Route-level lazy loading: PASS** - `src/app/router/lazy.ts` har sahifani `React.lazy` qiladi.
- recharts, leaflet va zod alohida chunklar sifatida chiqqan (build natijasi) - **dynamic import ishlaydi**.
- Asosiy `index` chunkda React, Router, Query, RHF, ilova skeleti qolgan.
- `manualChunks` sozlanmagan (`vite.config.ts`).

## 4. Optimallashtirish takliflari (qo'llanilmadi)

1. `manualChunks` bilan vendor bo'linishi: `react`, `router`, `query`, `forms`.
2. `rollup-plugin-visualizer` bilan aniq tarkibni o'lchash.
3. Analytics sahifalarini yanada mayda lazy qilish (allaqachon route darajasida).
4. Icon importlarni tekshirish (`lucide-react` tree-shaking odatda ishlaydi).
5. CSS 27 KB - kritik CSS inline qilish variantini ko'rib chiqish.

## 5. Boshqa metrikalar

| Metrika | Qiymat | Status |
|---|---|---|
| LCP | ~620 ms (OWNER dashboard) | PASS |
| CLS | 0 | PASS |
| INP | o'lchanmagan | NOT TESTED |
| Lighthouse Performance | olinmagan | NOT TESTED |

## 6. Status

**PERF-001:** CONFIRMED (raw chunk > 500 KB), P3. Gzip hajmi qabul qilinarli; optimallashtirish keyingi fazaga tavsiya etiladi.
