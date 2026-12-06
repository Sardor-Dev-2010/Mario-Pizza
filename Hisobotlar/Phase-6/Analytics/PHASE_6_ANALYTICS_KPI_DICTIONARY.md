# PHASE_6 — Analytics KPI Dictionary

| KPI | Biznes ma'nosi | Formula | Numerator / Denominator | Hisobga olinadigan statuslar | Sana oralig'i | Null/missing | Ruxsat |
|---|---|---|---|---|---|---|---|
| `employees`, `active_employees` | Xodimlar soni | `COUNT(DISTINCT User)` filial a'zoligi bo'yicha | — | `BranchMembership.is_active=True` | Filter kiritilmaydi (joriy holat) | 0 qaytariladi | employee/manager/admin (scope) |
| `new_hires` | Davr ichida ishga kirganlar | `COUNT(EmployeeProfile.hire_date in range)` | — | barcha | `hire_date` | 0 | employee/manager/admin |
| `departures` | Ishdan chiqqanlar | **Hisoblanmaydi** | — | ishonchli chiqish sanasi yo'q | — | `null` (doimiy) | hamma |
| `approval_rate` | Tasdiqlangan davomat ulushi | `CLOSED / (CLOSED + REJECTED) × 100` | CLOSED / CLOSED+REJECTED | PENDING/OPEN/REVIEW denominatorga kirmaydi | `AttendanceRecord.work_date` | denominator 0 → `null` | hamma |
| `approved_check_ins/outs` | Tasdiqlangan hodisalar | `COUNT(AttendanceEvent status=APPROVED)` | — | APPROVED | record.work_date | 0 | hamma |
| `gps_verified_events` | GPS tasdiqlangan | `COUNT(APPROVED & gps_verified=True)` | — | APPROVED | record.work_date | 0 | hamma |
| `completion_rate` | Bajarilgan vazifalar ulushi | `COMPLETED / (OPEN+IN_PROGRESS+SUBMITTED+REJECTED+COMPLETED) × 100` | COMPLETED / yuqoridagi yig'indi | **DRAFT va CANCELLED chiqariladi** (bajarilishga kiritilmagan) | `Task.created_at` | denominator 0 → `null` | hamma |
| `on_time_rate` | Vaqtida bajarish | `COUNT(COMPLETED & completed_at<=due_at) / COMPLETED × 100` | — | COMPLETED | `Task.created_at` | COMPLETED 0 → `null` | hamma |
| `overdue_tasks` | Muddat o'tgan | `COUNT(due_at<now & status in OPEN/IN_PROGRESS/SUBMITTED/REJECTED)` | — | to'rtta status | `Task.created_at` | 0 | hamma |
| `average_completion` | O'rtacha bajarish vaqti | `AVG(completed_at - created_at)` faqat COMPLETED | — | COMPLETED | `Task.created_at` | yo'q → `null` | hamma |
| `productivity.*` | Mavjud natijalar | `AVG/SUM(ProductivityResult.value)` guruhlab | — | barcha mavjud natijalar | `period_start` | yo'q → bo'sh massiv | hamma (branch scope) |
| `compensation.gross/net/bonuses/deductions` | Moliyaviy agregatlar | `SUM(PayrollRecord.*)` | — | faqat `PayrollPeriod.status in APPROVED/CLOSED` | `period_start/end` | yo'q → `null` | manager/admin |
| `trends` | Kunlik dinamika | `TruncDate(field), COUNT(*)` | — | modelga qarab | `work_date`/`created_at`/`period_start` | bo'sh massiv | hamma |

**Qasddan qo'shilmagan**: absence rate (ish kuni kalendari yo'q), turnover (chiqish sanasi yo'q), anomaly detection (qoidalar yo'q), overtime (compensation siyosatida ochiq qaror), task→bonus bog'lanishi (taqiqlangan).

Barcha hisoblash `apps/analytics/services.py` da, `calculate_worked_minutes` va `calculate_late_minutes` qayta ishlatiladi, takroriy formula yo'q.
