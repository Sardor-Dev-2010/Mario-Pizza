# Role Permission Matrix — exactly 3 roles

Yagona manba: `backend/common/permissions/roles.py` (`is_business_owner`, `is_owner`, `is_manager`, `is_employee`) + `common/permissions/permissions.py`.

| Modul / endpoint | OWNER | MANAGER | EMPLOYEE |
|---|---|---|---|
| branches ko'rish | global | biriktirilganlar | o'z filiallari |
| branches yaratish/tahrirlash | ✓ | ✗ 403 | ✗ 403 |
| employees ro'yxat | global | filiallar | faqat o'zi |
| **employee create** | ✓ any branch → EMPLOYEE | o'z filialiga → EMPLOYEE | ✗ 403 |
| employee role o'zgartirish | ✓ (3 rol, self-role ✗, audit) | ✗ 403 | ✗ 403 |
| attendance | global | filiallar + approval | faqat o'zi |
| scheduling | global | filiallar | o'z smenasi |
| productivity | global | filiallar | faqat o'zi |
| tasks yaratish/tayinlash | ✓ | filiallar | o'z vazifalari |
| compensation hisobotlari | ✓ global | o'z filiallari | ✗ 403 |
| analytics/* | global | filiallar | o'z doirasi |
| analytics/employees/{id} | global | filial xodimi | faqat o'zi |
| tasks/reports/* | global | filiallar | ✗ 403 |
| notifications | global | filiallar | faqat o'zi |

## Qoidalar
- `is_business_owner(user)` == `role == OWNER` (+active). **is_superuser ishlatilmaydi.**
- MANAGER faqat o'z filiallari; EMPLOYEE faqat o'zi.
- Employee creation `role` client payload **ignore** → har doim EMPLOYEE.
- Frontend faqat UX; backend mustaqil.

## Frontend
`isOwnerRole`==OWNER; `isManagerRole`==MANAGER||OWNER; `panelForRole`→owner/manager/employee; `/X/dashboard`.
