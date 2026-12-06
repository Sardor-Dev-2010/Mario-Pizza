# PHASE 5 — Backup & Recovery

## Backup
PostgreSQL runs in the `db` service with the persistent `pgdata` volume.

```bash
# Plain SQL dump (verified locally)
docker compose exec -T db pg_dump -U mario mario_pizza > backup-$(date +%F).sql

# Compressed custom-format dump for production
docker compose exec -T db pg_dump -Fc -U mario mario_pizza > backup-$(date +%F).dump
```

Store backups encrypted, outside the application host, with access limited to operators. Never place them in the repository or in a container image.

## Restore
```bash
# Use a separate disposable database first
docker compose exec -T db psql -U mario -d postgres -c 'CREATE DATABASE restore_test'
docker compose exec -T db psql -U mario -d restore_test -q < backup-$(date +%F).sql
docker compose exec -T db psql -U mario -d restore_test -tc 'SELECT count(*) FROM accounts_user'
```
For a custom-format dump use `pg_restore -U mario -d <db> backup.dump`.

Production restore must be done with the application stopped, after verifying the backup, and with the matching code revision. Never restore into a live database without an explicit maintenance window.

## Retention (recommended, not enforced by code)
- Daily backups: 14 days.
- Weekly backups: 8 weeks.
- Monthly backups: 12 months.
- Verify restore quarterly and before every release.

## Verification actually performed (2026-12-05)
1. Created disposable database `phase5_restore_test`.
2. `pg_dump` of the local `mario_pizza` DB → 2580-line SQL file.
3. Restored into `phase5_restore_test` successfully.
4. Compared `accounts_user` row counts: source `0`, restored `0` — match.
5. Dropped the disposable test database and removed the temporary dump.

This verifies the procedure on the local development dataset. A production-sized restore and an off-host storage test have **not** been performed.
