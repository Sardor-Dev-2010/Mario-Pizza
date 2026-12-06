# PHASE_6 — Analytics Performance Report

O'lchov: lokal Docker PostgreSQL, kichik representative dataset (3 xodim, 2 filial, bir nechta davomat/vazifa), `CaptureQueriesContext`, 2026-12-06.

| Endpoint | Status | Query soni | Vaqt |
|---|---|---|---|
| `/analytics/overview/` | 200 | 13 | 81.9 ms |
| `/analytics/workforce/` | 200 | 7 | 13.6 ms |
| `/analytics/attendance/` | 200 | 4 | 6.5 ms |
| `/analytics/productivity/` | 200 | 4 | 7.2 ms |
| `/analytics/tasks/` | 200 | 6 | 6.0 ms |
| `/analytics/branches/comparison/` | 200 | 6 | 8.0 ms |
| `/analytics/trends/` | 200 | 3 | 4.7 ms |

## Optimizatsiya qarorlari
- Barcha agregatlar DB darajasida (`Count`, `Sum`, `Avg`, `TruncDate`, `annotate`).
- Takroriy Python loop yo'q; faqat `branch_comparison` filiallar bo'yicha 3 ta so'rov qiladi (N+1 emas, filial soni ruxsat doirasi bilan cheklangan).
- `select_related` va `prefetch_related` kerakli joylarda; endpointlar read-only va paginated emas (natija kichik va tekis).
- Yangi index qo'shilmadi — mavjud `attendance_branch_date_idx`, `tasks_branch_status_idx`, `comp_record_employee_idx`, `productivity_result_lookup_idx` yetarli.
- Cache qo'shilmadi: o'lchov 100 ms dan past, invalidation murakkabligi oqlanmaydi.

## Cheklov
Katta dataset (100k+ yozuv) bo'yicha o'lchov qilinmadi — lokal muhitda bunday hajm yo'q. Load test o'tkazilmadi.
