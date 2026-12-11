# PHASE 25 FIX REPORT

**Sana:** 2026-12-11
**Muhit:** lokal stack (Vite `:5174`, Django `:8001`), uchta test akkaunt (OWNER / MANAGER / EMPLOYEE).
**Asos:** PHASE 24 auditida topilgan P0/P1 nuqsonlar.
**Arxitektura cheklovlari saqlandi:** yangi model va migratsiya yaratilmadi; JWT, Telegram HMAC, rollar va biznes qoidalar o‘zgartirilmadi; `mini-app/DESIGN.md` tegilmadi.

## Qisqa natija

| #   | Muammo                                                    | Holat    |
| --- | --------------------------------------------------------- | -------- |
| 1   | Filial tafsilotidagi `policies[0]` yiqilishi               | Tuzatildi |
| 2   | Check-in / check-out / qo‘lda tekshiruvda GPS koordinatalari | Tuzatildi |
| 3   | Vazifalarda yangi tayinlangan vazifalarni yashirgan filtr | Tuzatildi |
| 4   | Backend validatsiya xabarlari inglizcha                      | Tuzatildi |
| 5   | `/schedules` va `/shifts` dublikati                          | Tuzatildi |

---

## 1. Filial tafsiloti `policies[0]`

**Oldingi holat.** EMPLOYEE, MANAGER va OWNER panellarida Filiallar → “Ko‘rish” bosilganda butun sahifa yiqilardi:

```
Unexpected Application Error!
Cannot read properties of undefined (reading '0')
```

API tekshiruvi: `GET /api/v1/branches/<id>/` javobida `policies` maydoni umuman yo‘q edi (`policiesType: undefined`, uchta filialda ham).

**Sabab.**
- Backend: `BranchDetailSerializer.policies` maydoni `source="attendance_policies"` ko‘rsatmagan. Modelda bog‘lanish nomi `attendance_policies`; `read_only` maydon topilmaganda DRF uni jimgina tashlab ketgan.
- Frontend: `BranchesPage.tsx:183` `detail.data.policies[0]` deb to‘g‘ridan-to‘g‘ri indekslagan; `geofences` ham himoyasiz edi.

**Tuzatish.**
- `backend/apps/branches/api_serializers.py`: `policies = AttendancePolicySerializer(many=True, read_only=True, source="attendance_policies")`.
- `mini-app/src/features/branches/pages/BranchesPage.tsx`: `geofences = detail.data?.geofences ?? []`, `policy = detail.data?.policies?.[0]`; “Siysat” → “Siyosat”.

**O‘zgargan fayllar:** `backend/apps/branches/api_serializers.py`, `mini-app/src/features/branches/pages/BranchesPage.tsx`.

**Testlar.**
- Backend: `test_branch_detail_always_returns_geofences_and_policies` — bo‘sh holatda `policies == []`, `geofences == []`; ma’lumot qo‘shilganda 1 ta va to‘g‘ri qiymatlar.
- Frontend: `branches.test.tsx` (2 ta) — `policies/geofences` yo‘q javobda ham sahifa yiqilmaydi; siyosat mavjud bo‘lsa “Kechikish 10 daqiqa · GPS: talab qilinadi” ko‘rinadi.

**Brauzer dalili.**
- `evidence/browser/employee-branches-view.png`, `manager-branches-view.png`, `owner-branches-view.png` — uchalasida ham dialog ochildi, “Unexpected Application Error” yo‘q.
- `evidence/api/branch-detail.json`:

```json
{ "http": 200, "branch": "TEST COMPANY — Markaziy", "hasPolicies": true, "policies": [], "geofences": [] }
```

---

## 2. GPS koordinatalarini 6 kasrga normalizatsiya qilish

**Oldingi holat.** Check-in 400 qaytarardi:

```
Ensure that there are no more than 6 decimal places.
```

Qo‘shimcha tekshiruvda yana ikkita qatlam aniqlandi:
- brauzer aniqligi 12615 m bo‘lganda `gps_accuracy_meters` 1000 m chegarasidan oshib, 400 beradi;
- aynan 6 kasr bilan yuborilganda ham backendda `float()` konversiyasi sabab model tekshiruvi yiqilardi va foydalanuvchiga noto‘g‘ri “A pending event of this type already exists.” (409) ko‘rsatilardi.

**Sabab.**
- Frontend: `locationPayload()` va check-out xom `coordinates.latitude/longitude` yuborardi.
- Backend: `CheckInView` / `CheckOutView` `float(...)` qilardi; model maydoni `Decimal(9, 6)` bo‘lgani uchun floatning ikkilik dumlari validatsiyadan o‘tmasdi.

**Tuzatish.**
- `mini-app/src/utils/geo.ts` (yangi): `toBackendCoordinate(value)` — 6 kasrga yumaloqlash.
- `mini-app/src/features/attendance/components/CheckInPanel.tsx`: check-in, qo‘lda tekshiruv va check-out payloadlarida qo‘llanildi.
- `backend/apps/attendance/views.py`: `float(...)` o‘rniga serializerning `Decimal` qiymati uzatiladi.
- `backend/apps/attendance/services.py`: `normalize_coordinate()` (yangi) har qanday qiymatni `Decimal(str(value)).quantize(0.000001)` qiladi — bu yagona himoya nuqtasi, migratsiya talab qilinmaydi.

**O‘zgargan fayllar:** yuqoridagi 4 ta fayl.

**Testlar.**
- Frontend: `geo.test.ts` (3 ta); `attendance.test.tsx` (2 ta) — check-in va check-out payloadlarida `41.340109 / 69.323982`.
- Backend: `test_check_in_accepts_six_decimal_gps` (201), `test_check_in_rejects_more_than_six_gps_decimals` (400 — kontraktni hujjatlashtiradi), `test_submit_check_in_normalizes_float_gps` (servis darajasida float → 6 kasr).

**Brauzer dalili.**
- `evidence/browser/employee-checkin-success.png` — “Qo‘lda tekshiruv so‘raldi”, `POST /attendance/check-in/ => 201 Created`.
- `evidence/api/attendance-record.json`:

```json
{ "recordStatus": "REJECTED", "eventType": "CHECK_IN", "eventStatus": "REJECTED",
  "latitude": "41.340109", "longitude": "69.323982", "gpsAccuracy": 25, "gpsStatus": "VERIFIED_INSIDE" }
```

Xom brauzer qiymati `41.3401091234 / 69.3239819876` edi; bazaga aynan 6 kasr saqlandi. Test yozuvi menejer tomonidan rad etilib tozalandi.

**Cheklov.** `gps_accuracy_meters <= 1000` qoidasi o‘zgartirilmadi (mavjud biznes qoidasi). Brauzer sinovida haqiqiy telefon aniqligi (25 m) simulyatsiya qilindi; IP-asosidagi 12 km aniqlik bu qoida bilan baribir 400 beradi.

---

## 3. Vazifalar standart filtri

**Oldingi holat.** Xodimga yangi “Ochiq” vazifa tayinlangan bo‘lsa ham “Mening vazifalarim” bo‘sh ko‘rinardi: `MyTasksPage` standart holati `{ status: "IN_PROGRESS" }` edi. API esa vazifani qaytarardi (`count: 1`, `QA audit vazifasi:OPEN`).

**Tuzatish.** `mini-app/src/features/tasks/pages/MyTasksPage.tsx`: standart `{}` — barcha holatlar ko‘rinadi.

**Test.** `tasks.test.tsx`: `myTasks({})` bilan chaqirilishini tekshiradi.

**Brauzer dalili.** `evidence/browser/employee-tasks-default-filter.png` — `#task-status` qiymati `""` (Barchasi), vazifa ro‘yxatda ko‘rinadi.

---

## 4. Backend xatolarini o‘zbekcha ko‘rsatish

**Oldingi holat.** Vazifani yuborishda majburiy checklist bajarilmagan bo‘lsa, toast inglizcha edi: “Complete all required checklist items before submitting.”

**Tuzatish.**
- `mini-app/src/utils/backendMessages.ts` (yangi): ma’lum backend xabarlarining o‘zbekcha lug‘ati va `localizeBackendMessage()`; noma’lum matn o‘z holicha qoladi.
- `mini-app/src/services/api/client.ts`: `errorMessage()` endi `normalizeDetail()` natijasini lokalizatsiya qiladi.

**Test.** `backendMessages.test.ts` (5 ta): lug‘at, noma’lum matn, `detail` satri, maydon xatosi, tarjimasiz fallback.

**Brauzer dalili.** `evidence/browser/owner-uzbek-validation-toast.png` — real 400 javobidan keyin toast:

```
Yuborishdan oldin barcha majburiy tekshiruv bandlarini bajaring.
```

Sinov uchun yaratilgan vazifa keyin bekor qilindi (`CANCELLED`).

---

## 5. `/schedules` dublikati

**Oldingi holat.** `/owner/schedules` va `/manager/schedules` marshrutlari `/shifts` bilan bir xil `ShiftsPage` ni ochardi (h1 ikkalasida ham “Smenalar”, matn uzunligi bir xil). Menyu dublikati oldingi roundda olib tashlangan edi, marshrut esa qolgan.

**Tuzatish.**
- `mini-app/src/app/router/ScheduleAlias.tsx` (yangi): `<Navigate to={/panel/shifts} replace />`.
- `mini-app/src/app/router/index.tsx`: ikkala marshrut `ScheduleAlias` ga o‘tkazildi (eski havolalar ishlashda davom etadi).

**Test.** `scheduleAlias.test.tsx` (2 ta): owner va manager uchun `/schedules` → `/shifts`.

**Brauzer dalili.** `evidence/browser/owner-schedules-redirect.png`, `manager-schedules-redirect.png` — URL `/owner/shifts` va `/manager/shifts`, h1 “Smenalar”.

---

## Darvozalar (yakuniy)

| Tekshiruv | Natija |
| --- | --- |
| Frontend Vitest | **35 fayl / 169 test PASS** |
| Frontend TypeScript (`tsc --noEmit`) | PASS |
| Frontend ESLint | PASS |
| Frontend Prettier | PASS |
| Frontend build | PASS |
| Backend pytest | **435 test PASS** |
| Backend Ruff | PASS |
| Django `manage.py check` | PASS |
| `DESIGN.md` SHA | o‘zgartirilmagan |

## Tekshirilmagan / cheklangan

- **Check-out to‘liq brauzer tsikli** sinalmadi (tasdiqlangan check-in va keyin ketish yozuvi kerak). Check-out yumaloqlash yo‘li unit test bilan tasdiqlangan.
- **Onlayn xarita markerlari** onlayn xodim bo‘lmagani uchun vizual tasdiqlanmadi; bo‘sh holat ko‘rsatiladi.
- **Face ID** hanuz `MockFaceAdapter` bilan ishlaydi; haqiqiy yuz moslashtirish/liveness yo‘q.
- **Haqiqiy Telegram yetkazish** bu roundda qayta sinalmadi (token/chat ID talab qilinadi).

## Qo‘shimcha kuzatuvlar (o‘zgartirilmadi)

- Mobil ko‘rinishda “Chiqish” tugmasi faqat Sozlamalar sahifasida topildi; yon menyuda yo‘q.
- Vazifa tafsilotidagi checklist `completed` maydoni tayinlanish (assignment) bo‘yicha hisoblanadi; owner ko‘rinishida har doim `false` bo‘lishi mumkin.

## Dalillar

```
Hisobotlar/Phase-25/
├── PHASE_25_FIX_REPORT.md
└── evidence/
    ├── api/
    │   ├── attendance-record.json
    │   ├── branch-detail.json
    │   └── task-lifecycle.json
    └── browser/
        ├── employee-branches-view.png
        ├── employee-checkin-success.png
        ├── employee-tasks-default-filter.png
        ├── manager-branches-view.png
        ├── manager-schedules-redirect.png
        ├── owner-branches-view.png
        ├── owner-schedules-redirect.png
        └── owner-uzbek-validation-toast.png
```
