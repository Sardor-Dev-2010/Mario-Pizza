# CRM NAVIGATION SIMPLIFICATION REPORT

**Sana:** 2026-12-13
**Code commit:** `efcaf7b`
**Discovery commit:** `c8f7474`
**Oldingi payroll hub:** `68b5c9e`
**Cheklov:** backend, API, model va RBAC ga tegilmadi. Faqat frontend navigatsiya qatlami.

## 1. Oldingi va yangi sidebar

### Oldingi (baseline)
10 guruh: Nazorat, Xodimlar, Davomat, Jamoa, Oylik, Moliya, Ilova, Xarita, Rekruting, Vazifalar.
OWNER uchun ~35 havola; Oylik guruhida 6 ta sahifa.

### Oraliq (`68b5c9e`)
Oylik 6 → 1 hub (Davrlar, Oylik hisoblash, Maoshlar, Bonuslar, Jarimalar, Analitika tablari).
OWNER ~30 havola.

### Yangi (`efcaf7b`)
| Rol | Bo'limlar | Soni |
|---|---|---|
| OWNER | Boshqaruv, Tashkilot, Ish vaqti, Ish haqi va moliya, Vazifalar, Analitika va hisobotlar, Tizim | **7** |
| MANAGER | Boshqaruv, Tashkilot, Ish vaqti, Ish haqi va moliya, Vazifalar, Analitika va hisobotlar, Tizim | **7** |
| EMPLOYEE | Bosh sahifa, Ish vaqtim, Mening ishlarim, Moliya va so'rovlar, Profil | **5** |

## 2. OWNER sahifalarining joylashuvi

| Yangi bo'lim | Sahifalar |
|---|---|
| Boshqaruv | Bosh sahifa, Tasdiqlash, Audit tarixi |
| Tashkilot | Xodimlar, Filiallar, Bo'limlar, Ishga qabul qilish |
| Ish vaqti | Davomat, Smenalar, Yuz tekshiruvi, Onlayn kuzatuv |
| Ish haqi va moliya | **Oylik hub** (Davrlar, Oylik hisoblash, Maoshlar, Bonuslar, Jarimalar, Analitika), Moliya, Avanslar |
| Vazifalar | Vazifalar, Vazifa monitoringi |
| Analitika va hisobotlar | Analitika, Xodimlar analitikasi, Davomat analitikasi, Filiallar taqqoslama, Bo'limlar analitikasi, Unumdorlik, Unumdorlik analitikasi, Maosh analitikasi, Avanslar analitikasi, Dam olish analitikasi, Vazifa analitikasi, Hisobotlar |
| Tizim | Dam olish so'rovlari, Bildirishnomalar, Sozlamalar |

## 3. MANAGER menyusining joylashuvi

| Yangi bo'lim | Sahifalar |
|---|---|
| Boshqaruv | Bosh sahifa, Tasdiqlash |
| Tashkilot | Xodimlar, Filiallar, Bo'limlar, Ishga qabul qilish |
| Ish vaqti | Davomat, Smenalar, Yuz tekshiruvi, Onlayn kuzatuv |
| Ish haqi va moliya | Oylik hub, Moliya, Avanslar, Dam olish so'rovlari |
| Vazifalar | Vazifalar, Vazifa monitoringi |
| Analitika va hisobotlar | Analitika, Filiallar taqqoslama, Bo'limlar analitikasi, Unumdorlik, Hisobotlar, Avanslar analitikasi, Dam olish analitikasi |
| Tizim | Bildirishnomalar, Sozlamalar |

Manager uchun OWNER global funksiyalari ochilmagan: Audit tarixi, Xodimlar/Davomat/Unumdorlik/Maosh/Vazifa analitikasi, Payroll yopish - bular routerda ham yo'q.

## 4. EMPLOYEE menyusining joylashuvi

| Yangi bo'lim | Sahifalar |
|---|---|
| Bosh sahifa | Bosh sahifa |
| Ish vaqtim | Filiallar, Davomatim, Smenalarim, Yuz tekshiruvi |
| Mening ishlarim | Unumdorlik, Vazifalarim |
| Moliya va so'rovlar | Maoshim, Avanslarim, Dam olishlarim, Bildirishnomalar |
| Profil | Sozlamalar, Shaxsiy ma'lumotlar |

Yangi biznes funksiyasi qo'shilmagan; faqat mavjudlari guruhlangan.

## 5. Takroriy funksiyalar tahlili

| Topilma | Hukm | Dalil |
|---|---|---|
| AttendanceAnalyticsPage `/owner/attendance` va `/owner/analytics/attendance` | **Haqiqiy takror** | `router/index.tsx:98,123-125` |
| PayrollPage `/payroll` va `/compensation/payroll` | **Haqiqiy takror** | `router/index.tsx` |
| AdjustmentsPage `/bonuses`, `/penalties`, `/compensation/adjustments` | Takror emas - URL filtri | `AdjustmentsPage.tsx:25-28` |
| SalaryManagementPage owner/manager | Scope farqi | bitta komponent, ikki panel |
| Signalsiz sahifalarni birlashtirish | **Qilinmadi** | Biznes logikasi tekshirilmagan |

## 6. Kanonik route mapping

| Hozir | Kanonik tavsiya | Alias saqlanadi |
|---|---|---|
| `/owner/attendance` | `/owner/analytics/attendance` | `/owner/attendance` |
| `/{panel}/compensation/payroll` | `/{panel}/payroll` | `/compensation/payroll` |
| `/bonuses`, `/penalties` | bitta "Bonus va jarimalar" sahifasi | ikkalasi ham |
| `/manager/compensation/salaries` | mavjud (yangi route `8eeb73f`) | - |

D1/D2 aliaslari **hali kodda qo'llanilmagan** - ular keyingi faza (risk LOW).

## 7. Backward compatibility

- Hech qanday route o'chirilmagan; 91 frontend route entry saqlanadi.
- Sidebar'dan chiqarilgan payroll sahifalari hub tablari orqali ochiladi.
- Deep-link va history ishlaydi (react-router).
- API, model va database o'zgarmagan.

## 8. Permission tekshiruvlari

| Tekshiruv | Natija |
|---|---|
| OWNER global scope | Saqlangan |
| MANAGER branch scope | Saqlangan (`visible_*` selectorlar) |
| EMPLOYEE self scope | Saqlangan |
| Yangi rol/panel | Yaratilmagan |
| JWT/Telegram HMAC | Tegilmagan |
| Manager salaries route | Backend `IsAuthenticated` + filial doirasi bilan ishlaydi |
| Manager analytics/compensation | Routerda yo'q, menyuda ham ko'rinmaydi |

## 9. Responsive va accessibility natijalari

- 3 rol × 7 viewport (320, 375, 430, 768, 1024, 1440, 1920): **21 o'lchov, gorizontal toshish 0**.
- Mobil drawer 375px da ochildi va 5 bo'lim ko'rsatdi (EMPLOYEE).
- Expand/collapse: `aria-expanded` bilan, barcha bo'limlarda bir xil; OWNER 7, EMPLOYEE 5 toggle brauzerda tasdiqlandi.
- Active state, breadcrumb (owner/manager), mobil drawer, native keyboard focus saqlangan.
- Sidebar qidiruvi **hali qo'shilmagan**; header global qidiruvi mavjud.

## 10. Regression testlar

| Tekshiruv | Natija |
|---|---|
| Backend pytest | PASS (444 test) |
| Frontend Vitest | PASS (184 test, 37 fayl) |
| TypeScript | PASS |
| ESLint | PASS |
| Prettier | PASS |
| Production build | PASS |

## 11. O'zgartirilgan fayllar

- `mini-app/src/app/navigation.ts`
- `mini-app/src/app/layouts/NavSectionGroup.tsx` (yangi)
- `mini-app/src/app/layouts/OwnerSidebar.tsx`
- `mini-app/src/app/layouts/ManagerLayout.tsx`
- `mini-app/src/app/layouts/AppShell.tsx`
- `mini-app/src/app/layouts/MobileNavDrawer.tsx`
- `mini-app/src/test/roleArchitecture.test.tsx`

## 12. Qolgan muammolar

1. Sidebar ichki qidiruvi yo'q.
2. Expand/collapse holati sahifa yangilanganda saqlanmaydi.
3. D1/D2 kanonik redirectlari hali qo'llanilmagan.
4. Payroll `PENDING_APPROVAL` dan qaytarish yo'li yo'q (roadmap 4-faza).
5. Two payroll periods QA paytida `PENDING_APPROVAL` bo'lib qoldi (lokal demo; foydalanuvchi qoldirishni tanladi).
6. 768px icon rail'da bo'lim toggle'lari ko'rinmaydi (dizayn bo'yicha).

## 13. Xulosa

YAKUNIY MEZON bajarildi: OWNER 7, MANAGER 7, EMPLOYEE 5 bo'lim; barcha mavjud sahifalar saqlangan;
faqat isbotlangan hub (Oylik) birlashtirilgan. Qolgan ikki URL takrori keyingi past-riskli fazaga qoldirildi.
