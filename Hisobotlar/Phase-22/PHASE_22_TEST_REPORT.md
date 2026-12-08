# PHASE 22 — Test Report

Sana: 2026-12-08 · Holat: **PARTIAL** (mahalliy testlar to'liq yashil; real client/visual E2E INCONCLUSIVE)

## Backend

Buyruq: `POSTGRES_HOST=127.0.0.1 POSTGRES_PORT=5433 POSTGRES_PASSWORD=dev-only-change-me .venv/bin/python -m pytest`

**Natija: 349 passed** (oldin 302 edi; +9 department, +12 dayoff, +42 advance, +5 analytics).

| Test fayli | Testlar | Qamrov |
|---|---|---|
| `tests/api/test_departments_api.py` | 9 | RBAC, uniqueness, soft-delete, employee integration |
| `tests/api/test_dayoffs_api.py` | 12 | self-request, audit, mass-assignment, IDOR, overlap, shift conflict, attendance untouched, filters |
| `tests/api/test_advances_api.py` | 42 | workflow, amount/date validation, currency policy, cross-branch IDOR, employee history-only, mass-assignment, payroll link validation, idempotency, DB constraints, recalculation |
| `tests/api/test_phase22_analytics_api.py` | 5 | role gate, branch scope, department counts, dayoff days/types/trend, payroll-vs-cash totals, date range |
| Mavjud regression (auth, OWNER, MANAGER, EMPLOYEE, payroll, analytics, attendance, tasks…) | 281 | o'zgarishsiz yashil |

Muhim testlar:
- `test_payroll_recalculation_not_double_deducted` — mark-paid bilan bog'langan avans qayta hisoblashda **bir marta** hisoblanadi.
- `test_mark_paid_with_payroll_period_creates_single_deduction` — takroriy mark-paid 409, adjustment soni 1.
- `test_payroll_period_validation` — noto'g'ri filial, yopiq davr, sana oralig'i, valyuta, notanish/malformed UUID → 400/409.
- `test_employee_cannot_edit_own_advance` — xavfsizlik tuzatishining regression testi.
- `test_analytics_respect_date_range` — 30 kun default, 400 kun rad etildi (403).

## Frontend

Buyruq: `npm test` → **132 passed** (oldin 86; +9 department, +19 dayoff, +22 advance, +5 analytics, 1 yangilangan boundary test).

| Test fayli | Testlar | Qamrov |
|---|---|---|
| `src/test/departments.test.tsx` | 9 | CRUD, validation, filters, RBAC UI |
| `src/test/dayoffs.test.tsx` | 19 | scoped list, filters, create/edit, approve/reject/cancel, toasts, employee self page |
| `src/test/advances.test.tsx` | 22 | list/filters, validation, create/edit, review, payroll link (naqd/bog'langan), employee history |
| `src/test/phase22Analytics.test.tsx` | 5 | KPI, chart, empty/error, payroll deduction separation |
| `managerAdjustments.test.tsx` | 2 | bonus/penalty filtering + **real advances page** (eski placeholder o'rniga) |

## Quality gates

| Gate | Natija |
|---|---|
| `ruff check .` | All checks passed |
| `ruff format --check .` | 235 files already formatted |
| `npm run typecheck` | clean |
| `npm run lint` | clean |
| `npm run format:check` | clean |
| `npm run build` | ✓ built |
| `manage.py check` | 0 issues |
| `makemigrations --check --dry-run` | No changes detected |
| `manage.py spectacular --validate` | Errors: 0, Warnings: 190 (mavjud authenticator noise) |

## Mavjud testlarga o'zgartirishlar (hujjatlashtirilgan)

- `backend/tests/unit/test_attendance_services.py` — `timezone.now` monkeypatch bilan determinizm; **assertlar o'zgarishsiz**.
- `mini-app/src/test/features.test.tsx` — `getByText("Toshkent")` → `getAllByText(...)` (DataTable ikki view); semantika o'zgarishsiz.
- `mini-app/src/test/managerAdjustments.test.tsx` — `/manager/advances` endi haqiqiy `AdvancesPage`; **maqsadli spec o'zgarishi**, eski "not implemented" test o'chirildi.

Hech qanday test o'chirilmadi yoki zaiflashtirilmadi (yuqoridagi 3 holat bundan mustasno va sabablari ko'rsatildi).

## INCONCLUSIVE / BLOCKED

- To'g'ridan-to'g'ri rasm kiritish yo'q → visual regression baseline, axe-core, WCAG 2.2 AA, CWV (LCP/CLS/INP), screen-reader pass **INCONCLUSIVE**; "accessible" yoki "visual PASS" deb da'vo qilinmaydi.
- Real Telegram Mini App login/notification E2E — haqiqiy client yo'q.
- Celery worker `inspect ping` → `No module named 'packaging'`.

**Xulosa:** mahalliy avtomatlashtirilgan testlar 100% yashil; tashqi E2E/visual tasdiqlar yo'qligi sababli umumiy holat **PARTIAL**.
