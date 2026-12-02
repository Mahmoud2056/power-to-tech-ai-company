#!/usr/bin/env bash
# Power To Tech 4.0 — One-Click Company Launcher (Backend + Live 30-Employee OS + Flutter Web Control Center)
set -euo pipefail
BASE="$(cd "$(dirname "$0")" && pwd)"

echo "🚀 Starting Power To Tech Autonomous AI Company 4.0..."
echo "   • Backend & 30 AI Employees (7 Workers): http://127.0.0.1:8080"
echo "   • Public Landing & Free Analyzer:       http://127.0.0.1:8080/landing"
echo "   • Founder Control Center (RTL):         http://127.0.0.1:8090"

(cd "$BASE/backend" && PYTHONPATH=. .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080) &
BACK_PID=$!
(cd "$BASE/frontend/build/web" && python3 -m http.server 8090 --bind 127.0.0.1) &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT INT TERM
sleep 2
open "http://127.0.0.1:8090" 2>/dev/null || true
wait
