# PHASE24 — Jonli xarita, haqiqiy Excel va bot orqali hisobot yuborish

**Sana:** 2026-12-11
**Locked design:** `mini-app/DESIGN.md` SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — o‘zgarmagan.

Kutubxona hujjatlari yozishdan oldin **Context7** orqali tekshirildi: Leaflet (OSM tile layer, circleMarker, cleanup), openpyxl (`Workbook`, stream), aiogram 3 (`BufferedInputFile`, `send_document`).

---

## 1. Jonli xarita

- Kutubxona: `leaflet@1.9.4` + `@types/leaflet`; xarita `mini-app/src/features/attendance/components/LiveGpsMap.tsx`.
- Tiles: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, mualliflik ko‘rsatilgan; API kaliti talab qilinmaydi.
- Nuqtalar faqat **haqiqiy** `AttendanceEvent.latitude / longitude` mavjud bo‘lganda qo‘yiladi. Har bir nuqtada xodim, filial, GPS holati va hodisa turi (popup).
- Bir nechta nuqta bo‘lsa `fitBounds`, bitta bo‘lsa `setView(zoom 14)`; komponent unmount bo‘lganda `map.remove()`.
- Endpoint `GET /api/v1/attendance/online/` endi `latitude`, `longitude` (faqat OWNER/MANAGER) qaytaradi; `null` bo‘lishi mumkin, uydirma koordinata yo‘q.
- Brauzer tekshiruvi: lokal test bazasida bitta haqiqiy GPS hodisasi yaratildi → xaritada **15 ta tile**, **1 ta marker**, jadvalda **1 qator**, xato yo‘q; screenshot `evidence/final-sweep/owner-online-live-map.png`. **Test yozuvlari keyin o‘chirildi.**
- Eslatma: xarita tashqi OpenStreetMap tarmog‘iga bog‘liq; oflayn muhitda tile’lar yuklanmaydi, lekin jadval ishlaydi.

## 2. Haqiqiy Excel (`.xlsx`) hisoboti

- Kutubxona: `openpyxl==3.1.5` (backend `requirements/base.txt` ga qo‘shildi).
- `backend/apps/analytics/finance_export.py` — `build_finance_xlsx(user, date_from, date_to)`:
  - manbalar: `PayrollRecord`, `CompensationAdjustment`, `Advance`;
  - OWNER barcha filiallar, MANAGER faqat o‘z filiallari;
  - ustunlar: `Hisobot turi, Sana, Xodim, Miqdor, Valyuta, Holat, Izoh`;
  - xodimlar uchun ko‘rish cheklovi; pul formulalari o‘zgartirilmadi.
- Endpoint: `GET /api/v1/analytics/finance/xlsx/` → `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="moliya-hisoboti.xlsx"`.
- Frontend: `FinancePage` dagi **“Excel yuklab olish”** tugmasi JWT bilan blob olib, `moliya-hisoboti.xlsx` sifatida saqlaydi.
- Brauzerda yuklab olish tasdiqlandi: `suggestedFilename = moliya-hisoboti.xlsx`, fayl 5.0 KB, `openpyxl` bilan ochildi: varaq `Hisobotlar`, to‘g‘ri 7 ustun. Backend testda haqiqiy avans qatori (`1500000`) ham tekshirildi.

## 3. Bot orqali hisobot yuborish

- `backend/apps/analytics/tasks.py` — `send_finance_report_to_telegram(user_id, date_from, date_to)`:
  - foydalanuvchining `telegram_id` si va `TELEGRAM_BOT_TOKEN` tekshiriladi;
  - hisobot xotirada `.xlsx` qilinadi;
  - `aiogram.types.BufferedInputFile` + `Bot.send_document` orqali shaxsiy chatga yuboriladi;
  - xatoliklar kategoriyalanadi (`BOT_BLOCKED`, `CHAT_NOT_FOUND`, `TELEGRAM_API`, `NETWORK`), retry cheklangan; token/PII loglanmaydi.
- Endpoint: `POST /api/v1/analytics/finance/send-telegram/` → `202 QUEUED`; Telegram chat ID bo‘lmasa `400`.
- Frontend: **“Telegramga yuborish”** tugmasi, loading/success/error holatlari.
- **Haqiqiy test:** mavjud test Telegram chatiga yuborildi → `SENT`, `message_id = 19`; keyin xabar o‘chirildi. Hech qanday ishlab chiqarish foydalanuvchisiga xabar yuborilmadi.
- Eslatma: bot faqat chiqish (logout) bilan emas, foydalanuvchi aniq tugmani bosganda ishlaydi; jadvalda ko‘rinadigan barcha yozuvlar yuboriladi.

## 4. Testlar va verification

| Gate | Natija |
|---|---|
| Backend pytest | **431 passed** |
| Frontend vitest | **155 passed** |
| TypeScript / ESLint / Prettier / Build | PASS |
| Ruff check / format | PASS |
| Django check | PASS |
| OpenAPI `spectacular --validate` | exit 0, ERROR 0 |
| Playwright MCP | xarita markeri, xlsx download, bot yuborish tasdiqlandi |

Yangi testlar:
- `backend/tests/api/test_finance_export_api.py` — 403, haqiqiy XLSX, avans qatori, chat ID yo‘qligi, navbatga qo‘yish.
- `backend/tests/api/test_online_tracking_api.py` — koordinata maydonlari endi mavjud.

## 5. Qolgan cheklovlar

- Xarita faqat oxirgi GPS hodisasini ko‘rsatadi; yo‘l marshruti, harakat heatmap va doimiy real-time GPS oqimi yo‘q.
- OpenStreetMap tarmoq talab qiladi.
- Bot hisoboti faqat so‘rov bo‘yicha yuboriladi; kunlik avtomatik yuborish ( Celery beat) hali yo‘q.
- Telegram hujjat cheklovi 50 MB; juda katta hisobotlar bo‘linmagan.
- Xodim qo‘shishdagi `Oylik/Kunlik/Soatlik` maosh turlari video ko‘rinishida hali yo‘q (pul modeli o‘zgarishsiz).

## 6. O‘zgartirilgan fayllar (asosiylari)

**Backend**
- `apps/analytics/finance_export.py`, `apps/analytics/tasks.py`, `apps/analytics/views.py`, `apps/analytics/urls.py`.
- `apps/attendance/api_views.py`, `requirements/base.txt`.
- `tests/api/test_finance_export_api.py`, `tests/api/test_online_tracking_api.py`.

**Frontend**
- `src/features/attendance/components/LiveGpsMap.tsx`, `src/features/attendance/pages/OnlineTrackingPage.tsx`.
- `src/services/api/finance.ts`, `src/services/api/endpoints.ts`, `src/services/api/attendance.ts`.
- `src/features/finance/pages/FinancePage.tsx`.
- `package.json` / lock: `leaflet`, `@types/leaflet`.
