# DATA ARCHITECTURE AUDIT

**Sana:** 2026-12-13
**Metod:** `backend/apps/*/models.py` klasslari va frontend `services/api/*` bo'yicha statik tahlil. Migration yaratilmadi, baza o'zgartirilmadi.
**[T]** = model nomlaridan tasdiqlangan, **[V]** = FK yo'nalishini chuqur tekshirish kerak.

## 1. Entity relationship map (domen bo'yicha)

```
IDENTITY / ORG
Role ← User → EmployeeProfile
User ↔ BranchMembership ↔ Branch (BranchRole)
User → EmployeeInvitation
Branch → Department
Branch → Geofence
Branch → AttendancePolicy

ATTENDANCE / SCHEDULING
User → AttendanceRecord → AttendanceEvent
AttendanceRecord → AttendanceVerification → (FaceVerificationResult?)
AttendanceRecord → AttendanceApproval
AttendanceRecord → BreakRecord
MonthlySchedule → Shift → AttendanceRecord?          [V]
ShiftTemplate → Shift
MonthlyScheduleStatus, ShiftStatus, AttendanceRecordStatus, AttendanceEventStatus

FACE
User → BiometricConsent
User → FaceEnrollment
User → FaceVerificationResult
VerificationStatus, ConsentStatus, LivenessStatus

PRODUCTIVITY
ProductivityMetric → ProductivityRule → ProductivityResult → ProductivitySnapshot
AttendanceRecord → ProductivityResult?                [V]

COMPENSATION / FINANCE
Branch → CompensationPolicy, CurrencyPolicy
User → SalaryProfile (SalaryType, ProrationMethod, SalaryStatus)
User → CompensationAdjustment (AdjustmentType, AdjustmentStatus)
Branch → PayrollPeriod → PayrollRecord → User
PayrollPeriod/PayrollRecord → CompensationLedgerEntry
User → Advance (AdvanceStatus)

REQUESTS / TASKS / SYSTEM
User → DayOff (DayOffType, DayOffStatus)
Task → TaskAssignment → User
Task → TaskChecklistItem → TaskChecklistProgress
Task → TaskComment
User → Notification; User → NotificationPreference
AuditLog (actor/entity generic)
Candidate → Branch?
```

## 2. Ma'lumot egalari (data ownership)

| Domen | Source of truth | Egasi (app) | Izoh |
|---|---|---|---|
| Xodim identiteti | `accounts.User` | accounts | Boshqa hamma `user_id` ga tayanadi |
| HR profili | `accounts.EmployeeProfile` | accounts | User bilan 1:1 |
| Filial doirasi | `BranchMembership` | accounts | MANAGER branch scope shu yerdan |
| Filial siyosati | `branches.AttendancePolicy` | branches | Davomat app o'qishi kerak, yozmasligi kerak |
| Davomat fakti | `AttendanceRecord`/`Event` | attendance | Faqat shu app yozadi |
| Yuz roziligi | `faceverification.BiometricConsent` | faceverification | Huquqiy manba |
| KPI | `productivity.ProductivityResult/Snapshot` | productivity | Analitika qayta hisoblamasligi kerak |
| Maosh shartnomasi | `SalaryProfile` | compensation | To'lov fakti emas |
| To'lov fakti | `CompensationLedgerEntry` | compensation | Moliyaviy yagona manba |
| Oylik davri | `PayrollPeriod/Record` | compensation | Ledger'ga bog'lanadi |
| Avans | `Advance` | advances | Ledger bilan solishtirilishi kerak |
| Dam olish | `DayOff` | dayoffs | Tasdiqlash holati bilan |
| Bildirishnoma | `Notification` | notifications | Yagona kanal modeli |
| Audit | `AuditLog` | audit | O'zgarmas jurnal |
| Vazifa | `Task` | tasks | Biriktirish/checklist bilan |

## 3. Takroriy ma'lumot / ikki manba

| # | Ma'lumot | Joylar | Baho |
|---|---|---|---|
| 1 | Unumdorlik KPI | `attendance/reports/productivity`, `productivity.ProductivityResult`, `analytics.productivity` | **Uchta ko'rinish** - drift xavfi [T/V] |
| 2 | Tasdiqlash holati | AttendanceApproval, AdjustmentStatus, PayrollStatus, DayOffStatus | To'rtta alohida model - domeni boshqa, pattern bir xil |
| 3 | VerificationStatus | attendance, faceverification | Nom takrori [T] |
| 4 | Maosh/mukofot/avans | SalaryProfile, CompensationAdjustment, Advance, LedgerEntry | Qisman ustma-ust, lekin biznes obyektlari boshqa |
| 5 | Filial siyosati | Branch detail + attendance sozlamalari UI | Yagona model, ikki UI |
| 6 | Bildirishnoma kanali | NotificationsPage + SettingsPage | Yagona API, ikki UI |

## 4. Ma'lumot oqimlari

### 4.1 Davomat oqimi
```
check-in/out -> AttendanceRecord + AttendanceEvent
             -> AttendanceVerification (GPS/face)
             -> AttendanceApproval (manager)
             -> reports/analytics -> productivity -> payroll proration [V]
```
Xavf: tasdiqlanmagan davomat payroll'ga ta'sir qilsa, ikki xil "ishlangan vaqt" paydo bo'ladi [V].

### 4.2 Payroll oqimi
```
CompensationPolicy + SalaryProfile + Adjustments + (Attendance) 
  -> PayrollPeriod.calculate -> PayrollRecord 
  -> submit -> approve -> close 
  -> CompensationLedgerEntry -> Notification
```
Xavf: `reopen` faqat CLOSED dan; PENDING'ni qaytarish yo'q.

### 4.3 Approval oqimi
```
4 ta alohida model -> 4 ta UI -> bitta "Tasdiqlash" sahifasida qisman ko'rinadi [V]
```
Maqsad: yagona `ApprovalRequest` ko'rinishi (yangi model shart emas, read-model bo'lishi mumkin).

### 4.4 Notification oqimi
```
business event -> Notification (DB) -> notifications/tasks.py (Celery)
            -> NotificationPreference (kanal) -> Telegram/Email/SMS/Push/In-app
```

## 5. Migration talab qiladigan o'zgarishlar

| O'zgarish | Migration | Risk |
|---|---|---|
| `VerificationStatus` ni umumiy enumga chiqarish | HA | LOW |
| KPI uchun yagona manba (productivity) va attendance reports'ni olib tashlash | HA (ma'lumot ko'chirish) | HIGH |
| Yagona approvals read-model/view | HA (view yoki model) | MEDIUM |
| Advance va Ledger o'rtasidagi bog'lanish (FK) | HA | MEDIUM |
| `PayrollPeriod` uchun PENDING→CALCULATED qaytarish ruxsati (audit bilan) | HA (status) yoki sof servis qoidasi | MEDIUM |
| NotificationPreference unique constraint | HA | LOW |

## 6. Migration talab qilmaydigan o'zgarishlar

- Nav bo'limlarini 7/7/5 ga qayta guruhlash.
- Kanonik URL + redirect/alias (D1, D2).
- Oylik hub tablari (allaqachon `68b5c9e`).
- Hisobot/analitika sahifalarini birlashtirilgan ko'rinishda berish (read-only).
- Breadcrumb, drawer, keyboard focus, active state.
- Frontend query key'larini birlashtirish (auth/me, branches).
- Tasdiqlash matni va dialog qo'shish (masalan payroll `8eeb73f`).

## 7. Xulosa

Ma'lumot arxitekturasi sog'lom: identitet `User` atrofida, har bir domen o'z modeliga ega, audit bor.
Asosiy xavf - **bir xil KPI/approval ma'lumotining bir nechta hisoblash joyi**. Buni migration bilan
tuzatishdan oldin dalil (ikki xil raqam) yig'ilishi kerak.
