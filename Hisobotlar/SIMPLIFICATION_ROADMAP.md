# SIMPLIFICATION ROADMAP

**Sana:** 2026-12-13
**Holat:** reja. Bu bosqichda kod o'zgartirilmadi (ikkinchi topshiriqning immutable constraint'i).
**Tamoyil:** avval dalil, keyin o'zgarish; ishlayotgan funksiya saqlanadi.

## 0. Boshlang'ich holat (bajarilgan)

| Ish | Commit | Natija |
|---|---|---|
| Uch panel QA | `8eeb73f` | MANAGER "Maoshlar" marshruti, qidiruv maydonlari, payroll tasdiqlash oynasi |
| Oylik hub (6→1 sidebar entry, tablar) | `68b5c9e` | 5 sahifa saqlangan, sidebar qisqargan |

Regression: frontend 184 test, typecheck, ESLint, Prettier, production build - yashil.

## Faza 1 - Navigation IA (migration yo'q, risk LOW)

| Qadam | Ish | Qabul mezoni |
|---|---|---|
| 1.1 | OWNER/MANAGER 7 bo'lim, EMPLOYEE 5 bo'limga o'tkazish | Sidebar bo'limlari 7/7/5; barcha mavjud route ochiladi |
| 1.2 | Breadcrumb `Panel / Bo'lim / Sahifa` | Har sahifada to'g'ri |
| 1.3 | Expand/collapse, active parent+child, keyboard focus | Klaviatura bilan to'liq ishlaydi |
| 1.4 | Mobile drawer va 320-1920 responsive | Overflow 0 |
| 1.5 | Qidiruv faqat mavjud route'lar | O'lik natija yo'q |
| 1.6 | Kanonik URL: D1, D2 (+alias) | Eski URL 200 va to'g'ri sahifa |

## Faza 2 - Ma'lumot ko'rinishlarini birlashtirish (risk LOW-MEDIUM)

- Oylik hub ichida "Davrlar / Oylik hisoblash / Maoshlar / Bonus / Jarima / Analitika" tablar.
- Hisobot va analitika uchun bitta filtr paneli (`AnalyticsFilters`).
- Takroriy `/auth/me/` va `branches` query key'larini birlashtirish.
- **Qabul mezoni:** bir xil sahifa ikki URL'da ochilmaydi (aliasing testi).

## Faza 3 - Approvals markazi (risk MEDIUM)

- Attendance, adjustment, payroll, day-off tasdiqlashlarini yagona inbox'da read-model sifatida ko'rsatish.
- Har bir tur uchun mavjud API'lardan foydalanish; yangi biznes qoida qo'shilmaydi.
- **Qabul mezoni:** "Tasdiqlash" sahifasida barcha turdagi kutilayotgan so'rovlar ko'rinadi va amal eski endpointga ketadi.

## Faza 4 - Payroll holat mashinasini tuzatish (risk MEDIUM)

- PENDING_APPROVAL dan xavfsiz bekor qilish/qaytarish (audit yozuvi bilan).
- "Yaratuvchi o'zi tasdiqlay olmaydi" qoidasini ko'rib chiqish: ikkinchi tasdiqlovchi bo'lmasa demo bloklanadi.
- **Qabul mezoni:** bitta OWNER ham davrni yakunlay oladi yoki UI aniq tushuntiradi kim tasdiqlashi kerak.

## Faza 5 - Onboarding birlashmasi (risk MEDIUM)

- `Candidate` → `EmployeeInvitation` → `Employee` oqimini bitta kanonik zanjirga keltirish.
- **Qabul mezoni:** nomzod yaratishdan xodim birinchi loginiga bitta menyu yo'li.

## Faza 6 - KPI yagona manbasi (risk HIGH)

- Avval dalil: attendance reports, productivity results va analytics KPI raqamlarini bir davr uchun solishtirish.
- Farq bo'lsa, bitta servisga keltirish va eski hisobni deprecate qilish.
- **Qabul mezoni:** uchta ko'rinishda bir xil raqam.

## Faza 7 - Data migration'lar (risk O'CHIRIB BO'LMAYDI)

- `VerificationStatus` umumiy enum.
- `NotificationPreference` unique constraint.
- Advance ↔ Ledger bog'lanishi.
- Har biri alohida migration, rollback rejasi bilan.

## Qilmaslik kerak

- Yangi rol/panel qo'shish.
- API'ni oldindan o'chirish.
- Faqat nomi o'xshash sahifalarni birlashtirish (masalan, Filiallar va Xodimlar detail).
- Isbotlanmagan "kerak emas" degan baho bilan funksiya o'chirish.

## Prioritet

`1 → 2 → 4 → 3 → 5 → 6 → 7`. Faza 1 foydalanuvchiga ko'rinadigan asosiy natija va eng past risk.
