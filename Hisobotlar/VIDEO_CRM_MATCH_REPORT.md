# Video asosida CRM mosligi — yakuniy hisobot

**Sana:** 2026-12-13
**Manba video:** `/home/SardorDev2010/Downloads/Mario-Pizza.mp4` (1920×1080, 30fps, 417s)
**Usullar:** `find-skills`, `watch`, `brainstorming`, `frontend-design`, `redesign-existing-projects`,
`accessibility`, `make-interfaces-feel-better`, `browser-qa`, `webapp-testing`

## Video tahlili (kadrlar bo'yicha)

Video **HR Pulse** nomli CRM ning 10 modulini namoyish etadi:

| # | Modul | Videodagi ko'rinish | Loyihadagi holat |
|---|---|---|---|
| 1 | Nazorat | Kim ishda/kim yo'q karta va statistika | Bosh sahifa, Tasdiqlash, Audit — ishda |
| 2 | Xodim qo'shish | 8 maydonli forma (ishxona, lavozim, vaqt, maosh, kunlar, bonus) | `Xodim qo‘shish` dialogi, 8 maydon — ishda |
| 3 | Keldi/ketdi | Face ID + telefon tasdiqlash, real vaqt bildirish | To'liq oqim sinovdan o'tdi |
| 4 | Jamoa bitta ekranda | Donut + trend + jadval | 10+ Recharts yuzasi — ishda |
| 5 | Oylik avto-hisob | 416,67 so'm/daq formula, jarima/bonus hisoblash | `compensation/services/calculator.py`, testlar yashil |
| 6 | Maosh, avans, jarima, bonus | Yangi bonus/jarima/avans formalari | 6/6/5 maydonli dialoglar — ishda |
| 7 | Xodim ilovasi | Keldim/ketdim, Face ID, kunlik tafsilot | Mavjud, yon menyu saqlangan |
| 8 | Onlayn xarita | Xaritada markerlar | Leaflet ishda (node_modules tuzatildi) |
| 9 | Rekruting | Yangi nomzod → bosqich | OWNER uchun qo'shish shakli **qo'shildi** |
| 10 | Vazifalar | Yangi vazifa + checklist | 7 maydonli forma — ishda |

## Foydalanuvchi qarorlari

- Brend: **Mario Pizza WorkTime** saqlanadi
- Navigatsiya: hamma bo'lim saqlanib **10 guruhga** joylashtiriladi
- Ranglar: **faqat 3 ta status rangi** (DESIGN.md §2.4 dagi tasdiqlangan qiymatlar)
- Mobil: **yon menyu (drawer)** saqlanadi

## Amalga oshirilgan o'zgarishlar

1. `src/app/navigation.ts` — 8 o'rniga 10 guruh:
   `Nazorat, Xodimlar, Davomat, Jamoa, Oylik, Moliya, Ilova, Xarita, Rekruting, Vazifalar`.
2. Menyuga **yo'qolgan hisob-kitob sahifalari qo'shildi**: Oylik hisobi, Oylik hisoblash,
   Maoshlar, Bonuslar, Jarimalar, Avanslar.
3. Analitikaning 9 ta alohida elementi tegishli guruhlarga yig'ildi; hech bir marshrut o'chirilmadi.
4. Xodim menyusi kundalik foydalanish bo'yicha 6 guruhda qoldi (yon menyu talabi saqlandi).
5. Status ranglari: `#2F6B5A/#E6F1EC` (present), `#7A5412/#F7EBCF` (late),
   `#A33A4B/#F8E6E9` (absent) — badge va jadval qatorlarida.
6. `OwnerRecruitmentPage` ga nomzod qo'shish dialogi qo'shildi (5 maydon, filial tanlash bilan).
7. `DataTable` ga `rowClassName` qo'shildi; `EmployeeStatistics` va `AttendanceHistory` da rangli qatorlar.

## Brauzer tekshiruvi (odamdek)

| Tekshiruv | Natija |
|---|---|
| OWNER/MANAGER: 10 guruh ko'rinadi | PASS |
| Menyudagi **35 + 29 + 13** havolaning barchasi ochildi | PASS, xato 0 |
| Mobil 390px: barcha 10 guruh drawer ichida skroll bilan yetib boriladi | PASS |
| Status badge ranglari CSS bo'yicha aniq | `rgb(230,241,236)` / `rgb(248,230,233)` |
| Xodim qo'shish: 8 maydonli dialog | PASS |
| Bonus/jarima/avans/vazifa dialoglari | 6 / 6 / 5 / 7 maydon — PASS |
| Excel yuklash `moliya-hisoboti.xlsx` | PASS |
| CSV yuklash `employee-statistics-...csv` | PASS |
| Rekruting yangi nomzod dialogi | 5 maydon — PASS |
| Klaviatura fokus: `solid 3px`, target 44×44px | PASS (WCAG 2.2 AA) |
| Console / HTTP xatolari | 0 |

## Sifat darvozalari

- Backend: **444 test**, `ruff check`, `ruff format --check` — yashil
- Frontend: **183 test**, `typecheck`, `lint`, `format:check`, `build` — yashil

## Eslatma

Video brendi HR Pulse bo'lsa-da, foydalanuvchi qarori bilan **Mario Pizza WorkTime** saqlandi.
Video faqat funksional/struktural namuna sifatida ishlatildi.
