# Role Architecture Audit — Strict Three-Role Cleanup

Sana: 2026-12-06. Kod o'zgarishidan oldin. (Avvalgi qo'shimcha rol/panel qarorlari ushbu audit bilan bekor qilindi.)

## Baseline
| Tekshiruv | Natija |
|---|---|
| `mini-app/DESIGN.md` SHA-256 | `709b76844cb8e3e0d78d3bef813ad3b3d525710bf7420e6f1645f274ba88e764` |
| `mini-app/DESIGN.md` | o'zgartirilmaydi |
| Maqsad | aynan 3 ta rol + 3 ta panel |

## Ortiqcha rol/panel inventari
- Backend oldin `Role.ADMIN`, `Role.OWNER`, `Role.SYSTEM_ADMIN` + `BUSINESS_OWNER_ROLES`. → hammasi olib tashlandi; faqat `OWNER/MANAGER/EMPLOYEE`.
- `is_superuser`/`is_staff` business scope berardi → tozalandi; faqat texnik Django admin uchun, biznes scope BERMAYDI.
- `common/permissions/permissions.py` `IsOwner` + `_is_privileged` (`is_superuser or role==ADMIN`) → `IsOwner` + `is_business_owner`; `IsAdmin` alias qoldirildi (rol emas).
- Frontend `UserRole` `ADMIN`+`SYSTEM_ADMIN` → 3 ta.
- `BranchRole` filial a'zoligi `ADMIN` → `MEMBER/MANAGER`.
- `apps/accounts/managers.py` `create_superuser` default `ADMIN` → `OWNER` (cheklangan bootstrap).
- Ortiqcha `SYSTEM_ADMIN` panel/route — yaratilgan, keyin olib tashlandi; yakuniy da faqat 3 panel.

## Qidiruv natijasi (yakuniy)
- `Role.ADMIN`, `Role.SYSTEM_ADMIN`, `"ADMIN"`, `"DIRECTOR"`, `"SUPER_ADMIN"`, `"ROOT"`, `SYSTEM_ADMIN` — biznes rol sifatida **0** (faqat `BranchRole`... endi ham emas).
- `BranchRole.ADMIN` — **0**.
- Ortiqcha layout (`AdminLayout`, `OwnerLayout` dan boshqa...) — `OwnerLayout`/`ManagerLayout`/`EmployeeLayout`, faqat 3.
- `IsOwner`; `panelForRole`→3.

## Manager authority
`get_manager_branch_ids()` faqat `BranchMembership(role=MANAGER)`. Manager boshqa filialni ko'ra olmaydi; boshqa filialga assign qila olmaydi. 

## Employee creation
Auditda employee-creation endpoint yo'q edi. Qo'shildi: `POST /api/v1/employees/` + `create_employee()`. Faqat OWNER/MANAGER; role ignore→EMPLOYEE; branch validate; MEMBER; audit.

## Root
`mini-app/`, `backend/`, infra/docs. `mini-app/DESIGN.md` o'zgarmagan.
