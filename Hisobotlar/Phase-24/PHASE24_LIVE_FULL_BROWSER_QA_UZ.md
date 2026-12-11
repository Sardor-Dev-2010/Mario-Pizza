# PHASE 24 — To‘liq jonli brauzer QA (qo‘lda)

**Sana:** 2026-12-11
**Muhit:** lokal stack (`mini-app` Vite `:5174`, Django API `:8001`), haqiqiy telefon + parol bilan kirish.
**Usul:** Playwright MCP brauzeri orqali qo‘lda bosish; hech qanday test skripti yozilmagan.
**Akkauntlar (faqat lokal):** OWNER `+998900000001`, MANAGER `+998900000002`, EMPLOYEE `+998900000003`.

## Qamrov

| Panel    | Ochilgan sahifa | Natija                 |
| -------- | --------------- | ---------------------- |
| EMPLOYEE | 12              | Hammasi ochildi, xato yo‘q |
| MANAGER  | 24              | Hammasi ochildi, xato yo‘q |
| OWNER    | 30              | Hammasi ochildi, xato yo‘q |
| **Jami** | **66**          | **0 ta haqiqiy sahifa xatosi** |

Har bir sahifada sarlavha, yuklanish holati va xatolik matni tekshirildi. Brauzer konsoli oxirida: **0 error, 0 warning**.

## Qo‘lda bosib sinash

- Login / logout: uchala rol bilan qayta kirish ishladi.
- Hamburger yon menyusi: telefon va desktopda ochiladi, barcha bo‘limlar ko‘rinadi, pastki tab bar yo‘q.
- Moliya: `Hammasi` / `Jarima` filtrlari (aria-pressed holati to‘g‘ri o‘zgaradi).
- Excel yuklab olish: MANAGER sifatida haqiqiy `moliya-hisoboti.xlsx` fayli yuklandi.
- Telegramga yuborish: chat ID yo‘qligida tugma endi **disabled** va “Telegram chat ID mavjud emas” izohi ko‘rinadi.
- “Yangi vazifa” dialogi (375px): ekrandan chiqmaydi, pastga skroll qilindi, “Yaratish” tugmasi ko‘rindi, sarlavha qotib turadi, `Escape` yopadi, fokus “Yangi vazifa” tugmasiga qaytadi, qayta ochiladi.
- “Yangi tuzatish” dialogi: ochildi, `Escape` bilan yopildi, fokus qaytdi.
- “Xodim qo‘shish” dialogi (1440×900): balandligi 792.5px, `Escape` yopadi, fokus qaytadi.
- Xodim check-in: “Kelganimni belgilash” → “Joylashuvni tasdiqlang” dialogi → yuz skaneri kamerasi ochildi (“Kadrni olish” tugmasi ko‘rindi).
- Geolokatsiya: brauzer haqiqiy koordinatalarni qaytardi (kenglik 41.340109, uzunlik 69.323981, aniqlik ~12.6 km — IP asosidagi aniqlik) va dialog ularni ko‘rsatdi; koordinatalar filial chegarasi bilan serverda tekshirilishi dialogda yozilgan.
- Bildirishnomalar: “Barchasini o‘qilgan qilish” 0 o‘qilmagan xabar bo‘lganda disabled — to‘g‘ri xatti-harakat.

## Topilgan va tuzatilgan nuqsonlar

1. **Manager dashboard juda uzun edi** (foydalanuvchi shikoyati). Qayta tuzildi: 4 asosiy KPI + donut + tendensiya + davomat jadvali yuqorida, qolgan barcha ko‘rsatkichlar, vazifalar, filiallar, tasdiqlash navbati va faoliyat yig‘iladigan “Batafsil ko‘rsatkichlar…” bo‘limiga o‘tkazildi.
   - Desktop: **2864px → 1075px**
   - Telefon: **5499px → 1420px**
   - Owner dashboard bu o‘lchovda allaqachon qisqa: 900px desktop, 1517px telefon.
2. **Telegram yuborishda 400 konsol xatosi**: chat ID yo‘q foydalanuvchida so‘rov yuborilardi. Endi tugma disabled va sabab ko‘rsatiladi.
3. **“Ish jadvali” menyu dublikati**: “Smenalar” bilan bir xil `ShiftsPage` ni ochardi. Menyudan olib tashlandi (OWNER panelida 30 → 29 havola). `/schedules` route moslik uchun qoldirildi.
4. **Ruff F405** `config/settings/development.py` da `BASE_DIR` star import orqali ishlatilgan edi — aniq import qo‘shildi.

## Yolg‘on signallar (xato emas)

- `/face` sahifalarida “xatolik” so‘zi **biometrik rozilik matni** ichida uchraydi; “yuklanmadi” esa “Yuz namunasi hali yuklanmadi” degan haqiqiy bo‘sh holat.
- Avans sahifasida yashirin tasdiqlash tugmalari sahifa matnida ko‘rinmaydi (faqat dialog ichida).

## Dalillar

`Hisobotlar/Phase-24/evidence/live/` — 14 ta screenshot:

`01-login`, `02-owner-dashboard-desktop`, `03-owner-phone-drawer`, `04-owner-finance-phone`, `05-owner-task-dialog-phone`, `06-owner-task-dialog-scrolled-phone`, `07-owner-online-phone`, `08-manager-dashboard-desktop` (tuzatishdan oldin), `09-employee-dashboard-phone`, `10-employee-phone-drawer`, `11-manager-dashboard-compact-phone` (tuzatishdan keyin), `12-manager-adjustment-dialog-phone`, `13-employee-checkin-dialog-phone`, `14-employee-face-scanner-phone`.

## Darvozalar

- `mini-app/DESIGN.md` SHA o‘zgartirilmagan: `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a`.
- Frontend: Prettier PASS, TypeScript PASS, ESLint PASS, Vitest **31 fayl / 155 test PASS**, build PASS.
- Backend: Ruff PASS, `manage.py check` PASS, pytest **431 test PASS** (host venv, dev-server DB muhiti).
  - Eslatma: eski backend konteynerida `openpyxl` o‘rnatilmagan va repo `docs/` konteynerga mount qilinmaganligi uchun 8 ta test muhit sababli yiqiladi (finance eksport, biometric consent, licensing) — bu kod regressiyasi emas. Host venvda hammasi o‘tadi.

## Cheklovlar

- Face ID faqat `MockFaceAdapter` bilan sinovdan o‘tdi; haqiqiy yuz moslashtirish va liveness ishlab chiqarishda hali yo‘q.
- Geolokatsiya brauzer ruxsatiga bog‘liq; lokal testda IP asosidagi past aniqlik (~12.6 km) qaytdi.
- Biometrik rozilik matni huquqiy tekshiruvdan o‘tmagan; “to‘liq muvofiq” deb aytilmaydi.
- Production deploy, haqiqiy bot tokeni va Telegram chat ID ushbu tekshiruvda ishlatilmagan.
