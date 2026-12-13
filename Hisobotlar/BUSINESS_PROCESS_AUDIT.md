# BUSINESS PROCESS AUDIT

**Sana:** 2026-12-13
**Cheklov:** kod o'zgartirilmadi. Har jarayon uchun ishtirokchilar, qadamlar va ortiqcha/nomuvofiq joylar ko'rsatilgan.
Belgi: **[T]** = kodda tasdiqlangan, **[V]** = tekshirish talab etiladi (kod shu bosqichda ochib ko'rilmagan).

## Rol ishtiroki (umumiy)

| Rol | Scope | Asosiy imkoniyatlar |
|---|---|---|
| OWNER | Global | Barcha filiallar, payroll yopish/qayta ochish, audit, xodimlar boshqaruvi |
| MANAGER | O'z filiali | Davomat, smenalar, tasdiqlash, o'z doirasidagi xodimlar, bonus/jarima |
| EMPLOYEE | Faqat o'zi | Davomat, smenalar, vazifalar, maosh/avans/dam olish so'rovlari, profil |

## 1. Xodim onboarding

**Qadamlar [T]:** Rekruting nomzodi → `EmployeesPage` "Xodim qo'shish" dialogi (ism, telefon, filial, lavozim, sanalar) → `POST /employees/` vaqtinchalik parol qaytaradi → ixtiyoriy Telegram taklif (`invitation_url`) → xodim telefon + vaqtinchalik parol bilan kiradi → `restricted` bo'lsa majburiy parol almashtirish (`LoginPage` setup).
**Ishtirok:** OWNER/MANAGER yaratadi; EMPLOYEE parolni almashtiradi.
**Muammolar:** vaqtinchalik parol bir marta ko'rsatiladi (yaxshi); lekin nomzod (`Candidate`) va taklif (`EmployeeInvitation`) ikki alohida yo'l bilan bir xil vazifani bajaradi **[T]** → bitta kanonik onboarding oqimi kerak. Dialog yopilgach parolni qayta ko'rish imkoni yo'q.

## 2. Xodim autentifikatsiyasi

**Qadamlar [T]:** Telegram initData HMAC yoki telefon+parol → JWT access/refresh → refresh blacklist. Birinchi kirishda parol almashtirish. Parol reset `employees/<uuid:employee_id>/` orqali.
**Muammolar:** mini-app brauzerda faqat DEV test rejimida ochiladi (production'da to'g'ri); refresh token sessionStorage'da. Alohida xato topilmadi.

## 3. Davomat check-in/check-out

**Qadamlar [T]:** EMPLOYEE "Ketganimni belgilash" → `POST attendance/check-in` (GPS geofens + ruxsat etilgan holat) → `AttendanceRecord`/`AttendanceEvent` → kerak bo'lsa `AttendanceVerification` (GPS/YUZ) → MANAGER `AttendanceApproval` tasdiq/rad → hisobotlar.
**Ishtirok:** EMPLOYEE yaratadi, MANAGER tasdiqlaydi, OWNER kuzatadi.
**Muammolar:** bir xil tasdiqlash mantig'i `ApprovalsPage`, davomat sahifasi va payroll jarayonida alohida-alohida **[T]**; yagona "Approvals" inbox kerak **[V]** qaysi turlar biriktirilgani.

## 4. Smena boshqaruvi

**Qadamlar [T]:** `ShiftTemplate` → `MonthlySchedule` → `Shift` yaratish; xodim "Smenalarim" ko'rinishi.
**Muammolar:** `ShiftsPage` bir xil komponent uch rol uchun (3 route) - bu takror emas, scope farqi. Jadval va davomat o'rtasidagi bog'lanish (shift → attendance record) `Shift` modeli orqali **[T]**, ammo UI'da alohida sahifalar.

## 5. GPS davomati

**Qadamlar [T]:** `Branch.Geofence` + `AttendancePolicy` → check-in da masofa tekshiriladi → `GPSStatus`/`VerificationStatus` → rad etilsa sabab.
**Muammolar:** GPS ruxsati brauzerda; offline/tunnel kompensatsiyasi yo'q **[V]**. Geofens va policy ikki joyda (branch detail + attendance) sozlanadi - yagona manba tavsiya etiladi.

## 6. Yuz roziligi va tekshiruvi

**Qadamlar [T]:** `BiometricConsent` (huquqiy matn) → `FaceEnrollment` → `FaceVerificationResult`; rozilikdan voz kechish `withdraw`.
**Muammolar:** lokal muhitda mock adapter [T]; real matching faqat production'da. Rozilik holati `attendance` va `faceverification` ga tegishli - mas'uliyat chegarasini aniqlashtirish kerak.

## 7. Vazifa yaratish va bajarish

**Qadamlar [T]:** OWNER/MANAGER `TaskManagementPage` → `Task` + `TaskAssignment` → xodim `MyTasksPage` → checklist/comment → tugatish → `TaskDashboardPage` monitoring → `TaskAnalyticsPage`.
**Muammolar:** vazifa holati va davomat/unumdorlikka ta'siri alohida hisoblanadi; uchta dashboard (tasks, monitoring, analytics) qisman ustma-ust **[V]**.

## 8. Oylik hisoblash (payroll)

**Qadamlar [T]:** `SalaryProfile` + `CompensationPolicy` + `CompensationAdjustment` → `PayrollPeriod` yaratish → `calculate` → `PayrollRecord`lar → `submit` (CALCULATED→PENDING_APPROVAL) → `approve` (PENDING→APPROVED, **yaratuvchi o'zi tasdiqlay olmaydi**) → `close` (faqat OWNER) → `reopen` (faqat CLOSED→DRAFT).
**Ishtirok:** MANAGER/OWNER yaratadi, boshqa foydalanuvchi tasdiqlaydi, OWNER yopadi.
**Kritik muammo [T]:** bitta OWNER bor tizimda o'zi yaratgan davrni o'zi tasdiqlay olmaydi (`payroll.py:329-330`) → tasdiqlash uchun ikkinchi OWNER yoki MANAGER kerak. Bu amalda bloklanish bo'lishi mumkin.
**Ikkinchi muammo:** `reopen` faqat CLOSED dan ishlaydi; xato yuborilgan PENDING davrni qaytarish yo'li yo'q (bugungi QA paytida aynan shu hol yuz berdi).

## 9. Bonus va jarima

**Qadamlar [T]:** `AdjustmentsPage` → `CompensationAdjustment` yaratish → `submit` → tasdiq/rad → bekor qilish (`cancel`, faqat to'lanmagan). Bonus va jarima bir sahifada URL filtri bilan.
**Muammolar:** payroll va adjustment ikkita alohida tasdiqlash zanjiri; yagona approvals markazi tavsiya etiladi.

## 10. Avans so'rovi

**Qadamlar [T]:** EMPLOYEE `MyAdvancesPage` → MANAGER/OWNER `AdvancesPage` → `Advance` modeli (holat, summa). `PayrollPage` ichida OWNER uchun embedded avans formasi bor.
**Muammolar:** avans `Advance`, `CompensationAdjustment` va ledger o'rtasida uch joyda ko'rinadi - yagona moliyaviy manba kerak.

## 11. Dam olish so'rovi

**Qadamlar [T]:** EMPLOYEE `MyDayOffsPage` → MANAGER/OWNER `DayOffsPage` tasdiq/rad.
**Muammolar:** `DayOffStatus` alohida; boshqa so'rovlar bilan bir xil tasdiqlash patternsi - yagona inbox.

## 12. Bildirishnomalar

**Qadamlar [T]:** Hodisa → `Notification` → kanal (`NotificationPreference`) → `notifications/tasks.py` (Celery) yetkazish. `safe_create_notification` helper markazlashtirilgan.
**Muammolar:** kanal tanlovi ikki UI'da (bildirishnomalar va sozlamalar) - bitta manba.

## 13. Hisobot va analitika

**Qadamlar [T]:** `analytics` agregat endpointlari (overview, workforce, attendance, productivity, tasks, compensation, branches/comparison, trends, departments, day-offs, advances) → frontend `CompensationAnalyticsPage` va boshqalar; Xlsx eksport `finance/xlsx` va `finance/send-telegram`.
**Muammolar:** KPI hisoblari domen app'larda ham (`attendance/reports/productivity`, `productivity`) takrorlanishi mumkin **[V]** - ikkita manba xavfi.

## Xulosa: ortiqcha bosqichlar

1. Ikkita onboarding yo'li (Candidate vs EmployeeInvitation).
2. To'rtta alohida tasdiqlash zanjiri (attendance, adjustments, payroll, day-offs).
3. Payroll'da yaratuvchi-tasdiqlovchi cheklovi tufayli jarayon to'xtashi.
4. PENDING davrni qaytarish yo'qligi.
5. Bir xil holat/KPI uchun bir nechta ko'rinish (dashboard, monitoring, analytics; finance, salaries, ledger).
