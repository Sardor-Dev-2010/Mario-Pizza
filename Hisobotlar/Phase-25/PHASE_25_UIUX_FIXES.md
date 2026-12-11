# PHASE 25 UI/UX FIXES

**Sana:** 2026-12-11
**Usul:** brauzerda 375px va 1440px o‘lchamlarida o‘lchov: gorizontal toshish, teginish maydonlari, accessible nomlar, yorliqlangan maydonlar, takroriy ID, sarlavha tartibi va WCAG AA kontrast. Sahifalar: OWNER, MANAGER, EMPLOYEE panellaridagi vakillik sahifalari.

## Toza chiqqan tekshiruvlar

- Gorizontal toshish: 375px va 1440px da **0**.
- Nomsiz tugma/havola: **0**.
- Yorliqsiz input/select/textarea: **0**.
- Takroriy `id`: **0**.
- Bitta `h1`, sarlavha darajalari sakramaydi.
- Layout: aside 248px, main undan keyin; elementFromPoint aside ustida.

## Topilgan va tuzatilgan nuqsonlar

| # | Muammo | Oldin | Tuzatish |
| - | ------ | ----- | -------- |
| 1 | Header ikonkalari 44px talabdan kichik | “Profil” va “Chiqish” **34×44** | `min-w-11 justify-center` → **44×44** (`OwnerHeader.tsx`, `ManagerHeader.tsx`); ikonka-only “Chiqish” ga `aria-label` qo‘shildi |
| 2 | Mobil menyuda “Chiqish” yo‘q edi | Telefonda chiqish faqat Sozlamalar sahifasida | `MobileNavDrawer` pastiga foydalanuvchi ismi + **44×44** “Chiqish” tugmasi; brauzerda shu tugma orqali haqiqiy logout qilindi |
| 3 | Jadval/karta harakatlari juda past | “Ko‘rish” va boshqa havolalar **18–22px** baland | 23 joyda `inline-flex min-h-6 items-center` → **24px** (WCAG 2.2 AA 2.5.8 minimumi) |
| 4 | Recharts legenda matni kontrasti past | 1.88:1 – 3.96:1 (oq fonda ketma-ketlik ranglari) | `legendText` formatteri → `text-ink-600`; MANAGER dashboardda kontrast tekshiruvi **0 buzilish** |
| 5 | Manager uchun davomat sarlavhasi “Davomatim” | birinchi shaxs, navigatsiya esa “Davomat” | `isManagerRole` bo‘yicha “Davomat”; xodimda “Davomatim” |

## Testlar

- `managerLayout.test.tsx`: mobil menyudan chiqish → `status: unauthenticated`, `/login` ga o‘tish.
- To‘liq frontend to‘plami: **35 fayl / 170 test PASS**; typecheck, ESLint, Prettier, build PASS.

## Dalillar

- `evidence/uiux/owner-drawer-logout.png` — mobil menyuda yangi “Chiqish” tugmasi.

## Cheklovlar

- Kontrast o‘lchovi MANAGER dashboardning asosiy matn elementlarida bajarildi; har bir sahifa emas.
- Jadval harakatlari uchun **24px** (AA) qo‘llandi; 44px (AAA) zich jadvallarda juda katta bo‘lardi.
- Ekran o‘quvchi bilan qo‘lda audit o‘tkazilmagan; faqat markup va accessible nomlar tekshirildi.
