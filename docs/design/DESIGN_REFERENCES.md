# Power To Tech V7.0 — Visual Reference Board & Competitive Design Research

All references below were inspected directly via live browser navigation across desktop (`1440×1000`), laptop (`1366×768`), tablet (`768×1024`), and mobile (`390×844`) viewports on **2026-12-03**. Zero sites were fabricated or assumed; every screenshot is stored internally in `docs/design/references/` strictly for design-principle study. No external logos, text, illustrations, or layouts are copied.

---

## Visual Reference Board Inventory

| Ref | Product / Standard | Source URL | Screen Category | Captured Artifact(s) |
|---|---|---|---|---|
| **A1** | Linear | `https://linear.app/` | Dark SaaS Hero & App Preview (Desktop & Mobile) | [`ref_linear_hero_1440.png`](./references/ref_linear_hero_1440.png), [`ref_linear_mobile_390.png`](./references/ref_linear_mobile_390.png) |
| **A2** | Linear Features & Refresh | `https://linear.app/features` & `/now/behind-the-latest-design-refresh` | Workspace Hierarchy, Dimmed Sidebar, Hairline Borders | [`ref_linear_features_1366.png`](./references/ref_linear_features_1366.png) |
| **B1** | Intercom | `https://www.intercom.com/` | Omnichannel Inbox, AI Agent + Human Handoff Storytelling | [`ref_intercom_1440.png`](./references/ref_intercom_1440.png), [`ref_intercom_tablet_768.png`](./references/ref_intercom_tablet_768.png) |
| **C1** | Stripe | `https://stripe.com/` | Editorial Light SaaS Hero & Trust Positioning | [`ref_stripe_hero_1440.png`](./references/ref_stripe_hero_1440.png) |
| **C2** | Stripe Pricing | `https://stripe.com/pricing` | Pricing Tier Framing, Comparison Clarity, Mobile Reflow | [`ref_stripe_pricing_1440.png`](./references/ref_stripe_pricing_1440.png), [`ref_stripe_pricing_390.png`](./references/ref_stripe_pricing_390.png) |
| **D1** | Vercel | `https://vercel.com/` | Modern Tech Positioning & Structural Contrast | [`ref_vercel_hero_1440.png`](./references/ref_vercel_hero_1440.png) |
| **D2** | Vercel Platform | `https://vercel.com/platform` | Asymmetric Split Narrative & Integration Storytelling | [`ref_vercel_platform_1366.png`](./references/ref_vercel_platform_1366.png) |
| **E1** | SaaSFrame | `https://saasframe.io/` | Searchable SaaS Pattern Hub & Category Filter Pills | [`ref_saasframe_1440.png`](./references/ref_saasframe_1440.png) |
| **E2** | SaaSUI | `https://saasui.design/` | Compact Inline Lead-Capture & Metric Strip Patterns | [`ref_saasui_1440.png`](./references/ref_saasui_1440.png) |
| **E3** | Land-book | `https://land-book.com/` | Visual Demo Gallery & Horizontal Category Rail | [`ref_landbook_1440.png`](./references/ref_landbook_1440.png) |
| **E4** | Refero | `https://refero.design/` | AI Workspace Navigation Rail & Focused Prompt Flow | [`ref_refero_1440.png`](./references/ref_refero_1440.png) |
| **E5** | Awwwards | `https://www.awwwards.com/` | Editorial Type Scale & Clean Score/Status Badges | [`ref_awwwards_1440.png`](./references/ref_awwwards_1440.png) |
| **E6** | Mobbin | `https://mobbin.com/` | Ultra-Clean White Editorial Hero & Dual Pill CTAs | [`ref_mobbin_1440.png`](./references/ref_mobbin_1440.png) |
| **F1** | shadcn/ui Blocks | `https://ui.shadcn.com/blocks` | Enterprise Dashboard Shell, 4-KPI Row, Filterable Table | [`ref_shadcn_blocks_1440.png`](./references/ref_shadcn_blocks_1440.png), [`ref_shadcn_tablet_768.png`](./references/ref_shadcn_tablet_768.png) |
| **F2** | shadcn/ui Sidebar | `https://ui.shadcn.com/docs/components/aria/sidebar` | Collapsible Grouped Navigation Sidebar Specification | Documented from live docs inspection |
| **G1** | Apple HIG Right-to-Left | `https://developer.apple.com/design/human-interface-guidelines/right-to-left` | Arabic RTL Layout, Icon Mirroring, Bidi Numerals | [`ref_apple_rtl_1366.png`](./references/ref_apple_rtl_1366.png) |
| **G2** | UAE Design System | `https://designsystem.gov.ae/guidelines/accessibility` | WCAG 2.2 AA Arabic/English Toggle, Breadcrumbs, Contrast | [`ref_uae_a11y_1366.png`](./references/ref_uae_a11y_1366.png) |
| **G3** | IBM Design Language | `https://www.ibm.com/design/language/typography/typeface/` | IBM Plex Sans Arabic + Inter/Plex Paired Hierarchy | [`ref_ibm_plex_1366.png`](./references/ref_ibm_plex_1366.png) |

---

## Detailed Design Principles & Power To Tech Adaptations

### Reference A — Linear (Applied to Private Founder Control Center `/app/`)
- **What makes it effective:** Warm, low-chroma dark surfaces (`#0B0D12` canvas, `#11141B` elevated panel), dimmed navigation sidebar so the main operational canvas commands visual focus, hairline `1px` borders instead of thick boxes, dense tabular issue lists with inline status pills, and fast command palette (`⌘K`).
- **Components learned:** Dimmed grouped sidebar, high-density Task Manager (List/Board/Calendar), activity feed timeline, slide-over detail drawer, calm status indicators.
- **Adaptation to Power To Tech:** `/app/` uses a restrained Linear-inspired dark mode (plus crisp light toggle) with logical RTL/LTR sidebar placement (`border-inline-end`), dimmed sidebar navigation grouping all 19 executive sections, `⌘K` Founder Command Bar, and a slide-over Employee Detail Drawer for all 33 AI employees.

### Reference B — Intercom (Applied to Customer Workspace `/portal/` & Sales CRM Inbox)
- **What makes it effective:** Dual-tab interactive product switcher above a realistic 3-pane workspace (conversation list, chronological thread with explicit AI-to-human handoff divider, right-hand CRM context panel). Clear AI attribution badges keep trust transparent.
- **Components learned:** 3-pane Omnichannel Inbox, explicit AI attribution badge + human escalation banner, customer context sidebar, tabbed product demo.
- **Adaptation to Power To Tech:** Both the homepage interactive product demonstration and the authenticated Customer Workspace Inbox (`/portal/`) + Founder Inbox (`/app/`) adopt the 3-pane thread pattern, strictly displaying only authorized/connected channels (Web Chat, Facebook Page when authorized) and labeling WhatsApp/Instagram statuses transparently.

### Reference C — Stripe (Applied to Public Website & Pricing `/pricing/`)
- **What makes it effective:** Clean light editorial canvas, unambiguous tier framing (contrasting recommended plan + structured enterprise/autopilot positioning), scannable categorized comparison matrix with checkmarks/exact quantitative limits, sticky section anchors, and anxiety-reducing transparent microcopy directly under each price.
- **Components learned:** Elevated recommended plan card, sticky sub-navigation pill, scannable comparison table, itemized setup-fee & exclusions transparency.
- **Adaptation to Power To Tech:** Public site defaults to bright editorial Light Mode (`#F7F8FC` / `#FFFFFF` / `#101828` / `#315EF5`). Pricing page separates monthly SaaS tiers (`POWER START` 999, `POWER GROWTH` 1,999 Recommended, `POWER SALES` 2,999, `POWER AUTOPILOT` 4,499) + Express services, includes a structured comparison table with exact AI reply limits and SLA days, and explicitly labels channel prerequisites before signup.

### Reference D — Vercel (Applied to Public Homepage Composition & Services)
- **What makes it effective:** High-contrast headline clarity, restrained 1px structural dividers, asymmetric section pacing, authentic UI frames (never fake stock AI illustrations), and purposeful subtle transitions.
- **Components learned:** Asymmetric hero/feature composition, restrained 1px architectural card borders, clean integration status cards.
- **Adaptation to Power To Tech:** Homepage opens with crisp editorial typography (`خلّي مشروعك يشتغل بذكاء. وسوّق لعملائك بسهولة.`), clean whitespace, dual high-contrast CTAs, and an interactive tabbed product frame showing Power To Tech's real Customer Workspace + AI Sales Desk.

### Reference E — SaaS Libraries (Applied to Free Tools, Demos & Onboarding)
- **SaaSFrame & Refero:** Search input + category filter pills + focused tool canvas -> applied directly to `/free-tools/` so visitors search and filter tools cleanly and launch a focused workspace panel instead of scrolling six mismatched forms.
- **Land-book & Mobbin:** Clean white framing, scannable visual preview cards, unmistakable dual CTA hierarchy -> applied to `/industries/` and `/demonstrations/` gallery cards.
- **SaaSUI:** Compact inline lead-capture card -> applied to the Free Business Analysis conversion card and post-tool handoff banner.

### Reference F — shadcn/ui Blocks & Sidebar (Applied to `/portal/` and `/app/`)
- **What makes it effective:** Composable sidebar (`Header` brand/workspace switcher, grouped navigation with section labels, mobile drawer collapse, `Footer` account/status controls), 4-card tabular KPI strip, clean data tables with search/filter toolbars, and crisp accessible dialogs/drawers.
- **Adaptation to Power To Tech:** Both Customer Workspace (`/portal/`) and Founder Control Center (`/app/`) implement the shadcn sidebar + inset main header + tabular KPI cards + filterable tables, fully mirrored for Arabic RTL and English LTR.

### Reference G — Arabic RTL, Accessibility & Typography (Applied Globally)
- **Apple HIG RTL:** Mirror directional navigation, chevrons, sidebars, and step flows (`←` in RTL, `→` in LTR); NEVER mirror clocks, checkmarks, search icons, media controls, or numeric digit order (`dir="ltr"` + `unicode-bidi: isolate` for `24/7`, phone numbers, URLs, API codes, and tabular EGP numerals). Zero letter-spacing on Arabic script so cursive glyphs stay intact.
- **UAE Design System (WCAG 2.2 AA):** Native `EN / عربي` top-bar switcher updating `<html lang dir>`, skip-to-content link, `>= 4.5:1` text contrast, visible keyboard focus rings, `44×44px` minimum mobile touch targets, generous Arabic line-height (`1.65–1.75`), and `prefers-reduced-motion` support.
- **IBM Design Language:** Pair `IBM Plex Sans Arabic` (Arabic primary) with `Inter` (Latin/UI numerals) across every single route—including `/app/` and `/portal/`—eliminating glyph mismatches and canvas tofu failures permanently.
