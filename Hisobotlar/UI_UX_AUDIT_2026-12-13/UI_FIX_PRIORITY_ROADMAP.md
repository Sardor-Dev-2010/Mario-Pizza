# UI FIX PRIORITY ROADMAP

**Sana:** 2026-12-13 · **Holat:** reja (bu bosqichda kod o'zgartirilmadi)
**Bog'liq:** `ROOT_CAUSE_BUG_REGISTRY.md`

## Faza 0 - Tasdiqlash (kod yo'q)

| # | Ish | Sabab |
|---|---|---|
| 0.1 | `UI-EMPLOYEE-001` ni tekshirish: EMPLOYEE token bilan `/tasks/dashboard` API javobi | Xavfsizlik darajasini aniqlash |
| 0.2 | `STATE-002` query key'larini solishtirish | Haqiqiy takror yoki yo'q |
| 0.3 | KPI uch manbasini bir davr uchun solishtirish | Raqamlar farq qiladimi |
| 0.4 | Payroll proration davomatga bog'liqligini `payroll.py` dan o'qish | Biznes qoidasi UNKNOWN |

## Faza 1 - P1/P2 (eng muhim)

| # | Bug | Fix | Effort | Risk | Qabul mezoni |
|---|---|---|---|---|---|
| 1.1 | PROC-001 | OWNER uchun aniq UI tushuntirish + ikkinchi tasdiqlovchi; biznes qarori | M | Medium | Bitta OWNER oqimni yakunlay oladi yoki UI kim tasdiqlashini aniq aytadi |
| 1.2 | PROC-002 | `withdraw` amali (PENDING→CALCULATED) audit bilan | M | Medium | Yanglish submit qaytariladi; audit yozuvi qoladi |
| 1.3 | UI-EMPLOYEE-001 | Route'ni olib tashlash/redirect yoki backend guard | S | Low | EMPLOYEE monitoring sahifasiga kira olmaydi |
| 1.4 | NAV-004 (fixed) | - | - | - | Brauzerda tasdiqlangan |
| 1.5 | UX-001 (fixed) | - | - | - | Brauzerda tasdiqlangan |

## Faza 2 - P3 tez yutuqlar

| # | Bug | Fix | Effort |
|---|---|---|---|
| 2.1 | NAV-001/002 | Kanonik URL + redirect/alias | S |
| 2.2 | HARDCODE-001 | `isManagerRole && pathname.endsWith("/advances")` yoki route parametri | S |
| 2.3 | COPY-001 | "Maosh shartnomalari" | S |
| 2.4 | STATE-001/002 | Query key'larni birlashtirish; StrictMode ekanini prod build'da tekshirish | S |
| 2.5 | PERF-001 | `manualChunks` vendor bo'linishi | S |
| 2.6 | SEO-001 | To'g'ri `robots.txt` yoki Mini App uchun ongli ravishda o'chirish | S |

## Faza 3 - Bloklangan (qaror/muhit kerak)

| # | Bug | To'siq | Kerak |
|---|---|---|---|
| 3.1 | A11Y-001 dark mode | DESIGN.md ixtiyoriy feature; hozir kontrast buzilgan | Egasi ruxsati bilan to'liq qilish yoki `.dark` ni olib tashlash |
| 3.2 | A11Y-002 real SR | Muhit | NVDA/VoiceOver sessiyasi |
| 3.3 | COMPAT-001 | WebKit/Edge yo'q | Safari/Edge muhiti |

## Tavsiya etilgan ketma-ketlik

`0 → 1 → 2 → 3`. Har fix oldidan regressiya: frontend 184 + backend 444.

## Qilmaslik kerak

- Isbotlanmagan sahifalarni birlashtirish.
- Auth/JWT/HMAC yoki DESIGN.md ni o'zgartirish.
- Test ma'lumotlarini mutatsiya qilish.
- "CSS xatosi" kabi umumiy root cause yozish.

---

# FINAL SUMMARY

| Ko'rsatkich | Natija |
|---|---|
| Jami route entry | **91** |
| Tekshirilgan (nav sahifalari, 3 panel) | Barcha nav-visible sahifalar ochildi |
| Tekshirilmagan | Detail/alias route'lar (`:id`), ba'zi yashirin route'lar → **NOT TESTED** |
| Jami bug | **18** (+1 muhit ta'siri) |
| P0 / P1 / P2 / P3 | **0 / 1 / 4 / 13** |
| Root cause tasdiqlangan | **14** |
| Root cause aniqlanmagan | **2** |
| Shared component muammolari | 2 (tab pattern, pagination primitivi)
| CSS/design system muammolari | 3 (dark mode, font CDN, tab pattern) |
| API/state muammolari | 4 (STATE-001..004) |
| Accessibility muammolari | 3 (A11Y-001/002/003) |
| Performance muammolari | 3 (PERF-001..003) |
| Regression holati | Backend 444 PASS, frontend 184 PASS |
| Environment cheklovlari | WebKit/Edge/SR yo'q |

### Eng yuqori ustuvorlikdagi 10 ta muammo
1. PROC-001 payroll self-approval bloklanishi
2. PROC-002 PENDING dan qaytarish yo'qligi
3. UI-EMPLOYEE-001 employee tasks/dashboard
4. NAV-001 davomat analitikasi ikki URL
5. NAV-002 payroll ikki URL
6. STATE-001 takroriy /auth/me/
7. STATE-002 branches query key'lari
8. PERF-001 506KB asosiy chunk
9. A11Y-001 dark mode kontrasti
10. HARDCODE-001 shared sahifada manager yo'li

### Statuslar
- **PASS:** route struktura, RBAC guard, shared component yagonaligi, a11y avtomatik (1 sahifa), LCP/CLS, responsive 21 o'lchov.
- **FAIL:** dark mode kontrasti.
- **BLOCKED:** real screen reader, WebKit/Edge.
- **NOT TESTED:** detail route'lar, mutatsion biznes oqimlar, INP, profiling, 12 viewport x 91 route.
