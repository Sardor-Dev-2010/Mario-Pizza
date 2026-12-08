# PHASE 22 — Analytics Report

Sana: 2026-12-08 · Holat: **PARTIAL** (3 endpoint + 3 sahifa tugallandi; visual/axe INCONCLUSIVE)

## Audit — duplicate yo'q

PHASE 21 analytics endpointlari ro'yxati: `overview`, `workforce`, `attendance`, `productivity`, `tasks`, `compensation`, `branches/comparison`, `employees/{id}`, `trends`. PHASE 22 uchun **faqat 3 yangi** endpoint qo'shildi; mavjudlariga tegilmadi:
- `GET /api/v1/analytics/departments/`
- `GET /api/v1/analytics/day-offs/`
- `GET /api/v1/analytics/advances/`

## Backend

Yangi fayllar: `apps/analytics/phase22_services.py`, `phase22_serializers.py`, `phase22_views.py`; `urls.py` ga 3 path. `scoped_branch_ids`, `parse_period`, `AnalyticsBase` qayta ishlatildi; yangi hisoblash dvigateli yo'q. `ModuleAnalyticsBase.initial()` faqat OWNER/MANAGERga ruxsat (EMPLOYEE → 403).

### Department analytics
- Har bir bo'lim: `employee_count`, `attendance_records`, `worked_hours`, `task_total`, `task_completed`, `task_completion_rate`.
- `worked_hours` — mavjud `calculate_employee_overview()` orqali (aynan ish haqi/davomat dvigateli), yangi formula yo'q.
- Vazifalar `TaskAssignment` orqali bo'limga bog'lanadi; faqat mavjud ma'lumot qaytariladi.
- Test: bo'lim xodimi 1, vazifa 3/4 = 75%, davomat 0, soat ≥ 0; menejer boshqa filial bo'limini ko'rmaydi, `branch_id` 403; OWNER ko'radi.

### DayOff analytics
- `status_rows` (count/days/employees), `type_rows` (REGULAR/PAID_LEAVE/UNPAID_LEAVE/SICK_LEAVE), `trend` (start_date bo'yicha), `total_requests`, `total_days`, `approved_days`, `pending_days`, `employee_count`.
- Kunlar hisobi `max(0, (end-start).days+1)`; overlap semantikasi.
- Test: 2 PENDING (4 kun) + 1 APPROVED (1 kun) = 3 so'rov / 5 kun; menejer boshqa filial so'rovini ko'rmaydi; 30 kun default va 400 kun rad etildi.

### Advance analytics
- `status_rows` (count/total/employees), `branch_rows`, `department_rows`, `period_rows`, `trend`, `total_advances`, `total_amount`, `payroll_linked_count`, `payroll_deduction_total`, `cash_paid_count`, `cash_paid_total`, `employee_count`.
- **Asosiy qoida**: `payroll_deduction_total` faqat `payroll_adjustment__isnull=False` avanslar; naqd to'langan va tasdiqlanmagan avans hech qachon chegirma sifatida ko'rsatilmaydi.
- Test: 3 avans (100000 PENDING + 50000 naqd PAID + 75000 payroll PAID) → `total=225000.00`, `deduction=75000.00`, `cash=50000.00`, `period_rows=1`; OWNER 4 ta va 1074999.00 chegirma ko'radi.

## Frontend

Sahifalar:
- `/owner/analytics/departments`, `/manager/analytics/departments` — `AnalyticsKpiCard`, `BranchPerformanceChart`, `AttendanceDonutChart`, jadval.
- `/owner/analytics/day-offs`, `/manager/analytics/day-offs` — `AnalyticsKpiCard`, `TaskStatusChart`, `AttendanceDonutChart`, `TrendChart`, holat/kunlar jadvali.
- `/owner/analytics/advances`, `/manager/analytics/advances` — `AnalyticsKpiCard`, `TaskStatusChart`, `AttendanceDonutChart`, `TrendChart`, summa va davr jadvallari hamda "faqat bog'langan avanslar chegirma" izohi.

Qayta ishlatilgan komponentlar: `AnalyticsFilters`, `AnalyticsKpiCard`, `ChartTooltip`, `ChartLegend`, `AttendanceDonutChart`, `AttendanceTrendChart` o'rnida `TrendChart`, `BranchPerformanceChart`, `TaskStatusChart`, `WorkforceChart` (mavjud workforce sahifasida). Yangi chart dvigateli qo'shilmadi.

"Analitika" havolasi (`AnalyticsLink`) Department/DayOff/Advance sahifalarining `PageHeader.actions` qismida; yo'nalish rolga qarab `/owner|/manager/analytics/<module>`.

## Testlar

- Backend: `tests/api/test_phase22_analytics_api.py` — **5 passed**.
- Frontend: `src/test/phase22Analytics.test.tsx` — **5 passed** (shu jumladan naqd avansning chegirma sifatida ko'rsatilmasligi).
- OpenAPI: yangi 3 endpoint schema'da mavjud; `--validate` Errors: 0.

## Qolgan

Grafiklarning vizual ko'rinishi, contrast va accessibility (axe-core) tekshiruvi rasm kiritish imkoni yo'qligi sababli **INCONCLUSIVE**. Backend hisoblari va ma'lumot to'g'riligi test bilan tasdiqlangan.
