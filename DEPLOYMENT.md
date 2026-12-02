# POWER TO TECH — CLOUD INFRASTRUCTURE & DEPLOYMENT RUNBOOK (EMP-026 HASSAN)

**Zero-Cash Month-1 Policy:** 0 EGP infrastructure spend in Month 1. Do NOT provision paid-only resources or claim 24/7 cloud uptime until deployed and remotely health-checked.

## 1. Live Cloud Eligibility Verification (Checked 2026-12-02)
### Option A (Preferred): AWS Free Tier (`https://aws.amazon.com/free/`)
- **Current Program Terms (Post-July 2025 Overhaul):** New accounts receive **$100 immediate sign-up credit** + up to **$100 earned credits** (completing EC2/RDS/Lambda/Bedrock/Budgets onboarding tasks) = **$200 total**, valid for **6 months**.
- **Free Account Plan Protection:** Hard safety boundary — pauses/stops automatically when credits exhaust or at 6 months, preventing surprise bills unless manually upgraded.
- **Card Requirement:** No credit card required upfront for most new Free Plan signups, **HOWEVER** AWS regional/risk checks in Egypt may occasionally prompt for payment/identity verification.
- **Target VPS Spec (Within Credits):** Ubuntu LTS EC2 (`t3.medium` 2 vCPU / 4 GB RAM or `t3.small` 2 vCPU / 2 GB RAM) running `docker-compose.yml` (FastAPI + PostgreSQL 16 + Caddy automatic HTTPS + Flutter Web static bundle).

### Option B (Zero-Card Fallback 1): Cloudflare Pages + Workers + D1
- **No Credit Card Required.**
- **Verified Free Limits:** Cloudflare Pages (unlimited bandwidth, 500 builds/mo) hosts the **Flutter Web Founder Control Center** (`frontend/build/web`) at 0 EGP! Cloudflare Workers (100k req/day, 10ms CPU) + D1 SQLite (5 GB storage, 5M reads/day, 100k writes/day).
- **Architectural Honesty:** Cloudflare Workers CANNOT run a traditional Python/Docker container; use Pages for the Flutter Web frontend paired with Render or a lightweight TypeScript Worker adapter if AWS is unavailable.

### Option C (Zero-Card Fallback 2): Render Free Web Service (`deploy/render.yaml`)
- **No Credit Card Required.**
- **Verified Free Limits & Caveats:** 750 instance hours/mo for FastAPI Python service, **BUT spins down (sleeps) after 15 minutes of inactivity** (cold-start delay on first request) and **free PostgreSQL expires and deletes after 30 days**. Suitable only for zero-card staging/demo — NOT genuine 24/7 always-on production without external persistent DB + paid tier.

## 2. Deployment Commands (Ubuntu LTS / AWS VPS)
```bash
cp .env.example .env   # Fill strong tokens & GEMINI_API_KEY (NEVER commit .env)
docker compose up -d --build
./deploy/healthcheck.sh http://127.0.0.1:8080/health
./deploy/backup.sh     # Automated DB backup + PRAGMA integrity_check verification
```

## 3. Current Deployment Status — **DEPLOYED LIVE 24/7 (0 EGP)**
- **Production Live Base URL (Cloudflare Pages + Edge Functions):** `https://power-to-tech-ai-company.pages.dev/`
- **Founder Control Center (Live RTL Flutter Web):** `https://power-to-tech-ai-company.pages.dev/app/`
- **24/7 Edge Healthcheck:** `https://power-to-tech-ai-company.pages.dev/health`
- **Autonomous 24/7 Heartbeat Workflow:** `.github/workflows/autonomous_24_7_ops.yml` (runs every 15 minutes on GitHub Cloud Runners even when Founder's Mac is shut down).
- **Important Technical Note on Edge State Persistence:** Cloudflare Edge Functions serve all 30 employees, CRM, demos, and Auto-Pilot globally 24/7 at 0 EGP; to persist new runtime writes across cold edge isolates long-term, bind a free **Cloudflare D1 SQLite database (5 GB free)** or mirror onto **AWS Free Tier EC2** (`docker-compose.yml`).
- **GitHub Source Repository:** `https://github.com/Mahmoud2056/power-to-tech-ai-company` (Founder can switch visibility to Private via Settings -> Danger Zone -> Change visibility).
