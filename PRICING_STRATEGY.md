# POWER TO TECH — PRICING STRATEGY (EMP-006 MARIAM & EMP-027 MOSTAFA)

## 1. Mandatory Pricing Guardrails (Enforced in `backend/app/services/finance.py`)
- **Configurable Prices:** All packages live in `service_packages` table (zero hardcoded price overrides in UI).
- **≥ 65% Contribution Margin Floor:** `validate_package_profitability()` blocks any package or discount whose net margin `(effective_price - direct_delivery_cost) / effective_price` drops below **65.0%**.
- **No Unlimited Promises:** Every tier explicitly states exact post count, reel count, AI reply cap, revision limit (2–3 rounds), and delivery SLA (2–7 business days).
- **Strict Exclusions Disclosed Upfront:** Paid media budgets, official Meta WhatsApp template charges, physical on-site photography/videography, advanced generative cinema video, and custom ERP integrations are billed separately.
- **No Automatic Price Changes:** Mariam recommends adjustments weekly; only the Founder approves price changes.

## 2. Verified Package Unit Economics Matrix

| Package | Monthly / One-Time (EGP) | Setup Fee (EGP) | Direct Delivery Cost (EGP) | Contribution (EGP) | Margin % | Gate Status |
|---|---:|---:|---:|---:|---:|---|
| **POWER START** | 999 | 0 | 320 | 679 | **67.97%** | PASS (≥65%) |
| **POWER GROWTH** | 1,999 | 750 | 650 | 1,349 | **67.48%** | PASS (≥65%) |
| **POWER SALES** | 2,999 | 750 | 1,000 | 1,999 | **66.66%** | PASS (≥65%) |
| **POWER AUTOPILOT** | 4,499 | 750 | 1,450 | 3,049 | **67.77%** | PASS (≥65%) |
| **Express: Digital Menu** | 750 | 0 | 220 | 530 | **70.67%** | PASS (≥65%) |
| **Express: FB Redesign** | 999 | 0 | 280 | 719 | **71.97%** | PASS (≥65%) |
| **Express: Product Catalog** | 999 | 0 | 300 | 699 | **69.97%** | PASS (≥65%) |
| **Express: Marketing Video** | 1,200 | 0 | 350 | 850 | **70.83%** | PASS (≥65%) |
| **Express: AI Support Setup** | 1,800 | 0 | 550 | 1,250 | **69.44%** | PASS (≥65%) |
| **Express: Landing Page** | 2,000 | 0 | 600 | 1,400 | **70.00%** | PASS (≥65%) |
| **White-Label Agency Pack** | 4,500 | 0 | 1,400 | 3,100 | **68.89%** | PASS (≥65%) |

## 3. Discount Ceiling Rule
Because standard packages sit between 66.7% and 72.0% margin, discounts above ~5% on monthly plans require scope adjustment or Founder margin override review. Automated test `test_08_financial_calculations_and_margin_gate` verifies that an unauthorized 30% discount is automatically rejected with HTTP `403`.
