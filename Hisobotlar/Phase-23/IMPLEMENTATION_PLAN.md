# PHASE 23 — Implementation plan

Sana: 2026-12-08. Holat: **plan tasdiq kutmoqda**. Hech qanday Phase 23 kodi yozilmagan.

Bu plan `AUDIT_REPORT.md` va `DECISIONS.md` ga asoslangan. Har bir bosqich oxirida hisobot beraman va keyingisiga **siz tasdiqlamaguningizcha o‘tmayman**. Production’ga yozish (migratsiya, bot/webhook, deploy) alohida tasdiq bilan bajariladi.

## 0-bosqich. Ochiq qarorlar (bloklovchi)

| # | Nima kerak | Nima uchun bloklaydi |
|---|---|---|
| 1 | Yozma biometrik siyosat matni (rozilik, saqlash muddati, o‘chirish, maqsad) | Face enrollment UI va backend consent qoidalari shu matnga bog‘liq. Olinmaguncha "qonunga mos" deb yozmayman. |
| 2 | Face model litsenziyasi qarori | InsightFace kodi MIT, lekin modellar notijorat. Tijoriy foydalanish uchun vendor litsenziyasi yoki muqobil (dlib CC0 / DeepFace) tanlanishi kerak. |
| 3 | Celery worker dagi `No module named 'packaging'` muammosini tuzatishga ruxsat | Face inference va Telegram yetkazib berish Celery ga bog‘liq. |
| 4 | Telegram rasm qabul qiluvchi (qaysi OWNER/MANAGER telegram_id yoki guruh) | Rasm faqat ruxsatli rollarga yuboriladi, ochiq kanalga emas. |
| 5 | Video dagi `27 ish kuni × 8 soat` doimiy konstantami yoki filial konfiguratsiyasimi | Bonus/jarima summasi va payroll kengaytmasi shu qarorga bog‘liq. |
| 6 | Tug‘ilgan sana va qo‘shimcha telefon raqami | Video 30-soniyasida «Qo‘shimcha raqam qo‘shish» va `Tug‘ilgan sana` bor. Backend va frontend moslashtiriladi. |

## 1-bosqich. Geofence va unified verification asosi (backend)

Ma qsad: mavjud geofence va attendance primitivalarini yangi verification qatlami bilan birlashtirish, yangi hisoblash dvigateli yaratmaslik.

- `apps/branches`: geofence va attendance policy uchun yozish endpointlari, OWNER global, MANAGER faqat o‘z filiali.
- `apps/attendance`: `GPSStatus` enum va `gps_status` maydoni; `VerificationRecord` alohida model (face natijasi, GPS natijasi, method, reviewer, reason, timestamps). Face image yoki template bu modelga yozilmaydi.
- Check-in/check-out siyosati konfiguratsiyalanadi: qaysi verification talab qilinadi, check-out alohida.
- Idempotency va server timestamp saqlanadi; bir attendance uchun takroriy check-in bloklanadi.
- Xatolikda `MANUAL_REVIEW` va manager exception flow; ish vaqti yo‘qolmaydi.
- Testlar: haversine chegara, accuracy, mock location ehtimoli haqida shaffof izoh, status o‘tishlari, IDOR, branch isolation.
- Gate: `pytest` yashil, `makemigrations --check`, `spectacular --validate` Errors 0.

## 2-bosqich. Xodim onboarding va bir martalik parol (frontend + kichik backend moslashtirish)

- Backend `temporary_password` allaqachon qaytaradi. Frontend `EmployeeOnboardingDialog` da uni faqat lokal state da ko‘rsatish, Copy tugmasi, "faqat bir marta", "72 soat", "birinchi kirishda almashtiriladi" ogohlantirishlari.
- Hech qanday parol/raw token ni React Query cache, localStorage, sessionStorage yoki URL ga yozmaslik. Test bilan tasdiqlash.
- Video maydonlarini moslashtirish: `Tug‘ilgan sana` va `Qo‘shimcha raqam qo‘shish`.
- Muvaffaqiyat xabari videodagidek: "Xodim muvaffaqiyatli qo‘shildi".
- Gate: frontend testlar, typecheck, lint, format, build.

## 3-bosqich. Bonus, jarima va video formulasi

- Mavjud `CompensationAdjustment` ni kengaytirish: `bonus_type` va `penalty_type`/`reason_code`, tayyor sabablar (kech qolish, tashqariga chiqish, erta ketish). `DEDUCTION` turi advance va reversal uchun saqlanadi.
- `/api/v1/bonuses/` va `/api/v1/penalties/` mavjud service ustiga quriladi, yangi parallel subsystem emas.
- Video formula serverda hisoblanadi: `monthly / ish_kuni / soat / 60` va daqiqalik summa. Konstantalar 0-bosqich qaroriga ko‘ra config yoki fixed.
- Tasdiqlanmagan jarima payrollga kirmaydi. Huquqiy moslik tasdiqlanmaganligi hisobotda ochiq yoziladi.
- Frontend: bonus/jarima formasi, tayyor sabablar, izohli approve/reject, radar dialog, transaction history.
- Gate: payroll regression, ikki marta chegirma yo‘qligi, testlar.

## 4-bosqich. Kompensatsiya ledgeri, payroll tafsiloti va "Kunlik tafsilot"

- `PayrollRecord` tafsilotini strukturalash: base salary, ish kuni, ishlangan soat, hisoblangan ish haqqi, jarima/asosi, bonus, avans chegirmasi, gross, deductions, net. Mavjud JSON snapshot saqlanadi, yangi ustunlar qo‘shimcha.
- Append-only ledger yozuvlari va reversal/correction mexanizmi (mavjud `reverses` ga tayanadi).
- Employee "Kunlik tafsilot": jami ish vaqti, haqiqiy ish vaqti, kech qolish, jarima summasi, berilgan avans, jami, qolgan.
- EmployeeDetailPage da rolga mos moliyaviy tarix bo‘limi.
- Gate: payroll hisobi o‘zgarishsiz qolgan holatlarda avvalgi testlar yashil, yangi tafsilot testlari.

## 5-bosqich. Face enrollment va verification (0-bosqich qarorlaridan keyin)

- Yangi `apps/faceverification`: consent, enrollment status (`NOT_ENROLLED/PENDING/VERIFIED/REJECTED/DISABLED`), encrypted template reference, retention va deletion, audit.
- `VerificationBackend` protokoli va adapterlar: dlib yoki DeepFace asosiy, MediaPipe sifat/geometriya, ixtiyoriy passiv liveness signali. `liveness != PASS` bo‘lsa natija `INCONCLUSIVE`, manager review.
- Raw face image saqlanmaydi yoki minimal vaqtga cheklanadi, loglarga yozilmaydi, API response da qaytarilmaydi.
- OWNER/MANAGER enrollment status va verification natijasini ko‘radi; EMPLOYEE faqat o‘zi.
- Frontend: rozilik matni, kamera preview, yuz joylashuvi, progress, liveness holati, muvaffaqiyat/xato va review fallback.
- Gate: huquqiy matn kiritilgan, litsenziya tasdiqlangan, testlar yashil, "spoofing-resistant" da’vo qilinmaydi.

## 6-bosqich. Telegram bildirishnomalari

- `NotificationType` ga yangi turlar: enrollment, verification, manual review, temporary password, bonus, penalty, payroll, advance.
- Bot servisini Railway’da yaratish, webhook sozlash, real `send_message` tekshiruvu. Faqat ruxsatli OWNER/MANAGER ga verification kadrlari.
- Celery muammosi 0-bosqichda hal qilingan bo‘lishi shart.
- Production test xodim yaratishga ruxsat bor, lekin foydalanuvchi ko‘rsatmaguncha ular o‘chirilmaydi.

## 7-bosqich. Analytics kengaytmasi

- Face success/failure, GPS success/failure, manual review, attendance trend; department va employee filterlari; ma’lumot yo‘q holati `0` emas `Ma’lumot yo‘q` deb ko‘rsatiladi.
- Mavjud `AnalyticsShared`, `useAnalyticsFilters`, `scoped_branch_ids`, `RateCard`, `AttendanceDonutChart` qayta ishlatiladi.
- Gate: manager/OWNER scope, EMPLOYEE 403, testlar.

## 8-bosqich. Dizayn sifati va humanizer

- Skilllar talabi: `humanizer`, `impeccable`, `frontend-design`, `ui-ux-pro-max`, `hallmark`.
- `DESIGN.md` ga tegmaymiz. `globals.css` va `tailwind.config.ts` da mavjud nodavlat muammolar tuzatiladi: ok/ok-bg kontrasti, issiq qizil ranglar, `rounded-table`, chart seriyalari soni.
- Kartochka ichidagi kartochka va ierarxiyasiz stat gridlari yangi ekranlarda takrorlanmaydi.
- Matnlar oddiy, aniq, active voice, suniy intellekt belgilari (reklama ohangi, rule of three, em dash, generic positive conclusion) olib tashlanadi.
- Hallmark `sloplint` va qoidalari bilan tekshiruv; natija hisobotga yoziladi.

## 9-bosqich. Test, regression, deploy va hisobotlar

- Backend: model, serializer, API, permission, IDOR, status o‘tishlari, GPS masofa, face adapter mock, temporary password, bonus/penalty, payroll integratsiya, analytics.
- Frontend: komponent, forma, state, rol, filter, kamera mock, parol ko‘rsatish va xotiraga yozmaslik testlari.
- Quality gates: `pytest`, `ruff`, `manage.py check`, `makemigrations --check`, `spectacular --validate`, `npm test`, `typecheck`, `lint`, `format:check`, `build`.
- Deploy va read-only production verify; yozuv operatsiyalari alohida tasdiq bilan.
- Hisobotlar `Hisobotlar/Phase-23/` ichida, haqiqiy raqamlar va dalillar bilan.

## Bosqichlar bog‘liqligi

```
0 → 1 → 2 → 3 → 4
         0 → 5 → 6 → 7
              8 (har bir UI bosqichidan keyin)
              ↓
              9
```

1 va 2 mustaqil parallellashishi mumkin, lekin 5 faqat siyosat va litsenziya tasdiqlangandan keyin. 6 Celery tuzatilishiga bog‘liq. Har bosqich oxirida "tasdiqlaysizmi" deb so‘rayman.
