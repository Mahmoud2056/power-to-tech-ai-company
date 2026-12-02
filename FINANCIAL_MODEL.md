# POWER TO TECH — DETERMINISTIC FINANCIAL MODEL (EMP-027 MOSTAFA)

All financial calculations run in deterministic Python (`backend/app/services/finance.py`), NEVER via LLM estimation.

## 1. Real Actual Baseline (2026-12-02 — Honest Reporting)
- **Verified Collected Cash:** `0.00 EGP`
- **Recognized Revenue:** `0.00 EGP`
- **Monthly Recurring Revenue (MRR):** `0.00 EGP`
- **Unpaid Proposals / Invoices:** `0.00 EGP` (tracked separately; NEVER counted as cash!)
- **Month-1 Paid Ad Spend:** `0.00 EGP` (hard-locked at 0 in backend)
- **Month-1 Cloud Cash Spend:** `0.00 EGP`

## 2. Provisional Month-1 Commercial Target Model (Target — NOT Realized Revenue)
| Line Item | Formula | Amount (EGP) |
|---|---|---:|
| 4 × Power Growth subscriptions | 4 × 1,999 | 7,996 |
| 2 × Power Sales subscriptions | 2 × 2,999 | 5,998 |
| 6 × Onboarding setup fees | 6 × 750 | 4,500 |
| **Target Collected Revenue** | | **18,494** |
| Growth delivery costs | 4 × 650 | (2,600) |
| Sales delivery costs | 2 × 1,000 | (2,000) |
| Customer onboarding costs | 6 × 250 | (1,500) |
| Infrastructure & operating expenses | Provision | (1,000) |
| Referral & acquisition costs | Provision | (1,000) |
| **Total Estimated Cash Costs** | | **(8,100)** |
| **Target Operating Cash Surplus** | | **10,394** |

### Accounting Integrity Distinctions Enforced by Mostafa:
1. Advance customer payments sit in **Unearned Deferred Revenue** until services are delivered and earned (`recognized_revenue`).
2. **Founder Labor** (tracked separately at 150 EGP/hr baseline), **Egyptian 14% VAT / Income Tax Provisions**, **Payment Processing Fees**, and **Refund Obligations** are deducted when computing **Accounting Profit** vs **Operating Cash Surplus**.
3. **Break-Even Point:** ~1 active Power Growth/Sales customer covers the 1,000 EGP monthly fixed overhead (`avg contribution = 1,499 EGP/customer`).

## 3. Interactive Cohort Projections (`/api/finance/projections`)
Available live inside the **Financial Center** tab across **Conservative**, **Base**, and **Optimistic** 12-month cohorts modeling active customers, churn, renewal rate, ARPC (2,332 EGP blended), CAC, CAC payback period, LTV, LTV:CAC ratio, tax provisions, and founder labor.
