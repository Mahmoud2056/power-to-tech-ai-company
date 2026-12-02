#!/usr/bin/env bash
# Automated Backup & Recovery Verification Script — EMP-026 Hassan
set -euo pipefail

BASE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="$BASE_DIR/backups"
DB_FILE="${PTT_DB_PATH:-$BASE_DIR/backend/data/power_to_tech.db}"
STAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "[ERROR] Database not found at $DB_FILE"
  exit 1
fi

OUT_DB="$BACKUP_DIR/power_to_tech_${STAMP}.db"
python3 - "$DB_FILE" "$OUT_DB" <<'PY'
import sqlite3, sys
src = sqlite3.connect(sys.argv[1])
dst = sqlite3.connect(sys.argv[2])
with dst:
    src.backup(dst)
src.close()
dst.close()
# Integrity & recovery verification on restored backup copy
chk = sqlite3.connect(sys.argv[2])
res = chk.execute("PRAGMA integrity_check;").fetchone()[0]
emp = chk.execute("SELECT COUNT(*) FROM employees;").fetchone()[0]
leads = chk.execute("SELECT COUNT(*) FROM leads;").fetchone()[0]
chk.close()
assert res == "ok", f"Backup integrity failed: {res}"
print(f"[HASSAN] Backup verified OK: {sys.argv[2]} (integrity={res}, employees={emp}, leads={leads})")
PY

tar -czf "$BACKUP_DIR/power_to_tech_${STAMP}.tar.gz" -C "$BACKUP_DIR" "$(basename "$OUT_DB")"
rm -f "$OUT_DB"
echo "[HASSAN] Compressed backup archive ready: $BACKUP_DIR/power_to_tech_${STAMP}.tar.gz"
