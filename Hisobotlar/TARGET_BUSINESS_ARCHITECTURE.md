# TARGET BUSINESS ARCHITECTURE

**Sana:** 2026-12-13
**Asos:** mavjud 14 biznes app, 91 frontend route va real biznes jarayonlari. Kod o'zgartirilmadi.

## 1. Maqsad

Kamroq modul, aniq mas'uliyat va yagona ma'lumot manbasi. Uch rol saqlanadi:
OWNER (global), MANAGER (filial), EMPLOYEE (o'zi).

## 2. Yetti biznes modul

| # | Modul | Backend app'lar | Frontend feature'lar | Mas'uliyat |
|---|---|---|---|---|
| 1 | **Organization & Workforce** | accounts, branches, departments, recruitment | employees, branches, departments, owner/recruitment, manager/recruitment | Xodim, filial, bo'lim, nomzod, onboarding |
| 2 | **Attendance & Scheduling** | attendance, scheduling, faceverification | attendance, shifts, faceverification | Check-in/out, GPS, yuz, smena, onlayn kuzatuv |
| 3 | **Tasks & Productivity** | tasks, productivity | tasks, productivity | Vazifa, checklist, KPI, snapshot |
| 4 | **Payroll & Finance** | compensation, advances | compensation, advances, finance | Oylik davri, maosh, bonus, jarima, avans, ledger |
| 5 | **Requests & Approvals** | dayoffs + barcha tasdiqlash primitivlari | dayoffs | Dam olish, tasdiqlash inboxi |
| 6 | **Analytics & Reporting** | analytics | analytics, reports | Agregat KPI, eksport, hisobot |
| 7 | **System & Integrations** | notifications, audit, Telegram bot | notifications, settings, auth | Bildirishnoma, audit, bot, sozlama |

`faceverification`, `advances`, `dayoffs` alohida app bo'lib qolishi mumkin - modul chegarasi nav uchun,
model birlashtirish shart emas.

## 3. Modullar bo'yicha qarorlar

| App | Qaror | Sabab |
|---|---|---|
| accounts | **KEEP + SIMPLIFY** | Onboardingning ikki yo'li (Candidate, EmployeeInvitation) bitta oqimga keltiriladi |
| branches | **KEEP + SIMPLIFY** | Geofens/policy yagona manbaga |
| departments | **KEEP** | Mustaqil, kichik |
| recruitment | **MERGE** (onboarding bilan mahsulot darajasida) | Nomzod → xodim o'tishida takror |
| scheduling | **KEEP** | Smena davomat uchun manba |
| attendance | **KEEP + SIMPLIFY** | Tasdiqlashni umumiy servisga; `reports/productivity` kanoniklashtiriladi |
| faceverification | **KEEP** | Alohida huquqiy/texnik domen |
| productivity | **KEEP** | Yagona KPI manbasi bo'ladi |
| compensation | **KEEP + SIMPLIFY** | Payroll holat mashinasi va approvals |
| advances | **KEEP + MERGE (UI)** | Model alohida, moliya ko'rinishi birlashadi |
| dayoffs | **KEEP + MERGE (approval)** | Yagona approvals |
| tasks | **KEEP + SIMPLIFY** | 3 ta ko'rinish (tasks, dashboard, analytics) chegaralansin |
| notifications | **KEEP** | Markazlashgan |
| analytics | **KEEP + REPLACE** (ichki hisob) | Yagona agregat servisi |
| audit | **KEEP** | O'zgarishsiz |
| DEPRECATE | hozircha **yo'q** | Foydalanilmasligi isbotlanmagan; faqat takroriy URL'lar alias qilinadi |

## 4. Target navigation IA

### 4.1 OWNER - 7 bo'lim (talab qilingan)

| Bo'lim | Elementlar |
|---|---|
| Boshqaruv | Bosh sahifa, Tasdiqlash, Audit tarixi |
| Tashkilot | Xodimlar, Filiallar, Bo'limlar, Ishga qabul qilish |
| Ish vaqti | Davomat, Smenalar, Yuz tekshiruvi, Onlayn kuzatuv |
| Ish haqi va moliya | Oylik hisobi, Oylik hisoblash, Maoshlar, Bonuslar, Jarimalar, Moliya, Avanslar |
| Vazifalar | Vazifalar, Vazifa monitoringi |
| Analitika va hisobotlar | Analitika, Xodimlar analitikasi, Davomat analitikasi, Filiallar taqqoslama, Bo'limlar analitikasi, Unumdorlik, Unumdorlik analitikasi, Maosh analitikasi, Avanslar analitikasi, Dam olish analitikasi, Vazifa analitikasi, Hisobotlar |
| Tizim | Dam olish so'rovlari, Bildirishnomalar, Sozlamalar |

**Diqqat:** bu ro'yxat 35 ta leaf element beradi - "20–30 element" mezonidan yuqori.
Shuning uchun "Oylik hisobi" ota-element bo'lib, uning ichidagi 5 sahifa tab sifatida ochilishi tavsiya etiladi
(home hub allaqachon qilingan: `68b5c9e`). Shunda sidebar ko'rinadigan elementlar 30 taga tushadi.

### 4.2 MANAGER - 7 bo'lim

Talab qilingan tuzilma: Boshqaruv (2), Tashkilot (4, recruitment permission bilan), Ish vaqti (4),
Ish haqi va moliya (8, Dam olish so'rovi bilan), Vazifalar (2), Analitika va hisobotlar (7),
Tizim (2). Manager uchun OWNER'ning global funksiyalari (Audit tarixi, Xodimlar analitikasi,
Davomat analitikasi, Unumdorlik analitikasi, Maosh analitikasi, Vazifa analitikasi, Payroll yopish)
ochilmaydi - ular routerda ham, `guarded` bilan ham yo'q.

### 4.3 EMPLOYEE - 5 bo'lim

| Bo'lim | Elementlar |
|---|---|
| Bosh sahifa | Bosh sahifa |
| Ish vaqtim | Filiallar, Davomatim, Smenalarim, Yuz tekshiruvi |
| Mening ishlarim | Unumdorlik, Vazifalarim |
| Moliya va so'rovlar | Maoshim, Avanslarim, Dam olishlarim, Bildirishnomalar |
| Profil | Shaxsiy ma'lumotlar, Sozlamalar |

Hozirgi holatdan farq: `Filiallar` "Ish vaqti"ga ko'chadi; `Moliya` + `So'rovlar` birlashadi.
Yangi funksiya qo'shilmaydi.

## 5. Hozirgi 10 guruh → 7 bo'lim xaritasi

| Hozirgi guruh | Yangi bo'lim |
|---|---|
| Nazorat | Boshqaruv (+ Audit) |
| Xodimlar | Tashkilot |
| Davomat | Ish vaqti |
| Jamoa (analitika, hisobot) | Analitika va hisobotlar |
| Oylik | Ish haqi va moliya |
| Moliya | Ish haqi va moliya + Tizim (Dam olish so'rovi) |
| Ilova | Tizim |
| Xarita | Ish vaqti (Onlayn kuzatuv) |
| Rekruting | Tashkilot |
| Vazifalar | Vazifalar + Analitika (Vazifa analitikasi) |

## 6. Information Architecture tamoyillari

1. Bitta sahifa - bitta URL (kanonik), qolganlari alias/redirect.
2. Har bo'limda bir xil expand/collapse, active parent + active child.
3. Breadcrumb: `Panel / Bo'lim / Sahifa`.
4. Mobile drawer saqlanadi (sizning oldingi qaroringiz).
5. Qidiruv faqat mavjud route'larni topadi.
6. Terminologiya: OWNER va MANAGER bir xil nomlatadi; EMPLOYEE shaxsiy nomlatadi.
