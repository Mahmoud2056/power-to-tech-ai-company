#!/usr/bin/env bash
# Power To Tech 4.0 — 1-Click Sync Local Mac Execution -> Cloudflare 24/7 Monitoring & Standup Website
set -euo pipefail
BASE="$(cd "$(dirname "$0")" && pwd)"
cd "$BASE"

echo "🔄 Exporting latest 30-employee DB metrics, demos, and Standup reports to cloudflare_edge/..."
"$BASE/backend/.venv/bin/python" "$BASE/backend/export_cloudflare_edge.py"
mkdir -p "$BASE/functions/api"
mv "$BASE/cloudflare_edge/functions/_data.js" "$BASE/functions/_data.js"
rmdir "$BASE/cloudflare_edge/functions/api" "$BASE/cloudflare_edge/functions" 2>/dev/null || true
cp "$BASE/cloudflare_edge_templates/health.js" "$BASE/functions/health.js"
cp "$BASE/cloudflare_edge_templates/api_catchall.js" "$BASE/functions/api/[[path]].js"

git add cloudflare_edge functions
git commit -m "Sync live Power To Tech monitor & daily standup snapshot ($(date '+%Y-%m-%d %H:%M'))" || echo "No changes to sync"
git push origin cloud-deploy:main
echo "✅ Pushed to GitHub! Cloudflare Pages auto-updates https://power-to-tech-ai-company.pages.dev/app/ in ~30 seconds."
