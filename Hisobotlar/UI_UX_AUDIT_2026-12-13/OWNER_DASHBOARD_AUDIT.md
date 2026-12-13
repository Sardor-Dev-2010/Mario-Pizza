# OWNER DASHBOARD - STAGE A AUDIT

**Sana:** 2026-12-13 · **HEAD:** `ef54269` · **Rejim:** READ-ONLY
**Ko'lam:** faqat `OWNER → /owner/dashboard`
**Manbalar:** `mini-app/DESIGN.md`, `OwnerDashboardPage.tsx` (220), `card.tsx` (65),
`AnalyticsShared.tsx` (421), oldingi audit hisobotlari (`FRONTEND_UI_UX_STAGE_A/`, `UI_UX_AUDIT_2026-12-13/`), brauzer o'lchovlari.

## 1. Current architecture
`OwnerDashboardPage` - bitta `<section className="space-y-4">`:
PageHeader → 8 ta KPI (`grid-cols-2 lg:grid-cols-4`) → 2 ta chart (`lg:grid-cols-2`) →
`<details>` (yopiq) ichida: 5 ta KPI, 2 ta chart, Moliya kartasi (4 KPI + izoh),
Filiallar taqqoslamasi (chart + ro'yxat), `EmployeeStatistics`.
Ma'lumotlar 9 ta mustaqil React Query so'rovidan olinadi (analytics overview/workforce/branches/
compensation/tasks, managers, attendance-today/trend, branches list).

## 2. Component inventory
| Komponent | Joy | Izoh |
|---|---|---|
| PageHeader | header | faqat sarlavha + tavsif |
| StatCard (card.tsx) | 8 + 5 + 4 | 18 faylda ishlatiladi - shared, o'zgartirish xavfli |
| Card/CardHeader/CardTitle/CardContent | chart va ro'yxatlar | shared |
| AttendanceTrendChart, TaskStatusChart, AttendanceDonutChart, WorkforceChart, BranchPerformanceChart | AnalyticsShared | analitika sahifalari bilan bo'lishiladi |
| EmployeeStatistics | details ichida | analytics sahifasi bilan bo'lishiladi |

## 3. Current page structure
`h1 "Biznes ko‘rinishi"` → 1 ta h2 per chart/card. Bitta h1 (o'lchandi). Details ichida
o'z h2/h3 ierarxiyasi bor.

## 4. Confirmed UI/UX defects
| ID | Muammo | Dalil | P |
|---|---|---|---|
| D1 | **Ikkinchi darajali API xatolari 0 ko'rinishida.** Faqat `overview` loading/error ni boshqaradi; `today/trend/tasks/managers/branches/payroll/workforce` yiqilsa KPI yoki chart 0/bo'sh chiqadi - haqiqiy noldan farqlanmaydi. | `OwnerDashboardPage.tsx:69-73,91-103` (`reduce`, `?? 0`) | P2 |
| D2 | **Header'da davr konteksti yo'q.** Butun dashboard oylik kesim (`monthBounds()`), lekin foydalanuvchi qaysi davr ekanini bilmaydi; "yangilangan" vaqti ham yo'q. | `:24-25,85-88` | P2 |
| D3 | **Asosiy biznes mazmuni yopiq `<details>` ichida**: filiallar taqqoslamasi, moliya, xodimlar statistikasi birinchi ekranda ko'rinmaydi va sarlavha mazmunni yaxshi aytmaydi. | `:125-217` | P2 |
| D4 | **8 ta KPI bir xil vizual og'irlikda**: xodimlar, bugungi davomat, kechikish/kelmagan/kutilmoqda va muddati o'tgan vazifa aralash - semantik guruhlash yo'q. | `:90-104` | P3 |
| D5 | **Pul formati lokal**: `money()` shared `formatMoney` o'rniga qo'lda `toLocaleString`; valyuta ko'rsatilmaydi. `approval_rate` `undefined` bo'lsa "undefined%" chiqishi mumkin. | `:67-68,96-98,173-176` | P3 |
| D6 | **KPI'lar ma'nosi rang bilan ajratilmagan**: StatCard'da `tone` imkoni bor, lekin dashboardda hammasi `neutral`. | `:91-103`, `card.tsx:45-54` | P3 |
| D7 | Details summary - native ko'rinish, chevron uslubisiz; premium ko'rinish emas. | `:125-128` | P4 |
| D8 | Bitta KPI manbasi ikkilangan: "Bugungi davomat" (`today` query) va details'dagi donut ayni ma'lumotdan. | `:69-79,93,151-155` | P4 |

**P1: 0** - kritik buzilish yo'q.

## 5. Visual quality weaknesses
- Karta ierarxiyasi "hammasi bir xil" - 17 ta StatCard bir uslubda, chart kartalar bir xil.
- Birinchi ekran juda ko'p raqam, juda kam hikoya (kim, qachon, qaysi davr).
- Details ichidagi nested padding (details `p-4` + Card `p-5/22px`) - karta kengliklari daraja bo'yicha siljiydi (o'lchov: 1232 → 1200 → 1152), ichki bloklarda vizual "chuqurlik" ortiqcha.
- Moliya KPI izohi karta ichida uzun matn - raqamlardan ko'ra ko'proq joy oladi.

## 6. Responsive findings
| Viewport | Natija |
|---|---|
| 320, 375, 768, 1440 | **PASS** - gorizontal toshish 0; KPI 2 ustun (mobil) → 4 (lg); chartlar bir ustundan 2 ga o'tadi; details jadvali scroll qiladi |
| 360, 390, 430, 1024, 1280, 1920 | **NOT TESTED** (ushbu fokusli auditda o'lchanmadi) |

Skrinshotlar: `/tmp/opencode/visual-audit/owner/dashboard-1440.png`, `dashboard-375.png`, `/tmp/opencode/final-audit/owner-nav-10.png`.
Eslatma: oldingi to'liq OWNER auditida bu o'lchamlar ham tekshirilgan edi, lekin keyingi o'zgarishlardan keyin qayta o'lchov shart.

## 7. Accessibility findings
| Tekshiruv | Natija |
|---|---|
| h1 yagonaligi | PASS (1 ta) |
| Chart accessible names | PASS - `role="img"` + `aria-label` (8 ta chart oldingi o'lchovda) |
| Kontrast | PASS - ushbu sessiyada dashboardda buzilish topilmadi |
| Touch target | PASS - 24px dan kichik element yo'q |
| Keyboard (details summary) | PASS - native `<summary>` |
| Reduced motion | PASS - global blok mavjud |
| Screen reader | **BLOCKED** - muhitda haqiqiy SR sinovi yo'q |
| Focus ko'rinishi | PASS - global focus-visible |

## 8. Data presentation findings
- `0` haqiqiy nol sifatida saqlanadi; yo'q qiymat `EMPTY_TEXT` (endi `—`). PASS.
- Pul birligi (UZS) KPI'da yo'q (D5).
- `approval_rate` `undefined` holati "undefined%" ga olib kelishi mumkin (D5).
- Sanalar chart o'qlarida qisqa formatda; jadvalda `formatDateTime`. PASS.

## 9. Root causes
- **R1:** Dashboard tarixan "barcha manbalarni bitta sahifaga to'kish" yo'li bilan o'sgan - informasiya arxitekturasi keyin o'ylanmagan.
- **R2:** Ikkinchi darajali so'rovlar holatlar (loading/error/empty) sifatida modellashtirilmagan - faqat overview darvozasi bor.
- **R3:** Qimmatli mazmun `<details>` "orqa hovlisiga" qamalgan.
- **R4:** Formatlash uchun umumiy util emas, lokal funksiya ishlatilgan.

## 10. Priority classification
- P1: 0
- P2: D1, D2, D3
- P3: D4, D5, D6
- P4: D7, D8

## 11. Recommended premium redesign
1. **Header:** sarlavha + tavsif ichida davr va qamrov (masalan "1-13 dekabr 2026 · barcha filiallar"). Yangi tugma qo'shilmaydi.
2. **"Bugungi holat" guruhi:** 4 ta operativ KPI (keldi, kechikdi, kelmadi, kutilmoqda) - kechikdi/kelmadi uchun mavjud `tone` ranglari.
3. **"Jamoa" guruhi:** faol/jami xodimlar bitta nisbat kartasi bilan; davomat tendensiyasi va vazifalar holati yonma-yon.
4. **"Filiallar" guruhi:** taqqoslama chart + ro'yxat ko'rinadigan qilib chiqariladi.
5. **"Moliya" guruhi:** `formatMoney` + UZS, izoh qisqartiriladi.
6. **"Batafsil"** faqat `EmployeeStatistics` jadvali uchun qoladi (chuqur jadval), yoki alohida analitika sahifasiga havola.
7. **Har bo'lim uchun holatlar:** skeleton (loading), xato + qayta urinish (error), bo'sh holat (empty) - hozirgi `LoadingState/ErrorState` va chart'larning mavjud bo'sh holatlaridan foydalanish.
8. **KPI kartasi:** caption label → katta `tabular-nums` qiymat → hint/birlik; ixtiyoriy ikonka; faqat istisnolar uchun rang.

## 12. Files likely to change
- `mini-app/src/features/owner/pages/OwnerDashboardPage.tsx` (asosiy)
- `mini-app/src/components/ui/card.tsx` - faqat agar `StatCard` ga ixtiyoriy `className` qo'shish zarur bo'lsa (additiv, 18 iste'molchiga ta'sir qilmasligi testlanadi)
- `mini-app/src/features/analytics/components/AnalyticsShared.tsx` - faqat kerak bo'lsa (umumiy chartlar; regression risk)
- Testlar: dashboard uchun yangi test (KPI guruhlari, error holati)

## 13. Regression risks
| Xavf | Sabab | Kamaytirish |
|---|---|---|
| StatCard o'zgarishi boshqa 17 faylga ta'sir | shared komponent | additiv prop; vizual o'zgarmasligini analitika/davomat sahifalarida tekshirish |
| Chart wrapper o'zgarishi analitika sahifalariga ta'sir | AnalyticsShared 421 satr | faqat dashboard-scoped o'ram; wrapper ichini o'zgartirmaslik |
| Details strukturasini o'zgartirish | testlar/DOM | mavjud h1/h2 va ma'lumotlarni saqlash; yangi test |
| KPI manbalarini almashtirish | biznes hisob | formulalarga tegmaslik, faqat ko'rsatish |
| Rang tokenlari | DESIGN.md | yangi token kiritmaslik |

## Xulosa
Dashboard texnik jihatdan toza (overflow/a11y/kontrast bo'yicha), lekin **premium emas**:
ma'lumot ierarxiyasi tekis, davr konteksti yo'q, muhim mazmun yashiringan va ikkilamchi xatolar
nolga o'xshab ko'rinadi. Redesign shu to'rt ildizga qaratilishi kerak.
