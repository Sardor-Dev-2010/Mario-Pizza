# PHASE 6 — Analytics API Report

Baza: `/api/v1/analytics/`. JWT talab qilinadi. Barcha endpointlar read-only.

| Endpoint | Ruxsat | Tavsif |
|---|---|---|
| `GET /overview/` (shuningdek `GET /`) | employee/manager/admin | Xodimlar, davomat, vazifalar, ikki foiz KPI, muddati o'tgan vazifalar |
| `GET /workforce/` | employee/manager/admin | Jami/faol/no'faol, status kesimi, yangi qo'shilganlar, `departures: null` |
| `GET /attendance/` | employee/manager/admin | Holatlar, tasdiqlangan kelish/ketish, GPS, approval rate |
| `GET /productivity/` | employee/manager/admin | Faqat mavjud `ProductivityResult`/`Snapshot` agregatlari |
| `GET /tasks/` | employee/manager/admin | Holatlar, completion/on-time, overdue, o'rtacha davomiylik |
| `GET /compensation/` | manager/admin (employee → 403) | Faqat APPROVED/CLOSED davr agregatlari; payroll qayta hisoblanmaydi |
| `GET /branches/comparison/` | employee/manager/admin | Ruxsat doirasidagi filiallar bo'yicha xodim/davomat/vazifa |
| `GET /employees/{id}/` | o'zi / manager filiallari / admin | Shaxsiy Employee 360 metrikalari + vazifa soni |
| `GET /trends/?metric=attendance|tasks|productivity` | employee/manager/admin | Kunlik trend (DB `TruncDate`) |

Umumiy filterlar: `date_from`, `date_to`, `branch_id` (ruxsat doirasidan tashqari → 403), `metric` (faqat trends).

Xatolar: 400 validation, 401 auth, 403 scope, 404 topilmagan employee, 409/403 1 yildan ortiq davr (`PermissionDeniedError`).

OpenAPI: `manage.py spectacular --validate` → **0 error** (analytics modulidan).
