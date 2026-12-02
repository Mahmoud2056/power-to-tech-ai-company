#!/usr/bin/env bash
# Power To Tech Healthcheck & Auto-Recovery Probe — EMP-026 Hassan
set -euo pipefail
URL="${1:-http://127.0.0.1:8080/health}"
RESP="$(curl -fsS --max-time 5 "$URL")"
echo "[HEALTH OK] $RESP"
