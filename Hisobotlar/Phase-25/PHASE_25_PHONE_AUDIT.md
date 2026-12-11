# PHASE 25 TELEFON (375px) AUDITI

**Sana:** 2026-12-11
**O‘lcham:** 375×812 (telefon)
**Qamrov:** EMPLOYEE 12, MANAGER 23, OWNER 29 = **64 sahifa**, har biridan to‘liq sahifa screenshot. (`/schedules` dublikati endi `/shifts` ga yo‘naltiradi, alohida sahifa sifatida sanalmadi.)

## Har bir sahifada tekshirilgani

- gorizontal toshish (`scrollWidth - innerWidth`)
- 24px dan kichik teginish maydonlari
- yorliqsiz `input` / `select` / `textarea`
- accessible nomi yo‘q tugma/havola
- WCAG AA kontrast (asosiy matn elementlari)
- bitta `h1` va sarlavha tartibi
- “Yuklanmoqda…” holatida qotib qolish

## Natija

| Panel    | Sahifalar | Toshish | Kichik tugma | Yorliqsiz maydon | Nomsiz tugma | Kontrast xatosi |
| -------- | --------- | ------- | ------------ | ---------------- | ------------ | --------------- |
| EMPLOYEE | 12        | 0       | 0            | 0                | 0            | 0               |
| MANAGER  | 23        | 0       | 0            | 0                | 0            | 0               |
| OWNER    | 29        | 0       | 0            | 0                | 0            | 0               |

Barcha sahifalarda bitta `h1`; sarlavha darajalari sakramaydi.

## Topilgan va tuzatilgan xato

**Holat badge’larining matni ko‘rinmas edi.** `--ok` va `--ok-bg` bir xil indigo rangga bog‘langan edi, shuning uchun “Faol”, “Tasdiqlangan”, “Bajarildi” kabi badge’lar indigo ustida indigo matn bilan chiqardi (kontrast **1.00:1**).

- Tuzatish: `StatusBadge` ning `present` tonusi `bg-ok-bg text-white`; tokenlar asl holida qoldirildi (yakka “Faol” matni ham o‘qiladigan bo‘lishi uchun).
- Qayta tekshiruv: badge **5.48:1** (oq/indigo), yakka holat matni **5.48:1** (indigo/oq) — ikkalasi AA.

## Kuzatuv (o‘zgartirilmadi)

- Xarita sahifalarida Leaflet/OpenStreetMap attribution havolalari 14px balandlikda. Bular matn ichidagi huquqiy havolalar — WCAG 2.5.8 “inline” istisnosiga kiradi.

## Dalillar

`Hisobotlar/Phase-25/evidence/phone/`:

```
employee/  01-dashboard … 12-settings      (12 ta)
manager/   01-dashboard … 23-settings      (23 ta)
owner/     01-dashboard … 29-settings      (29 ta)
```

## Darvozalar

- Frontend: **35 fayl / 170 test PASS**, typecheck, ESLint, Prettier, build PASS.

## Cheklovlar

- Kontrast o‘lchovi asosiy matn elementlarida; ekran o‘quvchi bilan qo‘lda audit o‘tkazilmagan.
- Screenshotlar telefon o‘lchamida, lekin haqiqiy qurilmada emas (Chromium viewport).
