# DEEP UI/UX AUDIT

**Sana:** 2026-12-13 · **Commit:** `dd919c7` · **Rejim:** READ-ONLY (kod o'zgartirilmadi)
**Metod:** kod statik tahlili + Chrome DevTools MCP orqali real brauzer (lokal test stack, 3 rol) + Lighthouse.
**Belgi:** PASS / FAIL / PARTIAL / BLOCKED / NOT TESTED.

## 1. Loyiha holati

| Element | Dalil |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind + React Router + TanStack Query + Zustand + RHF/Zod + Recharts |
| Backend | Django + DRF + PostgreSQL + Redis + Celery |
| Route entry | 91 (`mini-app/src/app/router/index.tsx`) |
| Panellar | OWNER, MANAGER, EMPLOYEE (uchta, yangi rol yo'q) |
| Shared UI | 7 primitiv + DataTable + feedback (728 satr) |
| Testlar | frontend 184, backend 444 |
| Viewport tekshiruvi | 3 rol × 7 o'lchov (320-1920) bu sessiyada; OWNER uchun 16 viewport oldingi hisobotda |

## 2. Route inventari (panel bo'yicha)

### OWNER (`/owner/*`) - 44 route entry
| Guruh | Route'lar | Holat |
|---|---|---|
| Dashboard/approvals/audit | `` ``, `approvals`, `audit-logs` | PASS (ochildi) |
| Xodimlar | `employees`, `employees/:employeeId`, `managers`, `branches`, `departments`, `recruitment` | PASS; `employees/:employeeId`, `managers` NOT TESTED |
| Davomat | `attendance`(= analytics), `shifts`, `schedules`, `face`, `online` | PASS; `schedules` NOT TESTED |
| Analitika | `analytics`, `analytics/{departments,day-offs,advances,workforce,attendance,productivity,tasks,compensation,branches}` | PASS (barcha nav sahifalari) |
| Oylik | `compensation`, `payroll`, `compensation/{salaries,adjustments,payroll,payroll/:periodId}` | PASS; `compensation/adjustments` NOT TESTED |
| Moliya | `finance`, `advances`, `day-offs` | PASS |
| Boshqa | `productivity`, `reports`, `notifications`, `settings`, `tasks`, `tasks/dashboard`, `tasks/:taskId` | PASS; `tasks/:taskId` NOT TESTED |

### MANAGER (`/manager/*`) - 34 route entry
Dashboard, approvals, attendance, online, shifts, schedules, employees(+detail), branches, departments, day-offs, productivity, finance, compensation, compensation/salaries, payroll, bonuses, penalties, advances, recruitment, face, compensation/adjustments, compensation/payroll(+detail), tasks(+dashboard+detail), analytics, analytics/{departments,day-offs,advances,branches}, reports, notifications, settings.
**Holat:** nav sahifalari PASS; detail/alias route'lar NOT TESTED. `compensation/salaries` avval FAIL edi - `8eeb73f` da tuzatildi.

### EMPLOYEE (`/employee/*`) - 20 route entry
Dashboard, attendance, shifts, tasks→tasks/my redirect, day-offs, advances, face, tasks/my, tasks/dashboard, tasks/:taskId, productivity, compensation→compensation/me, compensation/me, branches, profile, settings, notifications.
**Holat:** 13 nav sahifasi PASS. **Diqqat:** `tasks/dashboard` va `tasks/:taskId` EMPLOYEE uchun route sifatida ochiq (nav'da yo'q) - `UI-EMPLOYEE-001` [UNCONFIRMED].

### Global
`/login`, `/`, `*` (RoleRedirect), `/X/dashboard` va `/X/tasks` aliaslari. PASS.

## 3. Visual audit natijalari

| Tekshiruv | Natija | Dalil |
|---|---|---|
| Horizontal overflow, 320/375/430/768/1024/1440/1920 | **PASS** (3 rol, 21 o'lchov; `scrollWidth == clientWidth`) | DevTools o'lchovi |
| Sidebar 768 icon rail, 1024+ to'liq | PASS | `OwnerSidebar`/`AppShell` classlari |
| Mobil drawer 375px | PASS (5 bo'lim, focus trap mavjud) | `MobileNavDrawer.tsx` |
| Modal overflow | PASS (xodim dialogi, maosh tasdiqlash oynasi ochildi) | Skrinshotlar `/tmp/opencode/qa/` |
| Table overflow | PARTIAL - jadval konteynerida scroll bor, faqat bir nechta sahifada ko'rildi | `DataTable` |
| Element overlap / fixed collision | NOT TESTED (tizimli tekshirilmadi) | - |
| 360/390/820/1280/1440/2560 | **NOT TESTED** bu bosqichda (oldingi 464-kombinatsiya hisoboti OWNER uchun mavjud) | - |

**Tekshirilmagan sahifani PASS deb belgilamayman.** Yuqoridagi 21 o'lchov dashboard darajasida; har bir 91 route uchun 12 viewport - bu bosqichda bajarilmagan.

## 4. Functional UI audit (real bosilgan amallar)

| Amal | Sahifa | Natija |
|---|---|---|
| Login/logout (3 rol) | `/login` | PASS |
| Filial dialogi: ochish, bo'sh submit bloklangan, yopish | `/owner/branches` | PASS |
| Bo'lim yaratish dialogi, Analitika navigatsiyasi | `/owner/departments` | PASS |
| Smena/vazifa/nomzod/avans/bonus/jarima dialoglari | turli | PASS (ochish/yopish; yuborish sinovdan o'tkazilmadi) |
| Payroll "Tasdiqlash" → ConfirmDialog → Bekor qilish | `/owner/payroll` | PASS (`8eeb73f`) |
| Finance tablari (Maosh/Jarima/Bonus/Hammasi) | `/owner/finance` | PASS, bo'sh holatlar to'g'ri |
| Oylik hub tablari (6/5) | `/owner|manager/compensation` | PASS |
| Sidebar collapse (`aria-expanded`) | own/manager/employee | PASS |
| Xodim yaratish bo'sh submit | `/owner/employees` | PASS - xato toast, **dialog ochiq qoladi**, ma'lumot yo'qolmaydi |
| Destructive amallar (o'chirish, tasdiqlash, yuborish) | - | **NOT TESTED** (read-only cheklov) |

## 5. Topilmalar

Ochiq va tuzatilgan barcha muammolar yagona reyestrda:
`ROOT_CAUSE_BUG_REGISTRY.md`.

Qisqacha:
- **P0:** 0.
- **P1:** 1 - `PROC-001` payroll'da yaratuvchi o'zi tasdiqlay olmaydi.
- **P2:** 4 - `PROC-002` (PENDING dan chiqish yo'q), `UI-EMPLOYEE-001` [V], `NAV-004` (tuzatilgan), `UX-001` (tuzatilgan).
- **P3:** 13 - ikki URL takrori, state/query takrori, chunk hajmi, robots.txt, dark mode, real SR, WebKit/Edge va boshqalar.

## 6. Cheklovlar

1. WebKit/Safari ishga tushmadi; Edge o'rnatilmagan (COMPAT-001).
2. Haqiqiy NVDA/VoiceOver sinovi yo'q (A11Y-002).
3. Faqat bitta sahifada Lighthouse a11y 100 olindi - bu barcha sahifalar uchun PASS degani emas.
4. Detail route'lar va by-ID sahifalar bu bosqichda alohida ochilmagan.
