# PHASE 6 — Advanced Analytics Audit (Stage 1)

Sana: 2026-12-06. Kod yozishdan oldin.

## Baseline
| Tekshiruv | Natija |
|---|---|
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| Backend testlar | 212 passed |
| Frontend testlar | 54 passed |
| App'lar | accounts, branches, scheduling, attendance, productivity, notifications, audit, compensation, tasks |

## Mavjud qayta ishlatiladigan qismlar
- **Identity/branch**: `User`, `EmployeeProfile` (position, hire_date, phone, employment_status), `BranchMembership` (branch, role, is_active); `get_active_branch_ids`, `get_manager_branch_ids`, `visible_employees`.
- **Attendance**: `AttendanceRecord` (employee, branch, shift, work_date, status), `AttendanceEvent`, `BreakRecord`; `calculate_worked_minutes`, `calculate_late_minutes`, `get_session_calculations` (yagona hisoblash manbai).
- **Scheduling**: `Shift` (start, end, status, schedule__branch), `get_shifts_for_employee`.
- **Productivity**: `ProductivityMetric`, `ProductivityResult` (value, period_start/end, source), `ProductivitySnapshot` (tarixiy, o'zgartirilmaydi); `get_productivity_results`, `get_productivity_snapshots`.
- **Tasks**: `Task` (status, due_at, completed_at, verified_at), `TaskAssignment`, `TaskChecklistProgress`; `dashboard`, `summary_report`, `branch_report`, `employee_report`.
- **Compensation**: `SalaryProfile`, `CompensationAdjustment`, `PayrollPeriod`, `PayrollRecord`; `summary_report`, `branch_report`, `payroll_report`.
- **Audit**: append-only `AuditLog`, `record_audit_event`.
- **Frontend**: TanStack Query hook'lari, Recharts (`ProductivityPage`, `ReportsPage`), Card/Table/Badge/feedback komponentlari, Chart ranglari DESIGN.md dan.

## Hisoblash mumkin bo'lgan ko'rsatkichlar (ishonchli ma'lumotlar asosida)
| Ko'rsatkich | Manba | Formula/qoidalar |
|---|---|---|
| Jami/faol/no'faol xodimlar | User.is_active, EmployeeProfile.employment_status | Statuslar aniq: ACTIVE/INACTIVE/SUSPENDED/TERMINATED |
| Filial kesimi | BranchMembership (is_active=True) | Bitta xodim bir nechta filialga ega bo'lishi mumkin |
| Yangi qo'shilganlar | EmployeeProfile.hire_date / User.date_joined | Faqat mavjud sana; "chiqqanlar" uchun ishonchli sana **yo'q** |
| Attendance status taqsimoti | AttendanceRecord.status | PENDING/OPEN/CLOSED/REJECTED/REVIEW aniq |
| Kechikish | `calculate_late_minutes` | `max(0, tasdiqlangan kelish - smena boshlanishi - grace)` |
| Ish vaqti | `calculate_worked_minutes` | `tasdiqlangan ketish - kelish - haqsiz tanaffus` |
| Productivity | `ProductivityResult.value`, `ProductivitySnapshot.value` | Faqat mavjud natijalar; yangi formula yo'q |
| Task completion | Task.status, completed_at | DRAFT va CANCELLED hisobga olinmaydi (画出 pastga qarang) |
| Muddat o'tgan task | Task.due_at < now, status in OPEN/IN_PROGRESS/SUBMITTED/REJECTED | Aniq status to'plami |
| Task davomiyligi | `completed_at - created_at` | Faqat COMPLETED uchun |
| Payroll agregatlari | PayrollRecord (gross, bonus, deduction, net) | Faqat APPROVED/CLOSED davrlar; hech qanday yangi hisoblash yo'q |

## Qo'shimcha biznes qarori talab qiladigan ko'rsatkichlar (AMALGA OSHIRILMAYDI)
- **Absence rate**: "kelmadi" uchun ishonchli ish kuni kalendari yo'q → `ConfigurationRequiredError` yoki undan voz kechish.
- **Employee turnover**: ishdan chiqish sanasi yo'q (faqat is_active/employment_status) → hisoblanmaydi.
- **Anomaly detection**: aniq qoidalar yo'q → qo'shilmadi.
- **Attendance trend doiri**: kunlik/haftalik/oylik grouping qo'llab-quvvatlanadi, lekin "mehnat kunlari" kalendari yo'q.
- **Payroll by employee for manager**: mavjud `visible_records` ruxsatiga bo'ysunadi; fintech maxfiyligi uchun manager faqat o'z filiali.

## KPI qarorlari (hujjatlashtirilgan)
- **Task Completion Rate** = `COMPLETED / (tasklar statusi DRAFT va CANCELLED dan tashqari) × 100`. Denominator: OPEN + IN_PROGRESS + SUBMITTED + REJECTED + COMPLETED. DRAFT va CANCELLED kiritilmaydi, chunki ular bajarilishga kiritilmagan holatlar.
- **On-time Completion Rate** = `completed_at <= due_at bo'lgan COMPLETED / jami COMPLETED × 100`.
- **Attendance Approval Rate** = `CLOSED / (CLOSED + REJECTED) × 100`; PENDING/OPEN/REVIEW denominatorga kirmaydi.
- **Overtime** hisoblanmaydi (compensation siyosatida ochiq qaror yo'q).

## API gap
`/api/v1/analytics/` ostida yangi read-only endpointlar kerak: overview, workforce, attendance, productivity, tasks, compensation, branches/comparison, employees/{id}, trends. Mavjud report endpointlari bilan duplikatsiya qilinmaydi — ular yangi query service orqali chaqiriladi.

## Performance
Barcha aggregation DB darajasida (`Count`, `Sum`, `Avg`, `Q`, `TruncDate`, `annotate`), `select_related`/`prefetch_related` bilan. Yangi index faqat o'lchovdan keyin.

## Modul holati
| Modul | Holat |
|---|---|
| Employee 360 | COMPLETE |
| Compensation | COMPLETE |
| Task Management | COMPLETE |
| Advanced Analytics | IN PROGRESS |
| Recruitment | NOT STARTED |
