# PHASE24 — Videoning 10 bo‘limi vizual tahlili va yagona “Moliya” bo‘limi

**Sana:** 2026-12-11
**Tuzatish:** avvalgi hisobotlarda “model rasmlarni ko‘ra olmaydi” deb yozilgan edi. Bu **xato** edi: ushbu bosqichda `read` orqali video frame’lari haqiqatan ochildi va **vizual** ko‘rib chiqildi. OCR vaqt jadvali qo‘shimcha manba sifatida qoldi.

---

## 1. Videoning 10 ta rasmiy bo‘limi (yakuniy slayd, 06:54)

`Hisobotlar/Phase-24/evidence/video-visual/summary-10-sections.jpg` rasmidan olingan ro‘yxat:

1. **Nazorat doim qo‘lingizda** — Kompyuter va telefondan
2. **Xodim qo‘shish oson** — Ish vaqti, maosh, jarima va bonus bir joyda
3. **Kim keldi, kim kechikdi** — Xabar darhol telefoningizda
4. **Butun jamoa bitta ekranda** — Barcha xodimlar davomati
5. **Oylik o‘zi hisoblanadi** — Har bir kun tarixi asosida
6. **Maosh, avans, jarima, bonus** — Hammasi hisobda, tarixi saqlanadi
7. **Xodimning o‘z ilovasi** — Davomati va hisobini o‘zi ko‘radi
8. **Xodim hozir qayerda** — Onlayn kuzatuv, xaritada
9. **E’landan ishga olishgacha** — Rekruting bitta tizimda
10. **Vazifa berildi, nazoratda** — Vazifalar va jamoa boshqaruvi

---

## 2. Bo‘limma-bo‘lim vizual tahlil va tizim holati

| # | Vaqt | Rasrda ko‘ringan UI | Tizimdagi holat |
|---|---|---|---|
| 1 | 00:16 | Laptop + telefon: “Xodimlar statistikasi”, donut diagrammasi, `Hisobotni olish`, xodimlar jadvali (Filial, Bo‘lim, Lavozim, Ish vaqti, Keldi, Ketdi, Davomat statuslari); telefon pastida tab bar | OWNER dashboard + `/owner/attendance` global analitika; filial/bo‘lim/lavozim ma’lumotlari bor. Telefonda tab bar **foydalanuvchi talabi bilan hamburger yon menyuga almashtirildi** |
| 2 | 00:30 / 00:44 | “Xodim ma’lumotlari” modali: Ism, Telefon +998, Qo‘shimcha raqam, Tug‘ilgan sana; keyin “Maosh”: **Oylik / Kunlik / Soatlik**, 5 000 000, “Jarima va bonuslar sozlang”, dam olish kuni maoshi | Xodim qo‘shish dialogi mavjud; `SalaryManagementPage` bor. **Oylik/Kunlik/Soatlik turlari va rasm yuklash to‘liq video ko‘rinishida yo‘q** — pul formulasi o‘zgartirilmadi |
| 3 | 01:04–01:24 | Telefon ekrani bilan yuz skanerlash; bildirishnomalar: “Kamola Usmonova ishga kech qoldi, 09:27”, “Sardor Aliyev ishga keldi, 08:58” | `FaceScanner` + biometrik rozilik; bot/Celery zanjiri real test xabari bilan tasdiqlangan (old hisobot) |
| 4 | 01:36–02:00 | Katta donut + 5 stat kartasi: Ishdan ketgan 3, Vaqtida kelgan 32, Kelmagan 3, Kech qolgan 7, Dam olish 4; jadval va telefon “Monitoring” ro‘yxati | OWNER `Davomat analitikasi`, `Onlayn kuzatuv`, `Tasdiqlash navbati`; barcha ma’lumotlar real API’dan |
| 5 | 02:10–04:00 | “Xodim tarixi” sahifasi: `Davomat / Statistika / Hisobotlar / Ish jadvali / Tarix / Xodim fayllari / Vazifalar`; kunlik qatorlar: jarima vaqti, bonus vaqti, kunlik puli, kunlik jarimasi, kunlik bonusi; diagrammali izoh oynasi; formula `5 400 000 / 27 / 8 / 60 = 416,67 so‘m` | Endi bular ko‘rinadi: maosh hisoblash qoidalari **o‘zgartirilmadi**; video’dagi har bir kichik izoh oynasi bizda to‘liq takrorlanmagan |
| 6 | 04:04–04:38 | **“Hisobotlar”**: ikki harakat kartasi `Bonus va jarima qo‘shish` va `Maosh va avans berish`; bitta jadval: `Hisobot turi` = Maosh / Jarima / Bonus / Avans, `Sana`, `Qo‘shdi`, `Miqdor`, `Izoh`; alohida `Avans berish` modali va `Hisobot turi: Avans` | **Yangi** `Moliya` bo‘limi qo‘shildi: bitta sahifa, bitta jadval, 4 tur filtri, ikki harakat kartasi. Bu foydalanuvchi so‘ragan “hammasini bir bo‘limga quyish” |
| 7 | 04:38–05:28 | “Keldim, ketdim”, “Kunlik tafsilot”, Face ID tab, “Davomatdan o‘tdingiz” tasdiq oynasi; jarima/bonus tafsiloti | EMPLOYEE `Davomatim`, `CheckInPanel`, kunlik hisob; Face ID rozilik bilan ishlaydi |
| 8 | 05:56–06:06 | Katta xarita, xodim pinlari, tepada filterlar `Barchasi / Onlayn / Ofisda / Noma’lum / Soxta joylashuv`, o‘ngda `Harakatlar jadvali` | `/owner/online` + `/manager/online`: haqiqiy bugungi GPS/davomat hodisalari jadvali. **Jonli xarita va pinlar qo‘shilmadi** — uydirma joylashuv ko‘rsatish xavfli |
| 9 | 06:08–06:20 | Rekruting: `Vakansiyalar`, `Sotuvchi-konsultant` karta, `ISH GRAFIGI 5/2`, `ISH TURI To‘liq bandlik`, `MAOSH 4–6 mln`, `Taklif`, Telegram kanal, “Keyingi bosqich” | `/owner/recruitment` + `/manager/recruitment` va nav mavjud; video’dagi karta ko‘rinishi to‘liq takrorlanmagan |
| 10 | 06:22–06:34 | Vazifalar jadvali: `Vazifa`, `Ijrochi`, `Muhlat`, `Holat`, `Yaratuvchi`; `Jarayonda` filtri | `/owner/tasks`, `/manager/tasks`, `Vazifa monitoringi`; nav va rollar to‘g‘ri |

---

## 3. “Moliya” bo‘limi (asosiy o‘zgarish)

**Oldingi holat:** alohida `Maosh boshqaruv`, `Ish haqi va avanslar`, `Bonuslar`, `Jarimalar` menyu elementlari; avanslar keyinroq payroll ichiga qo‘shilgan, lekin jarima/bonus alohida edi.

**Yangi holat:**
- Yagona nav elementi: **Moliya** → `/owner/finance` va `/manager/finance`.
- Markaziy `navigation.ts` dan alohida 4 ta element olib tashlandi (`Maosh boshqaruv`, `Ish haqi va avanslar`, `Bonuslar`, `Jarimalar`); EMPLOYEE `Mening maoshim` / `Avanslarim` saqlanadi.
- `FinancePage`:
  - ikki harakat kartasi: **Bonus va jarima qo‘shish** (`/…/compensation/adjustments`), **Maosh va avans berish** (`/…/payroll`);
  - filtr tugmalari: **Hammasi / Maosh / Jarima / Bonus / Avans** (`aria-pressed`);
  - yagona jadval ustunlari: **Hisobot turi, Sana, Xodim, Miqdor, Holat, Izoh** — xuddi video’dagi kabi;
  - ma’lumot manbalari: `compensationApi.records`, `compensationApi.adjustments`, `advancesApi.list`;
  - faqat tizimda saqlangan yozuvlar; **maosh hisoblash formulasi o‘zgartirilmadi**; status/empty/loading/error holatlari bor.
- Brauzer tekshiruvi: `/owner/finance` → `h1 = Moliya`, 4 filtr + 2 harakat kartasi, console errors 0; lokal test bazasida yozuv yo‘qligi uchun jadval bo‘sh (`Hisobot topilmadi`) — bu to‘g‘ri empty state.

---

## 4. Vizual dalillar

`Hisobotlar/Phase-24/evidence/video-visual/` — 15 ta frame:
- `summary-10-sections.jpg` — 10 ta bo‘lim nomi;
- `section-01-overview.jpg` … `section-10-tasks.jpg`;
- `section-06-reports-tabs.jpg`, `section-06-history-table.jpg`, `section-06-advance-form.jpg` — Moliya bo‘limining videodagi namunasi.

---

## 5. Verification

| Gate | Natija |
|---|---|
| Backend pytest | **426 passed** (backend o‘zgarishsiz) |
| Frontend vitest | **155 passed** (yangi `financeNavigation.test.ts` bilan) |
| TypeScript / ESLint / Prettier / Build | PASS |
| Ruff check / format | PASS |
| Playwright MCP | barcha panellar va yangi Moliya sahifasi ochildi |
| `mini-app/DESIGN.md` SHA | `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — o‘zgarmagan |

---

## 6. Qolgan farqlar (halol)

- Videodagi jonli xarita va xodim pinlari qo‘shilmadi: bizda faqat haqiqiy GPS hodisalari jadvali.
- `.xlsx` Excel eksporti o‘rniga CSV eksport bor.
- Xodim qo‘shishda Oylik/Kunlik/Soatlik maosh turlari va rasm yuklash video ko‘rinishida yo‘q.
- Bot orqali tayyor hisobot faylini yuborish (`Hisobot yuborilmoqda...`) alohida funksiya sifatida yo‘q.
- “500+ kompaniya / 60 000 xodim” tasdiqlanmagan marketing raqamlari qo‘shilmadi.
- Hamma modallarning kichik matn detallari video’dan to‘liq ko‘chirilmadi; asosiy funksiyalar va ma’lumotlar real.
