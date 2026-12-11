# EMPLOYEE PHASE 2 REPORT

**Sana:** 2026-12-11
**Qamrov:** EMPLOYEE paneli, RBAC, filiallar va Phase 1 da topilgan asosiy xatolar.

## O‘zgargan fayllar

| Fayl | O‘zgarish |
| ---- | --------- |
| `mini-app/src/features/branches/pages/BranchesPage.tsx` | “Yangi filial” tugmasi va yaratish dialogi EMPLOYEE ga ko‘rsatilmaydi |
| `mini-app/src/test/branches.test.tsx` | 2 ta yangi test: xodimda tugma yo‘q, owner’da bor |
| `backend/tests/api/test_phase23_verification_api.py` | 2 ta yangi test: xodim filial yarata olmaydi (403), xodim faqat o‘z filialini ko‘radi |

## Tuzatilgan muammolar

1. **EMPLOYEE da “Yangi filial” tugmasi.** Endi `role === "EMPLOYEE"` bo‘lsa tugma ham, dialog ham render qilinmaydi. MANAGER va OWNER ko‘rinishi o‘zgartirilmadi (vazifa chegarasi).
2. **Faqat o‘z filiallari.** `BranchListView` va `BranchDetailView` `get_active_branch_ids(request.user)` bilan cheklaydi. Yangi test: o‘z filiali `200`, boshqasi `404`.
3. **`policies[0]` xatosi.** Avvalgi roundda tuzatilgan: `source="attendance_policies"` + `policies?.[0]` (commit `b6dca4d`).
4. **`policies` bo‘lmasa ham sahifa qulamasin.** Frontend test `branches.test.tsx` buni qoplaydi.
5. **API izchilligi.** `test_branch_detail_always_returns_geofences_and_policies` bo‘sh holatda `[]` qaytishini tasdiqlaydi.
6. **Xodim owner/manager amallarini bajara olmaydi.** Yangi test: xodim `POST /branches/` → `403`. Mavjud role testlari ham o‘tadi.
7. **Own-data scoping.** Kodda tasdiqlangan: avans (`_visible`), dam olish (`_visible`), bildirishnoma (`recipient=request.user`), vazifa (`visible_tasks`), maosh summary (`request.user.pk == employee_id`, aks holda 403).

## Ishga tushirilgan testlar

| Test | Natija |
| ---- | ------ |
| `vitest src/test/branches.test.tsx` | **4/4 PASS** |
| Frontend to‘liq to‘plami | **35 fayl / 172 test PASS** |
| `pytest tests/api/test_phase23_verification_api.py` | **20/20 PASS** |
| TypeScript / ESLint | PASS |
| Backend to‘liq to‘plami | **437 test PASS** |

## Qolgan muammolar

- MANAGER panelida ham “Yangi filial” tugmasi ko‘rinadi, backend esa faqat OWNER ga ruxsat beradi (`test_owner_panel` manager uchun 403 ni tasdiqlaydi). Vazifa “MANAGER paneliga tegma” degani uchun o‘zgartirilmadi — kelgusi ish sifatida yozib qo‘yildi.
- Filial yaratish dialoglarida maydonlar `required` emas, faqat nom bo‘sh bo‘lsa tugma disabled (frontend); backend validatsiyasi allaqachon himoya qiladi.

## Phase 3 uchun tayyorlik

RBAC va filial scope yopildi; Phase 3 (davomat, GPS, Face ID) uchun asos tayyor. Holat: **Phase 2 tugadi.**
