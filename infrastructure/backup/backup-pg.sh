#!/usr/bin/env bash
set -euo pipefail

# Usage: DATABASE_URL=... ./backup-pg.sh /path/to/backups
BACKUP_DIR="${1:-./backups}"
mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$BACKUP_DIR/examprep_${TIMESTAMP}.dump"

pg_dump "$DATABASE_URL" --format=custom --no-owner --file="$OUT_FILE"
echo "Backup written to $OUT_FILE"
