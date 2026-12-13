# PHASE 0 - PAYROLL VERIFICATION

**Sana:** 2026-12-13 · **Commit:** `70047a9` · **Rejim:** READ-ONLY (hech qanday endpoint chaqirilmadi)
**Manbalar:** `backend/apps/compensation/services/payroll.py`, `services/calculator.py`, `selectors.py`, `views.py`, `models.py`, `apps/attendance/services.py`.

## 1. PROC-001 - javoblar

| Savol | Javob | Dalil |
|---|---|---|
| 1. Bitta OWNER jarayonni to'liq yakunlay oladimi? | **YO'Q** - yaratish/hisoblash/yuborish mumkin, tasdiqlash mumkin emas, `close` esa tasdiqlangan holatni talab qiladi | `payroll.py:328-330` |
| 2. MANAGER tasdiqlay oladimi? | **HA**, o'z filialida, agar davrni o'zi yaratmagan bo'lsa | `selectors.py:29-32` (`approve` ruxsat), `payroll.py:329` |
| 3. Kim nima qiladi? | Yaratish/hisoblash/yuborish: OWNER yoki MANAGER (`manage`); tasdiqlash: OWNER yoki MANAGER, yaratuvchidan boshqa; yopish/qayta ochish: faqat OWNER (`admin`) | `payroll.py:44,105,315,328,352,365`; `selectors.py:21-35` |
| 4. Separation of duties asosidami? | **HA** - xabar matni "You cannot approve payroll you created" va `approved_by` alohida saqlanadi | `payroll.py:329-330`, `_transition` 297-298 |
| 5. Variantlar | A/B/C pastda | - |

### Muhim nuance
Bitta OWNER + bitta MANAGER bo'lsa jarayon ishlaydi (manager tasdiqlaydi).
Muammo faqat **yakka administratorli** tashkilotda. Demo tizimda manager mavjud, lekin u davr yaratmagan bo'lsa tasdiqlay oladi.

## 2. Variantlar A / B / C

| Variant | Texnik | Biznes | Risk |
|---|---|---|---|
| **A. Ikkinchi administrator shart** | Eng kam kod: UI kim tasdiqlashini aytadi; mavjud qoida saqlanadi | To'g'ri nazorat, lekin kichik tashkilotda bloklanish | Past texnik, o'rta operatsion |
| **B. OWNER self-approval + audit** | `approve_period` da OWNER uchun istisno; `record_audit_event` majburiy | Tez, lekin separation of duties zaiflashadi | Yuqori moliyaviy |
| **C. Boshqa rolga approval** | Mavjud: MANAGER `approve` qila oladi; UI uni ko'rsatishi kerak | Balans: nazorat + amaliylik | Past-o'rta |

**Tavsiya (qaror emas):** C + A kombinatsiyasi - avval UI "ikkinchi tasdiqlovchi kerak, manager tasdiqlay oladi" desin; agar tashkilotda boshqa tasdiqlovchi yo'q bo'lsa, B faqat OWNER uchun audit bilan. Yakuniy qaror biznes egasiniki.

## 3. PROC-002 - holat o'tishlari

| From | Action | To | Ruxsat | Holat |
|---|---|---|---|---|
| DRAFT | calculate | CALCULATED | manage | Mavjud |
| CALCULATED | calculate | CALCULATED (idempotent) | manage | Mavjud |
| CALCULATED | submit | PENDING_APPROVAL | manage | Mavjud |
| PENDING_APPROVAL | approve | APPROVED | approve (creator emas) | Mavjud |
| APPROVED | close | CLOSED | admin (OWNER) | Mavjud |
| CLOSED | reopen | DRAFT | admin (OWNER) | Mavjud |
| PENDING_APPROVAL | calculate `force=true` | CALCULATED | manage | **Mavjud (xavfli)** |
| APPROVED | calculate `force=true` | CALCULATED | manage | **Mavjud (xavfli - PROC-003)** |
| PENDING_APPROVAL | withdraw | CALCULATED | **yo'q** | **Tavsiya** |
| APPROVED | withdraw | - | **yo'q (bo'lmasligi kerak)** | - |

### Withdraw tahlili
- **Xavfsizmi?** Ha, agar faqat `PENDING_APPROVAL` dan `CALCULATED` ga, moliyaviy yozuvlar o'zgarmasa va audit yozilsa.
- **Kim?** `manage` darajasi (creator, OWNER yoki boshqa MANAGER) yoki faqat creator+OWNER. Davrni yuborganni qaytarish adolatli; boshqa manager ham qaytara olishi uchun qoida ochiq belgilanishi kerak.
- **Qaysi statusga?** `CALCULATED` (recordlar saqlanadi); DRAFT ga tushirish recordlarni qayta hisoblashni talab qiladi.
- **Qayta submit?** Ha - `submit` `CALCULATED` ni kutadi.
- **Audit:** `compensation.period.withdrawn`, payload `{from: "PENDING_APPROVAL", to: "CALCULATED", reason}`.

## 4. Payroll business rules (kod dalili bilan)

| Savol | Javob | Dalil |
|---|---|---|
| Proration davomatga bog'liqmi? | **HA** - `_worked_for` faqat `CLOSED` davomat yozuvlarini oladi; `attendance_days` ham shu yozuvlardan | `payroll.py:73-86, 149-166`; `calculator.py:60-90` |
| Tasdiqlanmagan attendance kiradimi? | **YO'Q** - faqat `AttendanceRecordStatus.CLOSED`; ishlagan daqiqa `get_approved_check_in/out` dan | `payroll.py:79`; `attendance/services.py:366-378` |
| Break time? | Faqat **to'lanmaydigan** (`is_paid=False`) tanaffus ishlagan vaqtga nisbatan ayiriladi; to'lanadigan tanaffus ayirilmaydi | `attendance/services.py:366-378` |
| Bonus/penalty qachon? | Hisoblash bosqichida, `APPROVED` va davr ichidagi `effective_date`li adjustmentlardan; bonus grossga qo'shiladi, barcha chegirmalar netdan ayiriladi | `payroll.py:151-170` |
| Advance bog'lanishi? | Faqat `CompensationAdjustment` orqali, `reason_code="ADVANCE"` bo'lsa; **`advances.Advance` modeli to'g'ridan-to'g'ri payrollga bog'lanmagan** | `payroll.py:194-216` |
| Gross / net? | `gross = salary_amount + overtime_pay + bonus_total`; `net = gross - deduction_total`; `net < 0` → `ConflictError` | `calculator.py:100-106` |

### Qo'shimcha cheklovlar
- Valyuta mos bo'lishi shart (`salary`, `policy`, `period`).
- Overtime faqat `HOURLY` uchun; monthly overtime formulasi sozlanmagan → `ConfigurationRequiredError`.
- `CompensationPolicy` to'liq bo'lmasa hisoblash rad etiladi (taxminiy fallback yo'q - yaxshi amaliyot).

## 5. Statuslar

| Vazifa | Status |
|---|---|
| PROC-001 tahlili | **PASS** (savollarga kod dalili bilan javob) |
| PROC-001 yechimi | **OPEN** - biznes egasi qarori kerak |
| PROC-002 tahlili | **PASS** |
| PROC-002 yechimi | **OPEN** - `withdraw` tavsiya etiladi |
| PROC-003 (yangi) | **CONFIRMED - FAIL** (xavfsizlik/moliya yaxlitligi) |
| Payroll business rules | **PASS** (barcha asosiy savollar kodda aniqlandi) |
| Advance ↔ payroll | **FAIL/PARTIAL** - Advance modeli bevosita bog'lanmagan |
