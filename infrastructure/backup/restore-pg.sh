#!/usr/bin/env bash
set -euo pipefail

# Usage: DATABASE_URL=... ./restore-pg.sh /path/to/backup.dump
DUMP_FILE="${1:?Provide path to .dump file}"
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" "$DUMP_FILE"
echo "Restore completed from $DUMP_FILE"
