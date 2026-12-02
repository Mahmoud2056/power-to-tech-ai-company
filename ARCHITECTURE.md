# POWER TO TECH — TECHNICAL ARCHITECTURE

## 1. System Topology (Modular Clean Architecture)
```
[Flutter Web RTL Founder Control Center]  <--->  [Caddy Reverse Proxy / HTTPS]
[Public Arabic Landing & Free Analyzer]                │
[Expiring Private HTML Demo Pages]                     ▼
                                          [FastAPI Core Backend (Python)]
                                           ├── Agent Registry (30 Employees / 7 Workers)
                                           ├── A2A Orchestrator & Cairo Scheduler
                                           ├── Interchangeable AI Model Router (Gemini primary)
                                           ├── Deterministic Finance Engine (Mostafa)
                                           ├── Sales CRM, Consent & Approval Queue
                                           ├── Multi-Tenant Workspaces & Pharmacy Guard
                                           └── Security Layer (Reem: RBAC, HMAC, Injection)
                                                       │
                                                       ▼
                                          [SQLite WAL (Free/Local) / PostgreSQL 16 (VPS)]
```

## 2. Repository Structure (`power_to_tech/`)
- `backend/`: Clean Architecture FastAPI backend, SQL migrations (`migrations/001_initial_schema.sql`), deterministic services, 14-category automated test suite (`tests/test_company_suite.py`).
- `frontend/`: Responsive Arabic-first RTL Flutter Web Founder Control Center (`lib/main.dart`, 10 operational modules, live API integration).
- `brand/`: Production brand assets (`logo_primary.svg`, `logo_primary.png`, `profile_picture.png`, `facebook_cover.png`, personalized industry sample graphics).
- `video_studio/`: Real Egyptian Arabic WAV voiceovers (`gemini-3.8-flash-tts`), 4 playable 1080×1920 vertical H.264/AAC MP4 promo cuts (male/female × subtitled/clean), thumbnail, and native Swift/AVFoundation + cloud FFmpeg scripts.
- `demos/`: Auto-generated private expiring RTL HTML personalized demonstration pages for top Egyptian prospects.
- `deploy/`: `Dockerfile.backend`, `Caddyfile`, `render.yaml`, `backup.sh`, `healthcheck.sh`, and root `docker-compose.yml`.
