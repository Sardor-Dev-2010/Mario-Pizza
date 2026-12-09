# PHASE 23 — 3-bosqich hisoboti: Bonus / Penalty / video formula / payroll

Sana: 2026-12-08. Kod bosqichi bajarildi. Keyingi bosqich boshlanmadi.

## Nima o‘zgardi

### Mavjud `CompensationAdjustment` kengaytirildi

Parallel Bonus/Penalty subsystem yaratilmadi. Mavjud `AdjustmentType.BONUS/DEDUCTION`, `AdjustmentStatus`, `create_adjustment`, `submit_adjustment`, `approve_adjustment`, `reject_adjustment`, `reverse_adjustment`, `calculate_period`, `PayrollPeriod`, `PayrollRecord` ustidan quradim.

- `reason_code` field, max 32. Bonus kategoriyalari: `PERFORMANCE`, `KPI`, `EXTRA_WORK`, `MANAGER_REWARD`, `OTHER`.
- Penalty kategoriyalari: `LATE`, `OUTSIDE`, `EARLY_LEAVE`, `ATTENDANCE`, `POLICY_VIOLATION`, `PROPERTY_DAMAGE`, `OTHER`. Videodagi sabablar: `LATE` (kech qolgani uchun), `OUTSIDE` (tashqariga chiqqani uchun), `EARLY_LEAVE` (erta ketgani uchun).
- `AdjustmentStatus.PAID` qo‘shildi; mavjud statuslar `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `PAID`. **Payroll faqat `APPROVED` yozuvlarni oladi**; `PAID` jimgina payrollga kiritilmaydi va avtomatik reversal o‘zgarishsiz. **Avtomatik `PAID` transition API qo‘shilmadi** — `PAID` faqat permitted status sifatida bor, business transition keyin aniqlanadi.
- `Advance` payroll adjustmentiga `reason_code="ADVANCE"`; `/penalties/` list `ADVANCE` yozuvlarini penalty sifatida ko‘rsatmaydi. Payroll breakdown `advance_deduction_total`ni penalty/advance/other dan alohida ko‘rsatadi.
- `CompensationAdjustment.amount > 0`, `reason`, employee/branch, `effective_date`, `payroll_period`, audit, created_by/approved_by, `reverses` o‘zgarishsiz. Formalash yoki mass assignment yo‘q.

### API

- `GET/POST /api/v1/bonuses/`
- `GET/POST /api/v1/penalties/`
- mavjud `/api/v1/compensation/adjustments/` ham `reason_code`, employee membership va payroll-period branch checklar bilan kengaytirildi.
- Bonus/Penalty create: `employee_id`, `branch_id`, `amount`, `reason`, `reason_code`, `effective_date`, ixtiyoriy `payroll_period_id`. `POST` status `DRAFT`, `created_by`, `approved_by`, `status`, `reason_code`-dan tashqari protected fieldlarni o‘zgartirish mumkin emas; `reason_code` faqat whitelisted value yoki `OTHER`. `amount` faqat musbat; nol/manfiy/blank/invalid 400. `reason` majburiy; `effective_date` majburiy. Unknown `reason_code` xavfsiz `OTHER`; invented policy yo‘q.
- Filters: `employee_id`, `branch_id`, `status`, `reason_code`, `date_from`, `date_to`, `search`. Server-side `visible_adjustments`; OWNER global, MANAGER faqat `get_manager_branch_ids`, EMPLOYEE faqat o‘zi. Cross-branch IDOR va employee-not-in-branch bloklanadi. Period boshqa filialga bog‘lanmaydi; `CLOSED` period uchun rad etiladi (yangi `/bonuses` `/penalties`).
- Approval/reject/reversal mavjud action endpointlari orqali; **self-approval taqiq**, manager/OWNER scope, audit; hard delete yo‘q, tuzatish `reversal`.
- Payroll `calculation_details` qo‘shimcha truthful breakdown:
  - `bonus_total`, `penalty_total`, `advance_deduction_total`, `other_deduction_total`
  - `penalty_ids`, `advance_ids`, `deduction_ids`, `bonus_ids`
  - `salary_amount`, `attendance_days`, `calendar_days`, `scheduled_days`
  - `PayrollRecord` aggregate `gross_amount`, `net_amount`, `bonus_total`, `deduction_total`, `worked_minutes`, `overtime_minutes` o‘zgarmadi; mavjud formulalarga tegilmadi.

### Video formula (audited helper; payroll base salary formula o‘zgartirilmadi)

`apps/compensation/services/video_formula.py` Decimal-only helperlari:

```text
working_minutes_per_month = working_days_per_month * hours_per_day * minutes_per_hour
minute_rate = monthly_salary / working_minutes_per_month
penalty_amount = minute_rate * penalty_minutes, ROUND_HALF_UP to 0.01
```

Videodagi aynan tekshiriladigan hisob:
```text
5 400 000 / 27 / 8 / 60 = 416.666…
round(minute_rate, 2) = 416.67
5 * minute_rate = 2 083.333…
penalty_amount(monthly_salary, 5) = 2 083.33
```
Video illustrationi `416.67` va `2 083` ni **taxminiy raqam** sifatida ko‘rsatadi; tizim haqiqiy Decimal `2 083.33`ni hisoblaydi. Alohida video tekshiruvi `200 000 + 60 000 − 2 083 = 257 917`ni tasdiqlaydi, lekin `penalty_amount` helper outputi `257 916.67`; **avtomatik payroll asosi bu holatlar bilan o‘zgartirilmagan**.

**Policy fields:** `CompensationPolicy.working_days_per_month=27`, `hours_per_day=8`, `minutes_per_hour=60` (additive migration); `PolicyView`, `PolicyUpdateSerializer`, `CompensationPolicySerializer`, frontend `PolicyPayload`, `PolicyCard` ga `working_days_per_month`, `hours_per_day`, `minutes_per_hour`. Validation `min_value=1`. Branch o‘rniga bu ma’lumot har filialda; 27/8/60 faqat defaults.

**Muhim cheklov:** bazaviy `calculate_payroll_amounts()` formula `FULL_PERIOD`, `CALENDAR_DAYS`, `SCHEDULED_DAYS`, hourly overtime, monthly proration bilan **o‘zgartirilmadi**. Video formula `penalty_amount` yordamchi sifatida audited + tested, lekin **kunlik/daqiqalik jarima avtomatik yaratilmaydi**. Qonuniy siyosati tasdiqlangan haqiqiy jarima turlari uchun ham shaffof ro‘yxat + qonunchilik tekshiruvi + audit + reversal kerak; tasdiqlanmagan jarima payrollga kirmaydi. No automatic penalties, no silent formula replacement.

### Frontend

- `AdjustmentsPage` `/manager/bonuses`, `/manager/penalties` mavjud; `/owner/bonuses`, `/owner/penalties` + OWNER nav. `isBonuses` / `isPenalties` check `endsWith("/bonuses")`, `endsWith("/penalties")`.
- `AdjustmentForm` reason_code select + label `Bonus turi` / `Jarima turi`; Bonus va Jarima turlari; video sabablari `Kech qolgani uchun`, `Tashqariga chiqqani uchun`, `Erta ketgani uchun`; explicit reason text. `AdjustmentPayload`, Zod schema `reason_code`.
- `AdjustmentTable` `reason_code` ko‘rsatadi. Payroll `PayrollDetailPage` breakdown: asosiy summa, bonus, jarima, avans, boshqa chegirma, jami chegirma, jami hisoblangan, qo‘lga tegadi.
- Reject currently existing flowni ishlatadi; my Phase 23 audit noted reject note `""`. Bu bosqichda alohida reject-note UI kengaytirilmadi.
- `mini-app/DESIGN.md` o‘zgarishsiz.

### Migrationlar

- `apps/compensation/migrations/0002_compensationadjustment_reason_code_and_more.py`
- `apps/compensation/migrations/0003_remove_compensationadjustment_comp_adjustment_status_valid_and_more.py`
Additive; `PAID`, `reason_code`, `working_days_per_month`, `hours_per_day`. Production’ga hali qo‘llanmadi. `makemigrations --check` No changes.

## Testlar

- `backend/tests/api/test_phase23_compensation_api.py` — **6 passed**, shu jumladan exact independent formula literal, `5400000` `27/8/60`, `penalty_amount`, policy defaults/fields, Bonus/Penalty create + validation + filters + scope + injection, exclusions, `PAID`, payroll breakdown separation.
- Mavjud `test_compensation`, `test_compensation_api`, `test_advances`, `test_payroll`, `test_dayoffs`, `test_analytics`, `test_role_architecture`, `test_security`, `test_mass_assignment`, `test_password_auth`, `test_employee360` doirasidagi regressionlar + full suite.
- Frontend `compensation`, `managerAdjustments`, `payroll`, `phase22Analytics`, `owner`, `manager`, `employee`, `roleArchitecture`, `employeeOnboarding`, `advances`, `dayoffs`, `departments`, `analytics`, `phase22*` full regression.
- **Backend 373 passed. Frontend 134 passed.** Ruff, Prettier, ESLint, typecheck, build, `manage.py check`, `spectacular --validate` **Errors: 0**, migration checks.

## Qolgan / shaffof

- **No automatic penalty** yaratish, no labor-law auto-deduction. Har jarima faqat explicit create + approve + evidence + reversal; legal/owner policy tasdiqi kerak.
- **`PAID` status** qo‘shilgan, lekin transition workflow alohida bosqich; payroll faqat `APPROVED`, no double-deduct.
- Video **"bonus va jarima = shu qoida"** to‘liq qonuniy siyosat emas; no invented bonus/penalty rules.
- **Maosh (Baza emas)** vs `salary_amount`, "ish kun" (`attendance_days`), `worked_minutes`, "Oylik jarima va asosi" uchun alohida ustun kerak; shu bosqichda payroll `calculation_details` + breakdown ko‘rsatildi, base formula o‘zgartirilmadi.
- Face skipped per user. PHASE 23 to‘liq COMPLETE emas.

**Xulosa:** 3-bosqich safe bonus/penalty + additive payroll breakdown + audited video formula helper bilan tugallangan; mavjud payroll hisoblashni buzmasdan kengaytirilgan.
