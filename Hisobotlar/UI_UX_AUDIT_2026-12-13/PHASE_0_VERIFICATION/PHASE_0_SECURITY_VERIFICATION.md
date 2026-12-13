# PHASE 0 - SECURITY VERIFICATION

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · Faqat bitta xavfsiz GET sinovi bajarildi.

## 1. UI-EMPLOYEE-001 - EMPLOYEE `tasks/dashboard`

**Tekshirilgan manbalar:**
- `mini-app/src/app/router/index.tsx:191` - `{ path: "tasks/dashboard", element: guarded(<TaskDashboardPage />, ["EMPLOYEE"]) }`.
- `backend/apps/tasks/urls.py` - `tasks/dashboard/` → `TaskDashboardView`.
- `backend/apps/tasks/views.py:372-376` - `permission_classes=[IsAuthenticated]`, `return Response(dashboard(request.user))`.
- `backend/apps/tasks/services/reports.py:21-44` - `dashboard()` `_scoped(user)` queryset bo'yicha `Count` agregatlari.

**Xavfsiz GET sinovi (lokal test muhiti, EMPLOYEE tokeni):**
```
GET /api/v1/tasks/dashboard/ -> HTTP 200
{"total":1,"open":0,"in_progress":0,"submitted":0,"completed":1,"overdue":0}
GET /api/v1/tasks/?page_size=2 -> HTTP 200, count=1
```

**Natija:** 200, lekin javob faqat agregat sonlar va `total=1` xodimning o'z vazifalari ro'yxati (`count=1`) bilan mos. Boshqa xodimlarning ismi, telefoni yoki shaxsiy ma'lumoti qaytmadi.

**Tasnif:** **Xavfsizlik buzilishi ISBOTLANMADI.** Bu P3 darajali UI ortiqcha route (nav'da ko'rinmaydi, lekin ochiladi). Agar xodim sahifani ochsa, faqat o'z statistikasini ko'radi.
**Tavsiya:** route'ni nav bilan moslashtirish yoki `/employee/tasks/my` ga redirect qilish (fix fazasida).

## 2. Payroll action endpoint scope

- `PayrollPeriodActionView._period` (`views.py:475-481`) `PayrollPeriod.objects.filter(pk=period_id)` - filialsiz.
- Har amal servis ichida `assert_compensation_access(actor, period.branch, level=...)` chaqiradi (`payroll.py:290` va amal funksiyalari).
- **Xulosa:** boshqa filial davriga IDOR urinishi `PermissionDeniedError` (403) bilan tugaydi. Scope backendda ta'minlangan. **PASS.**
- Eslatma: `_period` o'zi scope qilmasa ham, servis qiladi; himoya bir qatlam.

## 3. PROC-003 - tasdiqlangan davrni `force` bilan qayta hisoblash

- **Dalil:** `payroll.py:109-117` - `CLOSED` bloklanadi, lekin `APPROVED/PENDING_APPROVAL` faqat `not force` bo'lsa bloklanadi. `260`-qatorda holat `CALCULATED` ga yoziladi; `approved_by/approved_at` tozalanmaydi.
- **Kim:** `manage` darajasi - MANAGER o'z filialida, OWNER global.
- **Ta'sir:** tasdiqlangan moliyaviy ko'rsatkichlar audit izisiz qayta yozilishi va keyin yana approve qilinishi mumkin.
- **Daraja:** **P2** (ma'lumot yaxlitligi; to'g'ridan-to'g'ri shaxsiy ma'lumot oqimi emas).
- **Status:** **FAIL (tasdiqlangan root cause)**.
- **Minimal fix:** `force` faqat `DRAFT/CALCULATED` uchun; boshqa holatlarda `409` yoki rasmiy `reopen`.

## 4. RBAC va scope

| Tekshiruv | Natija | Dalil |
|---|---|---|
| OWNER global | PASS | `selectors.py:25-26` |
| MANAGER faqat biriktirilgan filial | PASS | `selectors.py:29-32` |
| EMPLOYEE self (salary) | PASS | `selectors.py:42-44` |
| Frontend guard + backend authority | PASS | `guarded()` + servis qatlami |
| Yangi rol yoki panel | Yo'q | - |
| Auth/JWT/HMAC o'zgartirilmagan | PASS | `git diff` yo'q |

## 5. Token saqlash (ma'lumot uchun, bug emas)

`services/api/session.ts:4-70`: access token xotirada + `sessionStorage`; refresh token `sessionStorage` va `localStorage` (cross-tab). `localStorage` XSS ta'sirida uzoq muddat saqlanadi - bu ma'lum tradeoff. Auth cheklovi tufayli bu bosqichda o'zgartirilmaydi.

## 6. Statuslar

| Vazifa | Status |
|---|---|
| UI-EMPLOYEE-001 | **PASS (xavfsizlik)** - P3 UI ortiqchaligi |
| Payroll scope/IDOR | **PASS** |
| PROC-003 | **FAIL** - P2 |
| RBAC/scope | **PASS** |
| Token storage | **PARTIAL** (tradeoff hujjatlashtirildi) |
