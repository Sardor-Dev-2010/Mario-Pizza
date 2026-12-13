# DUPLICATION AND COMPLEXITY AUDIT

**Sana:** 2026-12-13
**Metod:** router'dagi komponent→route xaritasi, backend URL xaritasi, model nomlari va API modullari.
**[T]** = kodda tasdiqlangan, **[V]** = qo'shimcha tekshirish kerak (bu bosqichda chuqur ochilmagan).

## 1. Frontend route→komponent takrorlari

Router'da bir komponent bir nechta route'da turadi:

| Komponent | Route soni | Baho |
|---|---|---|
| `AdjustmentsPage` | 6 | **Qisman takror:** `/bonuses`, `/penalties`, `/compensation/adjustments` (× 2 panel). Bitta sahifa URL bo'yicha filtrlaydi - bu ataylab qilingan, lekin 3 xil nom chalkashtiradi. |
| `SettingsPage` | 4 | Rol bo'yicha - takror emas. |
| `PayrollPage` | 4 | **Takror:** `/payroll` va `/compensation/payroll` (owner+manager). |
| `AttendanceAnalyticsPage` | 2 | **Ha`qiqiy takror:** `/owner/attendance` va `/owner/analytics/attendance` **bir xil komponent**. |
| `BranchesPage`, `ShiftsPage`, `FaceEnrollmentPage`, `NotificationsPage`, `ProductivityPage`, `TaskDetailPage`, `TaskDashboardPage` | 3 | Rol bo'yicha - takror emas. |
| `SalaryManagementPage` | 2 | Owner va manager - scope farqi, takror emas. |

**Dalil:** `mini-app/src/app/router/index.tsx`; `AttendanceAnalyticsPage` 98-qator (`attendance`) va 123-125-qatorlar (`analytics/attendance`).

## 2. Har topilma bo'yicha tahlil

### D1. Davomat analitikasi ikki URL'da
1. **Manzil:** `mini-app/src/app/router/index.tsx:98,123-125`.
2. **Vazifasi:** OWNER davomat analitikasi.
3. **Takrorlanadi:** o'zi bilan (bir panel ichida).
4. **Haqiqiy takrormi:** ha - bir xil komponent, bir xil API.
5. **Soddalashtirish:** kanonik `/owner/analytics/attendance`; `/owner/attendance` alias/redirect.
6. **Risk:** LOW.

### D2. Payroll ikki URL'da
1. **Manzil:** `router/index.tsx` (`payroll` va `compensation/payroll`, owner+manager).
2. **Vazifasi:** maosh davrlari.
3. **Takrorlanadi:** o'zi bilan.
4. **Haqiqiy takrormi:** ha.
5. **Soddalashtirish:** kanonik `/payroll`; `compensation/payroll` alias. Detail route (`.../:periodId`) saqlanadi.
6. **Risk:** LOW.

### D3. Bonus/Jarima/Tuzatish bitta sahifa
1. **Manzil:** `AdjustmentsPage` route'lari.
2. **Vazifasi:** `BONUS`/`DEDUCTION` filtri.
3. **Takrorlanadi:** o'zi bilan.
4. **Haqiqiy takrormi:** yo'q - biznes ko'rinishlari farq qiladi.
5. **Soddalashtirish:** bitta "Bonus va jarimalar" sahifasi + tab; URL'lar alias sifatida saqlanadi.
6. **Risk:** LOW.

### D2b. `SalaryManagementPage` (owner/manager)
Haqiqiy takror emas: owner global, manager filial doirasida. Lekin manager uchun route avval yo'q edi (tuzatildi, `8eeb73f`).

## 3. Backend takrorlanishlari

### B1. Unumdorlik KPI ikki joyda
1. **Manzil:** `backend/apps/attendance/urls.py` (`reports/productivity/`) va `backend/apps/productivity/urls.py` (`metrics/`, `results/`, `snapshots/`).
2. **Vazifasi:** ish unumdorligini hisoblash.
3. **Takrorlanadi:** productivity app bilan.
4. **Haqiqiy takrormi:** **[V]** - formulalar solishtirilmagan.
5. **Soddalashtirish:** bitta KPI servisi (productivity) va attendance faqat xom davomat bersin.
6. **Risk:** HIGH (ikki xil raqam chiqsa ishonch buziladi).

### B2. Moliyaviy eksport ikki joyda
1. **Manzil:** `analytics/urls.py` (`finance/xlsx/`, `finance/send-telegram/`) va frontend `reportsApi` (`features/reports`).
2. **Vazifasi:** moliyaviy hisobot.
3. **Takrorlanadi:** reports moduli.
4. **Haqiqiy takrormi:** **[V]**.
5. **Soddalashtirish:** bitta eksport servisi, analitika faqat agregat bersin.
6. **Risk:** MEDIUM.

### B3. Maosh hisoboti ikki joyda
1. **Manzil:** `compensation/urls.py` (`reports/<str:report>/`) va `analytics/urls.py` (`compensation/`).
2. **Vazifasi:** maosh agregatlari.
3. **Haqiqiy takrormi:** **[V]** - biri xom, biri agregat bo'lishi mumkin.
4. **Soddalashtirish:** analitika yagona agregat manbasi.
5. **Risk:** MEDIUM.

### B4. Avans uch manbada
1. **Manzil:** `advances` app (`Advance`), `compensation` (`CompensationAdjustment`, `CompensationLedgerEntry`), `PayrollPage` ichidagi avans formasi.
2. **Haqiqiy takrormi:** yo'q - avans alohida biznes obyekti.
3. **Soddalashtirish:** yagona moliyaviy ledger ko'rinishi; model birlashtirish shart emas.
4. **Risk:** MEDIUM (pul oqimi chalkashmasin).

### B5. `VerificationStatus` ikki appda
1. **Manzil:** `attendance/models.py` va `faceverification/models.py`.
2. **Haqiqiy takrormi:** nomi bir xil, domeni boshqa.
3. **Soddalashtirish:** umumiy enum moduliga chiqarish (migration talab qiladi).
4. **Risk:** LOW.

### B6. Tasdiqlash logikasi 4 joyda
`AttendanceApproval`, `AdjustmentStatus`, `PayrollStatus`, `DayOffStatus` - har birida o'z holat mashinasi. Bu **to'liq takror emas**, lekin bir xil approval pattern. Yagona `ApprovalRequest` abstraksiyasi (yoki umumiy servis) tavsiya etiladi. **Risk:** MEDIUM.

## 4. Frontend form/dialog/komponent takrorlari

- Umumiy primitivlar allaqachon markazlashgan: `components/ui/{button,dialog,input,card,badge,feedback}`, `components/data-display`, `utils/{format,labels,cn}` - takror yo'q.
- Formalar domen bo'yicha: `AdjustmentForm`, `SalaryForm`, `PeriodForm` - maydonlari o'xshash (xodim, filial, summa, sana), lekin qoidalari farq. Umumiy `MoneyEmployeeBranchFields` tavsiya etiladi. **Risk:** LOW.
- `CHANNEL_LABELS`, `statusLabel` kabi lokal xaritalar markazlashtirilgan - yaxshi.

## 5. Takroriy API requestlar

- Har sahifa ochilishida `GET /auth/me/` ikki marta ketadi (backend loglarida kuzatilgan). Sabab: ikki komponent/session effect. **Risk:** LOW (dev'da StrictMode kuchaytirishi mumkin), lekin productionda ham bo'lsa tuzatish kerak.
- `branches/?is_active=true` turli query key'lar bilan bir nechta sahifada so'raladi. React Query bir kalit ichida dedupe qiladi; kalitlarni birlashtirish tavsiya etiladi. **Risk:** LOW.

## 6. Xulosa

Jami 6 backend va 3 frontend takror topildi; ulardan **3 tasi isbotlangan** (D1, D2, B1 ehtimoli yuqori),
qolganlari qo'shimcha tekshiruv talab qiladi. Model birlashtirish talab qiladigan yagona topilma - B5.
