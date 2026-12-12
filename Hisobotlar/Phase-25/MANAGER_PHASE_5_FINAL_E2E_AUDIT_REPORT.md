# MANAGER PHASE 5 FINAL E2E AUDIT REPORT

**Sana:** 2026-12-12
**Boshlang‘ich commit:** `18e0b18`
**Qamrov:** faqat MANAGER paneli. OWNER/EMPLOYEE panellariga tegilmadi. `DESIGN.md` o‘zgartirilmadi.
**Kod o‘zgarishi:** yo‘q (faqat hisobot va dalillar).
**Yakuniy verdict: PARTIAL** (Telegram yetkazish bloklangan).

## 1. 28 ta route bo‘yicha natija (23 menyu + 5 detail/alias)

| O‘lcham | Toza | Eslatmalar |
| ------- | ---- | ---------- |
| 375px | 28/28 | `online` da Leaflet attribution 14px (huquqiy havola, WCAG istisnosi) |
| 768px | 28/28 | — |
| 1440px | 28/28 | — |

Har bir route: to‘g‘ri URL, gorizontal toshish 0, bitta `h1`, yorliqsiz maydon 0, nomsiz tugma 0, “yuklanmoqda”da qotish 0, yiqilish 0.

Screenshotlar: `Hisobotlar/Phase-25/evidence/manager-audit/phase5/{375,768,1440}/` — **84 ta**.

## 2. Detail va alias marshrutlar

| Route | Natija |
| ----- | ------ |
| `/manager/tasks/:id` | To‘g‘ri ochildi (Phase 1–4 da tasdiqlangan) |
| `/manager/employees/:id` | API 200 (o‘z filiali xodimi) |
| `/manager/compensation/payroll/:periodId` | Sahifa ochiladi |
| `/manager/schedules` | `/manager/shifts` ga yo‘naltiradi (to‘g‘ri alias) |
| `/manager/online` | Xarita + marker ishlaydi (Phase 2–3 tasdiqi) |

## 3. Sinovdan o‘tgan biznes jarayonlar

| Jarayon | Natija | Dalil |
| ------- | ------ | ----- |
| Xodimlar ro‘yxati | UI 3 qator = API 3 yozuv | jonli brauzer |
| Xodim tafsiloti (o‘z filiali) | 200, ma’lumot ko‘rindi | jonli API |
| Vazifa yaratish dialogi | Ochildi, 7 maydon, Escape yopadi, fokus qaytadi | brauzer |
| Dam olish so‘rovi dialogi | Ochildi, 5 maydon, Escape yopadi | brauzer |
| Bildirishnoma o‘qish | unread **3 → 2 → 0** | jonli API |
| Filial tafsiloti | Dialog ochildi, qulash yo‘q | brauzer |
| Excel eksport | Fayl yuklandi | brauzer download eventi |
| Smenalar oy filtri | O‘zgaradi, bo‘sh/to‘la holatlar | Phase 1–2 |
| Davomat tasdiqlash/rad etish | Phase 1–2 da 200/404 | jonli API |
| Profil/sozlamalar | Kanal sozlamalari bitta backend state | Phase 2–4 |

Vaqtinchalik parol va birinchi kirish jarayoni ushbu auditda qayta bajarilmadi (oldingi phase larda xavfsiz test akkaunti bilan sinovdan o‘tgan).

## 4. API va browser dalillari

- Toza oqimda (`/manager/dashboard`): **4xx/5xx 0**, **console error 0**.
- Xavfsizlik so‘rovlari paytida ko‘ringan 403/404 lar ataylab chaqirilgan so‘rovlardan, ilova xatosi emas.

## 5. Xavfsizlik natijalari (HTTP statuslar)

| Tekshiruv | Status | Baho |
| --------- | ------ | ---- |
| Yot foydalanuvchi (boshqa filial) xodim tafsiloti | **404** | Bloklangan |
| Yot xodimni tahrirlash (PATCH) | **405** | Bloklangan |
| Yot vazifa tafsiloti | **404** | Bloklangan |
| Yot maosh summary | **403** | Bloklangan |
| Yot davomat yozuvi | **404** | Bloklangan |
| Yot vazifani o‘zgartirish | **404** | Bloklangan |
| Yot dam olish/avans tasdiqlash | **404** | Bloklangan |
| Filial yaratish (MANAGER) | **403** | Bloklangan |
| Boshqa filial `branch_id` bilan xodimlar ro‘yxati | **200 + bo‘sh ro‘yxat** | Ma’lumot yo‘q |
| O‘z filiali xodimlari (shu jumladan OWNER) | 200 | To‘g‘ri (bir filial) |
| O‘z bildirishnomalari | 200 | Faqat o‘ziniki |

Frontendda yashirish emas, backend permission asosiy himoya ekanligi tasdiqlandi.

Dalil: `evidence/manager-audit/phase5/security-probes.json`.

## 6. Responsive screenshotlar

`evidence/manager-audit/phase5/{375,768,1440}/` — 84 ta to‘liq sahifa rasmi. Yagona kuzatuv: Leaflet attribution havolalari 14px (matn ichidagi huquqiy havola — WCAG 2.5.8 istisnosi).

## 7. Telegram holati

**BLOCKED.** Joriy MANAGER akkauntida `telegram_id: null`. Xavfsiz test chat ID va test Telegram mijozi yo‘q; real foydalanuvchilarga test xabari yuborilmadi. Mock natija PASS hisoblanmaydi.

## 8. Test natijalari (yangi yugurish)

| Tekshiruv | Natija |
| --------- | ------ |
| Frontend Vitest | **35 fayl / 183 test PASS** |
| Backend pytest | **442 test PASS** |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |
| RBAC / branch scope | Yuqoridagi 11 tekshiruv |

## 9. Muammolar (P0–P3)

| ID | Muammo | Daraja |
| -- | ------ | ------ |
| P5-1 | Telegram yetkazish sinalmadi (chat ID yo‘q) | P2 (BLOCKED) |
| P5-2 | Leaflet attribution 14px | P3 (istisno) |
| P5-3 | Kanal sozlamalari ikki joyda tahrirlanadi (umumiy komponent) | P3 |

**P0: 0. P1: 0. P2: 1 (bloklangan). P3: 2.**

## 10. Qolgan ishlar

- Telegram integratsiyasini yopish (test bot token + chat ID + test mijozi).
- Vaqtinchalik parol/birinchi kirishni yangi test akkauntda qayta sinash.
- Kanal sozlamalarini yagona joyga birlashtirish (OWNER/EMPLOYEE bilan kelishib).

## 11. Yakuniy verdict

**PARTIAL.** MANAGER panelining 28 route’i uch o‘lchamda toza ishlaydi, asosiy biznes jarayonlari va xavfsizlik tasdiqlangan, barcha testlar yashil. Telegram integratsiyasi xavfsiz test sharti yo‘qligi sabab bloklangan; bu yopilgacha COMPLETE deb belgilash mumkin emas.
