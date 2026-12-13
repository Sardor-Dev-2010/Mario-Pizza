# FRONTEND UI/UX DESIGN REVIEW (STAGE A)

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `mini-app/DESIGN.md`, `tailwind.config.ts`, `globals.css`, shared komponentlar, 34 brauzer o'lchovi.

## 1. Mavjud design system bahosi

| Qatlam | Baho | Dalil |
|---|---|---|
| Rang tizimi | **KUCHLI** | Indigo rampa + neutral ink + semantik shadcn tokenlari `tailwind.config.ts` da; raw hex komponentlarda kam |
| Tipografiya | **YAXSHI** | Manrope + JetBrains Mono, `display/title/heading/...` shkalasi; o'lchovda 12px dan kichik matn 0 |
| Radius | **IZCHIL** | 4 token: `rounded-input` (45), `rounded-btn` (27), `rounded-card` (16), `rounded-pill` (9) |
| Ikonkalar | **QISMAN** | lucide-react, lekin 7 xil o'lcham: 14,15,16,18,20,22,32 |
| Komponentlar | **YAXSHI** | 728 satr shared UI; bitta Button, bitta Dialog (native `<dialog>`), bitta DataTable |
| CSS gigienasi | **KUCHLI** | 282 satr, `!important` faqat reduced-motion'da, z-index tartibli |
| Responsive | **KUCHLI** | 34 o'lchovda toshish 0; mobil jadval → karta fallbacki |
| Accessibility | **QISMAN** | global focus-visible, 44px target, aria-label 61; kontrast va SR to'liq emas |

Xulosa: dizayn tizimi almashtirilishi shart emas - **sayqallashtirish** kerak.

## 2. Vizual izchillik kamchiliklari

### 2.1 Karta kengliklari (asosiy topilma)
Bitta sahifada turli konteynerlar ishlatilgani ko'rinadi:

| Sahifa | Viewport | Karta kengliklari |
|---|---|---|
| OWNER dashboard | 1440 | 277, 269, 257 · 564, 547 · 1144, 1110 |
| MANAGER dashboard | 1440 | 275, 266 · 559, 542 · 1134, 1100 |
| EMPLOYEE dashboard | 1440 | 561, 559 |
| Analytics (owner/manager) | 1440 | 275, 559, 1134 (izchil) |
| Boshqa sahifalar | 1440 | bitta kenglik (izchil) |

**Sabab:** dashboard ichida ba'zi kartalar boshqa karta ichida (nested) yoki alohida padding'li section'da, shuning uchun ular 9-34px tor. **Ta'sir:** KPI va chart kartalarining chap/o'ng qirralari hizalanmaydi - bu professional ko'rinishni buzadi.

### 2.2 Bo'sh qiymat konvensiyasi
- `/owner/dashboard`: 68 ta `—`.
- `/owner/employees`: 15 ta `yo‘q`.
- `/owner/tasks`: 3 ta bo'sh `<td>` va 1 ta `0`.

Bir xil ma'no (ma'lumot yo'q) uch xil ko'rinishda. `0` esa haqiqiy nol - uni `—` bilan aralashtirmaslik kerak (avvalgi auditda qisman tuzatilgan).

### 2.3 Boshqa nomuvofiqliklar
- Ikonka o'lchamlari 7 xil.
- 11 ta arbitrary font-size (`text-[20px]` ×4, `[26px]` ×3, `[28px]`, `[16px]`, `[15px]`).
- Tab patterni ikki xil: `NavLink` (Oylik hub) va `aria-pressed` tugma (Moliya tablari).
- Pagination va Filter uchun umumiy primitiv yo'q.

## 3. Tipografiya

- Baza 16px, sarlavhalar `title` tokeni.
- O'lchovda 12px dan kichik matn **topilmadi** (0/34 sahifa).
- Uzun matnlar `max-w-[70ch]` bilan cheklangan (masalan sahifa tavsiflari).
- Kamchilik: arbitrary o'lchamlar va `h1` ba'zi sahifalarda `PageHeader` orqali, ba'zilarida qo'lda - natija bir xil, lekin kod izchilligi pastroq.

## 4. Spacing va layout

- Sahifa konteyneri: `max-w-page`, `px-4 md:px-6`, `pb-8 pt-5`, `space-y-5` - izchil.
- Kartalar orasida `gap-3`/`gap-5` aralash.
- **Muammo:** turli section'larda `p-5` va `p-[22px]`, ba'zi ichki bloklarda qo'shimcha padding - karta kengligining siljishi shundan.
- 34 o'lchovda `mainW` = viewport (mobil) yoki viewport - sidebar (desktop); hizalanish to'g'ri.

## 5. Komponent izchilligi

| Komponent | Holat |
|---|---|
| Button | Bitta manba, 3 variant, default `primary`; 48 ta explicit `secondary` |
| Input/Select/Textarea/Checkbox/FieldError | Bitta faylda, izchil |
| Dialog/ConfirmDialog | Bitta native `<dialog>` implementatsiyasi |
| Card/StatCard | Bitta manba |
| Badge/StatusBadge | Bitta manba, statuslar markazlashgan |
| DataTable | Bitta generic implementatsiya; mobil fallback sahifalarda |
| Tabs | **Yo'q** - ikki xil inline pattern |
| Pagination | **Yo'q** - inline tugmalar |
| Filter/Search | **Yo'q** - har sahifada qo'lda |
| Toast | Store + viewport, `aria-live` |
| Empty/Loading/Error | 39/49/49 faylda ishlatilgan |

## 6. Responsive baho

- OWNER/MANAGER: 1440 va 375 da 6 sahifadan; EMPLOYEE 5 sahifadan.
- 320 dan 1920 gacha nav darajasida toshish yo'q (oldingi 21 o'lchov).
- 768px da sidebar 72px icon rail; 375 da mobil drawer (5 bo'lim).
- Mobil jadval yashirilib karta ro'yxatiga o'tadi (`tables.sw=0`) - bu yaxshi naqsh.
- **Tekshirilmagan:** 360/390/430/768/1024/1280/1920 da har bir sahifa alohida.

## 7. Accessibility bahosi

- **PASS:** global `:focus-visible` (`globals.css:192`), 44px touch target, `aria-label` 61 ta, chart `role=img`, skip-link `#main`, 200% zoom reflow, Lighthouse a11y 100 (1 sahifa).
- **PARTIAL:** kontrast barcha sahifalarda o'lchanmagan; keyboard tab-order har sahifada sinalmagan.
- **BLOCKED:** haqiqiy screen reader; dark mode (inert va buzilgan).

## 8. Aniq tavsiyalar (frontend-only)

1. **Yagona sahifa konteyneri**: `PageSection` yoki mavjud `PageHeader` atrofida `space-y-5` va bitta `px` shkalasi - karta kengliklari bitta qiymatga tushadi.
2. **Bo'sh qiymat util**: `displayValue(v)` - `0` → `0`, `null/undefined` → `—`, matn bo'shlig'i uchun `EMPTY_TEXT` faqat prose'da.
3. **`Tabs` primitivi**: `role=tablist/tab/tabpanel`, keyboard (Arrow/Home/End), Oylik hub va Moliya tablarini almashtirish.
4. **`Pagination` primitivi**: `nav aria-label="Sahifalar"`, oldingi/keyingi, joriy sahifa, sahifa hajmi.
5. **Ikonka shkalasi**: faqat 16, 20, 32 (inline, nav, hero) - 14/15/18/22 larni tokenga keltirish.
6. **Kanonik URL siyosati**: `attendance` va `payroll` uchun alias, `<Navigate replace>`.
7. **Payroll approval tushuntirishi**: "Bu davrni siz yaratdingiz - tasdiqlash uchun boshqa administrator kerak" (backend qoidasi o'zgarmaydi).
8. **Dark mode**: yo to'liq token audit, yo `.dark` blokini olib tashlash - mahsulot qarori.

Hech biri `DESIGN.md` ni o'zgartirishni talab qilmaydi.
