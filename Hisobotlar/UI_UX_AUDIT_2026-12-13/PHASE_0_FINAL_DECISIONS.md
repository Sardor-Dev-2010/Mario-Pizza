# PHASE 0 - FINAL DECISIONS

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · Production kod o'zgartirilmadi (faqat hujjatlar).
**Asos:** 7 ta Phase 0 hisoboti + yangilangan `ROOT_CAUSE_BUG_REGISTRY.md`.

## 1. Dark mode investigation

| Tekshiruv | Natija | Dalil |
|---|---|---|
| `.dark` CSS variables | Mavjud | `globals.css:115`
| Tailwind `darkMode` | `["class"]` | `tailwind.config.ts`
| ThemeProvider | **Yo'q** | `grep theme` faqat Telegram themeParams
| Theme toggle | **Yo'q** | - |
| `dark` class qo'shiladigan kod | **Yo'q** | `grep classList.*dark` bo'sh; `index.html` da class yo'q |
| Telegram theme usage | `themeParams` faqat bg/text/button ranglarini o'qiydi | `services/telegram/index.ts:54-57` |
| Runtime kontrast | Qo'lda `.dark` qo'shilganda buziladi | oldingi probe |

**Hukm:** Dark mode hozir **inert** - foydalanuvchi hech qachon ko'rmaydi, chunki klass hech qayerda qo'shilmaydi.
Mahsulot talabi ekanini koddan taxmin qilib bo'lmaydi.

**Variantlar (qaror egasiniki):**
- **A. Hozircha tegmаслик:** hech qanday ta'sir yo'q, 0 risk. (Tavsiya)
- **B. Keyin `.dark` blokini olib tashlash:** dead code tozalanadi, DESIGN.md o'zgarmaydi, migratsiya kerak emas.
- **C. To'liq dark mode qilish:** barcha semantik tokenlar bo'yicha kontrast audit + toggle + test. Katta hajm.

## 2. Vazifalar bo'yicha statuslar

| # | Vazifa | Status |
|---|---|---|
| 1 | PROC-001 tahlili | **PASS**; yechim **OPEN** (biznes qarori) |
| 2 | PROC-002 tahlili | **PASS**; `withdraw` **OPEN** |
| 2b | PROC-003 (yangi) | **FAIL** - force bilan approved davrni qayta hisoblash |
| 3 | UI-EMPLOYEE-001 | **PASS (xavfsizlik)** - P3 UI ortiqchaligi |
| 4 | STATE-002 | **RAD ETILDI** |
| 4b | STATE-001 | **PARTIAL** - dev'da tasdiqlangan, prod UNCONFIRMED |
| 5 | KPI formulalari | **PASS**; numeric compare **NOT TESTED**; timezone **UNCONFIRMED** |
| 5b | KPI-001 dedup | **RAD ETILDI** (`.distinct()` mavjud) |
| 6 | Payroll business rules | **PASS**; advance bog'lanishi **PARTIAL** |
| 7 | Route reconciliation | **PASS** (98 = 94 panel + 4 global; 91 grep cheklovi) |
| 8 | Performance | **PASS** tahlil; PERF-001 P3 tasdiqlangan |
| 9 | Dark mode | **BLOCKED** - mahsulot qarori kerak |

## 3. Tasdiqlangan muammolar

1. **PROC-001** - yakka OWNER payroll'ni yakunlay olmaydi (`payroll.py:328-330`).
2. **PROC-002** - `PENDING_APPROVAL` dan rasmiy chiqish yo'q (`reopen` faqat CLOSED dan).
3. **PROC-003** - `force=true` tasdiqlangan davrni qayta hisoblaydi, `approved_by` qoladi (`payroll.py:109-117,260`).
4. **PERF-001** - asosiy chunk 506 KB raw / 160 KB gzip.

## 4. Rad etilgan muammolar

- **STATE-002** - branches key'lari to'g'ri: bir xil so'rov bir key, farqli parametr alohida key.
- **KPI-001** - `.distinct()` bor, ikki marta sanash yo'q.
- **UI-EMPLOYEE-001** xavfsizlik sifatida - API faqat o'z vazifalari agregatini qaytardi (total=1 = list count).

## 5. Hali aniqlanmagan

- STATE-001 productionda takrorlanadimi (StrictMode dev-only ehtimoli).
- KPI timezone semantikasi (`DEFAULT_TIME_ZONE` dan tasdiqlash kerak).
- KPI raqamlarining API↔DB mosligi (izolatsiyalangan dataset yo'q).
- `Advance` modeli payrollga qanday bog'lanishi kerak (hozir faqat adjustment orqali).

## 6. Biznes egasi qarori kerak

| # | Masala | Variantlar |
|---|---|---|
| 1 | Payroll approval | A ikkinchi admin · B OWNER self-approval + audit · C manager tasdiqlaydi |
| 2 | Withdraw siyosati | Kim qaytaradi: creator · manager · owner; qaysi statusga |
| 3 | Dark mode | A tegmaslik · B olib tashlash · C to'liq qilish |
| 4 | Advance ↔ payroll | Hozirgi adjustment ko'prigi yetarlimi yoki to'g'ridan-to'g'ri bog'lash kerakmi |

## 7. Keyingi fix bosqichiga tayyor

- PROC-003 force guard (kod dalili aniq, test yozish oson).
- PROC-002 `withdraw` (dizayn tayyor).
- NAV-001/NAV-002 kanonik URL + alias.
- HARDCODE-001, COPY-001.
- PERF-001 `manualChunks`.
- STATE-001 query key (agar prod'da tasdiqlansa).

## 8. Tavsiya etilgan fix ketma-ketligi

1. PROC-003 (xavfsizlik/yaxlitlik, kichik o'zgarish).
2. PROC-002 withdraw + testlar.
3. PROC-001 UI tushuntirish + biznes qaror.
4. NAV-001/002 aliaslar.
5. HARDCODE-001, COPY-001.
6. PERF-001.
7. STATE-001 (agar prod'da tasdiqlansa).
8. Dark mode - qarordan keyin.

## 9. Yakuniy eslatma

Bu bosqichda hech qanday production kod, API, migration yoki ma'lumot o'zgartirilmadi.
Yangi topilmalar faqat hujjatlarda qayd etildi.
