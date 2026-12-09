# Huquqiy va retention izohlari

Holat: **PARTIAL**. Ushbu hujjat yuridik xulosa emas. Faqat kodda qanday cheklovlar borligini va foydalanuvchidan kutilayotgan materiallarni yozadi.

## 1. Face

- Foydalanuvchi qarori: Face enrollment uchun yozma huquqiy matnni u beradi.
- Matn hali olinmadi. Shu sabab:
  - `FACE_CONSENT_TEXT_PATH` bo‘sh yoki fayl yo‘q bo‘lsa, `load_consent_text()` `ImproperlyConfigured` qaytaradi;
  - `enroll_employee()` va `verify_attendance_face()` fail-closed ishlaydi;
  - production’da Face ishga tushirilmadi.
- Kodda ixtiro qilingan rozilik matni, qonun nomi, muddat yoki jazo yo‘q.
- `template_reference` HMAC-SHA256 digest. Raw face image, face template va shaxsga oid tasvir log, API response, audit yoki front-end storage’ga yozilmaydi.
- `face_verification_status` `NOT_RUN` dan boshlanadi; faqat tasdiqlangan service natijasi bilan o‘zgaradi.
- Spoof-resistance, biometrik xavfsizlik, qonunga muvofiqlik yoki “ GDPR/HIPAA” kabi da’volar yo‘q.

## 2. Bonus, penalty, cancellation, reversal

- Bonus/Penalty statuslari: `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`, `PAID`.
- `cancel_adjustment()` faqat `DRAFT`, `PENDING`, `APPROVED` dan `CANCELLED` ga o‘tadi; `PAID` bekor qilinmaydi; `REJECTED` yopiq hisoblanadi.
- Har bir o‘tish append-only `AuditLog` va `CompensationLedgerEntry` bilan yoziladi; hard delete yo‘q.
- `PAID` yozuvlar payroll summariga jimgina qayta kiritilmaydi.
- Mehnat qonunchiligi bo‘yicha yakuniy xulosa yo‘q; buning uchun foydalanuvchi yoki mutaxassis tasdiqi kerak.

## 3. Telegram

- Foydalanuvchi polling rejimini tanladi.
- Incoming webhook ishlatilmaydi; shuning uchun webhook maxfiyligi, secret token va URL tekshiruvi mavzusi yopiq deb hisoblanmaydi.
- Bildirishnomalarda temporary password, telegram token, raw secret yoki shaxsga oid kadr yuborilmaydi.

## 4. Retention va backup

- Face retention foydalanuvchi matniga bog‘liq bo‘lgani uchun hali amalga oshirilmadi.
- Backup/restore/retention sinovi olinmadi; holat INCONCLUSIVE.
- Test ma’lumotlari foydalanuvchi ko‘rsatmaguncha o‘chirilmaydi.

## 5. Foydalanuvchidan kutilayotgan

1. Face rozilik va retention matni (fayl yoki matn ko‘rinishida).
2. dlib/MediaPipe litsenziya/model asset tasdiqi.
3. Agar xohlasa, legal/labor-law tekshiruvi natijasi yoki mutaxassis xulosasi.
4. Production deploy va real polling testi uchun tasdiq.
