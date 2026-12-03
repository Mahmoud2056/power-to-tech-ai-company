# Power To Tech V7.0 — Core User Flows & Information Architecture

## 1. Site & Application Route Architecture

| Surface | Route | Audience | Isolation & Auth |
|---|---|---|---|
| **Public Marketing Site** | `/` | Prospective Egyptian SMB owners | Public (Zero Founder credentials) |
| **Solutions** | `/services/` | Prospective customers | Public |
| **Industries** | `/industries/` | Supermarkets, Pharmacies, Restaurants, Clothing Stores | Public (interactive demos labeled `DEMO`) |
| **Pricing** | `/pricing/` | Buyers comparing EGP plans | Public (honest integration badges) |
| **Free Tools Center** | `/free-tools/` | Inbound SMB visitors | Public (searchable hub, live APIs) |
| **Demonstrations** | `/demonstrations/` | Evaluators inspecting live demos & video | Public |
| **How It Works** | `/how-it-works/` | Evaluators understanding 3-step onboarding | Public |
| **Contact & Analysis** | `/contact/` | Inbound leads & sales inquiries | Public -> writes to CRM D1 |
| **Legal** | `/privacy/`, `/terms/` | All visitors & Meta compliance | Public |
| **Customer Workspace** | `/portal/` | Registered / paying customers | **Customer Auth** (`/api/customer/*`, completely isolated from Founder) |
| **Founder Control Center** | `/app/` | Founder (Mahmoud) only | **Founder Auth** (`X-Founder-Token`, 33 AI employees, 19 sections, 13:00 Voice Meeting) |

---

## 2. Critical End-to-End Journeys

### Flow A — New Customer Discovery to Qualified CRM Lead
1. Visitor lands on `/` (understands value proposition within 5 seconds in Arabic RTL or English LTR).
2. Clicks primary CTA **«حلّل مشروعك مجانًا»** (`#free-audit` or `/free-tools/`).
3. Enters Business Name, Industry (Supermarket / Pharmacy / Restaurant / Clothing / etc.), Page URL, Contact info, Monthly posts, Catalog & Automation checkboxes.
4. Submits to `POST /api/analyzer` -> receives instant **Readiness Score / 100**, concrete gaps, recommended EGP package, and lead ID recorded in D1 CRM (`leads_runtime`).
5. Clicks **«اطلب ديمو مخصص باسم مشروعك»** or **«ابدأ مساحتك المجانية»** -> pre-fills `/contact/` or `/portal/` registration.

### Flow B — Transparent Subscription & Onboarding
1. Visitor opens `/pricing/` from main navigation or homepage CTA.
2. Reviews 4 Monthly SaaS tiers (`POWER START` 999 EGP, `POWER GROWTH` 1,999 EGP + 750 setup, `POWER SALES` 2,999 EGP + 750 setup, `POWER AUTOPILOT` 4,499 EGP + 750 setup) + Express add-ons.
3. Inspects the full **Comparison Table** and **Integration Availability Matrix** (Facebook active, Web AI live, WhatsApp Cloud API & Instagram DM clearly marked pending Meta approval/verification).
4. Clicks **«اختر الباقة»** -> navigates to `/contact/?plan=<id>` or `/portal/?register=1&plan=<id>` to confirm business details, request onboarding/invoice, and activate their isolated Customer Workspace.

### Flow C — Customer Content Calendar & Approval Workflow (`/portal/`)
1. Customer logs into `/portal/` (or registers a new customer account via `POST /api/customer/register`).
2. Opens **Content Calendar** or **Content Approvals** from the Customer Sidebar.
3. Previews post copy, target channel (e.g. Facebook Page), and scheduled Cairo date.
4. Clicks **Approve** (moves item into `approved_scheduled` publishing queue) or **Request Changes** (submits revision note to `revision_requested`), persisted immediately via `POST /api/customer/content/:id/decision`.

### Flow D — Customer Support & AI-to-Human Escalation (`/portal/` Inbox)
1. Customer opens **Customer Inbox** inside `/portal/` (displays ONLY connected/authorized channels—Web Widget & connected Facebook Page; unavailable channels show honest setup cards rather than fake messages).
2. Selects a conversation thread -> views chronological messages with explicit **AI Assistant** attribution badges.
3. Tests an AI reply (grounded strictly in customer's verified catalog & FAQ) OR clicks **«تصعيد لبشري / Human Escalation»** to insert a clear Intercom-style handoff divider and assign the thread for human resolution, then marks **Resolved**.

### Flow E — Founder Command, Employee Inspection & 13:00 Voice Meeting (`/app/`)
1. Founder navigates to `/app/` (private route, never pushed as a public marketing CTA).
2. Enters `FOUNDER_AUTH_TOKEN` -> verified server-side via `POST /api/auth/verify`.
3. Lands on **Executive Overview** showing 100% live D1 telemetry (33 employees, completed tasks, failed/recovered tasks, pending approvals, qualified leads, conversations, collected cash `0.00 EGP`, expenses, net operating result, audience followers, cloud Cron health).
4. Clicks any of the **33 AI employees** in **Live Virtual Office** or **All Employees** -> opens slide-over **Employee Detail Drawer** displaying actual D1 tasks, deliverables, execution logs, token/cost telemetry, manager/collaborators, and performance metrics.
5. Uses the **Command Bar (`⌘K`)** or opens **Daily Meetings (13:00 Cairo)** -> starts/resumes a real voice meeting with active speaker indicators, real microphone permission/Web Speech states, employee selection, live Arabic captions, real task creation (`POST /api/meetings/:id/turn`), and verification in **Task Manager** & **Activity Stream**.
