# PHASE_6 — Analytics Security Report

| Endpoint | Employee | Manager | Admin |
|---|---|---|---|
| overview / workforce / attendance / productivity / tasks | O'ziga tegishli scope | Biriktirilgan filiallar | Barcha filiallar |
| compensation | **403** | O'z filiallari agregati | Barcha |
| branches/comparison | O'z filiallari | Biriktirilganlar | Barcha |
| employees/{id} | Faqat o'zi (boshqaga 403) | Faqat o'z filialidagi xodim | Barcha |
| trends | O'z filiallari | Biriktirilganlar | Barcha |

## Nazoratlar
- `scoped_branch_ids()` har so'rovda chaqiriladi; ruxsat etilmagan `branch_id` → 403 (ma'lumot oqmasligi uchun).
- `parse_period()` sanani validatsiya qiladi va 1 yildan kattasini rad etadi.
- `compensation()` employee uchun 403; faqat APPROVED/CLOSED davrlar agregatlanadi; yangi hisoblash yo'q.
- `employee_detail()` o'z-o'zini, manager filialini yoki admin global holatini tekshiradi → IDOR testlari mavjud.
- UUID path converter, serializer validatsiyasi, read-only endpointlar (POST/PATCH yo'q).
- Frontend `PermissionDeniedState` faqat UX; asosiy xavfsizlik backendda.

## Testlar
`tests/api/test_analytics.py`: 11 test — employee IDOR, manager boshqa filial rad etishi, admin global, compensation privacy, invalid/long range, empty dataset, unauthenticated. Barchasi PASS.
