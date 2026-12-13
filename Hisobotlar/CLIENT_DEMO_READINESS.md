# Mijoz demo tayyorgarligi — lokal tekshiruv hisoboti

**Sana:** 2026-12-13
**Muhit:** lokal Docker stack (backend :8000, test backend :8001, Vite :5174), 3 test akkaunt
**Usul:** `production-audit`, `systematic-debugging`, `webapp-testing`, `browser-qa`, `verification-loop`

## Xulosa

Brauzerda 3 rol bo'yicha **79 marshrut** ochildi: console/network xatolari **0**,
barcha asosiy funksiyalar ishladi. Topilgan 12 muammo tuzatildi; testlar
(backend 444, frontend 183), typecheck, lint, format va build yashil.

**Demo ko'rsatish mumkin**, lekin "production ready" emas — oxirgi bloklar ro'yxati pastda.

## Sinovdan o'tgan funksiyalar

| Funksiya | Natija | Dalil |
|---|---|---|
| 3 rol kirish va panellar | PASS | `/owner/dashboard`, `/manager/dashboard`, `/employee/dashboard` |
| Barcha 79 marshrut | PASS | hech birida `Unexpected Application Error`, 4xx/5xx yo'q |
| Diagrammalar | PASS | owner dashboard 14, analytics 10, branches 6, reports 1 Recharts yuzasi |
| Onlayn kuzatuv xaritasi | PASS | Leaflet konteyneri + jonli GPS qatori |
| Face ID | PASS | rozilik → enrollment → kadr → `Yuz tekshiruvi muvaffaqiyatli` |
| GPS check-in | PASS | geofence ichida tasdiqlandi, menejer navbatiga tushdi |
| Menejer tasdiqlashi | PASS | navbat bo'shadi, xodim holati `Ishda` bo'ldi |
| Oylik hisob-kitob | PASS | `calculate` 200, davr `CALCULATED` |
| Bildirishnomalar | PASS | API 200, 20 tur, preference'lar |
| Telegram bot | PASS | konteyner ishda, `/start` handling mavjud |
| Mobil 390px | PASS | gorizontal overflow 0 |

## Tuzatilgan muammolar

### Frontend
1. `index.html` eski qizil/krem tema va favicon → Indigo (`#4F5FCB`).
2. Ish boshlanish soati qotib qolgan → 1 sekundlik interval bilan yangilanadi.
3. `formatMinutes(119.6)` → "1 soat 60 daq" → avval yumaloqlab "2 soat 0 daq".
4. `MyCompensationPage` sahifaga yalang'och "yo'q" chiqarardi → `EmptyState`.
5. `ConfirmDialog`da foydasiz ternary olib tashlandi.
6. Hujjatlar kodi bilan moslashtirildi (`API_INTEGRATION.md`, `README.md`).

### Backend
7. Oylikni `force=True` bilan qayta hisoblash unique constraint tufayli yiqilardi → mavjud yozuv o'rniga yangilanadi; yangi test qo'shildi.
8. Soatlik formula yorlig'i kodga mos emas edi → tuzatildi; overtime uchun test qo'shildi.
9. Yarim tun chegarasi UTC bo'yicha hisoblanardi → filial vaqt zonasi (`Asia/Tashkent`) ga o'tkazildi; noto'g'ri 480 daq o'rniga to'g'ri 360 daq.
10. `work_date` va davomat xulosasidagi sana filial vaqtiga o'tkazildi.
11. Xodim kunlik hisobotida "Filial tanlanmagan" / "yo'q" → active membership fallback; davomat ro'yxatiga `branch_name` qo'shildi.
12. GPS siyosati ikki xil o'qilardi → yagona effective-dated `get_active_policy` orqali.
13. PayrollPeriod ro'yxatida `UnorderedObjectListWarning` → aniq ordering.
14. Docker Backend konteynerida `docs/legal` yo'qligi sabab `/face/consent/` 500 berardi → compose'ga `/docs` mount + `FACE_CONSENT_TEXT_PATH`.
15. Celery worker/beat `openpyxl` yo'qligi sabab qayta tiklanardi → backend, celery-worker va
    celery-beat image'lari qaytadan qurildi; worker `ready`, beat `Starting...`.
16. Docker mini-app ning `node_modules` hajmi eski bo'lib, `leaflet` yo'qligi sabab
    Onlayn kuzatuv xaritasi 500 berardi → konteyner ichida `npm ci` bajarildi. Endi xarita ishda.

## Demo ma'lumotlari (lokal, API orqali)

- Geofence: `Markaziy kirish`, 41.2995/69.2401, 150 m
- Kompensatsiya siyosati: UZS, FULL_PERIOD, 60 daq/soat, 27 kun, 8 soat/kun
- Xodim: biometrik rozilik `GRANTED`, enrollment `VERIFIED`
- Oylik davri hisoblandi (`CALCULATED`)

Bu ma'lumotlar faqat lokal test bazasida; production ma'lumotlari yaratilmadi.

## Qolgan bloklar (mijoz oldida halol aytilishi kerak)

1. Yuz tekshiruvi hozircha `MockFaceAdapter` — haqiqiy yuz moslashtirish/liveness **yo'q**.
2. Telegram klientlarida (Desktop/Android/iOS) real E2E qilinmagan.
3. Bot hosting va Telegram notification yetkazib berish production'da tekshirilmagan.
4. Celery real task va backup/restore to'liq tekshirilmagan.
5. Biometrik huquqiy hujjatlar advokat tasdig'ini kutmoqda.

## Qayta tekshiruv buyruqlari

```bash
cd backend && pytest -q && ruff check . && ruff format --check .
cd mini-app && npm run test -- --run && npm run typecheck && npm run lint && npm run format:check && npm run build
```
