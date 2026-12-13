# PHASE 0 - QUERY STATE VERIFICATION

**Sana:** 2026-12-13 · **Rejim:** READ-ONLY · **Manba:** `grep queryKey` barcha frontend.

## 1. STATE-002 - barcha `branches` query'lar

| Query key | Joylar | Parametr | Data shape |
|---|---|---|---|
| `["branches","list"]` | 17 ta fayl (AppShell, ManagerHeader, Shifts, Employees, Branches, CompensationDashboard, SalaryManagement, Adjustments, Payroll, MyTasks, TaskManagement, TaskDashboard, AnalyticsShared, EmployeeStatistics, Departments, DayOffs, Advances) | `branchesApi.list()` yoki `{is_active:true}` | Branch ro'yxati |
| `["branches","list",{ is_active: true }]` | `OwnerDashboardPage.tsx:59` | Filtrlangan | Faqat faol filiallar |
| `["branches","list","recruitment"]` | `OwnerRecruitmentPage.tsx:41` | Maqsad bo'yicha | Filiallar |
| `["branches","detail",selected]` | `BranchesPage.tsx:38` | ID | Bitta filial |
| `["branches"]` invalidation | `BranchesPage.tsx:31` | Barcha branches query'lari | - |

### Tahlil
- Bir xil endpoint + bir xil parametr = bir xil key (`["branches","list"]`) - React Query deduplikatsiya qiladi. **To'g'ri.**
- `{is_active:true}` va `"recruitment"` alohida key - **to'g'ri**, chunki data shape farq qiladi; ularni birlashtirish noto'g'ri bo'lardi.
- `invalidateQueries({queryKey:["branches"]})` prefiks bo'yicha barcha variantlarni bekor qiladi - **to'g'ri**.
- **Hukm: RAD ETILDI.** STATE-002 haqiqiy bug emas edi. Faqat `{is_active:true}` varianti `list()` bilan bir xil endpointni ikki marta chaqirishi mumkin - kichik optimizatsiya, keyin ko'rib chiqiladi.

## 2. STATE-001 - takroriy `/auth/me/`

- Kuzatilgan: har sahifa ochilishida ikki marta (backend log).
- Sabab: `main.tsx:11-13` da `StrictMode`; React dev rejimida effectni ikki marta chaqiradi.
- **Productionda takrorlanmaydi degan xulosa UNCONFIRMED** - production build brauzerda o'lchanmagan.
- Daraja P3. Fix: kerak bo'lsa `auth/me` ni React Query bilan bir marta keshlash.

## 3. Canonical query key factory taklifi

```ts
// src/services/api/queryKeys.ts (taklif)
export const queryKeys = {
  branches: {
    all: ["branches"] as const,
    list: (params: { is_active?: boolean } = {}) => ["branches", "list", params] as const,
    detail: (id: string) => ["branches", "detail", id] as const,
  },
  employees: {
    all: ["employees"] as const,
    list: (params: object = {}) => ["employees", "list", params] as const,
    detail: (id: string) => ["employees", "detail", id] as const,
  },
  payroll: {
    all: ["payroll"] as const,
    periods: (params: object = {}) => ["payroll", "periods", params] as const,
    records: (params: object = {}) => ["payroll", "records", params] as const,
  },
  auth: { me: ["auth", "me"] as const },
};
```

### Invalidation qoidalari

| Mutation | Invalidatsiya |
|---|---|
| Filial yaratish/tahrirlash | `queryKeys.branches.all` |
| Xodim yaratish/tahrirlash | `queryKeys.employees.all` + `queryKeys.branches.all` (hisoblar uchun) |
| Payroll amali | `queryKeys.payroll.all` + `queryKeys.notifications.all` |
| Adjustment/bonus | `queryKeys.payroll.all` |
| Bildirishnoma o'qildi | `queryKeys.notifications.all` |

**Muhim:** `list({is_active:true})` va `list()` ni bitta key'ga birlashtirmaslik kerak - data contract boshqacha.

## 4. Statuslar

| Vazifa | Status |
|---|---|
| STATE-002 | **RAD ETILDI** (bug emas) |
| STATE-001 | **PARTIAL** - dev'da tasdiqlangan, prod UNCONFIRMED |
| STATE-003 optimistic update | **NOT TESTED** |
| STATE-004 invalidation to'liqligi | **NOT TESTED** |
| Query key factory | **TAKLIF TAYYOR** |
