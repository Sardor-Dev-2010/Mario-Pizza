# PHASE 0 - ROUTE INVENTORY RECONCILIATION

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `mini-app/src/app/router/index.tsx`

## 1. Hisoblash algoritmi

1. Har bir `const <panelRoutes> = [` massivini oching.
2. Qavslar balansi bo'yicha massiv oxirini toping (naive split emas - shuning uchun oldingi raqamlar farq qilgan).
3. Massiv ichida `path:\s*"([^"]*)"` regex bilan barcha path tokenlarini sanang.
4. Umumiy fayl bo'yicha ham xuddi shunday sanang.
5. `legacyRedirects` kabi string massivlarini alohida sanang (ular `path:` tokeni emas).

```python
def block(name):
    m = re.search(r'const '+name+r'\s*(?::[^=]+)?=\s*\[', src)
    i, depth = m.end(), 1
    while depth:
        depth += {'[':1, ']':-1}.get(src[i], 0); i += 1
    return src[m.end():i-1]
```

## 2. Natijalar

| Toifa | Soni | Izoh |
|---|---|---|
| OWNER route entry | **42** | `ownerRoutes` |
| MANAGER route entry | **35** | `managerRoutes` |
| EMPLOYEE route entry | **17** | `employeeRoutes` |
| Panel entry jami | **94** | 42+35+17 |
| Global/shared entry | **4** | `dashboard` alias, `/login`, `/`, `*` |
| **Fayl bo'yicha jami `path:` token** | **98** | 94+4 |
| Unique path stringlar | **49** | Bir xil nisbiy yo'l bir necha panelda takrorlanadi |
| Legacy flat redirectlar | **30** | `legacyRedirects` string massivi |

## 3. 91 nima edi?

Birinchi hisob `grep -cE '\{ path: "'` bilan qilingan va **91** bergan.
Sabab: 7 ta route yozuvi ko'p qatorga bo'lingan (masalan `analytics/attendance`, `compensation/payroll/:periodId`),
shuning uchun `{ path: "` bitta qatorda topilmagan. Bu **yo'qolgan route emas**, faqat grep cheklovi.
To'liq parser bilan haqiqiy raqam **98**.

## 4. Oldingi hisobotdagi 44/34/20 haqida

Bular qo'lda guruhlash natijasi edi va **98** umumiy songa to'g'ri kelgandi, lekin panel taqsimoti noto'g'ri:
44+34+20 = 98 ga 4 ta global route ham qo'shilgan edi. Aniq raqamlar:
**OWNER 42 · MANAGER 35 · EMPLOYEE 17 · GLOBAL 4 = 98.**

## 5. Toifalar

1. **Unique path'lar (49):** `attendance`, `shifts`, `face`, `tasks`, `settings` kabi nisbiy yo'llar bir necha panelda takrorlanadi.
2. **Route entry'lar (98):** har bir panel uchun alohida mount + global.
3. **Alias route'lar:** `/{panel}/dashboard` (4), 30 legacy redirect, hamda NAV-001/002/003 dagi takroriy URL'lar.
4. **Dynamic detail route'lar (6):** `employees/:employeeId`, `tasks/:taskId` (3 panel), `compensation/payroll/:periodId` (2 panel).
5. **Global route'lar (4):** `/login`, `/`, `*`, `dashboard` alias.
6. **Role-specific route'lar:** 94 ta panel entry.

## 6. Status

| Vazifa | Status |
|---|---|
| Raqamlar muvofiqlashtirildi | **PASS** |
| Har bir route runtime tekshirildi | **PARTIAL** - nav sahifalari tekshirilgan, detail/legacy NOT TESTED |
