# PHASE 22 — Security Report

Sana: 2026-12-08 · Holat: **PARTIAL** (backend RBAC/IDOR tasdiqlangan; Telegram real client E2E BLOCKED)

## Xavfsizlik modeli

Backend — yagona avtoritet. Frontend guardlari faqat UX. Rollar: **OWNER / MANAGER / EMPLOYEE** (to'rtinchi rol yo'q, yangi admin panel yo'q). Request `branch_id` hech qachon ishonchli manba emas: har birEndpoint serverda filialga mansublik va rol bo'yicha tekshiriladi.

| Modul | OWNER | MANAGER | EMPLOYEE |
|---|---|---|---|
| Departments | to'liq/global | o'z filiallari (global bo'limlar read-only) | 403 (o'z bo'limi faqat `MeView`) |
| DayOffs | hammasi | o'z filiallari, review | faqat o'zi, yaratish/cancel |
| Advances | hammasi | o'z filiallari, yaratish/review/pay | **faqat o'z tarixi** (read-only) |
| Phase22 Analytics | hammasi | o'z filiallari | **403** |

## Amalga oshirilgan himoyalar

- **IDOR/cross-branch**: `_visible()` + `get_manager_branch_ids` + serverforced scope. Boshqa filial obyekti `404`, filter orqali so'ralsa `403`. Testlar: `test_manager_scope_own_branches_only`, `test_employee_cannot_access_others_detail`, `test_manager_branch_filter_for_foreign_branch_denied`, DayOff ekvivalentlari.
- **Mass assignment**: barcha yozish serializerlari ochiq field ro'yxati bilan; `status`, `approved_by`, `payroll_period`, `payroll_adjustment`, `created_by` yozilmaydi. DRF noma'lum fieldlarni tashlab yuboradi — test `test_mass_assignment_protection` yaratilgan obyektning barcha himoyalangan fieldlari toza ekanligini tekshiradi.
- **Role escalation**: EMPLOYEE create/approve/reject/mark-paid yo'q; analytics 403; audit xavfsizlik tuzatishidan keyin EMPLOYEE PATCH ham 403 (`test_employee_cannot_edit_own_advance`).
- **Self-review**: `employee == actor` bo'lsa approve/reject/mark-paid 403.
- **Payroll xavfsizligi**: bog'lanmagan avans payrollga kirmaydi; bog'langan faqat bitta adjustment; `select_for_update` + status guard + unique FK; qayta hisoblashda ikki barobar chegirma yo'q (test).
- **DayOff xavfsizligi**: approve hech qanday attendance/schedule yozuvi yaratmaydi yoki o'zgartirmaydi; testda `AttendanceRecord.objects.count()` o'zgarishsiz.
- **Audit**: `advance.created/updated/approved/rejected/cancelled/paid`, `dayoff.*`, `department.*` — barcha kritik o'zgarishlar `record_audit_event` bilan.
- **Ma'lumotlarga kirishni kengaytirish**: EMPLOYEE filial filteri faqat o'z faol membership'lariga ruxsat; DayOff/Advance `employee_id` filteri scope'dan chiqa olmaydi.
- **Maxfiylik**: token/parol loglarga yozilmaydi; hisobot va testlarda token chop etilmadi.

## Audit natijasida topilgan va tuzatilgan

1. **EMPLOYEE o'z avansini PATCH qila olardi** (history-only qoidasiga zid) → `AdvanceDetailView.patch` da aniq 403 + test qo'shildi.
2. Spectacular `unable to guess serializer` xatolari (DayOff action viewlar) → per-subclass `@extend_schema(request=None)`; `--validate` endi 0 xato.
3. `select_for_update` + NULL outer join muammosi → yalang'och satrni qulflash.

## Test dalillari

`pytest`: **349 passed** (shu jumladan 9 department + 12 dayoff + 42 advance + 5 analytics testi). Xususan xavfsizlik testlari:
- cross-branch IDOR: 404 + review/cancel/mark-paid 404;
- kengaytirilgan branch filter: 403;
- employee self-review: 403; outsider PATCH: 403;
- mass assignment: hech qanday himoyalangan field o'zgarmadi;
- DB constraint: amount ≤ 0, currency="" → IntegrityError;
- `payroll_adjustment` unique FK → ikkinchi bog'lanish rad etildi.

## Bloklar

- Real Telegram Mini App HMAC login va notification E2E: haqiqiy client yo'q; `telegram-bot` Railway servisi mavjud emas; webhook `url_set=false` → BLOCKED.
- Railway `celery-worker` online, lekin `inspect ping` → `No module named 'packaging'` → real task consumption tasdiqlanmadi.
- Backup/restore/retention tasdiqlanmadi — **bajarildi deb da'vo qilinmaydi**.

Umuman: backend xavfsizlik qatlami test bilan tasdiqlangan; **`COMPLETE` emas, `PARTIAL`**.
