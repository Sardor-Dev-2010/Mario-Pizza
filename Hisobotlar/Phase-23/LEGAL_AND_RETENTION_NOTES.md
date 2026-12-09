# Huquqiy va retention izohlari

Holat: **PARTIAL**. Ushbu hujjat yuridik xulosa emas. Faqat kodda qanday cheklovlar borligini va foydalanuvchidan kutilayotgan materiallarni yozadi.

## 1. Face

- Foydalanuvchi bergan loyiha biometrik rozilik matni `docs/legal/BIOMETRIC_CONSENT_UZ.md` da saqlandi; alohida `docs/legal/BIOMETRIC_RETENTION_POLICY.md` va `docs/legal/BIOMETRIC_REFUSAL_PROCESS.md`.
- Hujjat holati “Loyiha — huquqiy tekshiruv va tasdiqlash talab qilinadi”. Kodda yangi huquqiy matn, qonun nomi yoki jazo ixtiro qilinmadi.
- `BiometricConsent`: versioned consent, status, SHA-256 hash, timestamps, method; grant / withdraw / refusal; audit.
- `FACE_CONSENT_TEXT_PATH` bo‘sh yoki fayl yo‘q bo‘lsa, `load_consent_text()` `ImproperlyConfigured` qaytaradi; `enroll_employee()` va `verify_attendance_face()` fail-closed ishlaydi; stale consent version bloklanadi.
- `delete_biometric_data()` idempotent; app-owned template/artifacts/temp/storage/cache purge; `FaceVerificationResult` o‘chiriladi; attendance + payroll saqlanadi. Known restricted model check `shape_predictor_68_face_landmarks.dat`.
- `template_reference` HMAC-SHA256 digest. Raw face image, raw scanner frame, face template va shaxsga oid tasvir log, API response, audit yoki front-end storage’ga yozilmaydi. Scanner frame faqat explicit action’da in-memory.
- `FaceScanner` employee check-in; manual check-in alternative. `MockFaceAdapter` real face matching / liveness emas.
- `face_verification_status` `NOT_RUN` dan boshlanadi; faqat service natijasi bilan o‘zgaradi; `INCONCLUSIVE` / `REJECTED` manual review; manual check-in alohida.
- Spoof-resistance, biometrik xavfsizlik, qonunga muvofiqlik yoki “GDPR/HIPAA” kabi da’volar yo‘q. Hozir local test, production’da Face ishga tushirilmadi.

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

- `BIOMETRIC_RETENTION_POLICY`: alohida qonuniy review; faol mehnat + amaldagi rozilik, rozilik qaytarib olinganda to‘xtatilish, mehnat tugaganda ko‘rib chiqilish; boshqa qonuniy asos yo‘q bo‘lsa qonun talab muddatlari; davomat/maosh alohida.
- Taklif etilayotgan ichki texnik muddat: trigger’dan keyin 3 kalendar kun, lekin huquqshunos tasdiqi shart. Application `withdraw_consent()` trigger’da idempotent deletion chaqiradi; alohida scheduler ixtiro qilinmagan.
- Backup/restore/retention sinovi olinmadi; external backup/replica/cache/object-storage erasure holati INCONCLUSIVE; holat PARTIAL.
- Production test ma’lumotlari va test employee’lar foydalanuvchi ko‘rsatmaguncha o‘chirilmaydi. Local test accounts faqat lokal development DB uchun `seed_test_accounts`, production uchun emas.

## 5. Foydalanuvchidan kutilayotgan

1. Face rozilik va retention matni (fayl yoki matn ko‘rinishida).
2. dlib/MediaPipe litsenziya/model asset tasdiqi.
3. Agar xohlasa, legal/labor-law tekshiruvi natijasi yoki mutaxassis xulosasi.
4. Production deploy va real polling testi uchun tasdiq.
