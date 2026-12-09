# PHASE23 yakunlash: dizayn sweep, Humanizer, Face va polling

Sana: 2026-12-09  
Holat: dizayn tasdiqlangan; spec ko‘rib chiqish bosqichi.  
Yo‘l: architectural. Tasdiqlangan yondashuv: yaxlit ketma-ketlik.

## 1. Maqsad va kontekst

Foydalanuvchi `mini-app` + `backend` doirasida PHASE23 ning qolgan barcha ishlarini yakunlashni so‘radi. Avvalgi bosqichlarda PHASE22 va PHASE23 Stage1-4 bajarilgan, Stage5 Telegram/Celery qismi qisman bajarilib, `29ded8f` kommiti bilan push qilingan. Hozirgi ish ochiq qolgan talablar: UI/AI-matn sifati, Face verification, Telegram xabar qabul qilish, recruiting/tasks video boblarining amaliy ko‘rinishi, analytics kengaytmalari, backup/restore/retention va vizual/accessibility verifikatsiyasi.

Muvaffaqiyat mezoni: barcha amalga oshiriladigan talablar test va production verifikatsiyasi bilan yopiladi; amalga oshirib bo‘lmaydigan yoki foydalanuvchi ma’lumoti/planiga bog‘liq bo‘lganlar PARTIAL deb aniq qayd etiladi. Hech qanday bajarilmagan talab “bajarildi” deb yozilmaydi.

## 2. Foydalanuvchi qarorlari

1. Qolgan barcha ishlar, jumladan Face va Telegram bot doiraga kiritiladi (“Hammashi”).
2. Face uchun yozma huquqiy matnni foydalanuvchi beradi. Matn olinmaguncha Face deploy qilinmaydi va “qonunga mos” degan da’vo yo‘q.
3. Telegram bot **polling rejimida** ishlaydi. Incoming webhook talabi qabul qilinmagan; hisobotlarda “webhook” emas, “polling” deb yoziladi.
4. Dizayn yondashuvi tasdiqlangan: yaxlit ketma-ketlik.

## 3. Saqlanadigan qat’iy chegaralar

- `mini-app/DESIGN.md` o‘zgartirilmaydi. SHA: `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.
- Indigo palitrasi, Manrope + JetBrains Mono, 4px spacing, token nomlari, RBAC, branch scope, JWT/HMAC, migration history, Decimal payroll, `calculate_payroll_amounts`, append-only `AuditLog` va `CompensationLedgerEntry` o‘zgarishsiz.
- Mavjud testlar o‘chirilmaydi yoki kuchsizlantirilmaydi; yangi testlar qo‘shiladi.
- Foydalanuvchi yaratgan production test xodimlari va test ma’lumotlari faqat foydalanuvchi ko‘rsatmasi bilan o‘chiriladi.
- Ixtiro qilingan metric, guvohlik, logo yoki case-study soni yo‘q.
- Face haqida spoof-resistance, biometrik xavfsizlik yoki qonuniy muvofiqlik da’vo qilinmaydi.

## 4. Bosqichlar va texnik talablar

### Bosqich A. Hallmark polish va Humanizer copy sweep

- Hallmark deepi **polish**: layout, nav, komponent tizimi va `DESIGN.md` o‘zgarmaydi. Faqat sloplint/impeccable natijalari va tabiiy o‘qish muammolari tuzatiladi.
- Hozirgi o‘lchov: `impeccable detect --json mini-app/src` -> `[]`; Hallmark sloplint (app scope): 3 FAIL (gate 19, em/en dash) va 7 WARN (F1, to‘g‘ri apostrof).
- Tuzatishlar: barcha foydalanuvchi ko‘radigan `—` / `–` belgilarini vergul, ikki nuqta, nuqta yoki qavs bilan almashtirish; `O'`, `G'`, `so'rov`, `qo'sh`, `ma'lumot` kabi to‘g‘ri apostroflarni DESIGN.md talabi bo‘yicha `O‘`, `G‘`, `so‘rov`, `qo‘sh`, `ma‘lumot` shakliga keltirish.
- Humanizer qoidalari: qisqa va aniq fe’llar; xatoda sabab va qayta urinish/yo‘l; bo‘sh holatda keyingi harakat; umumiy ijobiy xulosa yo‘q; rule-of-three yo‘q; chatbot iboralari yo‘q; emoji, mexanik bold va reklama ohangi yo‘q; inglizcha Kod ichidagi texnik nomlar saqlanadi, lekin foydalanuvchi ko‘radigan inglizcha matnlar odam tiliga yoziladi.
- Kod sharhlari ham AI iboralaridan tozalanadi, lekin texnik aniqlik saqlanadi.
- Tekshiruv: Hallmark sloplint FAIL=0, WARN=0 yoki asoslangan waive; humanizer draft -> still-AI -> final; barcha UI testlar yashil.

### Bosqich B. Face verification module

- Yangi `apps/faceverification` ilovasi: `EnrollmentConsent`, `FaceEnrollment`, `FaceVerificationResult` (yoki ekvivalent adventure model), statuslar: `NOT_ENROLLED`, `PENDING`, `VERIFIED`, `REJECTED`, `DISABLED`.
- Consent matni foydalanuvchi tomonidan beriladi; kodda ixtiro qilingan huquqiy matn yo‘q. Status faqat foydalanuvchi tasdiqlagan matn bilan saqlanadi.
- Adapter interchangeable: embedding + geometry/liveness ajratilgan; mock adapter testlarda ishlatiladi. `liveness != PASS` -> `INCONCLUSIVE` va manual review.
- Raw face image saqlanmaydi, log/qayta ishlatish/API response da qaytarilmaydi; faqat shifrlangan template reference va audit.
- `AttendanceEvent` da `face_verification_status` `NOT_RUN` dan boshlanadi; Face ishga tushgach faqat tasdiqlangan status yoziladi.
- O‘chirish/retention: foydalanuvchi huquqiy matnida belgilangan muddat va tartib; u kelguncha retention amalga oshirilmaydi, PARTIAL deb yoziladi.
- Recipients: faqat OWNER + scoped MANAGER; EMPLOYEE faqat o‘z statusi/review havolasi. `apps/notifications/photo.py` recipient filteri qayta ishlatiladi.
- Gate: yozma matn + litsenziya tasdiqi olinmaguncha production Face ishga tushirilmaydi.

### Bosqich C. Telegram polling va bildirishnomalar

- `telegram-bot` jarayoni polling (`getUpdates`) rejimida ishlaydi; webhook URL o‘rnatilmaydi.
- `bot/main.py` dagi polling yo‘li asosiy qiladi; webhook kodi saqlanadi, lekin faol qilinmaydi.
- Real test: bitta ruxsatli test recipient bilan bot komandasi va javobi; maxfiy ma’lumotlar loglanmaydi.
- Notification pipeline (`create_notification` -> `transaction.on_commit` -> `deliver_notification`) saqlanadi; oldingi 17 ta regression test saqlanadi.
- Hisobotlarda webhook yo‘qligi va polling tanlangani aniq yoziladi.

### Bosqich D. Qolgan PHASE23 funksional ishlari

- Recruiting va tasks video boblarining mavjud domain bilan mos amaliy ekranlari: mock/case study emas, haqiqiy API va empty state.
- Analytics: Face success/failure, GPS success/failure, manual review, attendance trend; department va employee filterlari; ma’lumot yo‘q holatida `0` emas “Ma’lumot yo‘q”.
- Backup/restore/retention: mavjud infra imkoniyatlari bilan sinov; amalga oshirib bo‘lmaydigan qismi PARTIAL.
- Legal/labor-law: bonus/penalty, cancellation, reversal va Face retention bo‘yicha foydalanuvchi matni/izohi asosida hujjat; mustaqil yuridik xulosa yo‘q.

### Bosqich E. Verifikatsiya va yetkazib berish

- Hookmas web muhitda Impeccable detector qo‘lda bir marta ishlatiladi; Hallmark sloplint sweep va fresh-context finish review.
- Browser/axe/WCAG/CWV/screen-reader: mavjud browser vositalari bilan sinov; natija olinmasa INCONCLUSIVE deb yoziladi.
- Backend: 397+ test, ruff, format, check, spectacular --validate, makemigrations --check, migrate --plan.
- Frontend: vitest, typecheck, ESLint, prettier, build.
- Production: backend/celery-worker/celery-beat/polling bot deploy, read-only verify, migratsiya.
- Yakunda PHASE23 hisobotlari yangilanadi, commit va push qilinadi.

## 5. Ma’lumot oqimi va interfeyslar

- Face flow: consent -> enrollment -> verification attempt -> result; audit -> append-only `AuditLog`; notification -> status/review.
- Telegram flow: business event -> `safe_create_notification` -> `transaction.on_commit` -> `deliver_notification` -> aiogram send; polling bot faqat kirish xabarlarini qabul qiladi.
- UI flow: mavjud `/owner/*`, `/manager/*`, `/employee/*` marshrutlari saqlanadi; yangi ekranlar faqat real ma’lumot va real endpoint bilan qo‘shiladi.

## 6. Open decisions va xavflar

- Face yozma matni hali olinmadi. Bu bosqich B ning blockeridir.
- Polling tanlangani uchun incoming webhook va `url_set=true` verify qilinmaydi.
- Railway Free resurs limiti sabab alohida bot service yaratilmaydi; polling mavjud jarayonda yoki mavjud service ichida ishlaydi.
- Legal/labor-law xulosa berilmaydi; faqat foydalanuvchi bergan matn kiritiladi.
- Browser/axe natijalari olinmasa INCONCLUSIVE qoladi.

## 7. Qabul mezonlari

- Hallmark sloplint FAIL 0; Humanizer final matnda em/en dash yo‘q; barcha UI matnlar tabiiy Uzbek/Ingliz.
- Face matni olingach module, test va audit tayyor; olinmasa bu qism PARTIAL.
- Telegram polling real xabar qabul qilish testi muvaffaqiyatli; webhook da’vo yo‘q.
- Barcha test va quality gate yashil; production read-only verify; DESIGN SHA o‘zgarmagan.
- Hisobot PARTIAL holatni to‘g‘ri aks ettiradi; commit va push bajariladi.

## 8. Spec self-review

Placeholder yo‘q: yagona ochiq element foydalanuvchi bergan Face matni, u aniq blocker deb belgilangan. Ichki ziddiyat yo‘q: polling va webhook bir vaqtda faol emas. Scope bitta implementation plan uchun katta, lekin besh bosqichga bo‘lingan. Noaniqliklar (legal matn, webhook o‘rniga polling, retention) aniq qayd etilgan.
