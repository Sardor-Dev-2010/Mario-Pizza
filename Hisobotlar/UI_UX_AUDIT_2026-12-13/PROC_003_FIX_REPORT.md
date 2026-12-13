# PROC-003 FIX REPORT - Payroll Approved Period Re-calculation Integrity

**Sana:** 2026-12-13
**Boshlang'ich commit:** `a8267d9` (topshiriqda `b7dd93e`; undan keyin faqat hisobot papkasi ko'chirilgan)
**Fix commit:** `0163cdc`

## 1. Root cause

`backend/apps/compensation/services/payroll.py::calculate_period` da:

```python
if locked.status in (APPROVED, PENDING_APPROVAL) and not force:
    raise ConflictError(...)
```

`force=true` bo'lganda bu himoya chetlab o'tilardi. Funksiya oxirida
`locked.status = PayrollStatus.CALCULATED` yozilardi (`payroll.py:260`), lekin
`approved_by` / `approved_at` tozalanmasdi. Natijada:

- tasdiqlangan moliyaviy raqamlar qayta yozilishi,
- davr `APPROVED` → `CALCULATED` ga tushishi,
- tasdiqlash metama'lumoti eski holicha qolishi mumkin edi.

`PayrollPeriodActionView` (`views.py:492`) `force` ni request body'dan o'qib uzatadi, ya'ni
API orqali bu yo'l ochiq edi.

## 2. Files changed

| Fayl | O'zgarish |
|---|---|
| `backend/apps/compensation/services/payroll.py` | 9 satr: guard kengaytirildi |
| `backend/tests/unit/test_compensation.py` | 90 satr: 5 parametrlangan test (10 holat) |

Boshqa fayl, migration, frontend, API contract o'zgarmadi.

## 3. Exact behavioural change

Oldin:
- `PENDING_APPROVAL` yoki `APPROVED` + `force=false` → `409 Conflict`.
- `PENDING_APPROVAL` yoki `APPROVED` + `force=true` → qayta hisoblash, holat `CALCULATED`.

Endi:
- `PENDING_APPROVAL` yoki `APPROVED` → `force` qiymatidan qat'i nazar `409 Conflict`.

Xato turi o'zgarmadi (`ConflictError` → HTTP 409, `common/api.py:23-24`).
Xabar yangilandi: "Submitted or approved payroll cannot be recalculated. Complete or explicitly reopen the approval lifecycle first."

## 4. Before/after status matrix

| Joriy status | force=false (oldin) | force=true (oldin) | force=false (keyin) | force=true (keyin) |
|---|---|---|---|---|
| DRAFT | ruxsat (record bo'lsa 409) | ruxsat | **o'zgarmagan** | **o'zgarmagan** |
| CALCULATED | idempotent qaytish | qayta hisoblash | **o'zgarmagan** | **o'zgarmagan** |
| PENDING_APPROVAL | 409 | **CALCULATED ga o'tardi** | 409 | **409** |
| APPROVED | 409 | **CALCULATED ga o'tardi, approved_* qolardi** | 409 | **409** |
| CLOSED | 409 | 409 | 409 | 409 |

## 5. Regression tests added

`backend/tests/unit/test_compensation.py` oxirida 5 parametrlangan test (har biri `force` False/True):

| Test | Holatlar | Tasdiqlar |
|---|---|---|
| `test_draft_period_calculation_allowed` | DRAFT ± force | natija `CALCULATED` |
| `test_calculated_period_recalculation_allowed` | CALCULATED ± force | natija `CALCULATED` |
| `test_pending_approval_period_cannot_be_recalculated` | PENDING ± force | `ConflictError`; status `PENDING_APPROVAL` |
| `test_approved_period_cannot_be_recalculated` | APPROVED ± force | `ConflictError`; status `APPROVED`; `approved_by_id`, `approved_at` o'zgarmagan; `PayrollRecord` (id, net, status) o'zgarmagan; `AuditLog` soni o'zgarmagan |
| `test_closed_period_cannot_be_recalculated` | CLOSED ± force | `ConflictError`; status `CLOSED` |

Testlar izolatsiyalangan `pytest.mark.django_db` bazasida; umumiy dev/prod bazaga tegilmadi.

## 6. Test commands and actual results

```bash
# focused
python -m pytest tests/unit/test_compensation.py -q        # 31 collected, hammasi o'tdi
# full
python -m pytest -q --tb=no                                  # exit code 0
python -m pytest --collect-only -q                           # 454 test
# static
ruff check apps/compensation/services/payroll.py tests/unit/test_compensation.py   # All checks passed
ruff format --check ...                                     # 2 files already formatted
```

| Ko'rsatkich | Qiymat |
|---|---|
| Baseline | 444 PASS |
| Yangi testlar | 10 |
| **Jami** | **454 PASS** (exit 0) |
| Skipped / blocked / failed | 0 / 0 / 0 |

Full suite haqiqatan ishga tushirildi va exit code 0 qaytardi.

## 7. Security and financial integrity assessment

- Tasdiqlangan moliyaviy ma'lumotni `force` bilan qayta yozish yo'li yopildi.
- Separation of duties zaiflashmadi; `approved_by`/`approved_at` hech qachon avtomatik tozalanmaydi.
- `CLOSED` immutable qoidasi saqlangan.
- Qolgan bog'liq muammolar bu task doirasidan tashqarida: PROC-001 (self-approval siyosati) va PROC-002 (withdraw).

## 8. Migration status

**Migration kerak emas.** Schema, model va DB o'zgarmadi.

## 9. Remaining limitations

- `PENDING_APPROVAL` dan rasmiy `withdraw` hali yo'q (PROC-002) - foydalanuvchi xato yuborgan davrni qaytarish uchun avval APPROVED → CLOSED → reopen yo'lini bosishi kerak (yoki hech narsa qilolmaydi).
- Yakka OWNER hali ham o'zi yaratgan davrni tasdiqlay olmaydi (PROC-001).
- Frontend o'zgarmadi; UI hech qachon `force` yubormagan edi, shuning uchun foydalanuvchi interfeysi o'zgarmaydi.
- `force` DRAFT/CALCULATED uchun ataylab saqlangan.

## 10. Commit hash

`0163cdc` - `fix(payroll): prevent force recalculation of submitted or approved periods`
