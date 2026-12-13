# FRONTEND ARCHITECTURE AUDIT

**Sana:** 2026-12-13 · **Commit:** `dd919c7` · **Rejim:** READ-ONLY

## 1. Stack va kirish nuqtalari

| Qatlam | Fayl | Izoh |
|---|---|---|
| Entry | `mini-app/src/main.tsx` | `StrictMode` + `App` |
| Providerlar | `src/app/providers/AppProviders.tsx` | ErrorBoundary, QueryClient, ToastViewport |
| Router | `src/app/router/index.tsx` | 91 route entry, `guarded(element, roles)` |
| Lazy loading | `src/app/router/lazy.ts` | Har sahifa `React.lazy` bilan route-based split |
| Layoutlar | `layouts/{OwnerLayout,ManagerLayout,EmployeeLayout,AppShell,RootLayout}.tsx` | Panel bo'yicha |
| Nav konfig | `src/app/navigation.ts` | Markazlashgan, 7/7/5 bo'lim (`efcaf7b`) |
| API client | `src/services/api/client.ts` | fetch wrapper, 401 refresh |
| Endpointlar | `src/services/api/endpoints.ts` | Markazlashgan path'lar |
| Stores | `src/stores/{auth,branch,ui}.ts` | Zustand |
| Utils | `src/utils/{format,labels,cn,phone,backendMessages,geo,copy}.ts` | Markazlashgan |

## 2. Routing

- Har route roli bilan `guarded` qilingan - RBAC frontend darajasida.
- Aliaslar: `/{panel}/dashboard`, `/{panel}/tasks`, `attendance`, `schedules`, `managers`, `profile`.
- **Muammo:** bir komponent bir panel ichida bir nechta URL'da (NAV-001, NAV-002).
- `*` route `RoleRedirect` ga ketadi - noto'g'ri URL jim ravishda dashboardga olib boradi. Bu qulay, lekin xato URL xatoni ko'rsatmaydi (P3 dizayn qarori).
- Detail route'lar (`employees/:employeeId`, `tasks/:taskId`, `compensation/payroll/:periodId`) mavjud va role bo'yicha guardlangan.

## 3. Layoutlar

| Layout | Xususiyat | Holat |
|---|---|---|
| OwnerLayout | skip-link `#main`, `<main id="main" tabIndex={-1}>`, sidebar, header, breadcrumb | PASS |
| ManagerLayout | O'z sidebari + ManagerHeader | PASS |
| EmployeeLayout → AppShell | Umumiy shell: desktop sidebar + mobil drawer | PASS |
| RootLayout | Global provider qatlami | PASS |

## 4. State boshqaruvi

- **Server state:** TanStack Query - `120 useQuery`, `45 useMutation`, `22 invalidateQueries` (grep o'lchovi).
- **Client state:** Zustand (`auth`, `branch`, `ui/toast`).
- **Form state:** React Hook Form + Zod (`schemas` chunk 126KB).
- Query key'lar domen bo'yicha (branches 21 marta, notifications 9, employees 7, analytics 7...). `branches` bir nechta kalit bilan ishlatiladi - STATE-002 [V].

## 5. API integratsiyasi

- `client.ts:59-61` - 401 da `coordinateRefresh()`; `client.ts:125` - auth xatolarini boshqacha ko'rsatadi.
- Access token xotirada + `sessionStorage`; refresh token `sessionStorage` va `localStorage` (cross-tab). Bu qabul qilingan tradeoff; auth o'zgartirilmaydi.
- 403/404/500 uchun markazlashgan xabar `backendMessages.ts` orqali.

## 6. Xato, loading va empty holatlar

| Komponent | Ishlatilgan fayl soni (tsx) |
|---|---|
| LoadingState | 49 |
| ErrorState | 49 |
| EmptyState | 39 |
| PermissionDeniedState | 2 |

Bu yaxshi qamrov, lekin har sahifada uch holat borligi alohida tasdiqlanmadi (PARTIAL).

## 7. Role rendering va branch scope

- Rollar frontendda ham `guarded`, ham nav filtrlari orqali.
- Filial tanlovi `AppShell` dagi `BranchSelect` + `stores/branch`; API so'rovlariga `branch_id` qo'shiladi.
- MANAGER branch scope backend `visible_*` selectorlar bilan ta'minlanadi - frontend yashirishi ikkinchi qatlam, birinchi qatlam emas (bu to'g'ri arxitektura).
- `UI-EMPLOYEE-001`: EMPLOYEE uchun `tasks/dashboard` route ochiq - backend ruxsati tekshirilmagan [UNCONFIRMED].

## 8. Test qatlami

37 test fayli, 184 test: nav, rol arxitekturasi, sahifa renderlari, RBAC, cache izolyatsiyasi. PASS.
Katta bo'shliq: **visual regression va E2E testlar yo'q** (Playwright testlari frontendda kiritilmagan).

## 9. Arxitektura xulosasi

Layering toza: `app` (router/layout), `features` (domen), `components` (primitiv), `services` (API), `stores`, `utils`.
Eng katta texnik qarz - **bitta komponentning bir nechta URL'da ochilishi** va **approval logic'ning domenlar bo'ylab tarqoqligi**.
```
Arxitektura bahosi: PASS (katta strukturaviy xato yo'q)
```
