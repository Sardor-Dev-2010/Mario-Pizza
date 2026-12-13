# VISUAL UI/UX DEFECTS (STAGE A)

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Commit:** `ae6c7c0`
**Usul:** Chrome DevTools MCP orqali 3 rol, 17 sahifa × 2 viewport = 34 o'lchov; DOM o'lchovlari
(karta kengligi/balandligi, jadval, chart, shrift, target) + tanlangan skrinshotlar.

**Skrinshotlar:** `/tmp/opencode/visual-audit/{owner,manager,employee}/<sahifa>-<viewport>.png`
(repo tashqarisida, vaqtinchalik). Bu bosqichda skrinshotlarni o'zgartirmadim.

**Eslatma:** topshiriqda "uploaded screenshot" deyilgan, lekin rasm bu suhbatda kelmagan.
Shuning uchun u ko'rilgan deb da'vo qilinmaydi; quyidagilar o'z o'lchovlarimga asoslangan.

ID'lar `FRONTEND_UI_UX_FIX_BACKLOG.md` bilan bir xil.

---

## V-001 - Karta kengliklari bir sahifada farq qiladi

- **Panel:** OWNER, MANAGER (EMPLOYEE'da kichik 2px)
- **Route:** `/{panel}/dashboard`
- **Skrinshot:** `owner/dashboard-1440.png`, `manager/dashboard-1440.png`
- **Viewport:** 1440 (375 da hammasi 343 - muammo yo'q)
- **Tavsif:** Bitta sahifada KPI/chart kartalari turli kenglikda: OWNER 277/269/257, 564/547, 1144/1110; MANAGER 275/266, 559/542, 1134/1100.
- **Root cause:** UNCONFIRMED - farq 9-34px, border rounding'ga to'g'ri kelmaydi; nested karta yoki qo'shimcha padding'li section ehtimoli yuqori.
- **Priority:** P3
- **Tavsiya:** yagona `PageSection` konteyneri, bitta grid gap shkalasi.
- **Komponentlar:** `OwnerDashboardPage`, `ManagerDashboard`, `AnalyticsShared`, `Card`.
- **Regressiya testi:** 1440 va 375 da karta kengliklari to'plami bitta qiymat bo'lishi.

## V-002 - Bo'sh qiymatlar har xil ko'rsatiladi

- **Panel:** OWNER (MANAGER/XODIM ham tegishli)
- **Route:** `/owner/dashboard`, `/owner/employees`, `/owner/tasks`
- **Skrinshot:** `owner/dashboard-1440.png`, `owner/employees-1440.png`
- **Viewport:** barchasi
- **Tavsif:** bir xil ma'no uch xil: `—` (68), `yo‘q` (15), bo'sh `<td>` (3) va `0` (1).
- **Root cause:** ikki util (`EMPTY_TEXT` = "yo'q" va jadval uchun `NO_VALUE` = "—") turli feature'larda ishlatilgan; `0` haqiqiy qiymat.
- **Priority:** P3
- **Tavsiya:** yagona `displayValue()`: `0 → 0`, `null/undefined → —`, prose uchun `EMPTY_TEXT`.
- **Komponentlar:** `DataTable`, `EmployeeStatistics`, `EmployeesPage`, `TaskManagementPage`.
- **Regressiya:** cell unit testi (`0`, `null`, `""`).

## V-003 - Nav nomi va sahifa sarlavhasi mos emas

- **Panel:** OWNER
- **Route:** `/owner/attendance`
- **Skrinshot:** `owner/attendance-1440.png`
- **Viewport:** barchasi
- **Tavsif:** menyuda "Davomat", sahifada h1 "Davomat analitikasi".
- **Root cause:** router `attendance` path'iga `AttendanceAnalyticsPage` bog'lagan (`router/index.tsx:98`).
- **Priority:** P3
- **Tavsiya:** nav nomini "Davomat analitikasi" ga o'zgartirish yoki kanonik `/analytics/attendance` ga redirect.
- **Komponentlar:** `navigation.ts`, `router/index.tsx`.
- **Regressiya:** nav label ↔ h1 testi.

## F-001 - Davomat analitikasi ikki URL'da

- **Panel:** OWNER · **Route:** `/owner/attendance` va `/owner/analytics/attendance`
- **Skrinshot:** `owner/attendance-1440.png`
- **Tavsif:** ikki URL bir komponent, bir API.
- **Root cause:** bir komponent ikki marta mount qilingan (`router:98` va `123-125`).
- **Priority:** P3
- **Tavsiya:** kanonik `/analytics/attendance`, eski URL alias/redirect.
- **Komponentlar:** `router/index.tsx`.
- **Regressiya:** ikkala URL ham 200 va bir xil h1.

## F-002 - Payroll ikki URL'da

- **Panel:** OWNER, MANAGER · **Route:** `/{panel}/payroll` va `/{panel}/compensation/payroll`
- **Tavsif:** ikki URL bir komponent.
- **Root cause:** route ikki marta e'lon qilingan.
- **Priority:** P3
- **Tavsiya:** kanonik `/payroll`, `compensation/payroll` alias (detail route saqlanadi).
- **Komponentlar:** `router/index.tsx`.
- **Regressiya:** alias testi.

## F-004 - Pagination primitivi yo'q

- **Panel:** barchasi · **Route:** jadval sahifalari
- **Tavsif:** har sahifada inline "Oldingi/Keyingi" tugmalar; yagona `aria-label`, sahifa hajmi yo'q.
- **Root cause:** `components/ui` da Pagination komponenti mavjud emas.
- **Priority:** P3
- **Tavsiya:** `Pagination` primitivi (`nav aria-label`, joriy sahifa, sahifa hajmi).
- **Komponentlar:** `data-display`, `EmployeeStatistics` va boshqa jadvallar.
- **Regressiya:** keyboard va aria testi.

## F-005 - EMPLOYEE tasks/dashboard nav'da yo'q

- **Panel:** EMPLOYEE · **Route:** `/employee/tasks/dashboard`
- **Tavsif:** route ochiq, nav'da yo'q. API `GET /tasks/dashboard/` 200 qaytardi, lekin javob faqat o'z vazifalari agregati (`total=1` = tasks list `count=1`) - xavfsizlik muammosi isbotlanmadi.
- **Root cause:** router'da ortiqcha route (`router:191`).
- **Priority:** P3
- **Tavsiya:** nav'ga qo'shish yoki `/employee/tasks/my` ga redirect.
- **Komponentlar:** `router/index.tsx`, `TaskDashboardPage`.
- **Regressiya:** employee route ruxsat testi.

## F-006 - Tab patterni ikki xil

- **Panel:** OWNER, MANAGER · **Route:** `/compensation`, `/finance`
- **Tavsif:** Oylik hubda `NavLink` (haqiqiy havolalar), Moliya tablarida `aria-pressed` tugmalar.
- **Root cause:** umumiy `Tabs` primitivi yo'q.
- **Priority:** P3
- **Tavsiya:** `role=tablist` bilan yagona `Tabs`.
- **Komponentlar:** `CompensationTabs`, `FinancePage`.
- **Regressiya:** Arrow/Home/End keyboard testi.

## F-007 - Filter/Search patterni qo'lda takrorlanadi

- **Panel:** barchasi
- **Tavsif:** har sahifa o'z `input`+`select`+label kombinatsiyasini yozadi; `EmployeeFilters`, `AnalyticsFilters` kabi bir nechta shakl.
- **Root cause:** umumiy filter primitivi yo'q.
- **Priority:** P3
- **Tavsiya:** `FilterBar` (label, debounce, reset, URL sync).
- **Regressiya:** filter natijasi va URL testi.

## A-002 - Dark mode inert va buzilgan

- **Panel:** barchasi
- **Tavsif:** `.dark` tokenlari bor (`globals.css:115`), lekin klass hech qayerda qo'shilmaydi; majburan yoqilsa kontrast buziladi.
- **Root cause:** yarim implementatsiya; ThemeProvider/toggle yo'q.
- **Priority:** P3 · **BLOCKED** (mahsulot qarori)
- **Tavsiya:** yo to'liq token audit, yo `.dark` blokini olib tashlash. DESIGN.md o'zgarmaydi.
- **Regressiya:** kontrast testi (agar yoqilsa).

## V-007 - Ikonka o'lchamlari 7 xil

- **Panel:** barchasi
- **Tavsif:** `size={14}`×31, `15`×1, `16`×30, `18`×62, `20`×13, `22`×1, `32`×17.
- **Root cause:** har komponent o'zi tanlaydi, shkala yo'q.
- **Priority:** P4
- **Tavsiya:** 16 (inline), 20 (nav), 32 (hero) tokenlari.
- **Regressiya:** vizual snapshot.

## V-008 - Arbitrary font-size'lar

- **Panel:** barchasi
- **Tavsif:** `text-[20px]`×4, `[26px]`×3, `[28px]`, `[16px]`, `[15px]`.
- **Root cause:** Tailwind shkalasidan tashqari qiymatlar.
- **Priority:** P4
- **Tavsiya:** mavjud `title/heading/label` tokenlariga keltirish.
- **Regressiya:** vizual snapshot.

## BD-001 - Payroll approval qoidasi UI'da tushuntirilmagan

- **Panel:** OWNER, MANAGER · **Route:** `/{panel}/payroll`
- **Skrinshot:** `owner/payroll-1440.png`
- **Tavsif:** yaratuvchi o'zi tasdiqlay olmaydi (backend `payroll.py:329-330`), lekin UI buni aytmaydi; foydalanuvchi tugma ishlamayotgandek ko'radi.
- **Root cause:** backend biznes qoidasi frontendga ko'rsatilmagan.
- **Priority:** P2
- **Tavsiya:** davr qatorida "Siz yaratgansiz - tasdiqlash uchun boshqa administrator" izohi; soxta tugma emas.
- **Komponentlar:** `PayrollPeriodTable`.
- **BACKEND_DEPENDENCY:** ha (qoida o'zgarmaydi, faqat tushuntiriladi).
- **Regressiya:** matn mavjudligi testi.
