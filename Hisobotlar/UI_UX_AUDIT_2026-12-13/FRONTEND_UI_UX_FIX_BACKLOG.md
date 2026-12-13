# FRONTEND UI/UX FIX BACKLOG (STAGE A)

**Sana:** 2026-12-13 · **Commit:** `ae6c7c0` · **Rejim:** READ-ONLY (bu bosqichda kod o'zgartirilmadi)
**Usul:** DESIGN.md + mavjud Phase 0 hisobotlar + real brauzer o'lchovlari (Chrome DevTools MCP, 3 rol).
**Muhim:** yuborilgan "screenshot" bu suhbatda haqiqatan kelmadi - uni ko'rgan deb da'vo qilmayman.
Vizual xulosalar o'zim olgan skrinshot va DOM o'lchovlariga asoslangan.

## 1. Executive summary

| Ko'rsatkich | Qiymat |
|---|---|
| Ochiq tasdiqlangan frontend topilmalar | **13** |
| P1 / P2 / P3 / P4 | **0 / 1 / 10 / 2** |
| Test qamrovi cheklovlari (bug emas) | A-003 (screen reader), A-006 (kontrast) - 2 |
| Avval tuzatilgan (closed) | 3 |
| Tekshirilgan sahifa × viewport | OWNER 6×2, MANAGER 6×2, EMPLOYEE 5×2 = **34 o'lchov** + 21 oldingi nav o'lchovi |
| Gorizontal toshish | **0** |
| Kichik touch target (<24px) | **0** |
| 12px dan kichik matn | **0** |
| Kesilgan (truncated) matn | **0** |

Umumiy baho: interfeys funksional va responsive jihatdan mustahkam; asosiy kamchiliklar
**vizual izchillik** (karta o'lchamlari, bo'sh qiymat konvensiyasi, ikonka o'lchamlari) va
**komponent patternlarining takrorlanishi** (tab, pagination, filter).

## 2. OWNER findings

| ID | Route | Muammo | P |
|---|---|---|---|
| V-001 | `/owner/dashboard` | Bitta sahifada karta kengliklari 3 xil: 277 / 269 / 257, 564 / 547, 1144 / 1110 - chap/o'ng qirralar hizalanmaydi | P3 |
| V-003 | `/owner/attendance` | Nav "Davomat" deb nomlangan, h1 esa "Davomat analitikasi" | P3 |
| V-004 | `/owner/dashboard`, `/owner/employees` | Bo'sh qiymatlar har xil: dashboardda 68 `—`, xodimlarda 15 `yo'q` | P3 |
| F-001 | `/owner/attendance` = `/owner/analytics/attendance` | Bir xil sahifa ikki URL'da | P3 |
| F-002 | `/owner/payroll` = `/owner/compensation/payroll` | Bir xil sahifa ikki URL'da | P3 |
| A-002 | barcha | `.dark` tokenlari bor, lekin kontrasti buzilgan (inert) | P3 |
| A-003 | barcha | Haqiqiy screen reader sinovi yo'q | P3 |
| A-006 | barcha | Kontrast faqat 1 sahifada avtomatik tekshirilgan | P3 |

## 3. MANAGER findings

| ID | Route | Muammo | P |
|---|---|---|---|
| V-001 | `/manager/dashboard` | Karta kengliklari 266 / 275, 542 / 559, 1100 / 1134 - OWNER'dan kattaroq farq | P3 |
| BD-001 | `/manager/payroll` | OWNER o'zi yaratgan davrni tasdiqlay olmasligi UI'da tushuntirilmagan (backend qoidasi) | P2 |
| F-003 | `/manager/compensation/salaries` | Ilgari o'lik havola edi - **TUZATILGAN** (`8eeb73f`) | - |
| F-004 | barcha jadvallar | Pagination uchun umumiy primitiv yo'q, har sahifada qo'lda | P3 |

## 4. EMPLOYEE findings

| ID | Route | Muammo | P |
|---|---|---|---|
| V-001 | `/employee/dashboard` | Karta kengliklari 561 / 559 (2px) - eng kichik namoyon | P4 |
| F-005 | `/employee/tasks/dashboard` | Nav'da yo'q, lekin route ochiq (faqat o'z statistikasi - xavfsizlik muammosi emas) | P3 |
| F-006 | barcha | Tab patterni ikki xil: `NavLink` (Oylik hub) va `aria-pressed` tugma (Moliya) | P3 |

## 5. Shared component findings

| ID | Komponent | Muammo | P |
|---|---|---|---|
| F-006 | Tabs (yo'q) | Umumiy `Tabs` primitivi yo'q - ikki xil usul | P3 |
| F-004 | Pagination (yo'q) | Umumiy komponent yo'q | P3 |
| F-007 | Filter/Search (yo'q) | Har sahifa o'zicha input+select yasaydi | P3 |
| V-007 | Icons | 7 xil o'lcham: 14,15,16,18,20,22,32 | P4 |
| V-008 | Typography | 11 ta arbitrary font-size (15,16,20,26,28px) | P4 |

Canonical komponentlar yaxshi: `Button`, `Input/Label/Select/Textarea/Checkbox/FieldError`, `Dialog/ConfirmDialog` (native `<dialog>`), `Card/StatCard`, `Badge/StatusBadge`, `DataTable`, `Skeleton/Loading/Empty/Error/PermissionDenied`, `ToastViewport`, `ErrorBoundary`.

## 6. Responsive findings

| ID | Muammo | Holat |
|---|---|---|
| R-001 | 3 rol × 7 viewport (320-1920) toshishsiz | **PASS** (21 o'lchov) |
| R-002 | 34 sahifa o'lchovi 1440/375 da toshishsiz | **PASS** |
| R-003 | 360/390/430/768/1024/1280/1920 da barcha sahifalar | **NOT TESTED** (faqat nav darajasida oldin tekshirilgan) |
| V-010 | 768px icon rail'da bo'lim sarlavhalari yashiriladi | Dizayn bo'yicha - PASS |

## 7. Accessibility findings

| Tekshiruv | Natija |
|---|---|
| Global `:focus-visible` uslubi | **PASS** (`globals.css:192`) |
| Touch target 44px | **PASS** (0 kichik target) |
| Accessible names (`aria-label` 61 ta) | **PASS** |
| Chart `role=img` + label | **PASS** |
| Lighthouse a11y (1 sahifa) | **PASS** (100) |
| Kontrast barcha sahifalarda | **NOT TESTED** (A-006) |
| Screen reader | **BLOCKED** (A-003) |
| Dark mode | **BLOCKED** (A-002, mahsulot qarori) |

## 8. Backend dependencies (bu taskda tuzatilmaydi)

| ID | Masala | UI'da nima qilish mumkin |
|---|---|---|
| BD-001 | PROC-001: yaratuvchi o'zi tasdiqlay olmaydi | Tushuntirish matni: kim tasdiqlashi mumkin |
| BD-002 | PROC-002: `PENDING_APPROVAL` dan withdraw yo'q | Soxta tugma qo'shmaslik; holat izohi |
| BD-003 | PROC-003: force recalc (backendda `0163cdc` da tuzatildi) | UI `force` yubormaydi - o'zgartirish shart emas |

## 9. Prioritized implementation sequence

1. **BD-001** (P2): payroll UI'da approval tushuntirishi.
2. **V-004** (P3): yagona bo'sh-qiymat konvensiyasi (`0` = 0, `—` = mavjud emas, `yo'q` faqat matnda).
3. **V-001** (P3): yagona sahifa konteyneri va grid gap - karta qirralari hizalanadi.
4. **F-006** (P3): bitta `Tabs` primitivi.
5. **F-004** (P3): bitta `Pagination` primitivi.
6. **F-001/F-002** (P3): kanonik URL + alias.
7. **F-005** (P3): employee tasks/dashboard route'ini nav bilan moslashtirish.
8. **V-003** (P3): nav nomi va h1 mosligi.
9. **V-007/V-008** (P4): ikonka va shrift shkalasini yagona tokenga keltirish.
10. **A-002/A-003/A-006**: qaror/muhit talab qiladi.

## 10. Estimated scope

| Blok | Hajm |
|---|---|
| P2 (BD-001) | S - bitta komponent matni |
| V-004, V-001 | M - umumiy util va layout konteyneri |
| F-004, F-006, F-007 | M - yangi 2-3 primitiv + sahifalarga qo'llash |
| F-001, F-002, F-005, V-003 | S - router/nav |
| V-007, V-008 | S |
| A-002, A-003, A-006 | L / bloklangan |

## 11. Regression test requirements

- Har fix uchun: `npm run typecheck`, `npm run lint`, `npm run test -- --run`, `npm run format:check`, `npm run build`.
- Nav/route fix: `roleArchitecture`, `financeNavigation` va yangi redirect testi.
- Karta/grid fix: 1440 va 375 da o'lchov testi (karta kengliklari to'plami bitta qiymat).
- Bo'sh qiymat fix: table cell unit testi (`0` → `0`, `null` → `—`).
- Tabs/Pagination primitivi: aria-role va keyboard testi.
- Har fixdan keyin 3 rol uchun kamida bitta brauzer skrinshoti.
