# MANAGER PHASE 2 FUNCTIONAL REPORT

**Sana:** 2026-12-12
**Boshlang‘ich commit:** `4f3e773`
**Qamrov:** MANAGER paneli. OWNER/EMPLOYEE panellariga tegilmadi. `DESIGN.md` o‘zgartirilmadi.
**Yakuniy verdict: PARTIAL** (Telegram yetkazish va to‘liq KPI qamrovi ochiq).

## 1. Tuzatilgan muammolar

| # | Phase 1 muammosi | Qayta tekshiruv | Natija |
| - | ---------------- | --------------- | ------ |
| 1 | Xarita zoom “+” kontrasti 1.7:1 | Brauzerda qayta o‘lchandi (map yuklangach) | **Takrorlanmadi**: `+`/`−` = qora (rgb(0,0,0)) oq fonda = **21:1**; hover/focus fon `#f4f4f4` → **20:1**; fokus halqasi 3px indigo ko‘rinadi. Attribution havolalari taxminan 4.9:1 (AA). Disabled holat Leaflet’ning standart kulrang holati — WCAG 1.4.3 bo‘yicha disabled istisno. **Kod o‘zgartirilmadi**, chunki tasdiqlangan nuqson yo‘q. |
| 2 | GPS markerlar sinalmagan | Test xodimi uchun real check-in yaratildi | **Tasdiqlandi** (quyida) |
| 3 | Telegram yetkazish sinalmagan | Chat ID li xavfsiz test akkaunt yo‘q | **Bloklangan** (quyida) |
| 4 | KPI formulalari tekshirilmagan | Overview 7 KPI API va DB bilan solishtirildi | **Tasdiqlandi** (quyida) |
| 5 | Kanal sozlamalari dublikati | Ikki sahifa o‘rtasida cross-check | **Tasdiqlandi** (quyida) |

**Kod o‘zgargan fayllar: yo‘q.** Phase 2 faqat verifikatsiya; yangi migratsiya ham yo‘q.

## 2. O‘zgartirilgan fayllar

Kod: **yo‘q**.
Qo‘shilgan dalillar:
- `Hisobotlar/Phase-25/MANAGER_PHASE_2_FUNCTIONAL_REPORT.md`
- `Hisobotlar/Phase-25/evidence/manager-audit/phase2/analytics-overview-api.json`
- `Hisobotlar/Phase-25/evidence/manager-audit/phase2/online-map-{375,768}.png`
- `Hisobotlar/Phase-25/evidence/manager-audit/phase2-online-map-marker.png`

## 3. Tekshirilgan API endpointlar

| Endpoint | Metod | Natija |
| -------- | ----- | ------ |
| `/api/v1/analytics/overview/?date_from=2026-12-01&date_to=2026-12-31` | GET | 200, 7 KPI |
| `/api/v1/attendance/online/` | GET | 200, `{checked_at, rows}` |
| `/api/v1/attendance/check-in/` | POST | 201 (test xodimi) |
| `/api/v1/attendance/events/pending/` | GET | 200 |
| `/api/v1/attendance/events/<id>/approve/` | POST | 200 (REJECTED, test tozalash) |
| `/api/v1/notifications/preferences/<channel>/` | PUT | 200 |
| `/api/v1/notifications/preferences/` | GET | 200 |
| `/api/v1/auth/password/login/` | POST | 200 (test akkauntlar) |

## 4. GPS marker sinovi natijasi

- Test xodimi (`Test EMPLOYEE`) uchun check-in yaratildi: `201`, `gps_status: VERIFIED_INSIDE`, saqlangan koordinatalar **41.340109 / 69.323982** (6 kasr).
- `/attendance/online/` javobi: `Test EMPLOYEE`, filial `TEST COMPANY — Markaziy`, lat/lng yuqoridagi qiymatlar.
- Xaritada **1 ta marker** (`circleMarker`) render qilindi.
- Marker geometriyasi: marker markazi **(844, 485)** = xarita markazi **(844, 485)** → nuqta to‘g‘ri joyda.
- 375 / 768 / 1440px: xarita ochiladi, marker 1 ta, gorizontal toshish 0, zoom tugmalari qora.
- Koordinata bo‘lmagan holat: `points.length === 0` bo‘lsa xarita ro‘yxati bo‘sh holat matni bilan ishlaydi (Phase 1 da kuzatilgan).
- Filial scope: ko‘ringan yagona yozuv menejerning o‘z filialiga tegishli; boshqa filial ma’lumoti ko‘rinmadi.
- Test yozuvi oxirida `REJECTED` qilib tozalandi (pending 0).

## 5. Telegram yetkazish natijasi

**Bajarilmadi / tasdiqlanmadi.** Sabab:
- `Test OWNER` va `Test MANAGER` akkauntlarida `telegram_id: null` (jonli `/auth/me/` javobi).
- Xavfsiz test chat ID va unga kira oladigan Telegram test mijozi mavjud emas.
- “Real foydalanuvchilarga test xabarlari yubormang” qoidasi tufayli haqiqiy chatga yuborilmadi.

Tasdiqlangan qism: `telegram_id` bo‘lmasa, Moliya sahifasidagi tugma **disabled** va “Telegram chat ID mavjud emas” izohi ko‘rsatiladi; backendda yuborish vazifasi mavjud. Haqiqiy yetkazish **PASS deb belgilanmaydi**.

## 6. KPI bo‘yicha API/DB taqqoslash

Davr: 2026-12-01 – 2026-12-31. Scope: `Test MANAGER` (id `e4970a53…`), `get_manager_branch_ids()` = 1 filial.
DB hisobi mustaqil ORM so‘rovi bilan bajarildi.

| KPI | API manbasi | DB formulasi | API natijasi | DB natijasi | Natija |
| --- | ----------- | ------------ | ------------ | ----------- | ------ |
| employees | `/analytics/overview/` | Faol membershipli distinct User | 3 | 3 | MOS |
| active_employees | `/analytics/overview/` | shu to‘plam, `is_active=True` | 3 | 3 | MOS |
| attendance_records | `/analytics/overview/` | `AttendanceRecord` (davr + filial) | 4 | 4 | MOS |
| approval_rate | `/analytics/overview/` | `closed / (closed + rejected) × 100` = 2/3 | 66.67 | 66.67 | MOS |
| tasks | `/analytics/overview/` | davrda yaratilgan `Task` lar | 3 | 3 | MOS |
| completion_rate | `/analytics/overview/` | `completed / eligible × 100` = 1/2 | 50 | 50.0 | MOS |
| overdue_tasks | `/analytics/overview/` | `due_at < now` va faol status | 1 | 1 | MOS |

**7/7 mos.** Birinchi urinishda noto‘g‘ri manager akkaunti (boshqa MANAGER) olib hisoblangan edi; haqiqiy sessiya egasi bilan takrorlanganda barcha qiymatlar mos keldi. Bu audit jarayonidagi usul xatosi edi, ilova xatosi emas.

Boshqa analytics sahifalarining (workforce, attendance, tasks, productivity, compensation, branches, departments, day-offs, advances) har bir KPI si shu tarzda alohida tekshirilmagan.

## 7. Kanal sozlamalari auditi

- `Sozlamalar` (`NotificationPreferencesCard`) va `Bildirishnomalar` sahifasidagi kanallar **bir xil API** dan foydalanadi: `GET/PUT /notifications/preferences/`.
- Jonli cross-check: `PUSH` Sozlamalarda o‘chirildi → Bildirishnomalar sahifasida ham `false` → Sozlamalarda qaytarildi (`true`). Qiymatlar bitta backend holatida.
- Kanal nomlari bir xil ma’noda (`IN_APP`, `PUSH`, `EMAIL`, `SMS`).
- Saqlash xatosi mavjud `toast` orqali o‘zbekcha ko‘rsatiladi.
- Taklif: tahrirlash uchun yagona joy — Sozlamalar; Bildirishnomalar sahifasida faqat holat ko‘rsatilsa yaxshi. Bu hozircha o‘zgartirilmadi (asossiz refactor qilmaslik uchun).

## 8. Frontend/backend test natijalari (yangi yugurish)

| Tekshiruv | Natija |
| --------- | ------ |
| Frontend Vitest | **35 fayl / 183 test PASS** |
| Backend pytest | **438 test PASS** |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |

## 9. Screenshotlar

- Phase 1: `evidence/manager-audit/{375,768,1440}/` (69 ta)
- Phase 2: `evidence/manager-audit/phase2/online-map-{375,768}.png`, `phase2-online-map-marker.png`
- API javobi: `evidence/manager-audit/phase2/analytics-overview-api.json`

## 10. Hali tekshirilmagan yoki bajarilmagan ishlar

- Telegram yetkazish (chat ID li xavfsiz test akkaunti yo‘q).
- Analytics ning barcha sahifalaridagi har bir KPI (faqat overview 7 KPI tekshirildi).
- Disabled zoom holatining vizual ko‘rinishi (Leaflet standart kulrang, WCAG istisnosi).
- Kanal sozlamalarini birlashtirish (taklif).

## 11. Yakuniy verdict

**PARTIAL.** MANAGER panelining Phase 1 da ochiq qolgan asosiy masalalari (marker, KPI, kanallar, kontrast) dalil bilan tekshirildi; P2 kontrast nuqsoni qayta o‘lchovda tasdiqlanmadi. To‘liq COMPLETE uchun Telegram yetkazish va qolgan analytics KPI larini yopish kerak.
