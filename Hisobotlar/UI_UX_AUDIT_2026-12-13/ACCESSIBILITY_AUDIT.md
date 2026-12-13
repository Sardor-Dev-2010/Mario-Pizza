# ACCESSIBILITY AUDIT (WCAG 2.2 AA)

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY
**Dalil manbalari:** real brauzer tekshiruvlari (Chrome DevTools MCP), Lighthouse snapshot, oldingi OWNER audit hisoboti.
**Muhim:** avtomatlashtirilgan natija (Lighthouse) haqiqiy screen reader sinovidan alohida ko'rsatilgan.

## 1. Avtomatlashtirilgan tekshiruv

| Vosita | Sahifa | Natija |
|---|---|---|
| Lighthouse (snapshot) | `/employee/face` | **Accessibility 100**, Best Practices 100, SEO 80 |

Faqat **bitta sahifa** avtomatik o'lchandi. Lighthouse WCAG'ning ~30-40% ini qamraydi.
"100" boshqa sahifalar uchun PASS degani emas.

## 2. WCAG mezonlari bo'yicha

| Tekshiruv | Natija | Dalil |
|---|---|---|
| Semantic HTML / landmarklar | **PASS** | `main`, `nav aria-label`, `aside`, `header`; `AppShell`/layoutlar |
| Heading ierarxiyasi (bitta h1) | **PASS** (29 OWNER sahifada oldingi audit; nav sahifalari bu sessiyada) | oldingi hisobot + snapshotlar |
| Accessible names | **PASS** (icon tugmalarda `aria-label`; nav toggle matnli) | 3 paneldagi o'lchov |
| Form labels | **PASS** (yorliqsiz maydon 0) | oldingi OWNER audit + `8eeb73f` da qidiruv `id` tuzatildi |
| Keyboard navigation | **PARTIAL** - asosiy yo'llar ishlaydi, barcha sahifalarda to'liq tab-order sinovi yo'q | native link/button |
| Focus visibility | **PASS** - 3px cornflower ring | oldingi audit |
| Focus order / trapping (dialog) | **PASS** - dialog ochilishi, Escape, fokus qaytishi | Filial dialogi sinovi |
| Skip navigation | **PASS** - `#main` ga fokuslanadi (`tabIndex=-1`) | `OwnerLayout.tsx` |
| Color contrast | **PARTIAL** - bir sahifada Lighthouse 100; barcha sahifalar tekshirilmagan | - |
| Touch target (WCAG 2.5.8, 24px) | **PASS** - 44px min, 0 kichik target | oldingi OWNER audit |
| Screen reader atributlari | **PARTIAL** - DOM/ARIA statik tekshirildi; real SR BLOCKED | - |
| Chart accessibility | **PASS** - `role="img"` + `aria-label`, legend, jadval muqobili | `AnalyticsShared.tsx` |
| 200% zoom / reflow | **PASS** - 720px CSS kenglikda toshish 0 | oldingi o'lchov |
| Reduced motion | **PASS** - `prefers-reduced-motion` bloki | `globals.css:238-243` |
| Dark mode kontrasti | **FAIL** - `.dark` tokenlari bor, lekin kontrast buziladi | `globals.css:115` → A11Y-001 |

## 3. Haqiqiy assistive technology

| Tekshiruv | Holat |
|---|---|
| Orca binary | Mavjud (`/usr/bin/orca`) |
| Nutq chiqishini avtomatik tekshirish | **BLOCKED** - harness yo'q |
| NVDA / VoiceOver | **NOT AVAILABLE** |
| Xulosa | Ekran o'quvchi bilan ishlash **isbotlanmagan** → A11Y-002 |

## 4. Topilmalar

| ID | Muammo | Daraja | Holat |
|---|---|---|---|
| A11Y-001 | Dark mode yarim holatda, kontrast buzilgan | P3 | BLOCKED (DESIGN.md bo'yicha ixtiyoriy feature) |
| A11Y-002 | Real screen reader sinovi yo'q | P3 | BLOCKED (muhit) |
| A11Y-003 | Qidiruv inputida `id`/`name` yo'q edi | P3 | **FIXED** (`8eeb73f`) |

## 5. Xulosa

```
Avtomatik a11y: PASS (1 sahifa)
Qo'lda a11y:    PARTIAL
Screen reader:  BLOCKED
Dark mode:      FAIL (ixtiyoriy feature)
```
Tekshirilmagan mezonlar PASS deb belgilanmadi.
