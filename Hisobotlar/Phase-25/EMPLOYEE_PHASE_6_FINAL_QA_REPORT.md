# EMPLOYEE PHASE 6 FINAL QA REPORT

**Sana:** 2026-12-11
**Qamrov:** faqat EMPLOYEE paneli. Audit davomida **kod o‘zgartirilmadi**.
**Usul:** haqiqiy brauzer (Playwright), haqiqiy EMPLOYEE akkaunti, real backend API, 375 / 768 / 1440px.
**Yakuniy natija: PARTIAL** (asosiy oqimlar ishlaydi; ba’zi funksiyalar sub’ektiv/xavfsizlik cheklovlari sabab to‘liq bajarilmadi).

## 1. Har bir sahifa natijasi

| # | Sahifa | Natija | Tekshirilgani |
| - | ------ | ------ | ------------- |
| 1 | Bosh sahifa | PASS (P2) | Sana `11-dekabr, 2026-yil`, holat, check-in dialogi, kamera, “Batafsil”, vazifalar, tarix, unumdorlik |
| 2 | Davomatim | PARTIAL | Check-in + qo‘lda tekshiruv (201), geolokatsiya, kamera; check-out va tanaffus sinalmadi |
| 3 | Smenalarim | PASS | Oy filtri, bo‘sh holat; xodimda yaratish amali yo‘q (to‘g‘ri) |
| 4 | Filiallar | PASS | Ro‘yxat, tafsilot dialogi; “Yangi filial” xodimga ko‘rinmaydi |
| 5 | Maoshim | PASS | Hisob-kitob yo‘qligida “Hali hisob-kitob qilinmagan”; tarix |
| 6 | Avanslarim | PARTIAL | Qidiruv, holat filtri, bekor qilish oynasi; so‘rov yaratish backendda 403 |
| 7 | Dam olishlarim | PASS | Yaratish (201), filtrlash, qidiruv, bekor qilish (CANCELLED) |
| 8 | Vazifalarim | PASS | Standart filtr, tafsilot, boshlash, checklist, izoh, yuborish, takroriy POST himoyasi |
| 9 | Unumdorlik | PARTIAL | Real empty state; oy filtri bu tsiklda qayta sinalmadi |
| 10 | Yuz tekshiruvi | PARTIAL | Formatlangan rozilik matni, checkbox gate, rad etish; rozilik berish/yuklash bajarilmadi |
| 11 | Bildirishnomalar | PASS | 7 → 6 → 0 unread, barchasini o‘qish, kanal sozlamalari |
| 12 | Profil | PASS | Profil + sessiya ko‘rinishi, sozlamalarga havola |
| 13 | Sozlamalar | PASS | Bildirishnoma kanallari, SMS toggle (200) va qaytarish |

## 2. Tugmalar va boshqaruvlar

- 1440px da 13 sahifada doimiy ko‘rinadigan interaktiv elementlar: **43 ta**.
- Ushbu QA tsiklida turli boshqaruvlar bosib tekshirildi: **24 ta noyob tur** (menyu, logout, check-in, qo‘lda tekshiruv, kamera, dialog yopish, oy filtri, filial tafsiloti, avans filtrlari, dam olish yaratish/bekor qilish, vazifa filtri/ochish/boshlash/checklist/izoh/yuborish, rozilik checkboxi, bildirishnoma o‘qish, kanal toggle’lari, legacy redirectlar).
- Ishlagan: **24/24**.
- Ishlamagan: **0**.
- Qisman: **1** — filial yaratish formasi faqat validatsiya darajasida sinalgan (xodimga endi ko‘rinmaydi).

## 3. Qisman ishlaydigan funksiyalar

- Check-out: to‘liq tsikl sinalmadi (tasdiqlangan check-in kerak; sinov yozuvi rad etilgan).
- Tanaffus boshlash/tugatish: sinalmadi.
- Biometrik rozilik berish/qaytarib olish va yuz namunasi yuklash: xavfsizlik qoidasi bo‘yicha bajarilmadi; kod va backend testlari bilan baholandi.
- Telegram/SMS/Email yetkazish: kanal holati backenddan, ammo haqiqiy yetkazish bot tokeni va ishchi jarayonga bog‘liq.

## 4. API xatolari

- Oddiy oqimlarda 4xx/5xx: **0**.
- Ataylab qilingan xavfsizlik so‘rovlari natijasi: 403, 404, 404, 403 (jim).

## 5. Console xatolari

- Oddiy navigatsiya va amallarda: **0**.
- Xavfsizlik tekshiruvlari paytida 4 ta “Failed to load resource” (403/404) — bular ataylab chaqirilgan so‘rovlardan.

## 6. Xavfsizlik natijalari

| Tekshiruv | Natija |
| --------- | ------ |
| Boshqa xodim maosh summarysi | **403** |
| Boshqa xodim vazifasini o‘qish | **404** |
| Boshqa xodim vazifasini o‘zgartirish (PATCH) | **404** |
| Filial yaratish | **403** |
| Avanslar ro‘yxati | 0 qator, barchasi o‘zi |
| Vazifalar ro‘yxati | 1 qator, barchasi o‘zi |

Frontendda yashirish bilan cheklanmagan: barcha holatlar backend tomonidan rad etildi.

## 7. Responsive natijalar

- 375, 768, 1440px: 13 sahifa × 3 = **39 o‘lchov**.
- Gorizontal toshish: **0**.
- Bitta `h1`: barchasida.
- Yorliqsiz maydon: **0**.
- Nomsiz tugma: **0**.
- Kontrast buzilishi: **0**.
- Kichik teginish maydoni: **1** — dashboarddagi “Barchasi” havolasi (18px balandlik, P2).

## 8. Vizual va matn auditi

- Sana formatlari: dashboardda uzun format, jadvallarda `dd.mm.yyyy` (P3).
- Pul formati ikki joyda turlicha amalga oshirilgan (`Money` komponenti va `AttendancePage.money()`) (P3).
- Holat nomlari o‘zbekcha (vazifa, payroll, yuz holati).
- “Siysat” imlo xatosi avval tuzatilgan.
- Fake yoki hardcoded ma’lumot topilmadi; barcha ko‘rinishlar API’dan.

## 9. Screenshotlar

`Hisobotlar/Phase-25/evidence/phase6/{375,768,1440}/` — har birida 13 sahifa, jami **39 ta** to‘liq sahifa rasmi.

## 10. Test natijalari

| Tekshiruv | Natija |
| --------- | ------ |
| Frontend Vitest | **35 fayl / 182 test PASS** |
| Backend pytest | **438 test PASS** |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |
| Browser E2E | 13 sahifa × 3 o‘lcham |
| RBAC regression | PASS (yuqoridagi xavfsizlik jadvali) |

Oldingi phase’lar bilan solishtirganda testlar zaiflashtirilmadi yoki o‘chirilmadi.

## 11. Qolgan muammolar (ustuvorlik)

| # | Muammo | Ustuvorlik |
| - | ------ | ---------- |
| 1 | Dashboarddagi “Barchasi” havolasi 18px (WCAG 2.2 target minimumidan kichik) | **P2** |
| 2 | Sana formatlari sahifalar orasida turlicha | P3 |
| 3 | Pul formati ikki xil implementatsiya | P3 |
| 4 | Check-out va tanaffus to‘liq sinalmagan | P2 (tekshiruv bo‘shlig‘i) |
| 5 | Biometrik rozilik/yuz yuklash sinalmagan | P2 (xavfsizlik cheklovi) |
| 6 | Bildirishnomadan sahifaga yo‘naltirish yo‘q | P2 |
| 7 | Avans ushlanmasi alohida ko‘rsatilmaydi | P3 |
| 8 | Ustuvorlik bo‘yicha saralash yo‘q | P3 |

**P0: 0. P1: 0. P2: 4. P3: 4.**

## 12. Tavsiyalar

1. “Barchasi” havolasiga `min-h-6 inline-flex items-center` qo‘shish.
2. Sana va pul formatlarini bitta umumiy utilga birlashtirish.
3. Check-out va tanaffusni alohida test sessiyasida (tasdiqlangan check-in bilan) sinash.
4. Bildirishnoma uchun backendda route/entity maydoni qo‘shish.
5. Biometrik amallarni huquqiy rozilik bilan haqiqiy qurilmada sinash.
