# PHASE 0 - KPI VERIFICATION

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `backend/apps/analytics/services.py`, `compensation/services/{payroll,calculator}.py`, `attendance/services.py`.

## 1. KPI formulalari

| KPI | Formula | Filtr | Dalil |
|---|---|---|---|
| Total employees | `User.objects.filter(branch_memberships__branch__in=branch_ids, branch_memberships__is_active=True).count()` | aktiv a'zolik | `services.py:69-75` |
| Active employees | yuqoridagi set `.filter(is_active=True).count()` | aktiv user | `services.py:75` |
| Attendance (status_rows) | `AttendanceRecord` `values("status").annotate(count=Count("id"), employees=Count("employee", distinct=True))` | sana oralig'i, filial | `services.py:96-110`
| Approved check-ins/outs | `AttendanceEvent` bo'yicha `Count(filter=Q(event_type="CHECK_IN"/"CHECK_OUT"))` | tasdiqlangan eventlar | `services.py:110-125`
| Approval rate | `closed / denominator * 100` (2 xona), `denominator=0` bo'lsa `None` | sana, filial | `services.py:132-133`
| Present | `record.status == CLOSED` bo'lgan yozuvlar soni | sana, filial | `services.py:250-251`
| Late | `CLOSED` va `calculate_late_minutes(record) > 0` | - | `services.py:252-255`
| Absent | **`rejected` yozuvlar soni** (alohida "absent" status emas) | - | `services.py:257-259`
| Worked time | `sum(calculate_worked_minutes(record)) / 60` soatga, 2 xona | `CLOSED`, approved check-in/out, unpaid break ayiriladi | `services.py:257-260`, `attendance/services.py:366-378`
| Productivity | `ProductivityResult` bo'yicha `Sum("value")`, `Count(distinct employee)`, snapshot soni | sana, filial | `services.py:138-166`
| Tasks completion rate | `completed / eligible * 100`, `eligible=0` → `None` | davr | `services.py:168-200`
| Tasks on-time rate | `on_time / completed * 100`, `completed=0` → `None` | - | `services.py:188-190`
| Overdue tasks | due_at < now va ochiq statuslar | - | `services.py:195-199`
| Payroll gross | `salary_amount + overtime_pay + bonus_total` | tasdiqlangan adjustmentlar | `calculator.py:100-103`
| Payroll net | `gross - deduction_total`; `net < 0` → `ConflictError` | - | `calculator.py:104-107`
| Compensation analytics | `PayrollRecord` bo'yicha `Sum(gross)`, `Sum(net)`, `Sum(bonus)`, `Sum(deduction)` | davr | `services.py:214-228`

## 2. Timezone semantikasi

- Davomat `work_date` (business date) bo'yicha filtrlanadi; `created_at__date` ham ishlatiladi.
- Payroll `period_start/period_end` sanalari bo'yicha.
- Aniq timezone konversiyasi ushbu servislarda ko'rinmagan → **`Asia/Tashkent` business date** deb qabul qilish mumkin, lekin **UNCONFIRMED**. `DEFAULT_TIME_ZONE` sozlamasidan tasdiqlash kerak.

## 3. NULL / zero semantikasi

| Holat | Natija |
|---|---|
| Rate denominator 0 | `None` (0% emas) |
| `Sum` bo'sh aggregate | `None` |
| `Count` bo'sh | `0` |
| `net < 0` | Xato (rad etiladi) |
| Ishga kelmagan (`absent`) | "rejected" soni - status nomi bilan chalg'itmaslik kerak |

## 4. KPI-001 - Total employees deduplikatsiyasi

- **Tekshirilgan:** `User.objects.filter(...).distinct()` - `services.py:71-73`.
- **Hukm:** **RAD ETILDI.** `.distinct()` mavjud, multi-branch xodim ikki marta sanalmaydi.
- Qolgan KPI'larda ham `Count("employee", distinct=True)` ishlatilgan (`services.py:105`).

## 5. API / backend / database solishtiruvi

**NOT TESTED.** Sabab: bir xil sana oralig'i uchun izolyatsiyalangan test ma'lumoti tayyorlanmagan va bu bosqichda baza mutatsiyasi taqiqlangan. Xavfsiz usul keyingi fazada: `Django shell`da faqat SELECT agregatlari vs API javobi (bir xil filial/davr).

## 6. Statuslar

| Vazifa | Status |
|---|---|
| Formulalarni aniqlash | **PASS** (asosiy KPI'lar) |
| Null/zero semantikasi | **PASS** |
| Timezone | **PARTIAL / UNCONFIRMED** |
| KPI-001 dedup | **RAD ETILDI** (`.distinct()` mavjud) |
| API↔DB numeric compare | **NOT TESTED** |
