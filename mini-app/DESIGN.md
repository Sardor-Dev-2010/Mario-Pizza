# DESIGN.md — Mario Pizza WorkTime (Indigo edition)

Design system for WorkTime, the internal workforce platform of the Mario Pizza restaurant brand: check-in/out with GPS verification, shifts, attendance history, productivity, team monitoring, reports, role-based dashboards.

Stack: Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons. Language: Uzbek (Latin); English and Russian later. Surfaces: desktop dashboards (manager, admin), mobile web (employee), tablet (restaurant floor); secondary: slides, carousels, documents.

Written so it can be built without seeing the reference image. The reference is a stack of eight overlapping pill swatches on a pale blue ground, running from near-white ice through periwinkle to a deep indigo, with a cool gray and a navy ink at the bottom, and a spaced uppercase MARIO PIZZA wordmark in indigo. It replaces the earlier red/cream direction (kept as `DESIGN-red.md`).

---

## 1. Principles

1. **Ice is the room, white is the furniture, indigo is the action.** Pale blue carries the page, white lifts content (cards, tables, inputs), indigo appears only where something can be pressed, is active, or is the brand.
2. **Calm precision.** The palette is cool and quiet, so the product must feel exact: aligned grids, tabular numbers, thin borders, no decoration.
3. **Depth comes from value, not hue.** There is one hue (blue-violet). Hierarchy is built by stepping through the ramp: ice to powder to periwinkle to indigo to ink.
4. **Moderate roundness.** Pills only for chips, badges and status. Containers use 12–20px radii.
5. **Never color alone.** Status is carried by icon, fill style and word, because the default status system has no red/green.
6. **Never add a hue.** Every color below is a reference value or a mix of two reference values. The approved status extension (section 2.4) is the only exception: three muted status tones, nothing else. Pure white is used as an achromatic surface.

---

## 2. Color

### 2.1 Core palette (from the reference)

| Token        | Hex       | Role                                                                        | Proportion |
| ------------ | --------- | --------------------------------------------------------------------------- | ---------- |
| `ice`        | `#F2F6FF` | Page ground (light mode)                                                    | ~45%       |
| `mist`       | `#E8F0FF` | Bands, hover fills, sidebar ground, secondary sections                      | ~15%       |
| `white`      | `#FFFFFF` | Cards, panels, inputs, tables, popovers (neutral, not in the reference)     | ~25%       |
| `fog`        | `#E2E8F2` | Borders, dividers, disabled fills, "off" chip ground                        | ~5%        |
| `powder`     | `#D0D8F0` | Selected rows, highlight bands, "late" chip ground, closing slides          | ~3%        |
| `periwinkle` | `#A0B0F0` | Secondary accents, chart series, dark-mode primary, progress                | ~2%        |
| `cornflower` | `#6679E8` | Focus ring, chart series, large accents. **No text pairs below large size** | ~1%        |
| `indigo`     | `#6060E0` | Primary actions, active nav, links, wordmark, brand grounds                 | ~7%        |
| `ink`        | `#252B3B` | Headings, body text, dark-mode ground, "absent" chip                        | ~2%        |

Proportion rule 60/30/10: ice and mist 60, white and fog 30 (including powder and periwinkle as quiet support), indigo and ink 10. On slides and carousel covers indigo may fill a whole ground; on data screens indigo never exceeds a button, tab, chip, link or one chart series at a time.

### 2.2 Ramps (every step is a reference value or a mix of two)

Blue (brand):

| 50        | 100       | 200       | 300       | 400       | **500**   | 600       | 700       | 800       | 900       |
| --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| `#F2F6FF` | `#E8F0FF` | `#D0D8F0` | `#A0B0F0` | `#6679E8` | `#6060E0` | `#4755AE` | `#3E4A91` | `#364074` | `#2D3558` |

600–900 are indigo mixed 80/60/40/20% with ink.

Cool neutral (ink):

| 200       | 300       | 400       | 500       | 600       | 700       | 800       | 900       |
| --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| `#E2E8F2` | `#CBD1DC` | `#7A808D` | `#666C7A` | `#545A69` | `#3A4050` | `#2E3445` | `#252B3B` |

`ink-600` `#545A69` is the AA-safe secondary text color. `ink-500` `#666C7A` is for placeholders and disabled text. `ink-400` `#7A808D` is for icons and large meta only.

### 2.3 Status system (default, fully in-palette)

The palette has one hue, so status is encoded by fill intensity plus an icon and a word. Intensity rises with the need for attention.

| Meaning        | Chip text             | Chip ground            | Icon  | Used for                                  |
| -------------- | --------------------- | ---------------------- | ----- | ----------------------------------------- |
| Present / done | `#FFFFFF`             | `indigo-500` `#6060E0` | Check | Ishda, location verified, saved           |
| Late / review  | `brand-700` `#3E4A91` | `powder` `#D0D8F0`     | Clock | Kechikdi, near limit, needs review        |
| Absent / error | `#F2F6FF`             | `ink` `#252B3B`        | X     | Kelmadi, failed verification, destructive |
| Off / pending  | `ink-600` `#545A69`   | `fog` `#E2E8F2`        | Minus | Dam olish, pending, inactive              |
| Info           | `ink` `#252B3B`       | `mist` `#E8F0FF`       | Info  | Neutral notices                           |

Chips are always pill-shaped with a 14px Lucide icon and a Label-style word. Inline errors under inputs use ink text with an X icon and a 2px `ink` left rule, never color alone.

### 2.4 Semantic extension (enabled — owner-approved 2026-12-13)

Managers scanning dozens of rows need faster green/amber/red recognition. These three muted tones are **outside the reference** but were explicitly approved by the product owner. They replace only the chip ground and text, keeping the same icons and words. No other hue is added.

| Meaning | Text      | Ground    | Ratio |
| ------- | --------- | --------- | ----- |
| Present | `#2F6B5A` | `#E6F1EC` | 5.4   |
| Late    | `#7A5412` | `#F7EBCF` | 5.7   |
| Absent  | `#A33A4B` | `#F8E6E9` | 5.4   |

### 2.5 Text-on-color pairs (light mode)

Ratios are WCAG 2.x, rounded. AA: 4.5 normal text, 3.0 large text (≥24px or ≥18.66px bold) and UI components.

| Text                | On                   | Ratio | Use                                       |
| ------------------- | -------------------- | ----- | ----------------------------------------- |
| `ink` #252B3B       | `ice` #F2F6FF        | 13.0  | Body and headings on page                 |
| `ink`               | `white`              | 14.1  | Card content                              |
| `ink`               | `mist` #E8F0FF       | 12.3  | Sidebar, bands                            |
| `ink`               | `powder` #D0D8F0     | 9.9   | Selected rows                             |
| `ink`               | `fog` #E2E8F2        | 11.5  | Disabled fills                            |
| `ink`               | `periwinkle` #A0B0F0 | 6.7   | Dark-mode primary label, tags             |
| `ink-600` #545A69   | `white`              | 6.9   | Secondary text on cards                   |
| `ink-600`           | `ice`                | 6.4   | Secondary text on page                    |
| `ink-600`           | `mist`               | 6.0   | Secondary text on bands                   |
| `ink-600`           | `powder`             | 5.4   | Secondary text on selected rows           |
| `ink-600`           | `fog`                | 5.6   | Off chip                                  |
| `ink-500` #666C7A   | `white`              | 5.3   | Placeholders, disabled text               |
| `ink-400` #7A808D   | `white`              | 4.0   | **Icons and large meta only**             |
| `white`             | `indigo` #6060E0     | 4.9   | Primary button label, present chip        |
| `white`             | `brand-600` #4755AE  | 6.6   | Primary button hover                      |
| `ice`               | `indigo`             | 5.1   | Text on indigo slides, wordmark on indigo |
| `indigo`            | `white`              | 5.5   | Links, active nav text                    |
| `indigo`            | `ice`                | 5.1   | Links, wordmark on page                   |
| `indigo`            | `mist`               | 4.8   | Wordmark and links on bands               |
| `brand-600`         | `powder`             | 5.2   | Links and wordmark on powder              |
| `brand-700` #3E4A91 | `powder`             | 6.3   | Late chip                                 |
| `ice`               | `ink`                | 13.0  | Absent chip, toasts, tooltips             |

**Forbidden pairs:** `white` or `ink` text on `cornflower` #6679E8 at normal size (3.8 / 3.7); `white` on `periwinkle` (1.9); `periwinkle` or `powder` as text on light grounds (≈1.7); `indigo` text on `powder` at normal size (4.3, use `brand-600`); `ink-400` as text under 18px; `ink` on `indigo` (2.6).

`cornflower` text is allowed only at ≥24px or ≥18.66px bold on `white` (3.8) or `ice` (3.6).

### 2.6 Dark mode (optional, future)

Same token names, remapped. Navy charcoal, never pure black.

| Token              | Dark value | Notes                        |
| ------------------ | ---------- | ---------------------------- |
| `background`       | `#252B3B`  | Page                         |
| `surface`          | `#2E3445`  | Cards, panels                |
| `surface-raised`   | `#3A4050`  | Popovers, hover              |
| `border`           | `#444B60`  | Lines                        |
| `foreground`       | `#F2F6FF`  | Body                         |
| `muted-foreground` | `#BCC3CE`  | Secondary text               |
| `primary`          | `#A0B0F0`  | Button fill, label `#252B3B` |
| `primary-hover`    | `#D0D8F0`  | Hover                        |
| `link`             | `#A0B0F0`  | Links, active nav text       |
| `ring`             | `#A0B0F0`  | Focus                        |

| Text      | On        | Ratio                |
| --------- | --------- | -------------------- |
| `#F2F6FF` | `#252B3B` | 13.0                 |
| `#F2F6FF` | `#2E3445` | 11.2                 |
| `#BCC3CE` | `#252B3B` | 8.0                  |
| `#BCC3CE` | `#2E3445` | 7.0                  |
| `#252B3B` | `#A0B0F0` | 7.5 (primary button) |
| `#A0B0F0` | `#252B3B` | 7.5 (links)          |
| `#A0B0F0` | `#2E3445` | 6.6                  |

Dark status chips: present `#252B3B` on `#A0B0F0` (7.5); late `#D0D8F0` on `#3E4A91` (6.3); absent `#252B3B` on `#F2F6FF` (13.0); off `#BCC3CE` on `#3A4050` (5.8).

### 2.7 Data visualization

Series order: `indigo-500`, `ink`, `periwinkle-300`, `ink-400`. Maximum 4 series, labeled directly or with a legend plus differing line style or marker shape. Gridlines `fog` 1px, axis text `ink-600` 12px. Bars have 6px top radius and 4px gaps. Attendance donut: present `indigo`, late `periwinkle`, absent `ink`, off `fog` with a 1px `ink-300` outline; the count sits in the center.

---

## 3. Typography

**Family:** Manrope (Google Fonts), weights 400, 500, 600, 700, 800. **Mono:** JetBrains Mono 400/500 for timestamps, coordinates and IDs. Verify O‘, G‘, o‘, g‘, Sh, Ch render in every weight.

```ts
import { Manrope, JetBrains_Mono } from "next/font/google";
export const sans = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});
export const mono = JetBrains_Mono({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});
```

### 3.1 Scale

| Style      | Desktop   | Mobile    | Weight    | Tracking | Use                                             |
| ---------- | --------- | --------- | --------- | -------- | ----------------------------------------------- |
| Display    | 56 / 1.05 | 36 / 1.1  | 800       | -0.035em | Marketing hero, slide covers                    |
| Title      | 32 / 1.15 | 26 / 1.2  | 700       | -0.025em | Page and slide titles                           |
| Sub-line   | 22 / 1.3  | 20 / 1.3  | 600       | -0.01em  | Section and card headings                       |
| Body large | 18 / 1.6  | 17 / 1.55 | 400       | 0        | Intros, slides                                  |
| Body       | 16 / 1.6  | 16 / 1.55 | 400 / 500 | 0        | Default text; inputs never below 16px on mobile |
| Label      | 13 / 1.4  | 13 / 1.4  | 600       | 0.01em   | Field labels, table headers, chips              |
| Caption    | 12 / 1.4  | 12 / 1.4  | 500       | 0        | Footnotes, chart axes                           |
| Stat       | 34 / 1.1  | 28 / 1.1  | 800       | -0.03em  | Dashboard numbers, tabular-nums                 |
| Mono       | 13 / 1.4  | 13 / 1.4  | 500       | 0        | Times, GPS, IDs                                 |

**Wordmark:** `MARIO PIZZA`, Manrope 700, uppercase, tracking 0.32em, 14px minimum. Color `indigo` on `ice`, `mist`, `white`; `brand-600` on `powder`; `ice` on `indigo`; `ice` on `ink`. It is the only all-caps text, because O‘ and G‘ break in caps.

**Rules:** line length under 70 characters; `tabular-nums` on every number in tables and stats; Uzbek strings run 15–25% longer than English, so labels wrap or truncate with a tooltip, never clip; use `‘` (U+2018) in O‘ and G‘, `’` (U+2019) for tutuq belgisi.

---

## 4. Shape, space, elevation

| Token          | Value                                       |
| -------------- | ------------------------------------------- |
| `radius-card`  | 20px (panels and modals 20, small cards 18) |
| `radius-btn`   | 14px (12 on small buttons)                  |
| `radius-input` | 12px                                        |
| `radius-pill`  | 999px (chips, badges, status dots, toggles) |
| `radius-table` | 16px outer, 0 inner                         |

Space unit 4px: `4 8 12 16 20 24 32 40 48 64 80`. Card padding 22 (20 mobile). Section gap 24. Gutter 24 desktop, 16 mobile. Page max width 1280. Sidebar 248px, collapsing to a 72px rail on tablet and a bottom tab bar on mobile. Touch targets 44px minimum.

Elevation (navy-tinted, never colored):

- `shadow-1`: `0 1px 2px rgba(37,43,59,.06), 0 8px 24px rgba(37,43,59,.07)` (cards)
- `shadow-2`: `0 2px 4px rgba(37,43,59,.08), 0 16px 40px rgba(37,43,59,.14)` (popovers, modals)
- Cards: white, 1px `fog` border, `shadow-1`. Flat variant: border only.

---

## 5. Components

Focus ring on every interactive element: 3px `cornflower` `#6679E8` outline, 2px offset (3.8:1 on white, 3.6:1 on ice). Dark mode: `#A0B0F0`.

**Button**

- Primary: fill `indigo`, label white, hover `brand-600`, pressed `brand-700`, disabled `fog` fill with `ink-500` text. 44px tall, 22px horizontal padding, Label 15/600, radius 14.
- Secondary: white fill, 1px `fog` border, `ink` text; hover `mist`.
- Ghost: transparent, `indigo` text; hover `mist`.
- Destructive: `ink` fill with `ice` label (X icon), confirmed in a dialog. (With the optional extension: `#A33A4B` text on `#F8E6E9`.)
- One primary button per view. Icon buttons 44×44, radius 12, Lucide 20px stroke 1.75.

**Chip / status badge**: pill, 5×12px padding, Label 13/600, 14px icon plus word; palettes from section 2.3. Role chips (Xodim, Menejer, Admin) use the Off palette.

**Card**: section 4. Header Sub-line 18–22px with an optional right-aligned ghost action. Interactive cards raise to `shadow-2` over 150ms and show the focus ring.

**Input**: white, 1px `fog` border (hover `ink-400`), radius 12, 44px, 16px text. Label above (Label style, `ink-600`). Focus: border `indigo` plus ring. Error: border `ink`, 2px; message in `ink` with X icon below. Placeholder `ink-500`. Select, textarea, date picker share the shell.

**Navigation**

- Desktop sidebar: `mist` ground, 1px right border `fog`, wordmark on top. Items 44px, radius 12, Lucide 20px, text `ink-600`. Active: `indigo` fill, white text. Hover: `powder`.
- Mobile bottom bar: white, top border `fog`, 4–5 items, active item `indigo` icon and label. The employee home can float a 56px indigo pill (Kelganimni belgilash) above the bar.
- Tabs: white tray, 1px `fog`, radius 16; active tab `indigo` with white text.

**Stat card**: label (Caption, `ink-600`), value (Stat), delta chip, optional 10px progress bar (`fog` track, `indigo` fill, pill ends). One indigo element per stat card.

**Table**: white card; header row Label `ink-600` with a 1px `fog` bottom border; rows 52px with 1px `fog` dividers; numbers right-aligned tabular; hover `ice`; selected `powder`. On mobile, rows become stacked cards.

**Check-in panel (signature component)**: large white card; current time in Display or Stat (seconds in mono); location status chip; one full-width primary button (Kelganimni belgilash / Ketganimni belgilash). States: locating (Off chip, spinner), verified (Present chip), outside radius (Absent chip, button disabled, distance in meters), no permission (Late chip, "Joylashuvga ruxsat bering"), offline (Off chip, queued message). Success: the chip morphs to Present and a `powder` confirmation row slides in.

**Toast / alert**: toast `ink` ground, `ice` text, radius 14, bottom center on mobile, bottom right on desktop. Inline alerts use `mist` ground with a 1px `periwinkle` border and an icon.

**Empty state**: Lucide 32px icon in `ink-400`, Sub-line title, one sentence about what to do, one button.

**Avatar**: 40px circle, initials Manrope 700, `powder` ground, `brand-700` text (6.3); 10px status dot with a 2px white ring.

---

## 6. Motifs

1. **Pill stack**: overlapping pills with a soft navy shadow, each overlapping the one above by ~45%, stepping through the ramp from ice to indigo. Use for the logo lockup, empty-state art, slide covers and carousel covers. In the app it appears as stacked chips and avatar groups. Max 8 pills, no horizontal offset, as in the reference.
2. **Spaced wordmark** anchoring the top or bottom of marketing pieces and documents.
3. **Ghost number**: one oversized figure (e.g. `92%`) at 12% opacity, bottom right on an indigo or ice slide. Slides and carousels only.
4. **Thin line icons**: Lucide 1.75 stroke in `ink` or `ink-600`; `indigo` only for active.
5. **Real restaurant photography** where available, full-bleed with an `ink` overlay at 45–55%, or inside a 20px frame. No stock 3D illustrations.

Not carried over from the reference: the soft blue glow around the pills (decoration in a data product).

---

## 7. Backgrounds

| Surface                  | Background                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| App, documents           | Flat `#F2F6FF`                                                                               |
| Sidebar, secondary bands | Flat `#E8F0FF`                                                                               |
| Marketing hero           | Flat `#F2F6FF`, or the single permitted gradient `linear-gradient(180deg, #E8F0FF, #F2F6FF)` |
| Slide / carousel cover   | Flat `#6060E0`                                                                               |
| Slide / carousel content | Flat `#F2F6FF` or `#D0D8F0`                                                                  |
| Photo ground             | Image + `rgba(37,43,59,.5)` overlay                                                          |
| Dark mode                | Flat `#252B3B`                                                                               |

No other gradients, no glass, no noise. The reference's depth is recreated with the pill-stack motif and navy-tinted shadows.

---

## 8. Format recipes

**Website / marketing:** ice ground, max width 1120, wordmark top left, nav right with one indigo button. Hero: Display headline left (max 14 words, sentence case), one Body-large sentence in `ink-600`, primary plus secondary button; right side a white card showing a real product moment (live attendance list or check-in panel). Sections alternate ice and mist bands. Footer `ink` ground with `ice` text.

**App (dashboard):** sidebar plus top bar (page title, search, notifications, profile). Manager home: four stat cards (Ishda, Kechikdi, Kelmadi, Soat), attendance list, shift timeline, alerts. Admin: same shell with Xodimlar, Filiallar, Hisobotlar, Ruxsatlar. Employee mobile home: greeting, check-in panel, today's shift, this week's hours.

**Slides, 16:9:** 5% safe margin. Cover: indigo ground, wordmark top left in `ice`, Display title bottom left (max 16 characters per line), ghost number. Content: ice ground, Title top left, one idea per slide, a single large number or one chart; body 24px or larger, max 6 lines. Closing: powder ground, one sentence, one contact line.

**Carousel, 4:5 (Instagram, Telegram):** 1080×1350, 8% padding. Cover indigo with wordmark and a Display-size line. Content cards ice with one status chip, one Title-size sentence, a footer line. Closing card powder with an indigo button-shaped call to action. Page dots bottom right, active dot `indigo`.

**Documents and reports (A4, PDF):** white paper, 40px margins, wordmark top left at 12px, Title 24, meta line `ink-600`, tables per the table spec with a 2px `ink` header rule, page number Caption bottom right. Indigo only for the wordmark, one key figure and flagged rows.

---

## 9. Motion

- 120–200ms, `cubic-bezier(.2,.8,.2,1)`; animate color, background, border, shadow, and transform (translateY ≤ 2px).
- One orchestrated moment: the check-in confirmation (chip morphs to Present, `powder` row slides in, 240ms).
- Skeletons for loading tables and stat cards: `fog` blocks with a 1.4s opacity pulse.
- No parallax, no looping decoration, no list entrance animations.
- Honor `prefers-reduced-motion`: drop transforms, keep opacity changes under 100ms.

---

## 10. Do / Don't

**Do**

- Use ice as the page ground and white for anything lifted from it.
- Step through the ramp for hierarchy; keep one primary indigo action per screen.
- Pair every status with an icon and a word.
- Right-align and tabular-align numbers.
- Write sentence-case, active Uzbek: "Kelganimni belgilash", "Saqlash", "Hisobotni yuklab olish".
- Name an action identically in button, toast and history ("Belgilandi").
- Explain errors with a fix: "Siz restorandan 240 m uzoqdasiz. Restoran yaqiniga boring."

**Don't**

- Don't use `cornflower` or `periwinkle` for small text, and never white on either.
- Don't use `ink-400` for text under 18px.
- Don't put `ink` text on `indigo`.
- Don't round everything into a pill; only chips, badges and status.
- Don't add warm colors, red/green defaults, gradients (beyond section 7), glassmorphism, glows, 3D or decorative emoji.
- Don't use all caps except the wordmark.
- Don't use Inter, Roboto, Arial or system fonts as the visible face.
- Don't ship the default shadcn zinc theme or a generic gray-sidebar dashboard.

---

## 11. Tokens, copy-paste

### 11.1 CSS variables (`app/globals.css`, shadcn-compatible)

```css
:root {
  /* reference palette */
  --ice: #f2f6ff;
  --mist: #e8f0ff;
  --powder: #d0d8f0;
  --periwinkle: #a0b0f0;
  --cornflower: #6679e8;
  --indigo: #6060e0;
  --fog: #e2e8f2;
  --ink: #252b3b;
  --white: #ffffff;
  /* ramp extensions */
  --brand-600: #4755ae;
  --brand-700: #3e4a91;
  --brand-800: #364074;
  --brand-900: #2d3558;
  --ink-300: #cbd1dc;
  --ink-400: #7a808d;
  --ink-500: #666c7a;
  --ink-600: #545a69;
  --ink-700: #3a4050;
  --ink-800: #2e3445;

  /* status (default, in-palette) */
  --st-present-fg: #ffffff;
  --st-present-bg: var(--indigo);
  --st-late-fg: var(--brand-700);
  --st-late-bg: var(--powder);
  --st-absent-fg: var(--ice);
  --st-absent-bg: var(--ink);
  --st-off-fg: var(--ink-600);
  --st-off-bg: var(--fog);

  /* shadcn semantic mapping */
  --background: var(--ice);
  --foreground: var(--ink);
  --card: var(--white);
  --card-foreground: var(--ink);
  --popover: var(--white);
  --popover-foreground: var(--ink);
  --primary: var(--indigo);
  --primary-foreground: #ffffff;
  --secondary: var(--white);
  --secondary-foreground: var(--ink);
  --muted: var(--mist);
  --muted-foreground: var(--ink-600);
  --accent: var(--powder);
  --accent-foreground: var(--ink);
  --destructive: var(--ink);
  --destructive-foreground: var(--ice);
  --border: var(--fog);
  --input: var(--fog);
  --ring: var(--cornflower);

  --radius-card: 20px;
  --radius-btn: 14px;
  --radius-input: 12px;
  --radius: 12px;
  --shadow-1: 0 1px 2px rgba(37, 43, 59, 0.06), 0 8px 24px rgba(37, 43, 59, 0.07);
  --shadow-2: 0 2px 4px rgba(37, 43, 59, 0.08), 0 16px 40px rgba(37, 43, 59, 0.14);
}

.dark {
  --background: #252b3b;
  --foreground: #f2f6ff;
  --card: #2e3445;
  --card-foreground: #f2f6ff;
  --popover: #3a4050;
  --popover-foreground: #f2f6ff;
  --primary: #a0b0f0;
  --primary-foreground: #252b3b;
  --secondary: #2e3445;
  --secondary-foreground: #f2f6ff;
  --muted: #3a4050;
  --muted-foreground: #bcc3ce;
  --accent: #3e4a91;
  --accent-foreground: #d0d8f0;
  --destructive: #f2f6ff;
  --destructive-foreground: #252b3b;
  --border: #444b60;
  --input: #444b60;
  --ring: #a0b0f0;
  --st-present-fg: #252b3b;
  --st-present-bg: #a0b0f0;
  --st-late-fg: #d0d8f0;
  --st-late-bg: #3e4a91;
  --st-absent-fg: #252b3b;
  --st-absent-bg: #f2f6ff;
  --st-off-fg: #bcc3ce;
  --st-off-bg: #3a4050;
}

html {
  font-family: var(--font-sans), system-ui, sans-serif;
  background: var(--background);
  color: var(--foreground);
}
body {
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  font-variant-numeric: tabular-nums;
}
:focus-visible {
  outline: 3px solid var(--ring);
  outline-offset: 2px;
}
.wordmark {
  font-weight: 700;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  color: var(--indigo);
  font-size: 14px;
}
.dark .wordmark {
  color: var(--periwinkle);
}
```

### 11.2 Tailwind (`tailwind.config.ts`)

```ts
import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#F2F6FF",
          100: "#E8F0FF",
          200: "#D0D8F0",
          300: "#A0B0F0",
          400: "#6679E8",
          500: "#6060E0",
          600: "#4755AE",
          700: "#3E4A91",
          800: "#364074",
          900: "#2D3558",
          DEFAULT: "#6060E0",
        },
        ink: {
          200: "#E2E8F2",
          300: "#CBD1DC",
          400: "#7A808D",
          500: "#666C7A",
          600: "#545A69",
          700: "#3A4050",
          800: "#2E3445",
          900: "#252B3B",
          DEFAULT: "#252B3B",
        },
        ice: "#F2F6FF",
        mist: "#E8F0FF",
        powder: "#D0D8F0",
        periwinkle: "#A0B0F0",
        cornflower: "#6679E8",
        fog: "#E2E8F2",
        present: { DEFAULT: "var(--st-present-fg)", bg: "var(--st-present-bg)" },
        late: { DEFAULT: "var(--st-late-fg)", bg: "var(--st-late-bg)" },
        absent: { DEFAULT: "var(--st-absent-fg)", bg: "var(--st-absent-bg)" },
        off: { DEFAULT: "var(--st-off-fg)", bg: "var(--st-off-bg)" },
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: { DEFAULT: "var(--card)", foreground: "var(--card-foreground)" },
        primary: { DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" },
        secondary: { DEFAULT: "var(--secondary)", foreground: "var(--secondary-foreground)" },
        muted: { DEFAULT: "var(--muted)", foreground: "var(--muted-foreground)" },
        accent: { DEFAULT: "var(--accent)", foreground: "var(--accent-foreground)" },
        destructive: { DEFAULT: "var(--destructive)", foreground: "var(--destructive-foreground)" },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["56px", { lineHeight: "1.05", letterSpacing: "-0.035em", fontWeight: "800" }],
        title: ["32px", { lineHeight: "1.15", letterSpacing: "-0.025em", fontWeight: "700" }],
        sub: ["22px", { lineHeight: "1.3", letterSpacing: "-0.01em", fontWeight: "600" }],
        lg: ["18px", "1.6"],
        base: ["16px", "1.6"],
        label: ["13px", { lineHeight: "1.4", letterSpacing: "0.01em", fontWeight: "600" }],
        caption: ["12px", "1.4"],
        stat: ["34px", { lineHeight: "1.1", letterSpacing: "-0.03em", fontWeight: "800" }],
      },
      borderRadius: { card: "20px", btn: "14px", input: "12px", pill: "999px" },
      boxShadow: { 1: "var(--shadow-1)", 2: "var(--shadow-2)" },
      maxWidth: { page: "1280px", marketing: "1120px" },
      transitionTimingFunction: { brand: "cubic-bezier(.2,.8,.2,1)" },
    },
  },
} satisfies Config;
```

Mobile type: `text-[36px] md:text-display`, `text-[26px] md:text-title`, `text-[20px] md:text-sub`.

### 11.3 Component snippets

```tsx
// Button
primary: "bg-primary text-primary-foreground hover:bg-brand-600 active:bg-brand-700 rounded-btn min-h-11 px-5 font-semibold focus-visible:ring-4 focus-visible:ring-cornflower/40";
secondary: "bg-white text-ink border border-fog hover:bg-mist rounded-btn min-h-11 px-5 font-semibold";
ghost: "bg-transparent text-brand-500 hover:bg-mist rounded-btn min-h-11 px-4 font-semibold";
// Status chip (always include a 14px Lucide icon + word)
base: "inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-label";
present: "bg-present-bg text-present"; // Check
late: "bg-late-bg text-late"; // Clock
absent: "bg-absent-bg text-absent"; // X
off: "bg-off-bg text-off"; // Minus
// Card
("bg-card text-card-foreground border border-fog rounded-card shadow-1 p-5 md:p-[22px]");
```

---

## 12. Pre-ship checklist

**Color and contrast**

- [ ] Every text/background pair appears in section 2.5 or 2.6; none on the forbidden list
- [ ] `cornflower` and `periwinkle` never carry small text; no white labels on them
- [ ] Indigo covers one button, tab, chip, link or chart series at a time on data screens
- [ ] Every status uses icon + word + fill style, not color alone
- [ ] No hue outside the reference (unless the optional extension in 2.4 is approved)

**Type and language**

- [ ] Manrope loaded with `latin-ext`; O‘, G‘, Sh, Ch verified at every weight
- [ ] Only the wordmark is uppercase
- [ ] Longest Uzbek strings tested on mobile without clipping
- [ ] Numbers tabular and right-aligned in tables
- [ ] Inputs are 16px on mobile

**Shape and layout**

- [ ] Radii match tokens: card 18–20, button 12–16, input 12; only badges and chips are pills
- [ ] 4px grid; touch targets ≥ 44px
- [ ] Desktop sidebar, tablet rail, mobile bottom bar all work
- [ ] Tables collapse to stacked cards on mobile

**States and behavior**

- [ ] Hover, focus-visible, pressed, disabled, loading and error states exist for every interactive component
- [ ] Check-in panel covers locating, verified, outside radius, no permission and offline
- [ ] Empty states have a next action
- [ ] Employee, manager and administrator views checked

**Motion and accessibility**

- [ ] `prefers-reduced-motion` respected
- [ ] Keyboard order is logical; focus ring visible on ice, mist, white and powder
- [ ] Charts have a text alternative or table toggle
- [ ] Dark mode (if shipped) passes section 2.6 pairs

**Brand**

- [ ] Wordmark 14px minimum in the correct color for its ground
- [ ] No warm accents, glows, glass, 3D or decorative emoji
- [ ] Photography, if used, is real and overlaid for legibility

---

## 13. Redesign foundations (2026-12, Light mode)

Approved direction: keep the Indigo identity and refine it into a premium dashboard system. **Light mode only** until a separate dark-mode decision. Business logic, API, RBAC and backend are out of scope.

### 13.1 Added type steps

| Token      | Size / line / tracking / weight | Use                    |
| ---------- | ------------------------------- | ---------------------- |
| `title-sm` | 26 / 1.2 / -0.02em / 700        | Page title on mobile   |
| `metric`   | 28 / 1.15 / -0.02em / 700       | Inline metric values   |
| `hero`     | 40 / 1.1 / -0.03em / 800        | Dashboard hero numbers |

### 13.2 Motion

- `duration-brand` = 180ms with `cubic-bezier(.2,.8,.2,1)`.
- `animate-fade-rise` (200ms) for section entrance; `animate-shimmer` for skeletons.
- Every animation collapses under `prefers-reduced-motion`.

### 13.3 Phase 1 shared primitives

| Component             | File                                  | Purpose                                                           |
| --------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| `Page`, `PageSection` | `components/layout/page.tsx`          | One page shell and section rhythm                                 |
| `Tabs`                | `components/ui/tabs.tsx`              | Canonical tablist with arrow/Home/End keys                        |
| `Pagination`          | `components/ui/pagination.tsx`        | One list pager for every table page                               |
| `Field`               | `components/ui/field.tsx`             | Label + hint + error wired with `aria-describedby`/`aria-invalid` |
| `SegmentedControl`    | `components/ui/segmented-control.tsx` | Mutually exclusive filters with `aria-pressed`                    |
| `Tooltip`             | `components/ui/tooltip.tsx`           | Icon-only control description on hover/focus                      |
| `Switch`              | `components/ui/switch.tsx`            | Native checkbox styled as a switch                                |
| `Button`              | `components/ui/button.tsx`            | Added `destructive` and `sm` variants plus `loading`              |
| `DataTable`           | `components/data-display/index.tsx`   | Added `loading`, `stickyHeader`, `caption`, `hideOnMobile`        |
| `TableSkeleton`       | `components/ui/feedback.tsx`          | Stable row-shaped loading placeholder                             |

### 13.4 Rules carried into Phases 2–4

- One primary indigo action per view; status always icon + word.
- No nested cards; elevation is border **or** shadow.
- Table pages use the shared `Pagination`; filters use `SegmentedControl` or a filter bar.
- Forms use `Field`; long dialogs add a focusable error summary.
- Every async surface designs loading, empty and error states.

---

## 14. Employee mobile panel (2026-12, Light mode)

The employee panel is a **mobile app experience**, not a shrunken dashboard. It reuses the Indigo tokens and shared primitives from §13 while keeping a separate shell so OWNER/MANAGER layouts are untouched.

### 14.1 Shell and navigation

| Element                                           | Decision                                                                                                                                                                       |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `EmployeeShell` (`app/layouts/EmployeeShell.tsx`) | Replaces `AppShell` for employees only. App bar with avatar initials, greeting and notification badge; center-scrolling content; fixed bottom tab bar.                         |
| Phone column                                      | `max-w-[460px]` column on desktop with rounded frame; full width on phones. No wide desktop stretching.                                                                        |
| Bottom tabs                                       | Five thumb targets: Bosh, Davomat, Vazifalar, Maosh, Profil. Nested task detail keeps Vazifalar active.                                                                        |
| Safe areas                                        | Header uses `env(safe-area-inset-top)`, tabs and content padding use `env(safe-area-inset-bottom)`; content clears the fixed tab bar.                                          |
| Touch targets                                     | Tabs ≥56px, quick tiles ≥92px, buttons/inputs ≥44px. Status is always icon + word, never color alone.                                                                          |
| Desktop layout                                    | Full-width panel with sidebar on `md+`; the bottom tab bar is mobile-only. No phone column on laptops.                                                                         |
| Secondary routes                                  | Smenalarim, Avanslarim, Dam olishlarim, Yuz tekshiruvi, Bildirishnomalar and Sozlamalar are reachable from the home quick-action grid (bottom navigation stays at five items). |

### 14.2 Page patterns

| Screen                                 | Pattern                                                                                                                                                              |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bosh sahifa                            | Greeting → signature check-in card (live clock, one indigo action) → 2-column quick actions → today's task cards → monthly attendance history.                       |
| Davomatim                              | Check-in/out and Face ID flow unchanged; attendance summary, status strip and calculation details use `Page`/`PageSection` with separate loading/error/empty states. |
| Vazifalarim                            | Collapsible server-side filters; assigned tasks as cards with status + priority badges; detail links preserved.                                                      |
| Maoshim                                | One indigo net-pay hero, 2×2 compact metric tiles, payroll history as rows. Empty states are never nested cards.                                                     |
| Avanslarim / Dam olishlarim            | Compact filters; request rows with status badge and inline cancel; native dialogs with `Field` labels, hints and inline errors.                                      |
| Yuz tekshiruvi                         | Existing consent/legal panel retained; `Page` shell and mobile spacing applied.                                                                                      |
| Profil / Bildirishnomalar / Smenalarim | Shared pages remain shared; mobile spacing, 44px controls and safe-area clearing verified.                                                                           |

### 14.3 Verification record

- Routes checked in Chromium at **375, 390 and 430px**: 16 employee routes per width — correct `h1`, bottom navigation fixed to the viewport bottom, **0 horizontal overflow**, **0 console errors**.
- A task detail route (`/employee/tasks/:taskId`) was opened: correct title, fixed tab bar, Vazifalar tab active with `aria-current="page"`.
- Touch audit: no visible interactive control below 44px except native checkboxes whose surrounding label rows are ≥44px; no element extends past the viewport.
- Screenshots reviewed for home, attendance, tasks, salary, advances, day-offs, face, notifications, shifts and profile; the tab bar stays visible while inner content scrolls.
- Vitest employee suites (features, compensation, tasks, day-offs, advances) pass; `tsc`, ESLint, Prettier and Vite build clean.
- No business logic, API, RBAC, backend or new module was changed. Dark mode, real screen-reader testing and WebKit/Edge remain out of scope for this phase.
