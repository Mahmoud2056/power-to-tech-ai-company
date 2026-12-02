#!/usr/bin/env bash
# Power To Tech 5.0 — Optional Dev Release Publisher
# Note: Production execution runs 24/7 independently on Cloudflare Pages + D1 + Cron Worker (0 EGP).
# Use this script ONLY when shipping new code/UI/static assets to GitHub -> Cloudflare Pages.
set -euo pipefail

BASE="/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech"
cd "$BASE"

echo "🔄 Exporting Power To Tech 5.0 static bundle + Cloudflare Pages Functions..."
"$BASE/backend/.venv/bin/python" "$BASE/backend/export_cloudflare_edge.py"

git add cloudflare_edge functions
if git diff --cached --quiet; then
  echo "✅ Cloud release bundle is already up to date."
else
  TS=$(date "+%Y-%m-%d %H:%M")
  git commit -m "Deploy Power To Tech 5.0 release ($TS)"
  git push origin cloud-deploy:main
  echo "✅ Pushed to origin/main! Cloudflare Pages auto-deploys https://power-to-tech-ai-company.pages.dev/"
fi
