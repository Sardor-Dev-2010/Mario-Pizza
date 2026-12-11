# PHASE24 — Video + navigatsiya + telefon menyusi (ikkinchi tuzatish bosqichi, O‘zbekcha)

**Sana:** 2026-12-11
**Diqqat:** faqat `mini-app/` + `backend/`; `mini-app/DESIGN.md` SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — **o‘zgarmagan**.

---

## 1. Playwright MCP va lokal test muhiti

- Playwright MCP (`tools.playwright.*`) qayta yoqildi va **ishlayapti**; real login bilan OWNER / MANAGER / EMPLOYEE panellari brauzerda ochildi.
- Lokal test stack saqlanadi: frontend `http://localhost:5174`, backend `http://localhost:8001`, `VITE_LOCAL_TEST_MODE=true`.
- Barcha tekshiruvlar haqiqiy Chromium brauzerida, desktop **1440×900** va telefon **375×812** o‘lchamlarda, screenshotlar bilan bajarildi.

---

## 2. Berilgan videoni qayta to‘liq tahlil qilish

**Fayl:** `/home/SardorDev2010/Downloads/Mario-Pizza.mp4`
- **417.66 s (6:57)**, 1920×1080, 30 fps.
- `ffprobe`: **faqat video stream, audio yo‘q** — transkripsiya qilinmadi.
- 2 soniyalik intervalda **209 frame** olingan, har biri `tesseract` OCR’dan o‘tkazilgan; vaqt belgili to‘liq matn:
  `Hisobotlar/Phase-24/evidence/video-ocr-timeline.txt`.
- Ushbu model rasm kiritishni qo‘llamaydi; shuning uchun tahlil **OCR + vaqt belgilari + brauzer DOM tekshiruvi** asosida qilindi. Piksel darajasidagi “odam ko‘zi bilan” ko‘rish hali ham talab qilinadi.

### Videoda topilgan bo‘limlar va bizning tizimga munosabati

| Vaqt | Videodagi mazmun | Bizning tizimdagi holat / tuzatish |
|---|---|---|
| 0:00–0:18 | “Kim ishda, kim yo‘q — bilmaysiz”, davomat qo‘lda yig‘iladi, kechikish nazoratsiz; “HR Pulse — hammasi bitta tizimda”, kompyuter + telefon | OWNER/MANAGER/EMPLOYEE panellari + hamburger menyu; bitta tizim |
| 0:20–0:48 | Xodim qo‘shish: rasm, ism, telefon, tug‘ilgan sana, lavozim, ish vaqti turlari, maosh turi (oylik/kunlik/soatlik), jarima/bonus, dam olish kuni maoshi | `/owner/employees` + `EmployeeOnboardingDialog`, `Xodimlar` va `Maosh` sahifalari mavjud; rasm yuklash kabi ba’zi video-detallar alohida mahsulotga tegishli |
| 0:50–1:20 | Mobil ko‘rinishlar, bildirishnoma “Xabar darhol telefoningizda” | Telefon hamburger menyusi + `Bildirishnomalar`; bot/Celery zanjiri oldingi bosqichda tekshirilgan |
| 1:40–2:10 | “Ishga vaqtida kelganlar”, “Xodimlar statistikasi”, xodim tarixi | OWNER `/owner/attendance` endi **global Davomat analitikasi** (ilgari o‘zining “Davomatim” sahifasi edi — tuzatildi) |
| 2:30–4:00 | Kunlik ish vaqti, bonus daqiqalari, kechikish jarimasi, 15 daq kechikish, maosh hisoblash formulasi | Hisoblash formulasi **o‘zgartirilmadi**; hech qanday yangi formula ixtiro qilinmadi |
| 4:10–4:38 | **“Maosh va avans”**, oldi-berdilar tarixi, `Avans berish`, `Hisobot turi` | OWNER `/owner/payroll` da **Ish haqi + Avanslar bitta panelda**; alohida `Avanslar` navi olib tashlandi, `/owner/advances` route saqlanadi |
| 4:38–5:20 | “Xodimning o‘z ilovasi”, `Keldim, ketdim`, kunlik tafsilot | EMPLOYEE `Davomatim` + `CheckInPanel`, kunlik tafsilot mavjud |
| 5:30–5:54 | **Excel hisobot**, `Hisobotni olish`, `Bitta xodim hisoboti`, `Hisobot yuborilmoqda...` | `/owner/reports` da **CSV eksport** mavjud (undan Excel ochiladi); haqiqiy `.xlsx` eksporti yo‘q — qolgan ishlar ro‘yxatida |
| 5:56–6:06 | **“Xodim hozir qayerda”**, `Onlayn kuzatuv, xaritada`, `Onlayn kuzatuv`, `Harakatlar jadvali`, `Ofisda`, `Onlayn` | **Yangi** `/owner/online` + `/manager/online` paneli: faqat haqiqiy bugungi GPS/davomat hodisalari; **jonli xarita/GPS oqimi yo‘q, u qo‘shilmadi** (yolgon ma’lumot yaratmaslik uchun) |
| 6:08–6:40 | Rekruting, vazifalar (“bering, nazorat qiling”) | `/owner/recruitment`, `/owner/tasks`, `/manager/tasks` mavjud; navga qo‘shildi |
| 6:40–6:57 | “500+ kompaniya, 60 000 xodim” kabi marketing raqamlari | **Bizning appga qo‘shilmadi** — tasdiqlanmagan/yasama metrikalar taqiqlangan |

---

## 3. Navigatsiya to‘liq qayta tashkil qilindi

### 3.1 Yagona markaziy navigatsiya

`mini-app/src/app/navigation.ts` endi **barcha uch panel** uchun yagona manba:
- 8 guruh: **Asosiy, Davomat, Tashkilot, Moliya, Vazifalar, Analitika, Hisobotlar, Tizim**.
- Har bir element `section`, `roles`, `path`, `icon` bilan tavsiflanadi; `navSectionsForRole(role)` va `findNavLabel(role, pathname)` yordamchi funksiyalari.
- OWNER menyusida **33 ta**, MANAGER **27 ta**, EMPLOYEE **12 ta** havola (ilk 5 tasigina ko‘rinadigan eski tab bar o‘rniga to‘liq menyu).
- Ilgari yetib bo‘lmaydigan sahifalar navga qo‘shildi: `Bo‘limlar`, `Ishga qabul qilish`, `Dam olish`, `Bonuslar`, `Jarimalar`, `Audit tarixi`, 10 ta analitika bo‘limi, `Tasdiqlash`, `Smenalar`, `Ish jadvali`, `Ish haqi va avanslar`, `Onlayn kuzatuv`.
- Eski, dubl `app/navigation/owner.ts` va `manager.ts` o‘chirildi; barcha layoutlar markaziy navdan foydalanadi.

### 3.2 Telefon: tab bar o‘rniga yon menyu (hamburger)

- `MobileNavDrawer` qo‘shildi: chapdan ochiladigan yon menyu, orqa qorong‘u overlay, barcha guruhlar va havolalar.
- **Barcha uch panelda** pastki tab bar o‘chirildi: OWNER, MANAGER va EMPLOYEE `AppShell`.
- Mobil header’da hamburger tugmasi; `aria-label="Menyuni ochish"`, `aria-expanded`, `aria-controls`.
- Klaviatura: `Escape` yopadi va fokusni tugmaga qaytaradi; ichida `Tab` fokus tsikli (focus trap); `role="dialog"`, `aria-modal="true"`; ochilganda fokus yopish tugmasiga.
- Sahifa ichidagi `pb-28` (pastki tab uchun bo‘shliq) olib tashlandi.
- Brauzer tekshiruvi: telefon o‘lchamida `bottomNav=0`, `menuButton=1`, guruhlar 8/8/6, havolalar 33/27/12; `Escape` bilan yopilish va fokus qaytishi tasdiqlandi.

### 3.3 Topilgan va tuzatilgan navigatsiya xatolari

1. **Global qidiruv ishlamasdi:** header `/owner/employees?search=` ga yubordi, lekin `EmployeesPage` URL parametrini o‘qimagan edi. Endi `useSearchParams` + `useEffect` orqali qidiruv maydoni va server so‘rovi to‘g‘ri to‘ldiriladi. Brauzer: `input value = "Aziz"` va so‘rov natijasi qaytadi.
2. **`/owner/attendance` OWNER uchun o‘zining “Davomatim” sahifasi edi.** Endi global `AttendanceAnalyticsPage`; brauzer h1 `Davomat analitikasi`.
3. **`/owner/managers` oddiy xodimlar ro‘yxatining dubli edi.** `EmployeesPage` ga ixtiyoriy `initialRole` qo‘shildi; `/owner/managers` faqat `MANAGER` ro‘lidagi xodimlarni ko‘rsatadi. Brauzer: `role select = MANAGER`, faqat menejerlar.
4. **Analitika sahifalari navigatsiyada yo‘q edi** — endi ular guruh ichida to‘liq.
5. **`/employee/tasks/dashboard` crash** oldingi bosqichda tuzatilgan; yangi sweep’da qayta tekshirildi.
6. **Breadcrumb** `findNavLabel` orqali aniq sahifa nomini ko‘rsatadi.

---

## 4. Yangi “Onlayn kuzatuv” paneli (videodagi funksiyaga mos)

- **Backend:** `GET /api/v1/attendance/online/` — `IsAuthenticated` + `IsManagerOrAbove`; faqat **bugungi** `_scoped_records`, oxirgi haqiqiy `AttendanceEvent` (`event_type`, `event_status`, `gps_status`, `occurred_at`), `open_session`.
- **Hech qanday** jonli xarita, uydirma GPS, kamera yoki raw koordinata qaytarilmaydi; UI’da aniq izoh: “Real vaqtda xaritadan kuzatuv ulanmagan”.
- **Frontend:** `OnlineTrackingPage`, 30 s refetch; OWNER va MANAGER route + nav; jadval va bo‘sh holat (`Bugun hodisa yo‘q`).
- **Testlar:** `backend/tests/api/test_online_tracking_api.py` — EMPLOYEE 403, OWNER oxirgi hodisani oladi, o‘tgan kun yashiriladi, javobda koordinata yo‘q.

---

## 5. To‘liq brauzer sweep (yangi holat)

- `Hisobotlar/Phase-24/evidence/final-sweep.js` qayta ishga tushirildi: OWNER + MANAGER + EMPLOYEE, barcha bo‘limlar, **desktop + telefon**, screenshotlar `evidence/final-sweep/` (shu jumladan `*-online-*` va `*-online-phone-after-nav.png`).
- Natijalar: **horizontal overflow 0**, **console errors 0**, **stuck loading 0**, telefon o‘lchamida **bottom nav 0**, hamburger **1**; hamma sahifalarda `h1` mavjud.
- Qo‘shimcha Brauzer tekshiruvlari: `nav-drawer-check.js`, `search-online-check.js`, `owner-route-check.js`, `manager-route-check.js`, `owner-attendance-managers-check.js`.
- **E’tibor:** eski sweep ba’zi routes’da login/role restore poygasi tufayli boshqa panelga yo‘naltirilgan edi; alohida qayta tekshiruvda barcha asl route’lar to‘g‘ri ochildi (faqat MANAGER `analytics/productivity` yo‘q route — navda ham yo‘q, kutilgan xatti-harakat).
- Yon menyu guruhlari uzunlashganda sidebar butun sahifani cho‘zib yuborgan edi; `md:h-dvh` qo‘shildi. Yakuniy o‘lchov: OWNER desktop dashboard `scrollHeight = 900` (sahifa bo‘yicha scroll yo‘q), telefon `1517`; sidebar ichida ichki scroll ishlaydi.

---

## 6. Verification

| Gate | Natija |
|---|---|
| Backend `pytest` | **426 passed** |
| Frontend `vitest` | **153 passed** |
| `tsc --noEmit` | PASS |
| ESLint | PASS |
| Prettier `--check src` | PASS |
| `vite build` | PASS |
| `ruff check apps tests` | PASS |
| `ruff format --check apps tests` | PASS |
| Django `check` | PASS |
| OpenAPI `spectacular --validate` | exit 0, **ERROR 0** (179 ta eski authenticator warning) |
| DESIGN.md SHA | o‘zgarmagan |

---

## 7. Qolgan ishlar (halol)

1. Videodagi `.xlsx` Excel eksporti o‘rniga bizda **CSV** bor; haqiqiy xlsx generatsiyasi qilinmadi.
2. Jonli xarita/GPS oqimi qo‘shilmadi — faqat tizimga yozilgan bugungi GPS hodisalari.
3. Videodagi rasm yuklash, soatlik/kunlik maosh turlari, dam olish kuni uchun maosh kabi ba’zi HR Pulse detallari bizning payroll modelida yo‘q; **pul/formula o‘zgartirilmadi**.
4. “500+ kompaniya / 60 000 xodim” kabi marketing raqamlari qo‘shilmadi — ular tasdiqlanmagan.
5. Piksel-darajadagi visual review, axe-core, screen reader, Core Web Vitals va production deploy hali emas; yana bir inson ko‘zi bilan screenshot review tavsiya etiladi.
6. Oldingi PHASE24 auditidagi chuqur backend topilmalari (AuditLog append-only, `force=True` unique-constraint, `_parse_filters` invalid date, inline API refactor, jadval pagination) hali ham ochiq; bu bosqich **navigatsiya + video + mobil menyu + online kuzatuv** ga qaratildi.

---

## 8. O‘zgartirilgan fayllar (asosiylari)

**Frontend**
- `src/app/navigation.ts` — markaziy guruhli navigatsiya + `navSectionsForRole`, `findNavLabel`.
- `src/app/layouts/MobileNavDrawer.tsx` — yangi hamburger/yon menyu.
- `src/app/layouts/{OwnerLayout,OwnerSidebar,OwnerHeader,ManagerLayout,ManagerHeader,AppShell}.tsx` — guruhli nav, pastki tab bar o‘chirildi.
- `src/app/navigation/{owner,manager}.ts` — dubl fayllar o‘chirildi.
- `src/features/employees/pages/EmployeesPage.tsx` — URL qidiruvi + `initialRole`.
- `src/features/attendance/pages/OnlineTrackingPage.tsx` — yangi panel.
- `src/services/api/{attendance,endpoints}.ts`, `src/app/router/{index,lazy}.ts`.

**Backend**
- `apps/attendance/api_views.py`, `apps/attendance/urls.py` — `attendance/online/`.
- `tests/api/test_online_tracking_api.py` — 3 test.

**Hisobot/evidence**
- `PHASE24_NAV_VIDEO_ROUND_UZ.md`, `evidence/video-ocr-timeline.txt`, `evidence/final-sweep/`, qo‘shimcha `*-check.js` ssenariylari.

**Locked** `mini-app/DESIGN.md` tegilmadi.
