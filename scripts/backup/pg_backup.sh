#!/usr/bin/env bash
# Encrypted PostgreSQL backup for Mario Pizza WorkTime.
#
# Reads DB credentials from inside the db container only; no secret is passed
# on the host command line. Requires an explicit encryption key file.
#
# Usage:
#   BACKUP_DIR=/secure/backups BACKUP_KEY_FILE=/secure/backup.key ./scripts/backup/pg_backup.sh
# Optional:
#   BACKUP_RETENTION_DAYS=30 BACKUP_REMOTE=user@host:/secure/backups
set -euo pipefail

: "${BACKUP_DIR:?set BACKUP_DIR}"
: "${BACKUP_KEY_FILE:?set BACKUP_KEY_FILE (32+ byte random key)}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
REMOTE="${BACKUP_REMOTE:-}"
COMPOSE="${COMPOSE_CMD:-docker compose}"

[ -r "$BACKUP_KEY_FILE" ] || { echo "key file is not readable" >&2; exit 1; }
mkdir -p "$BACKUP_DIR"
umask 077

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
plain="$BACKUP_DIR/mario-$stamp.dump"
encrypted="$plain.enc"

# The db container owns the credentials; nothing is echoed.
$COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$plain"
openssl enc -aes-256-cbc -pbkdf2 -salt -in "$plain" -out "$encrypted" -pass "file:$BACKUP_KEY_FILE"
rm -f "$plain"
sha256sum "$encrypted" > "$encrypted.sha256"

# Retention: only encrypted dumps and their checksums.
find "$BACKUP_DIR" -maxdepth 1 -name 'mario-*.dump.enc' -mtime +"$RETENTION_DAYS" -delete
find "$BACKUP_DIR" -maxdepth 1 -name 'mario-*.dump.enc.sha256' -mtime +"$RETENTION_DAYS" -delete

if [ -n "$REMOTE" ]; then
  rsync -a "$encrypted" "$encrypted.sha256" "$REMOTE/"
fi

echo "backup written: $encrypted"
