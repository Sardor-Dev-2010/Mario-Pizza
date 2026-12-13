# CSS & DESIGN SYSTEM AUDIT

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `globals.css` (245), `owner-layout.css` (37), `tailwind.config.ts`.

## 1. Tokenlar

`tailwind.config.ts` DESIGN.md dan olingan:
- Indigo rampa (`brand-50..900`, `indigo=#4F5FCB`), neytral `ink`, `ice/mist/powder/fog`.
- Status: `ok`, `late`, `off`, `present`, `absent` - CSS variable orqali.
- Semantik shadcn: `background`, `card`, `primary`, `destructive`, `border`, `ring`.
- Font: `var(--font-sans)` Manrope, `var(--font-mono)` JetBrains Mono.
- Tailwind default breakpoints ishlatiladi (custom `screens` yo'q).
- **Baho:** PASS - token poydevori izchil, DESIGN.md dan chetlanish topilmadi.

## 2. Global CSS

| Tekshiruv | Natija |
|---|---|
| `!important` | 2 ta, ikkalasi `prefers-reduced-motion` blokida (`globals.css:242-243`) - **to'g'ri qo'llanish** |
| `z-index` ierarxiyasi | z-10 (1), z-20 (1), z-50 (4) - kichik va ziddiyatsiz |
| `overflow-x: clip` | 2 elementda (`html/body`) - horizontal scroll'ni yashirish uchun; real overflow'ni maskalashi mumkin, lekin o'lchovlarda 0 |
| `position: fixed` | 2 (`fixed inset`), sticky 2 - modal/toast darajasi |
| `overflow-x-auto` | 13 - jadval/chart konteynerlari |
| `.dark` bloki | **mavjud** (`globals.css:115`) - lekin runtime kontrast ishlamaydi (A11Y-001) |

## 3. Fixed width tekshiruvi

| Joy | Kenglik | Baho |
|---|---|---|
| Sidebar'lar (3) | `w-[248px]` | DESIGN bo'yicha to'g'ri; 768 da `72px` rail |
| `PayrollDetailPage:40` | `w-[760px]` | Chart/jadval konteyneri - overflow-x-auto ichida bo'lishi kerak [PARTIAL] |
| `DepartmentsAnalyticsPage:108` | `w-[680px]` | Chart - oldingi 464-kombinatsiya auditida overflow topilmagan |
| `DayOffsAnalyticsPage:105`, `AdvancesAnalyticsPage:106` | `w-[480px]` | Chart |
| `AdvancesAnalyticsPage:137` | `w-[400px]` | Chart |

Chart konteynerlari 320px ekranda potentsial xavf, lekin oldingi to'liq OWNER auditida (`Hisobotlar/OWNER_COMPLETE_UI_UX_AUDIT_AND_REDESIGN_REPORT.md`) overflow qayd etilmagan. **Hozirgi bosqichda qayta o'lchanmadi → PARTIAL, PASS emas.**

## 4. Responsive breakpoint'lar

- Default Tailwind: sm 640, md 768, lg 1024, xl 1280, 2xl 1536.
- Layout: `<md` mobil drawer, `md` icon rail, `lg` to'liq sidebar.
- 21 o'lchovda (320-1920) gorizontal toshish yo'q.

## 5. Design system buzilishlari

| ID | Topilma | Dalil | Daraja |
|---|---|---|---|
| DS-001 | `.dark` tokenlari bor, lekin ishlatilmaydi va kontrasti buzilgan | `globals.css:115`; oldingi runtime probe | P3 |
| DS-002 | Tashqi Google Fonts CDN ga bog'liqlik | `index.html` font link; Firefox'da CDN bloklanganda fallback | P3 |
| DS-003 | Tab interaksiyasi ikki xil usulda | `CompensationTabs` (NavLink) vs finance (`aria-pressed`) | P3 |

## 6. Xulosa

CSS qatlami **yaxshi**: kichik hajm (282 satr), tokenlar markazlashgan, `!important` suiiste'moli yo'q,
z-index tartibli. Yagona tizimli muammo - dark mode'ning yarim holati va chart fixed-width'larining
qayta o'lchanmagani.
