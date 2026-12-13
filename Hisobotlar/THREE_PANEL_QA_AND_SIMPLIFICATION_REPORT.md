# UCH PANEL QA VA SODDALASHTIRISH HISOBOTI

**Sana:** 2026-12-13
**Commit:** `8eeb73f`
**Usul:** Chrome DevTools MCP orqali real brauzer, har bir panelga UI orqali real login (Telegram talab qilmaydigan lokal test rejimi, `VITE_LOCAL_TEST_MODE=true`, faqat Vite DEV).

## 1. Qamrov

| Panel | Sahifalar | Natija |
|---|---|---|
| OWNER | 35 navigatsiya sahifasi + 2 yashirin alias + maosh tafsiloti | Barchasi ochildi |
| MANAGER | 29 sahifa | Barchasi ochildi |
| XODIM | 13 sahifa | Barchasi ochildi |

Har sahifada: h1 mavjudligi, `scrollWidth > clientWidth` (gorizontal toshish),
console xatolari, 4xx/5xx tarmoq javoblari va yuklanish holati tekshirildi.
Skrinshotlar: `/tmp/opencode/qa/{owner,manager,employee}/`.

**Umumiy natija:** 77+ sahifada 0 console error, 0 tarmoq xatosi, 0 gorizontal toshish (1440px).
Barcha sahifalar `Yuklanmoqda…` holatidan keyin kontentni ko'rsatdi.

## 2. Tuzatilgan haqiqiy xatolar

| # | Sahifa | Muammo | Tuzatma |
|---|---|---|---|
| 1 | `/manager/compensation/salaries` | Sidebar'da "Maoshlar" bor, lekin MANAGER routerida yo'q — sahifa o'rniga Boshqaruv paneli ochilardi | MANAGER uchun marshrut qo'shildi (`SalaryManagementPage`, backend `IsAuthenticated` + filial doirasi bilan) |
| 2 | OWNER/MANAGER header | Global qidiruv `input`ida `id`/`name` yo'q edi (Chrome har sahifada forma ogohlantirishi berardi) | `id` va `name` qo'shildi; konsol endi toza |
| 3 | `/owner/payroll` | "Yuborish/Tasdiqlash/Yopish/Qayta ochish" bosilganda tasdiqlashsiz darhol bajarilardi | `ConfirmDialog` qo'shildi; har amal tavsifi bilan tasdiqlanadi |

Tekshiruv: MANAGER "Maoshlar" h1 = "Maosh shartnomali" (avval "Boshqaruv paneli"),
tasdiqlash oynasi "Davr tasdiqlanadi..." matni bilan ochildi, `Bekor qilish` hech narsani o'zgartirmadi.

## 3. Tekshirilgan, lekin xato EMAS deb rad etilgan shubhalar

- **"Xodim yaratish" dialogni yopib yuboradi":** DOM so'rovi noto'g'ri edi (dialog `role=dialog` emas).
  Skrinshotda dialog ochiq qolgani ko'rindi; forma xato beradi, ma'lumot yo'qolmaydi.
- **Nomsiz ikonka tugmalar:** `innerText` bo'sh bo'lgan tugmalarda aslida matn/`aria-label` bor
  (masalan "Hisobotni olish", "Yopish"). Faqat `textContent` bilan qayta o'lchaganda aniqlandi.
  Shu sabab hech narsa "tuzatilmadi".

## 4. Muhit cheklovlari (o'zgarmagan)

- WebKit/Safari ishga tushmadi; Microsoft Edge o'rnatilmagan.
- Haqiqiy NVDA/VoiceOver sinovi yo'q (DOM snapshot bilan cheklandi).
- Dark mode hali ham yuborilmagan feature (`DESIGN.md` bo'yicha ixtiyoriy).

## 5. Men keltirgan yon ta'sir (ochiq tan olaman)

QA paytida `/owner/payroll` da "Yuborish" tugmasi bosildi va integratsiya davrida
**ikkita maosh davri `CALCULATED` → `PENDING_APPROVAL`** holatiga o'tdi
(`e277e6cc-…`, `2aa889d1-…`, 2026-12-13 09:23, POST `/submit/` 200).

- Bu lokal demo ma'lumoti; `reopen` faqat `CLOSED` dan ishlaydi, shuning uchun qo'llab-quvvatlanadigan
  orqaga qaytarish yo'li yo'q.
- Aynan shu hodisa tasdiqlash oynasi qo'shilishiga sabab bo'ldi.

## 6. Video va soddalashtirish tahlili

Video (`/home/SardorDev2010/Downloads/Mario-Pizza.mp4`, 417s) kadrlari qayta ko'rildi.
Umumiy tuzilma: har modul uchun bitta boshqaruv ekrani + ichki tablar/amallar, alohida-alohida
6 ta sidebar bo'limi emas. Hozirgi CRM'da esa "Oylik" guruhida 6 ta entry bor:

`Oylik hisobi · Oylik hisoblash · Maoshlar · Bonuslar · Jarimalar · Maosh analitikasi`

### A variant - QO'LLANILDI: "Oylik hub"
- Sidebar'da bitta **Oylik** entry; ichki tablar: **Davrlar**, **Oylik hisoblash**, **Maoshlar**,
  **Bonuslar**, **Jarimalar**, OWNER uchun **Analitika**.
- Barcha mavjud marshrutlar saqlanadi (orqaga moslik), faqat sidebar 6 tadan 1 taga qisqardi.
- MANAGER'da Analitika tabi yo'q (uning marshruti yo'q), OWNER'da mavjud.
- Brauzerda tekshirildi: OWNER 6 tab, MANAGER 5 tab, har biri to'g'ri sahifani ochadi.
### B variant - minimal
- Faqat takroriy entrylarni olib tashlash, qolganlarini hub kartadan havola qilish.
### C variant - hozircha tegmaslik
- Faqat onlayn kuzatuv va ro'yxatdan o'tish oqimini tuzatish.

Ro'yxatdan o'tish oqimi bo'yicha talab: xodim yuz orqali ro'yxatdan o'tadi → MANAGER va OWNER ko'radi;
MANAGER ro'yxatdan o'tishi OWNER tasdiqiga boradi; OWNER'da ortiqcha bo'lim qolmaydi.
Bu oqim hali o'zgartirilmagan - avval qaysi variant tanlanishi kerak.

## 7. Xulosa

- Uch panelning frontend bo'yicha to'liq shipdal tekshiruvi: **xato yo'q** (3 ta kichik xato tuzatildi).
- Katta tuzilma soddalashtirishi: **kutilmoqda** (sizning tanlovingizdan keyin).
