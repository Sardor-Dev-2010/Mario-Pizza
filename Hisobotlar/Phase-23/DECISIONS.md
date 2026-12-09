# PHASE 23 — Tasdiqlangan qarorlar

Sana: 2026-12-08. Barcha qarorlar foydalanuvchi tomonidan bevosita tasdiqlangan; o‘z xohishimcha qaror qabul qilinmadi.

| # | Savol | Tasdiqlangan qaror |
|---|---|---|
| 1 | `/home/SardorDev2010/Downloads/Mario-Pizza.mp4` roli | **Spec sifatida**. Videodagi 10 bosqich, jumladan xodim qo‘shish, davomat jadvali, jarima/bonus hisobi, avans, kunlik tafsilot va Telegram xabarlari amalga oshiriladi. |
| 2 | Face/liveness texnologiyasi | **On-prem + almashtiriladigan adapter**. Open-source embedding va alohida liveness adapter. Tasdiqlanmagan liveness bo‘lsa, tizim to‘liq spoofing-resistant deb e'lon qilinmaydi. |
| 3 | Biometrik huquqiy siyosat | Foydalanuvchida bor; **yozma matn keyingi xabarda beriladi**. Olinmaguncha Face bosqichi boshlanmaydi va "qonunga mos" deb yozilmaydi. |
| 4 | Telegram bildirishnomalari | **Bot/webhook sozlashga ruxsat**. Railway’da telegram-bot servisi yaratilib, webhook o‘rnatilib real yuborish tekshiriladi. |
| 5 | Ish tartibi | **Avval read-only audit + plan, so‘ngra har bosqich foydalanuvchi tasdiqi bilan**. Tasdiqsiz keyingi bosqichga o‘tmayman. |
| 6 | Production ma’lumotlari | Test xodim yaratishga ruxsat. **Hozircha ularga tegmayman**; foydalanuvchi o‘chirishni aytganda o‘chiriladi. |
| 7 | Videodagi jarima formula | `5 400 000 / 27 / 8 / 60 = 416,67 so‘m/min`, `5 min × 416,67 = 2 083 so‘m`; bonus `60 daq × 1 000 = 60 000 so‘m`; yakuniy `200 000 + 60 000 − 2 083 = 257 917 so‘m`. **Videoni asos qilib mavjud payroll auditi orqali kengaytiriladi**; mavjud Decimal formulalar sababsiz o‘zgartirilmaydi. |
| 8 | Telegram’da yuz rasmi | Faqat **ruxsatli rollarga** (OWNER/MANAGER); EMPLOYEEga faqat status va review havolasi. Raw face image ochiq kanalga yuborilmaydi. |
| 9 | Test xodimlarni tozalash | Foydalanuvchi ko‘rsatmaguncha **hech qanday o‘chirish/deaktivatsiya qilinmaydi**. |

Videodan olingan qo‘shimcha faktlar (spec uchun):
- Xodim yaratish formasi: `Ism va families` (Aziz Karimov), `Telefon raqami` (+998), `Go‘lanma holati`, `Tug‘ilgan sana`; muvaffaqiyatda "Xodim muvaffaqiyatli qo‘shildi" xabari.
- Telegram bot xabarlari: xodim, kelish/ketish vaqti va ruxsatli view uchun verification kadrlari.
- Employee mobile: "Keldim, ketdim", "Kunlik tafsilot" (jami ish vaqti, haqiqiy ish vaqti, kech qolish, jarima summasi, berilgan avans, jami, qolgan).
- OWNER dashboard: vaqtida kelganlar, kelmaganlar, dam olish kunlari, kech qolganlar soni.
- Bonus/jarima dialog: turi (Bonus/Jarima), summasi, sababi; jarima sabablari: kech qolish, tashqariga chiqish, erta ketish.
- Maosh jadval ustunlari: "Maosh (Baza emas)", "Ish kun", "Ishlangan soat", "Jami ish haqqi (Hisoblangan)", "Oylik jarima va uning asosi".

| 10 | Plan | **Tasdiqlangan**. 0-bosqichdan boshlanadi, har bosqichdan keyin hisobot va tasdiq. |
| 11 | Face model | **On-prem, har bir model alohida tekshiriladi.** dlib library BSL-1.0; dlib-models repo CC0 hamma individual modelni tozalamaydi; `shape_predictor_68_face_landmarks.dat` iBUG 300-W restrictions sababli commercial use blocked pending permission; MediaPipe source Apache-2.0 lekin asset licenses alohida; hozir `MockFaceAdapter`; spoof-resistant da’vo yo‘q. |
| 12 | Celery | **Production’da ham tuzatishga ruxsat**. `packaging` qo‘shilib, worker/beat qayta ishga tushiriladi va `inspect ping` tasdiqlanadi. |
| 13 | Telegram rasm | **Barcha ruxsatli oluvchilar**: OWNER va tegishli MANAGER telegram_id. EMPLOYEE ga faqat status/review havolasi. |
| 14 | 27 kun / 8 soat | **Filial policy maydonlari** sifatida saqlanadi, migratsiya qo‘shiladi. |
| 15 | Video dagi «Go‘lanma» | Bu o‘qish xatosi ekan. Video 30-soniyasida maydon **«Qo‘shimcha raqam qo‘shish»** deb yozilgan. Shuningdek `Tug‘ilgan sana` (dd.mm.yyyy) bor. |
| 16 | Video ko‘lami | 10 bobning hammasi ichida-ichida ko‘chiriladi, UI/UX berilgan skilllar qoidalari bilan chiroyli qilinadi. |
