# Backup & restore architecture

Status: **scripts ready and a real isolated local drill passed; production
backup scheduling and a production-sized restore drill are operator-owned and
still BLOCKED.**

## Architecture

| Component | Decision |
|---|---|
| Source | PostgreSQL 16 (`pgdata` volume), dumped with `pg_dump -Fc` |
| Tooling | `scripts/backup/pg_backup.sh`, `scripts/backup/pg_restore_drill.sh` |
| Encryption | AES-256-CBC + PBKDF2 via `openssl enc`, key from `BACKUP_KEY_FILE` (never in Git) |
| Integrity | SHA-256 checksum next to each encrypted dump |
| Off-host | `BACKUP_REMOTE` rsync target (S3/rclone or a separate host) |
| Retention | `BACKUP_RETENTION_DAYS` (default 30); only encrypted dumps are kept |
| RPO (proposed) | 24 h with daily dumps; 15 min if WAL archiving is added |
| RTO (proposed) | ≤ 2 h for a production-sized restore after drill measurements |

Limitations: `openssl enc` provides confidentiality + checksum integrity, not
authenticated encryption. Prefer `age` or `gpg` (AEAD/MAC) when available.
The checksum detects corruption, not a malicious modification by someone who
can rewrite both files.

## Operational policy (proposed, needs operator approval)

- Daily encrypted dump after business hours + weekly retention review.
- Store off-host, in a different failure domain, with restricted access.
- Backups inherit the biometric/PII retention problem: the 3-day biometric
  deletion target cannot be verified inside old backups. Retention must be
  agreed with legal review.
- Quarterly restore drill on a production-sized isolated copy.
- Restore always into a fresh database; never `--clean` against the live one.

## Drill procedure

```bash
# 1. Generate and store the key in a secret manager (never in Git).
openssl rand -hex 32 > /secure/backup.key

# 2. Encrypted backup
BACKUP_DIR=/secure/backups BACKUP_KEY_FILE=/secure/backup.key \
  ./scripts/backup/pg_backup.sh

# 3. Restore into an isolated database (name must end with _drill)
BACKUP_KEY_FILE=/secure/backup.key DRILL_DB=mario_pizza_restore_drill \
  ./scripts/backup/pg_restore_drill.sh /secure/backups/mario-<stamp>.dump.enc
```

The drill script refuses to run when `DRILL_DB` equals the application
database and drops/creates only the `_drill` database. It compares the row
count of every application table between source and restored copy.

## Executed evidence (2026-12-17)

Ran against the **local development** database only:

- Encrypted dump created (309 872 bytes).
- Restored into `mario_pizza_restore_drill`.
- Result: `RESTORE DRILL PASSED: mario_pizza_restore_drill matches mario_pizza table row counts`.
- Drill database dropped afterwards; temporary key and artifacts removed.

This is not a production drill: no production-sized data, no off-host storage,
no scheduled backup, no measured RTO. Those remain BLOCKED until an operator
provisions storage, keys and a staging environment.
