# PHASE24 — To‘liq Playwright MCP brauzer tekshiruvi va dialog tuzatishlari

**Sana:** 2026-12-11
**Design qulflangan:** `mini-app/DESIGN.md` SHA-256 `865ab7445ed3f15ce07143a5fea19cfc72b54b9157ab4d3a765114d42cf5238a` — o‘zgarmagan.

## 1. To‘liq brauzer sweep

- Playwright MCP qayta yoqildi; lokal test stack `5174` + `8001` ishlayapti.
- `Hisobotlar/Phase-24/evidence/final-sweep.js` qayta ishga tushirildi:
  - **168 ta** tekshiruv (OWNER + MANAGER + EMPLOYEE, barcha bo‘limlar, desktop 1440×900 va telefon 375×812).
  - Natija: **`badCount = 0`** — no `h1` yo‘q, gorizontal overflow yo‘q, console error yo‘q, `role=alert` yo‘q, stuck loading yo‘q.
  - Telefonda har bir sahifada hamburger tugmasi bor, pastki tab bar yo‘q.
- Screenshotlar: `Hisobotlar/Phase-24/evidence/final-sweep/`.

## 2. Dialog tekshiruvi — topilgan muammo va tuzatish

Foydalanuvchi xabarida: *“dialoglar pastga tushib ketadi, keyin ko‘p funksiyalar ishlamaydi”*.

### Topilgan xavf
`mini-app/src/components/ui/dialog.tsx` dagi native `<dialog>` da aniq `max-height` va `overflow-y` yo‘q edi. Uzun formalarda (masalan **Yangi vazifa**, telefon ekranida `scrollHeight ≈ 1102` va `clientHeight ≈ 772`) foydalanuvchi pastki tugmachaga yetib bora olmasligi, yopilganda fokus yo‘qolishi va keyingi harakatlar “ishlamasligi” mumkin edi.

### Tuzatish
- `max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain` — dialog hech qachon ekrandan chiqmaydi, ichida skroll qiladi.
- Sarlavha qismi `sticky top-0` — skroll paytida yopish tugmasi ko‘rinib qoladi.
- `showModal()` oldidan tugma fokusi saqlanadi; yopilganda `requestAnimationFrame` bilan fokus qaytariladi.
- Dialog skrolli ochilishda `0` ga qaytariladi.
- Escape, backdrop va “Yopish” tugmasi bir xil `handleClose` orqali ishlaydi.

### Tekshiruv natijalari
`Hisobotlar/Phase-24/evidence/dialog-qa.js` (tuzatishdan oldin) va `dialog-qa-after-fix.js` (keyin):

| Ko‘rsatkich | Natija |
|---|---|
| Dialog ekran ichida (`top >= 0`, `bottom <= vh`) | barcha holatlarda ha |
| `max-height` qo‘llanilishi | telefon `780px`, desktop `868px` |
| Ichki skroll | uzun formalarda ishlaydi |
| Oxirgi tugma (`Yaratish` / `Saqlash` / `Yuborish` / `Xodim yaratish`) ko‘rinadi | ha |
| Fokus dialog ichiga o‘tadi | ha |
| Escape bilan yopiladi | ha |
| Fokus ochgan tugmaga qaytadi | barcha 12 holatda `true` |
| Yopilgandan keyin qayta ochish ishlaydi | barcha 12 holatda `true` |
| Console xatolari | 0 |

Tekshirilgan dialoglar: `Xodim qo‘shish`, `Yangi vazifa`, `Yangi tuzatish`, `Yangi shartnoma`, `Yangi bo‘lim`, `Yangi avans`, `Yangi filial`, `Yangi so‘rov`, `Yangi bonus`, `Yangi davr`, `Smena qo‘shish` — OWNER / MANAGER / EMPLOYEE, ikkita viewport.

**Eslatma:** xavfsiz QA — hech qanday yaratish/tasdiqlash/ro‘yxatdan o‘chirish amali bajarilmadi; faqat oynalar ochilib, yopildi.

## 3. Verification

| Gate | Natija |
|---|---|
| Backend pytest | **431 passed** |
| Frontend vitest | **155 passed** |
| TypeScript / ESLint / Prettier / Build | PASS |
| Ruff / Django check / OpenAPI | PASS |
| Playwright MCP to‘liq sweep | **168/168 OK** |

## 4. Qolgan cheklovlar
- Icon-only tugmalar va buzuvchi confirm oynalari (“Ha, o‘chirish”, “Rad etish”) real ma’lumotlarga ta’sir qilmasligi uchun bosilmadi.
- Visual pixel comparison baseline hali yo‘q; screenshotlar odam ko‘rinishi uchun saqlangan.
- Mobil hamburger yon menyusi oldingi bosqichda allaqachon tasdiqlangan va bu sweep’da qayta tekshirildi.
