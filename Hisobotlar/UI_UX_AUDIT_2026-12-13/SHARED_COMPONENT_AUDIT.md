# SHARED COMPONENT AUDIT

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY
**Manba:** `mini-app/src/components/**` (728 satr). Bitta canonical implementatsiya tekshirildi.

## 1. Mavjud komponentlar

| Komponent | Fayl | Canonical? | Dup? | Keyboard | Focus | A11y | Baho |
|---|---|---|---|---|---|---|---|
| Button | `ui/button.tsx` (30) | Ha | Yo'q | Native | Ring | `type` prop | PASS |
| Input / Label / Select / Textarea / FieldError | `ui/input.tsx` (49) | Ha | Yo'q | Native | Native | `htmlFor` ishlatiladi | PASS |
| Checkbox | `ui/input.tsx:31` | Ha | Yo'q | Native | Native | Native | PASS |
| Dialog / ConfirmDialog | `ui/dialog.tsx` (111) | Ha (native `<dialog>`) | Yo'q | Escape, trap | `showModal` | `aria-labelledby` | PASS |
| Card / StatCard | `ui/card.tsx` (65) | Ha | Yo'q | - | - | Semantik `section` | PASS |
| Badge / StatusBadge / Role/GPS/Decision | `ui/badge.tsx` (125) | Ha | Yo'q | - | - | Matn + rang | PASS |
| Skeleton / Loading / Empty / Error / PermissionDenied | `ui/feedback.tsx` (86) | Ha | Yo'q | - | - | `role=status/alert` | PASS |
| ToastViewport | `components/feedback/index.tsx:15` | Ha | Yo'q | - | - | `aria-live` | PASS |
| ErrorBoundary | `components/feedback/index.tsx:50` | Ha | Yo'q | - | - | Xatoni ushlaydi | PASS |
| DataTable | `data-display/index.tsx:39` | Ha | Yo'q | - | - | Native table | PARTIAL (jadval scroll strategiyasi sahifaga bog'liq) |
| PageHeader | `data-display/index.tsx:7` | Ha | Yo'q | - | - | h1 | PASS |
| LegalText | `ui/legal-text.tsx` (63) | Ha | Yo'q | - | - | Matn | PASS |

## 2. Mavjud bo'lmagan (native/inline bilan yopilgan) komponentlar

Dropdown, Tooltip, Popover, Tabs, Pagination, Radio, Switch, Calendar, DatePicker, Alert, standalone Search/Filter.
Bularning o'rniga: native `<select>`, `<input type=date>`, inline `NavLink` tablar, `role=alert` matnlar.
**Bu o'z-o'zidan xato emas**, lekin interaksiya izchilligi har sahifada qo'lda takrorlanadi:
- Tab patterni: `CompensationTabs`, finance `aria-pressed` tugmalari - ikki xil usul.
- Pagination: sahifalarda inline "Oldingi/Keyingi".
Tavsiya: `Tabs` va `Pagination` primitivlarini keyin ajratish (kod fazasida).

## 3. Muammolar va ta'sir doirasi

| ID | Muammo | Ta'sir | Daraja |
|---|---|---|---|
| A11Y-003 (FIXED) | Header qidiruv `input`ida `id`/`name` yo'q edi - Chrome har sahifada ogohlantirdi | Barcha panel sahifalari | P3 |
| DUP-SHARED-001 | Tab patternining ikki xil usuli (`NavLink` vs `aria-pressed` tugma) | Oylik hub + Moliya | P3 |
| DUP-SHARED-002 | Pagination primitivi yo'q, har sahifada qo'lda | Xodimlar, jadvallar | P3 |

**Bitta shared xato qamrovi:** `DataTable` 20+ sahifada ishlatiladi; undagi o'zgarish butun tizimga ta'sir qiladi, shu sabab uni faqat regression test bilan o'zgartirish kerak.

## 4. Props va TypeScript

- Barcha primitivlar to'liq tiplangan (`React.ComponentProps<...>` kengaytmasi).
- `DataTable<T extends object>` generic - to'g'ri.
- `NavSectionGroup` (`layouts/NavSectionGroup.tsx`) - yangi, `aria-expanded` bilan.
- `any` yoki `ts-ignore` shared qatlamda topilmadi [grep orqali].

## 5. Xulosa

Shared component qatlami **ixcham va yagona manbali** (728 satr, bitta dialog, bitta button).
CSS conflict yo'q. Asosiy kamchilik - yetishmayotgan interaktiv primitivlar (Tabs, Pagination),
ularning inline takrorlanishi.
