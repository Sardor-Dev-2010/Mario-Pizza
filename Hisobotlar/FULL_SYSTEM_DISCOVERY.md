# FULL SYSTEM DISCOVERY

**Sana:** 2026-12-13
**Metod:** `backend/apps/*`, `mini-app/src/features/*`, `mini-app/src/app/router/index.tsx`, `navigation.ts` va API endpointlar bo'yicha kod inventarizatsiyasi. Bu bosqichda kod o'zgartirilmadi.

## 1. Umumiy ko'rsatkichlar

| Ko'rsatkich | Qiymat |
|---|---|
| Biznes app (backend) | 14: accounts, branches, scheduling, attendance, productivity, notifications, audit, compensation, tasks, analytics, recruitment, departments, advances, dayoffs |
| Qo'shimcha texnik servis | faceverification (biometrik) |
| Frontend feature papkalari | 21 |
| Frontend route entry | 91 |
| Backend URL path | 71 |
| Model/servis klasslari | 80+ (status enumlar bilan) |
| Frontend test fayli | 37 |
| Backend test fayli | 78 |
| Rollar | `OWNER`, `MANAGER`, `EMPLOYEE` |

## 2. Backend modullari

| App | Vazifasi | Asosiy modellar | API bo'limlari |
|---|---|---|---|
| accounts | Auth, rollar, xodim profili, takliflar | Role, User, EmployeeProfile, BranchMembership, BranchRole, EmployeeInvitation | telegram, password login/reset, dev-login, employees |
| branches | Filiallar va geofenslar | Branch, Geofence, AttendancePolicy | `<branch_id>/`, `<branch_id>/geofences/` |
| departments | Bo'limlar | Department | `<uuid:pk>/` |
| scheduling | Smena shablonlari va oylik jadval | ShiftTemplate, MonthlySchedule, Shift | create, templates, schedules, `<shift_id>/` |
| attendance | Davomat, GPS, tasdiqlash | AttendanceRecord, AttendanceEvent, AttendanceApproval, AttendanceVerification, BreakRecord | summary, online, records, check-in/out, reports |
| faceverification | Yuz roziligi va tekshiruvi | BiometricConsent, FaceEnrollment, FaceVerificationResult | consent, withdraw, enrollment, status, verify |
| productivity | Unumdorlik metrikasi va hisob | ProductivityMetric, Rule, Result, Snapshot | metrics, results, snapshots |
| compensation | Oylik, bonus, jarima, ledger | SalaryProfile, Adjustment, PayrollPeriod, PayrollRecord, CompensationLedgerEntry | policy, salaries, adjustments, ledger, payroll-periods, payroll-records, reports |
| advances | Avans | Advance | advances, advances/<pk> |
| dayoffs | Dam olish so'rovlari | DayOff | day-offs, day-offs/<pk> |
| tasks | Vazifalar va monitoring | Task, TaskAssignment, ChecklistItem, Comment | tasks, me/tasks, dashboard, reports, reassign, checklist, comments, history, action |
| notifications | Bildirishnomalar | Notification, NotificationPreference | unread-count, read-all, preferences, <id>/read |
| analytics | KPI agregatlari, eksport | (asosan read-only) | overview, workforce, attendance, productivity, tasks, compensation, branches/comparison, trends, departments, day-offs, advances, finance/xlsx, finance/send-telegram |
| recruitment | Nomzodlar | Candidate | recruitment/candidates |
| audit | Audit jurnali | AuditLog | audit |

## 3. Frontend modullari

`mini-app/src/features/`: advances, analytics (10 sahifa), attendance (3), auth, branches, compensation (6), dashboard (3), dayoffs (2), departments, employee, employees (2), faceverification, finance, manager (2), notifications, owner (3), productivity, reports, settings, shifts, tasks (4).

Panel tuzilishi: `mini-app/src/app/router/index.tsx` da uchta alohida route bloki (`ownerRoutes`, `managerRoutes`, `employeeRoutes`) va umumiy aliaslar (`/X/dashboard`, `/X/tasks`, ...). Har bir route `guarded(<Page />, [rollar])` bilan RBAC qo'llanadi.

## 4. Mini App va bot integratsiyasi

- `mini-app/src/services/telegram.ts` Telegram WebApp kontekstini oladi (`getTelegramContext().isTelegram`).
- Login sahifasi Telegram tashqarisida yopiq; faqat Vite DEV + `VITE_LOCAL_TEST_MODE=true` bo'lganda test login formasi ko'rinadi (`LoginPage.tsx:42-43,103-128`).
- Backend `accounts` ichida Telegram initData HMAC login endpointi va `dev-login` (lokal) mavjud.
- Bot alohida konteyner (`mario-pizza-worktime-telegram-bot-1`); frontend uni to'g'ridan-to'g'ri chaqirmaydi.

## 5. Auth, RBAC va scope

- **Authentication:** `rest_framework_simplejwt` (access/refresh, blacklist), Telegram HMAC, lokal dev-login.
- **Rollar:** `Role` va `User.role`; OWNER global, MANAGER filialga bog'langan, EMPLOYEE faqat o'z ma'lumoti.
- **Branch scope:** `BranchMembership`/`BranchRole` + `visible_*` selector funksiyalari (masalan `visible_salaries(user)`). Frontend filial tanlovi `stores/branch`.
- **Frontend guard:** `guarded(element, roles)` route darajasida; menyu `itemsForRole(role)` orqali.

## 6. Ma'lumot oqimlari (yuqori daraja)

```
Telegram/parol login → JWT → API (branch scope) → Postgres
                                   ↓
                      React Query cache → panel sahifalari
Celery: notifications, tasks, analytics → Redis broker → worker/beat
```

- Redis: Celery broker/backend va ehtimol cache.
- Celery beat: davriy vazifalar (`docker-compose.yml` da `celery-beat`).
- Eksport: analytics `finance/xlsx`, attendance/reports, tasks/reports.

## 7. Holat bahosi

Tizim monolit Django + SPA mini-app; modullar domen bo'yicha yaxshi ajratilgan.
Asosiy murakkablik: 10 nav guruhi / 30+ menyu elementi, bir xil komponentning bir nechta URL'da takrorlanishi
(masalan `AttendanceAnalyticsPage` ikki route'da) va analitika endpointlarining domen app'larga
tarqalib ketishi. Batafsil: `DUPLICATION_AND_COMPLEXITY_AUDIT.md`.
