# PHASE 22 — Implementation Report

Sana: 2026-12-08 · Holat: **PARTIAL** (kod va deploy tugallandi; tashqi E2E/backup/Celery/visual tasdiqlar BLOCKED/INCONCLUSIVE)

## 1. Nima qilindi

PHASE 21 (Analytics) to'liq tugallangan va `main` ga push qilingan (`3b67bdb9...`); uning artifactlari o'zgarishsiz qoldi. PHASE 22 doirasida uchta yangi biznes moduli — **Department**, **DayOff**, **Advance** — backend va frontend darajasida to'liq amalga oshirildi, mavjud OWNER/MANAGER/EMPLOYEE arxitekturasi, RBAC, audit va analitikaga ulandi. To'rtinchi rol qo'shilmadi, yangi admin panel yaratilmadi, Django superuser faqat texnik qoladi.

Ish tartibi: audit → `ARCHITECTURE_PLAN.md` → Department backend/frontend → DayOff backend/frontend → Advance backend/frontend → Analytics → security audit → regression → deploy → hisobotlar.

## 2. Yangi/o'zgartirilgan fayllar

**Backend (yangi):**
- `backend/apps/departments/` — model, serializer, API, URL, migration, tests.
- `backend/apps/dayoffs/` — model, serializer, API, URL, `0001_initial`, tests.
- `backend/apps/advances/` — model, serializer, API, URL, `0001_initial`, tests.
- `backend/apps/accounts/migrations/0011_employeeprofile_department.py` — nullable FK.
- `backend/apps/analytics/phase22_{services,serializers,views}.py` — 3 yangi analitika endpointi.
- `backend/tests/api/test_{departments,dayoffs,advances}_api.py`, `test_phase22_analytics_api.py`.

**Backend (o'zgartirilgan):** `config/settings/base.py` (3 app registratsiyasi), `config/api_urls.py`, `apps/accounts/{models,selectors,serializers,employee_serializers,services/employee}.py`, `apps/analytics/urls.py`, `apps/dayoffs/api_views.py` (OpenAPI annotatsiyalari).

**Frontend (yangi):**
- `features/departments/` (page + service), `features/dayoffs/` (page, self page, badge/label), `features/advances/` (page, self page, badge/label).
- `features/analytics/pages/{Departments,DayOffs,Advances}AnalyticsPage.tsx`, `components/AnalyticsLink.tsx`.
- `services/api/{departments,dayoffs,advances}.ts`, `test/{departments,dayoffs,advances,phase22Analytics}.test.tsx`.

**Frontend (o'zgartirilgan):** `app/router/{index,lazy}.tsx`, `app/navigation.ts`, `app/navigation/{owner,manager}.ts`, `types/api.ts`, `services/api/{endpoints,client}.ts`, `features/dashboard/pages/EmployeeDashboard.tsx`, `features/analytics/{api,types,hooks}`, `test/{features,managerAdjustments}.test.tsx`.

`mini-app/DESIGN.md` **o'zgarishsiz**: SHA256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`; `git diff -- mini-app/DESIGN.md` bo'sh.

## 3. Endpointlar

| Modul | Endpointlar |
|---|---|
| Department | `GET/POST /api/v1/departments/`, `GET/PATCH/DELETE /api/v1/departments/{id}/` |
| DayOff | `GET/POST /api/v1/day-offs/`, `GET/PATCH /api/v1/day-offs/{id}/`, `POST .../approve|reject|cancel/` |
| Advance | `GET/POST /api/v1/advances/`, `GET/PATCH /api/v1/advances/{id}/`, `POST .../approve|reject|cancel|mark-paid/` |
| Analytics | `GET /api/v1/analytics/departments/`, `/day-offs/`, `/advances/` |

Barcha ro'yxatlar: server-side scope + search + filter + pagination + ordering whitelist.

## 4. Model/migratsiya

- `Department`: active name unique per branch + active global name; `is_active` orqali soft-delete; hard delete API yo'q.
- `EmployeeProfile.department`: `null=True`, `SET_NULL`, **backfill yo'q** — mavjud xodimlarga bo'lim avtomatik tayinlanmadi.
- `DayOff`: employee, branch, start/end, type (REGULAR/PAID_LEAVE/UNPAID_LEAVE/SICK_LEAVE — tasdiqlanmagan turlar **taklif**, yakuniy siyosat emas), status, reason, created_by/reviewed_by/reviewed_at.
- `Advance`: amount > 0, currency, advance_date, status, created_by/approved_by/approved_at, payroll_period, **unique** `payroll_adjustment`, paid_at.
- Migratsiyalar qo'shimcha (additive), destruktiv operatsiya yo'q: `departments.0001`, `accounts.0011`, `dayoffs.0001`, `advances.0001`.

## 5. Biznes qoidalar va xavfsizlik

- Backend — yagona avtoritet; frontend guardlar faqat UX.
- OWNER: global; MANAGER: faqat `get_manager_branch_ids`; EMPLOYEE: Department 403, DayOff faqat o'zi, Advance faqat o'z tarixi.
- DayOff: o'z so'rovini yaratadi; overlap PENDING/APPROVED ga qarshi; tasdiqlash SCHEDULED smena bilan to'qnashsa bloklanadi; hech qanday attendance/schedule yozuvi o'zgartirilmaydi; kunlar default Sat/Sun emas.
- Advance: tasdiqlanmagan avans payrollga kirmaydi; `mark-paid` + bog'langan ochiq davr → **bitta** `CompensationAdjustment` (DEDUCTION, APPROVED) `transaction.atomic` ichida, unique FK bilan idempotent; naqd to'lov payrollga kirmaydi; payroll formulalari o'zgarishsiz; qayta hisoblashda ikki barobar chegirma yo'q (test bilan tasdiqlangan).
- Har bir kritik status o'zgarishi `record_audit_event` bilan yoziladi.
- `SELECT FOR UPDATE` faqat "yalang'och" satrda (nullable outer join bilan `FOR UPDATE` ishlamaydi).

## 6. Frontend sahifalar

- `/owner/departments`, `/manager/departments` — to'liq CRUD/soft-delete, filter, search, pagination, confirm, toast.
- `/owner/day-offs`, `/manager/day-offs` — review va yaratish; `/employee/day-offs` — o'zi uchun so'rov + kuzatish.
- `/owner/advances`, `/manager/advances` (eski placeholder **almashtirildi**), `/employee/advances` — faqat o'z tarixi.
- Har bir sahifa: loading/error/empty, search, filter, pagination, validation, confirmation dialog, toast, responsive.
- Xodim paneliga "Mening bo'limim" (`EmployeeDashboard`) va "Dam olishlarim"/"Avanslarim" nav elementlari qo'shildi. Mobil tablar `slice(0,5)` bo'lgani uchun yangi elementlar 5-indeksdan keyin joylashtirildi.
- Har bir modul sahifasida "Analitika" havolasi va 3 yangi analitika sahifasi mavjud.

## 7. Test natijalari (haqiqiy buyruqlardan)

| Gate | Natija |
|---|---|
| Backend `pytest` | **349 passed** |
| Backend `ruff check .` | All checks passed |
| Backend `ruff format --check .` | 235 files already formatted |
| `manage.py check` | 0 issues |
| `makemigrations --check --dry-run` | No changes detected |
| `migrate --plan` | No planned migration operations (mahalliy bazaga qo'llanildi) |
| `manage.py spectacular --validate` | **Errors: 0**, Warnings: 190 (loyiha bo'ylab mavjud authenticator noise) |
| Frontend `npm test` | **132 passed** |
| `npm run typecheck` | clean |
| `npm run lint` | clean |
| `npm run format:check` | clean |
| `npm run build` | ✓ built |

Testlar o'chirilmadi yoki zaiflashtirilmadi. Uchta mavjud test fayliga kichik, hujjatlashtirilgan o'zgartirish kiritildi:
- `test_attendance_services.py::test_get_session_calculations` — `timezone.now` monkeypatch bilan determinizm; assertlar o'zgarishsiz.
- `features.test.tsx` — `getByText` → `getAllByText("Toshkent")` (DataTable desktop+mobile takrori).
- `managerAdjustments.test.tsx` — `/manager/advances` endi haqiqiy AdvancesPage ekanligi (**maqsadli spec o'zgarishi**).

## 8. Topilgan muammolar va qilingan tuzatishlar

1. `select_for_update` + nullable department outer join → `NotSupportedError`; yalang'och satrni qulflash orqali tuzatildi.
2. `AdvanceWriteSerializer.min_value=0.01` float ogohlantirish → `Decimal("0.01")`.
3. Spectacular action viewlarda "unable to guess serializer" → per-subclass `@extend_schema(request=None|serializer)`; DayOff va Advance uchun ham xatolik 0.
4. Security audit: EMPLOYEE o'z avansini PATCH qila olardi → 403 bilan bloklandi + regression test.
5. Stale-cache `_employee_profile()` muammosi (avvalgi bosqich) tuzatildi.

## 9. Tugallanmagan / BLOCKED ishlar

- Real Telegram Desktop/Android/iOS Mini App login va notification E2E — haqiqiy client yo'q; `telegram-bot` Railway servisi mavjud emas; webhook `url_set=false`; `send_message` tasdiqlanmagan.
- Railway `celery-worker` online, lekin `python -m celery -A config.celery_app inspect ping` → `No module named 'packaging'`; real task consumption BLOCKED.
- Production DB backup/restore/retention hech qachon tekshirilmagan — **bajarildi deb da'vo qilinmaydi**.
- To'g'ridan-to'g'ri rasm kiritish qo'llab-quvvatlanmagani uchun visual baseline / axe / CWV / screen-reader audit **INCONCLUSIVE**.
- DayOff/Advance uchun yangi NotificationType yo'q — bildirishnomalar integratsiyasi keyingi bosqichga qoldirildi.

## 10. Production

- Backend manbasi `railway up` orqali deploy qilindi; 4 ta yangi migratsiya production'da muvaffaqiyatli qo'llanildi.
- Frontend `vercel deploy --prod --yes --scope team_Rn9...` → deployment `mario-pizza-worktime-7153te5op` **Ready**, alias `https://mario-pizza-worktime.vercel.app` yangilandi (HTTP 200).
- Production read-only tekshiruv: barcha 6 yangi endpoint OWNER/MANAGER uchun 200, EMPLOYEE uchun Department/Analytics 403; avtorizatsiyasiz 401. Production ma'lumotlari o'zgartirilmadi (barcha ro'yxatlar `count=0`).

## 11. Yakuniy qaror

20 qabul qilish mezonining **16 tasi PASS**, 4 tasi tashqi sabablar bilan BLOCKED/INCONCLUSIVE. Shuning uchun **PHASE 22 COMPLETE** deb e'lon qilinmaydi — **PARTIAL**. Kod, testlar, migratsiyalar va deploy to'liq; qolgan 4 tasdiqlash tashqi muhitga bog'liq.
