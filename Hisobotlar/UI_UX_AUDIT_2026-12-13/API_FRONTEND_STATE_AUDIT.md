# API & FRONTEND STATE AUDIT

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `services/api/*`, `stores/*`, TanStack Query ishlatilishi.

## 1. API client

| Tekshiruv | Natija | Dalil |
|---|---|---|
| Markazlashgan endpointlar | PASS | `services/api/endpoints.ts` |
| 401 → refresh (single-flight) | PASS | `client.ts:59-61`, `coordinateRefresh()` |
| Refresh muvaffaqiyatsiz bo'lsa logout | PASS | `client.ts` oqimi |
| 403/404/500 xabar mapping | PASS | `utils/backendMessages.ts` |
| Token saqlash | Access: memory + sessionStorage; refresh: sessionStorage + localStorage (cross-tab) | `services/api/session.ts:4-70` |
| Timeout / abort | [V] - aniq timeout siyosati ko'rilmadi | - |
| Generated client (OpenAPI) | **Yo'q** - qo'lda yozilgan tiplar | `types/api.ts`, `endpoints.ts` → drift xavfi |

## 2. TanStack Query

| Ko'rsatkich | Qiymat |
|---|---|
| `useQuery` | 120 |
| `useMutation` | 45 |
| `invalidateQueries` | 22 |
| Eng ko'p query key | `branches` (21), `notifications` (9), `employees`/`analytics` (7) |

### Topilmalar

| ID | Topilma | Dalil | Daraja |
|---|---|---|---|
| STATE-001 | Har sahifa ochilishida `GET /auth/me/` ikki marta | Backend loglari. Sabab: `StrictMode` dev'da effectni ikki marta chaqiradi (`main.tsx:11-13`). **Productionda takrorlanmasligi ehtimoli yuqori - UNCONFIRMED** | P3 |
| STATE-002 | `branches` turli query key'lar bilan so'raladi (`["branches","list"]`, `["branches","active"]` va h.k.) | `grep queryKey` | P3 [V] |
| STATE-003 | Optimistic update strategiyasi bir xil emas | `onMutate` bo'yicha tizimli tekshiruv qilinmadi | NOT TESTED |
| STATE-004 | Har mutation to'g'ri invalidate qiladimi | 22 invalidation / 45 mutation - domenga bog'liq | NOT TESTED |

## 3. Loading / empty / error holatlari

- `LoadingState` 49 faylda, `ErrorState` 49, `EmptyState` 39 (component ishlatilish qamrovi).
- Real brauzer tekshiruvida barcha nav sahifalari yuklandi, 4xx/5xx tarmoq xatosi kuzatilmadi.
- **Xato holatini sun'iy ravishda keltirib ko'rish** (500, offline, token expiry) bu bosqichda bajarilmadi → NOT TESTED.

## 4. Race condition va token expiry

- 401 da bir nechta parallel so'rov bo'lsa bitta refresh - `coordinateRefresh` buni hal qiladi. **PASS**.
- Token muddati tugashi real brauzerda qo'lda tekshirilmadi.

## 5. API ↔ backend mosligi

- 71 backend endpoint va frontend `endpoints.ts` path'lari nom bo'yicha mos.
- Response mapping xatolari statik ko'rikda topilmadi, lekin har bir serializer maydoni bilan solishtirilmadi → PARTIAL.
- 403/500 handling mavjud, ammo real backend xatosiga qarshi sinalmagan.

## 6. Xulosa

API qatlami **mustahkam**: markazlashgan endpointlar, single-flight refresh, yagona xabar mapping.
Asosiy qarz - qo'lda yozilgan tiplar (contract drift) va query key nomuvofiqligi.
```
API/state: PARTIAL (statik PASS, real xato sinovlari NOT TESTED)
```
