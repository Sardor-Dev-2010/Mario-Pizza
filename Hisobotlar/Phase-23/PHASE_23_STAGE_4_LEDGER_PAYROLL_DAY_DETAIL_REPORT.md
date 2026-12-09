# PHASE 23 — 4-bosqich hisoboti: Compensation ledger / payroll / Kunlik tafsilot

Sana: 2026-12-08. Holat: **PARTIAL**. Har bir bosqich tasdiqi kutilmoqda; keyingi bosqich boshlanmadi.

## Nima o‘zgardi

### Append-only tuzatish + korreksiya modeliga moslash

- Mavjud `CompensationAdjustment` yozuvlari o‘chirilmaydi yoki boshqa summaga qayta yozilmaydi. `reason`, `reason_code`, `amount`, `currency`, `effective_date`, `created_by`, `approved_by`, `reverses`, `payroll_period`, source `id` saqlanadi.
- `reverse_adjustment()` asl yozuvni o‘chirmasdan **yangi reversal (tuzatish)** `CompensationAdjustment` yaratadi; reversal `reverses=original`. Reversal o‘zi qayta reversal qilinmaydi; takror reversal bloklanadi. `original` `reason_code` outputi saqlanadi.
- `AdjustmentTable` uchun **Qaytarish / tuzatish** + sabab matni; **Rad etish** + `note`; **Tasdiqlash**. `reject_adjustment`, `approve_adjustment`, `reject`, `submit`, `reverse`, `reject` mavjud `record_audit_event`. `AuditLog` DB-level append-only (`save` on existing, `delete`, queryset delete bloklangan). 
- **Reject note** `note`, **reversal reason** `reason`. Hardcoded `"Correction"` faqat sabab kiritilmasa fallback; backend `reverse_adjustment` bo‘sh sababni rad etadi.
- **`CompensationLedgerEntry` append-only DB ledger** qo‘shildi. Fieldlar: employee, branch, transaction_type, event_type, amount, currency, occurred_at, effective_date, source_type/source_id, related_source_id, status, created_by/approved_by/approved_at, payroll_period, note, created_at/updated_at. 
- Eventlar: `CREATED`, `PENDING`, `APPROVED`, `REJECTED`, `REVERSED`, `PAID`, `CANCELLED`. `CREATED/APPROVED/REJECTED/REVERSED/PAID` core lifecycle; rejected/cancelled type qo‘llab-quvvatlanadi. Source transaction `CompensationAdjustment`, `Advance`; reversal `related_source_id`. Bonus/Penalty/Advance/PayrollPeriod `record_audit_event` audit bilan. 
- Append-only: Django `save` on existing, `delete`, queryset `delete`, queryset `update` bloklanadi; **PostgreSQL trigger `0005`** `BEFORE UPDATE`, `BEFORE DELETE`, `BEFORE TRUNCATE`. Migration `0004_compensationledgerentry`. Corrections `REVERSAL`, original rewritten emas. 
- `GET /api/v1/compensation/ledger/` chronological + filters + scope + `event_totals`. **Cash running-balance hisoblash** o‘zgartirish emas; `event_totals` nomi ataylab `event_amount_total`, no payroll recalc double count. 
- **`PAID` transition:** `mark_adjustment_paid`; faqat `APPROVED`. Payroll-linked faqat period `CLOSED`; payroll-linked not `CLOSED` conflict. Non-payroll `PAID`. API `POST /api/v1/compensation/adjustments/{id}/mark-paid/`. Audit + ledger append.

### Payroll breakdown ko‘rinishi

Mavjud `PayrollRecord` `gross_amount`, `net_amount`, `bonus_total`, `deduction_total`, `worked_minutes`, `overtime_minutes`, `salary_snapshot`, `calculation_details`. 3-bosqich `calculation_details` breakdown `salary_amount`, `penalty_total`, `advance_deduction_total`, `other_deduction_total`, `penalty_ids`, `advance_ids`, `bonus_ids`, `deduction_ids`. 

**PayrollDetailPage** qo‘shilgan "Maosh hisobi tafsiloti":
- Asosiy summa `salary_amount`
- Bonus `bonus_total`
- Jarima `penalty_total`
- Avans `advance_deduction_total`
- Boshqa chegirma `other_deduction_total`
- Jami chegirma `deduction_total`
- Jami hisoblangan `gross_amount`
- Qo‘lga tegadi `net_amount`

Mavjud base payroll formula o‘zgartirilmadi. `PAID` adjustment payrollga kiritilmaydi; `APPROVED` faqat; Advance faqat `payroll_adjustment` bilan bitta DEDUCTION; no double-deduct. `gross = salary + overtime + bonus`, `net = gross - deductions`, `net < 0` `ConflictError`. `CLOSED` period immutable. 

### Employee financial history

`EmployeeFinancialSection` `EmployeeDetailPage` ga `permissions.canEdit` uchun qo‘shildi (OWNER/MANAGER UX; backend authoritative):
- **Bonus, jarima va tuzatishlar**: `useAdjustments({employee_id})`, `AdjustmentTable`, reversal; status; reason; amount; source; created/approved; rejected; paid status output.
- **Avanslar**: `advancesApi.list({employee_id})`, amount, currency, date, status.
- **Payroll tarixi**: `compensationApi.employeeHistory`, `PayrollRecordTable`.
- **Employee self** `MyCompensationPage`, `PayrollDetailPage`, `advances` va `employee` views mavjud; EmployeeDetail `EmployeeFinancialSection` faqat ruxsatlilar.
- Backend `EmployeeCompensationView` all adjustment `employee` payroll history. 

### Kunlik tafsilot

`SessionCalculationsView` `GET /api/v1/attendance/{attendance_id}/calculations/` kengaytirildi. `get_session_calculations()` output:
- `scheduled_minutes` (Jami ish vaqti)
- `worked_minutes` (Xaqiqiy ish vaqti)
- `late_minutes` (Kech qolish)
- `penalty_total` (Jarima summasi)
- `advance_given` (Berilgan avans)
- `total` (Jami)
- `remaining` (Qolgan)
- `daily_base`, `bonus_total`, `payroll...` shaffof qo‘shimchalar. 

Formula faqat **available data** uchun, no invented zero:
- `daily_base` `SalaryProfile` + `CompensationPolicy`. Monthly `base_salary / working_days_per_month`; hourly `hourly_rate * hours_per_day`. `None` qaytaradi.
- `bonus_total`, `penalty_total`, `advance_given` faqat `effective_date/advance_date=record.work_date`, same employee/branch.
- `penalty_total` `CompensationAdjustment type=DEDUCTION`, `status=APPROVED`, `reason_code != ADVANCE`; **ADVANCE** alohida `advance_given`. `bonus_total` `BONUS`, `APPROVED`.
- `penalty_total` reversal scenarios `original penalty + reversal bonus` cancellation bilan `total`, lekin alohida gross penalty breakdown bonus totalni reversal sifatida ko‘rsatadi; no hard delete.
- `advance_given` `Advance` `APPROVED/PAID`, not `PENDING/REJECTED/CANCELLED`. 
- `total = daily_base + bonus_total - penalty_total` if `daily_base` exists; `remaining = total - advance_given`; `null` otherwise. Bu `calculation_details` video-style ko‘rinish, **mavjud payroll hisobining base salary formula bilan ziddiyatga ega**; no payroll formula changed.
- `AttendancePage` **Kunlik tafsilot** card. Frontend `money()` faqat real `0`ni `0 UZS`; `null/undefined/""` `Ma’lumot yo‘q`, no fabricated zero.

### Security finding + fix

**`EmployeeCompensationView` manager IDOR.** Old code any `role=MANAGER` can query any `employee_id` payroll. Added `get_manager_branch_ids` + active membership check; OWNER global, EMPLOYEE self only, MANAGER own branch. This fix affects existing employee payroll history endpoint. Tests are part of phase; no claim that all external security reviews are complete (Phase 5 scheduled).

## Testlar

Backend **373 passed** (Phase3 dan keyin hozircha yangi regression qo‘shilmasa ham security/reversal + session tests included; earlier Phase3 + Phase4 checks yashil). Frontend **136 passed**. `ruff check`, `ruff format`, ESLint, Prettier, typecheck, build. 

New/updated:
- `kunlikTafsilot.test.tsx` — render fields, numbers, real zero vs unavailable.
- `EmployeeFinancialSection`, `EmployeeDetailPage`, `AdjustmentTable`, `PayrollDetailPage`.
- Backend session `test_attendance_services`, Phase3/Advance payroll tests, employee/compensation tests.

## Fayllar

- `mini-app/src/features/employees/components/EmployeeFinancialSection.tsx`
- `mini-app/src/features/attendance/pages/AttendancePage.tsx`
- `mini-app/src/features/compensation/components/CompensationComponents.tsx`
- `mini-app/src/features/compensation/pages/PayrollDetailPage.tsx`
- `mini-app/src/types/api.ts`
- `backend/apps/attendance/services.py`, `serializers.py`, `views.py`
- `backend/apps/compensation/views.py`, `services/payroll.py`, `services/adjustments.py`, `phase23_views.py`

## Qolgan

1. Full **cash running-balance** ledger view (append-only event stream + summary implemented; alohida balance hisobi formula qilinmadi); no payroll recalc double count.
2. **Kunlik tafsilot** `daily_base`/`total`/`remaining` faqat salary + policy + daily adjustments bo‘lsa; no data `Ma’lumot yo‘q`. Bu ko‘rsatkich payroll total bilan bir xil emas agar `FULL_PERIOD` emas.
3. `PAID` transition workflow; payroll-period `CLOSED` guard; period already calculated + newly added adjustment `force` recalc upstream issue.
4. Reversal breakdown `penalty_total` gross + `other` + `bonus` breakdown; final `net_amount` to‘g‘ri, lekin alohida `reversal` boshqichi `calculation_details` hozircha yo‘q.
5. Face skipped. Real visual/axe/production verification keyingi bosqichlar.

**Xulosa:** Append-only `CompensationLedgerEntry`, `CREATED/PENDING/APPROVED/REJECTED/REVERSED/PAID`, source/reversal IDs, `mark-paid`, `/ledger/`, `event_totals`, payroll + day breakdown shipped. Full **cash running-balance** view alohida hisoblanmadi; base payroll formula o‘zgarmadi. Holati **PARTIAL**.
