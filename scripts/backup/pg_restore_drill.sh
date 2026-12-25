#!/usr/bin/env bash
# Isolated PostgreSQL restore drill. Never restores into the application DB.
#
# Usage:
#   BACKUP_KEY_FILE=/secure/backup.key ./scripts/backup/pg_restore_drill.sh backup.dump.enc
# Optional:
#   DRILL_DB=mario_pizza_restore_drill  (must end with _drill)
#   DRILL_DROP_AFTER=true               (drop the drill DB when verification passes)
set -euo pipefail

: "${BACKUP_KEY_FILE:?set BACKUP_KEY_FILE}"
BACKUP_FILE="${1:?usage: pg_restore_drill.sh <backup.dump.enc>}"
DRILL_DB="${DRILL_DB:-mario_pizza_restore_drill}"
DROP_AFTER="${DRILL_DROP_AFTER:-false}"
COMPOSE="${COMPOSE_CMD:-docker compose}"

case "$DRILL_DB" in
  *_drill) ;;
  *) echo "refusing: DRILL_DB must end with _drill" >&2; exit 1 ;;
esac

app_db="$($COMPOSE exec -T db sh -c 'printf %s "$POSTGRES_DB"')"
if [ "$DRILL_DB" = "$app_db" ]; then
  echo "refusing: DRILL_DB equals the application database" >&2
  exit 1
fi

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT
plain="$tmpdir/restore.dump"
openssl enc -d -aes-256-cbc -pbkdf2 -in "$BACKUP_FILE" -out "$plain" -pass "file:$BACKUP_KEY_FILE"

psql() { $COMPOSE exec -T db sh -c 'psql -U "$POSTGRES_USER" "$@"' sh "$@"; }
dbctl() { $COMPOSE exec -T db "$@"; }

dbctl sh -c "dropdb -U \"\$POSTGRES_USER\" --if-exists \"$DRILL_DB\""
dbctl sh -c "createdb -U \"\$POSTGRES_USER\" \"$DRILL_DB\""
dbctl sh -c "pg_restore -U \"\$POSTGRES_USER\" -d \"$DRILL_DB\" --no-owner --no-privileges" < "$plain"

# Compare row counts of every application table between source and drill DB.
counts_sql() {
  local db="$1"
  local tables
  tables="$(psql -d "$db" -tAc "select relname from pg_stat_user_tables order by relname")"
  local query=""
  for table in $tables; do
    query+="select '$table', count(*) from \"$table\" union all "
  done
  query="${query% union all }"
  psql -d "$db" -tAc "$query order by 1"
}

source_counts="$(counts_sql "$app_db")"
drill_counts="$(counts_sql "$DRILL_DB")"

if [ "$source_counts" != "$drill_counts" ]; then
  echo "RESTORE DRILL FAILED: row counts differ" >&2
  diff <(echo "$source_counts") <(echo "$drill_counts") | head -40 >&2
  exit 1
fi

echo "RESTORE DRILL PASSED: $DRILL_DB matches $app_db table row counts"
if [ "$DROP_AFTER" = "true" ]; then
  dbctl sh -c "dropdb -U \"\$POSTGRES_USER\" \"$DRILL_DB\""
  echo "drill database dropped"
else
  echo "drill database kept for inspection: $DRILL_DB"
fi
