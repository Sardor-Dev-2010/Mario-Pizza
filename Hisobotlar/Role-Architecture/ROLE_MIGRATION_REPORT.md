# Role Migration Report — strict 3 roles

## Migration
`apps/accounts/migrations/0006_strict_three_roles.py` (depends on `0005...`):
- Remove `accounts_user_role_valid` + `accounts_membership_role_valid`.
- **Data:** any user role not in {EMPLOYEE,MANAGER,OWNER} (e.g. legacy ADMIN, SYSTEM_ADMIN, DIRECTOR, SUPER_ADMIN, ROOT) → safe-downgrade **EMPLOYEE**. **Never auto→OWNER.** **No user deleted.** Recorded printed review list + `role_migration_review.json`. Confirmed-OWNER untouched. Branch-membership `ADMIN`→`MANAGER`.
- AlterField role choices=3; BranchRole=2. Re-add constraints `role__in={EMPLOYEE,MANAGER,OWNER}` / `{MEMBER,MANAGER}`.
- Reverse no-op; removed roles not restored.

## Pre-0005
`0005` added OWNER/SYSTEM_ADMIN; `0006` removes both legacy admin + system. Old migrations untouched.

## Lokal holat
4 legacy `ADMIN` smoke/dev accounts → EMPLOYEE + review manifest. Not auto-owner. 

## OWNER bootstrap
`UserManager.create_superuser` → `role=OWNER` (explicit; no auto admin→owner; no OWNER from request data; manager/employee can't). `change_role` owner-only.

## Regression
`pytest`, `makemigrations --check`, `check`, `ruff`, `spectacular`, frontend, DESIGN hash. Lokal `POSTGRES_PORT=5433`, `POSTGRES_PASSWORD=dev-only-change-me`. Production DB untouched.
