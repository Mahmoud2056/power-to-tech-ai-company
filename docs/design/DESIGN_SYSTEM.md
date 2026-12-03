# Power To Tech V7.0 — Design System Specification

## 1. Brand & Aesthetic Principles
- **Positioning:** AI-powered business marketing, automation, and customer communication platform for Egyptian SMBs (Supermarkets, Pharmacies, Restaurants, Clothing Stores, E-commerce, Retail, Local Services, Marketing Agencies).
- **Public Website Theme (Default Light):** Editorial, bright, trustworthy, high-contrast SaaS (`#F7F8FC` canvas, `#FFFFFF` surfaces, `#101828` primary ink, `#315EF5` primary brand blue).
- **Founder Control Center Theme (Default Refined Dark + Optional Light):** Calm Linear/shadcn obsidian canvas (`#0B0D12` canvas, `#11141C` sidebar, `#151923` surfaces, `1px` hairlines) with instant light/dark switching.
- **Strict Visual Guardrails:** Zero neon glows, zero generic AI robot illustrations, zero decorative fake audio waveforms, zero cluttered wallpaper grids, zero fabricated metrics.

---

## 2. Semantic Design Tokens

### Light Theme Tokens (Public Site & Customer Workspace Default)
| Token | Value | Contrast / Role |
|---|---|---|
| `--ptt-bg` | `#F7F8FC` | Primary page canvas |
| `--ptt-surface` | `#FFFFFF` | Cards, panels, modals, inputs |
| `--ptt-surface-subtle` | `#F1F4F9` | Subtle table headers, secondary chips, muted boxes |
| `--ptt-surface-hover` | `#EAEEF6` | Hover state on subtle surfaces |
| `--ptt-navy` | `#101828` | Brand deep navy, high-contrast dark blocks |
| `--ptt-text` | `#101828` | Primary headings & body (`> 14:1` on `#FFFFFF`) |
| `--ptt-text-secondary` | `#475467` | Supporting copy (`> 7.5:1` on `#FFFFFF`) |
| `--ptt-text-muted` | `#667085` | Captions, metadata (`>= 4.8:1` on `#FFFFFF`) |
| `--ptt-primary` | `#315EF5` | Primary CTA, active links (`>= 4.6:1` with `#FFFFFF`) |
| `--ptt-primary-hover` | `#234BE0` | Primary hover state |
| `--ptt-accent` | `#5B8CFF` | Subtle highlights, secondary accent badges |
| `--ptt-primary-soft` | `#EEF3FF` | Soft primary tint background |
| `--ptt-border` | `#E4E7EC` | Standard 1px structural hairline border |
| `--ptt-border-strong` | `#D0D5DD` | Input borders & active card outlines |
| `--ptt-success` | `#15966B` | Operational status, positive indicators (`#0E6E4E` text on light tint) |
| `--ptt-success-bg` | `#ECFDF3` | Success badge surface |
| `--ptt-warning` | `#D99A2B` | Pending verification / approval (`#925B0C` text on light tint) |
| `--ptt-warning-bg` | `#FFFAEB` | Warning badge surface |
| `--ptt-danger` | `#DC4C4C` | Errors, emergency stop, blocked status (`#B42318` text on light tint) |
| `--ptt-danger-bg` | `#FEF3F2` | Danger badge surface |

### Refined Dark Theme Tokens (Founder Control Center Default + Optional Public Dark)
| Token | Value | Role |
|---|---|---|
| `--ptt-bg` | `#0B0D12` | Primary workspace canvas |
| `--ptt-sidebar` | `#0F1219` | Dimmed Linear-style sidebar rail |
| `--ptt-surface` | `#141821` | Main panel & card surface |
| `--ptt-surface-subtle` | `#1A1F2C` | Elevated hover & table header |
| `--ptt-text` | `#F8FAFC` | Primary text (`> 15:1`) |
| `--ptt-text-secondary` | `#A0AEC0` | Secondary text (`> 7:1`) |
| `--ptt-text-muted` | `#8A94A6` | Metadata (`>= 5.1:1`) |
| `--ptt-primary` | `#4C75FF` | Primary interactive highlight |
| `--ptt-border` | `rgba(255, 255, 255, 0.08)` | Subtle hairline divider |
| `--ptt-border-strong` | `rgba(255, 255, 255, 0.16)` | Active & input borders |

---

## 3. Typography System

- **Arabic Primary Font:** `'IBM Plex Sans Arabic', system-ui, -apple-system, sans-serif` (weights 400, 500, 600, 700). **Letter-spacing strictly `0` on Arabic text** to preserve cursive shaping.
- **Latin & Numeric Font:** `'Inter', 'IBM Plex Sans Arabic', system-ui, sans-serif` with `font-variant-numeric: tabular-nums` for EGP currency, KPIs, and timestamps.

| Role | Desktop Size | Mobile Size | Weight | Line Height |
|---|---|---|---|---|
| Display (Hero) | `52px` (`clamp(34px, 4.4vw, 56px)`) | `34px` | 700 | `1.18` (AR) / `1.10` (EN) |
| H1 | `40px` (`clamp(28px, 3.2vw, 44px)`) | `28px` | 700 | `1.22` |
| H2 | `32px` (`clamp(24px, 2.5vw, 34px)`) | `24px` | 700 | `1.28` |
| H3 | `22px` (`clamp(19px, 1.8vw, 24px)`) | `19px` | 600 | `1.35` |
| Body | `16px–17px` | `16px` | 400 | `1.70` (AR) / `1.60` (EN) |
| Supporting | `14px–15px` | `14px` | 400–500 | `1.60` |
| Metadata / Badge | `12px–13px` | `12px` | 600 | `1.40` |

---

## 4. Spacing, Radii, Elevation & Iconography

- **4/8-Point Spacing Scale:** `--sp-1: 4px`, `--sp-2: 8px`, `--sp-3: 12px`, `--sp-4: 16px`, `--sp-5: 20px`, `--sp-6: 24px`, `--sp-8: 32px`, `--sp-10: 40px`, `--sp-12: 48px`, `--sp-16: 64px`, `--sp-20: 80px`.
- **Border Radius:** `--r-sm: 6px`, `--r-md: 10px`, `--r-lg: 14px`, `--r-xl: 18px`, `--r-pill: 999px` (restrained radii; no oversized bubbly cards).
- **Elevation Shadows:**
  - `--shadow-xs: 0 1px 2px rgba(16, 24, 40, 0.05)`
  - `--shadow-sm: 0 2px 8px rgba(16, 24, 40, 0.06)`
  - `--shadow-md: 0 10px 28px rgba(16, 24, 40, 0.08)`
  - `--focus-ring: 0 0 0 3px rgba(49, 94, 245, 0.28)`
- **Iconography:** Consistent **Lucide** 24×24 SVG icon set (`stroke-width="1.8"`, `stroke-linecap="round"`, `stroke-linejoin="round"`). Directional chevrons/arrows carry `.icon-flip-rtl` so they mirror cleanly between `dir="rtl"` and `dir="ltr"`; universal objects (clock, check, search, shield, mail, phone, play) never flip.

---

## 5. Component Inventory & Interactive States

Every interactive control implements all 9 states where applicable: `default`, `hover`, `focus-visible`, `active`, `loading`, `success`, `error`, `disabled`, and `empty`.
- **Buttons:** `.btn-primary` (`#315EF5`), `.btn-navy` (`#101828`), `.btn-secondary` (white surface + border), `.btn-ghost`, `.btn-danger`. Minimum height `44px` on touch devices (`>= 44×44px` tap target).
- **Navigation:** Sticky 68px header on Public Site with logo, 7 primary routes, `EN / عربي` language toggle, theme toggle, Primary CTA `حلّل مشروعك مجانًا`, and accessible mobile drawer (`aria-expanded`, Escape close, backdrop click close).
- **Cards:** `.card` (white surface, `1px solid var(--ptt-border)`, `24px` padding), `.card-interactive` (subtle border & elevation lift), `.card-featured` (`2px solid var(--ptt-primary)` for recommended pricing tier).
- **Forms:** Explicit `<label for="...">`, clear helper/error slots (`aria-live="polite"`), `44px` minimum input height, LTR isolation for emails/URLs/phones (`dir="ltr"`).
- **Tables & Data Views:** Responsive `.table-wrap` horizontal scroll container on mobile, tabular numbers, clear empty/loading skeletons, status badges with semantic icon + label (never color alone).
- **Modals, Drawers & Confirmations:** Focusable close button, Escape key close, confirmation modal for destructive/sensitive actions (e.g., Founder Emergency Stop, Content Reject/Approve).
- **Accessibility & Motion:** Skip-to-content link, semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>`, `aria-current="page"`, `@media (prefers-reduced-motion: reduce)` disables all transitions/transforms cleanly.
