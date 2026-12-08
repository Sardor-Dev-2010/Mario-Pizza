# PHASE 22 — API Report

Sana: 2026-12-08 · Holat: **PARTIAL** (API to'liq; external notification/Celery E2E BLOCKED)

## Yangi endpointlar

### Department
- `GET /api/v1/departments/` — `search`, `branch_id`, `is_active`, `ordering`, pagination.
- `POST /api/v1/departments/` — OWNER global, MANAGER faqat o'z filialida (global bo'lim yaratishga ruxsat yo'q).
- `GET /api/v1/departments/{id}/`, `PATCH ...`, `DELETE ...` (DELETE = soft-delete: `is_active=false`).
- Employee integratsiyasi: `PATCH /api/v1/employees/{id}/update/` da `department_id` (UUID yoki `null`); `MeView` va employee directory javobida `department_id`, `department_name`, `branch_id`, `branch_name`.

### DayOff
- `GET/POST /api/v1/day-offs/`, `GET/PATCH /api/v1/day-offs/{id}/`, `POST .../{id}/approve|reject|cancel/`.
- Filterlar: `employee_id`, `branch_id`, `department_id`, `status`, `day_off_type`, `date_from`, `date_to`, `search`, `ordering`, pagination. `date_from/date_to` — overlap semantikasi.
- EMPLOYEE o'z so'rovini yaratadi/cancel qiladi; MANAGER o'z filialida review; OWNER hamma.
- overlap (PENDING/APPROVED), end ≥ start, self-review taqiq, PATCH faqat PENDING, SCHEDULED smena bilan to'qnashganda approve 409.

### Advance
- `GET/POST /api/v1/advances/`, `GET/PATCH /api/v1/advances/{id}/`, `POST .../{id}/approve|reject|cancel|mark-paid/`.
- Filterlar: `employee_id`, `branch_id`, `department_id`, `status`, `payroll_period`, `date_from`, `date_to`, `search`, `ordering`, pagination.
- `amount > 0` (serializer + DB check), `currency` filial compensation policy'sidan (default taxmin yo'q), EMPLOYEE create yo'q va **PATCH/CANCEL uchun ham yozish huquqi yo'q** (history-only; xavfsizlik auditining natijasi).
- `mark-paid` optional `payroll_period_id`: filial, ochiq davr, sana oralig'i va valyuta tekshiruvlari; bog'langanda bitta DEDUCTION adjustment + unique FK; bog'lanmaganida naqd (payrollga kirmaydi).

### Analytics (3 ta yangi, duplicate yo'q)
- `GET /api/v1/analytics/departments/`
- `GET /api/v1/analytics/day-offs/`
- `GET /api/v1/analytics/advances/`
- Umumiy `date_from`, `date_to`, `branch_id`; `scoped_branch_ids` qayta ishlatildi; **EMPLOYEE → 403**.

## Javob shakli

Barcha ro'yxatlar `common.api.paginated_response` orqali `count/next/previous/results`; xatolar `common.api.domain_exception_handler`: ValidationError 400, PermissionDenied 403, ConflictError/ConfigurationRequired 409. Yangi serialization aniq (`AdvanceWriteSerializer`, `AdvanceMarkPaidSerializer`, `AdvanceSerializer`, `DayOffWriteSerializer`, Phase22 analytics serializers).

## OpenAPI

`manage.py spectacular --validate --file ...` → **Errors: 0 (0 unique)**, Warnings: 190 (166 unique) — barcha ogohlantirishlar `PasswordSetupAwareJWTAuthentication` uchun drf-spectacular authenticator extension yo'qligi va oldingi serializrlardagi type hintlar; yangi modullar xatosi yo'q. Schema'da barcha yangi yo'llar mavjud: `/api/v1/departments/`, `/api/v1/day-offs/`, `/api/v1/advances/`, `/api/v1/analytics/{departments,day-offs,advances}/`. Production `/api/schema/` ham ularni qaytaradi (curl bilan tasdiqlangan).

## Production API tekshiruvi (read-only)

| Rol | 6 yangi endpoint |
|---|---|
| OWNER | barchasi **200** (ro'yxatlar `count=0`) |
| MANAGER | barchasi **200** (o'z filiali doirasida) |
| EMPLOYEE | Department **403**, DayOff/Advance **200** (faqat o'zi), Analytics **403** |
| Anonymous | barchasi **401** |

Parollar/tokenlar chop etilmadi; hech qanday yozish operatsiyasi production'da bajarilmadi (faqat migratsiya).

## Mavjud API'larga ta'sir

- Phone+Password login, Phase 18 Telegram HMAC, Phase 20 invitations, JWT refresh/logout, Decimal payroll formulalari o'zgarishsiz.
- `AdjustmentsPage`/`compensationApi` endpointlari o'zgarishsiz; faqat `/manager/advances` placeholder yo'naltirildi.
- Migratsiyalar: `departments.0001`, `accounts.0011`, `dayoffs.0001`, `advances.0001` — production'da muvaffaqiyatli qo'llanildi.

## Qolgan

- Bildirishnoma yuborish integratsiyasi yo'q (`NotificationType` da DAY_OFF/ADVANCE yo'q) — keyingi bosqich.
- Telegram real client E2E va Celery task consumption tashqi sabablar bilan BLOCKED.
