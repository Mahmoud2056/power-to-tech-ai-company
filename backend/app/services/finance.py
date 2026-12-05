"""Deterministic Financial Intelligence & Accounting Engine — EMP-027 Mostafa (Sections 09, 17, 19, 26)."""
from __future__ import annotations

import sqlite3
import uuid
from typing import Any

from ..config import COMPANY_PROFILE, now_cairo_iso
from ..db import get_control, log_event


def calculate_contribution_margin_pct(price_egp: float, direct_cost_egp: float) -> float:
    if price_egp <= 0:
        return 0.0
    return round(((price_egp - direct_cost_egp) / price_egp) * 100.0, 2)


def validate_package_profitability(
    price_egp: float,
    direct_cost_egp: float,
    discount_pct: float = 0.0,
    min_margin_pct: float = 65.0,
) -> dict[str, Any]:
    effective_price = round(price_egp * (1.0 - discount_pct / 100.0), 2)
    margin = calculate_contribution_margin_pct(effective_price, direct_cost_egp)
    passed = margin >= min_margin_pct
    return {
        "list_price_egp": price_egp,
        "discount_pct": discount_pct,
        "effective_price_egp": effective_price,
        "direct_cost_egp": direct_cost_egp,
        "contribution_egp": round(effective_price - direct_cost_egp, 2),
        "contribution_margin_pct": margin,
        "min_required_margin_pct": min_margin_pct,
        "approved": passed,
        "reason": "Meets >= 65% contribution margin gate." if passed else f"REJECTED: Contribution margin {margin}% is below mandatory {min_margin_pct}% floor.",
    }


def check_ad_budget_guard(conn: sqlite3.Connection, requested_spend_egp: float) -> tuple[bool, str]:
    """Enforce Month-1 zero-ad rule and Month-2 5,000 EGP cap with Founder approval."""
    current_month = int(get_control(conn, "current_month", "1"))
    ads_approved = get_control(conn, "month_two_ads_approved", "false").lower() == "true"
    budget_cap = float(get_control(conn, "month_two_ad_budget_cap_egp", "5000.0"))

    if current_month <= 1:
        return False, "BLOCKED_MONTH_ONE_ZERO_AD_RULE: Paid advertising is strictly forbidden during Month 1 (0 EGP budget)."

    if not ads_approved:
        return False, "BLOCKED_AD_APPROVAL_REQUIRED: Month-2 paid advertising requires explicit Founder approval and cash check."

    spent = float(
        conn.execute(
            "SELECT COALESCE(SUM(amount_egp), 0) FROM financial_ledger WHERE entry_type = 'ad_spend' AND is_mock_test = 0"
        ).fetchone()[0]
    )
    if spent + requested_spend_egp > budget_cap:
        return (
            False,
            f"BLOCKED_AD_BUDGET_CAP: Requested {requested_spend_egp} EGP + spent {spent} EGP exceeds approved cap {budget_cap} EGP.",
        )

    # Check available operating cash reserve
    summary = get_financial_summary(conn)
    available_cash = summary["actual"]["operating_cash_surplus_egp"]
    if available_cash < requested_spend_egp:
        return (
            False,
            f"BLOCKED_INSUFFICIENT_CASH_RESERVE: Available operating surplus ({available_cash:.2f} EGP) is below requested spend ({requested_spend_egp:.2f} EGP).",
        )
    return True, "AD_SPEND_AUTHORIZED"


def record_ledger_entry(
    conn: sqlite3.Connection,
    entry_type: str,
    amount_egp: float,
    note: str,
    customer_id: str | None = None,
    employee_id: str | None = None,
    service_code: str | None = None,
    verified: bool = True,
    is_mock_test: bool = False,
) -> dict[str, Any]:
    if entry_type == "ad_spend" and not is_mock_test:
        ok, msg = check_ad_budget_guard(conn, amount_egp)
        if not ok:
            raise PermissionError(msg)

    entry_id = f"LED-{uuid.uuid4().hex[:8].upper()}"
    now = now_cairo_iso()
    conn.execute(
        """
        INSERT INTO financial_ledger (
            id, entry_type, amount_egp, customer_id, employee_id,
            service_code, verified, is_mock_test, note, entry_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            entry_id,
            entry_type,
            round(float(amount_egp), 2),
            customer_id,
            employee_id,
            service_code,
            1 if verified else 0,
            1 if is_mock_test else 0,
            note,
            now,
        ),
    )
    log_event(
        conn,
        "finance.ledger_recorded",
        "EMP-027",
        "G",
        {"entry_id": entry_id, "entry_type": entry_type, "amount_egp": amount_egp, "verified": verified},
    )
    row = conn.execute("SELECT * FROM financial_ledger WHERE id = ?", (entry_id,)).fetchone()
    return dict(row)


def get_financial_summary(conn: sqlite3.Connection, include_mock: bool = False) -> dict[str, Any]:
    """Return strictly deterministic actual ledger vs provisional Month-1 target model."""
    mock_filter = "" if include_mock else "AND is_mock_test = 0"

    def _sum(etype: str, verified_only: bool = True) -> float:
        v_clause = "AND verified = 1" if verified_only else ""
        val = conn.execute(
            f"SELECT COALESCE(SUM(amount_egp), 0) FROM financial_ledger WHERE entry_type = ? {v_clause} {mock_filter}",
            (etype,),
        ).fetchone()[0]
        return round(float(val), 2)

    collected_cash = _sum("collected_cash", verified_only=True)
    recognized_revenue = _sum("recognized_revenue", verified_only=True)
    unearned_deferred = round(max(0.0, collected_cash - recognized_revenue), 2)
    direct_delivery = _sum("direct_delivery_cost", verified_only=False)
    onboarding_costs = _sum("onboarding_cost", verified_only=False)
    infra_costs = _sum("infra_cost", verified_only=False)
    ai_costs = _sum("ai_cost", verified_only=False)
    ad_spend = _sum("ad_spend", verified_only=False)
    referral_commissions = _sum("referral_commission", verified_only=False)
    refunds = _sum("refund", verified_only=False)
    tax_provisions = _sum("tax_provision", verified_only=False)
    founder_labor = _sum("founder_labor", verified_only=False)

    # Unpaid proposals are tracked strictly separately — NEVER counted as collected revenue!
    unpaid_invoices = round(
        float(
            conn.execute(
                "SELECT COALESCE(SUM(total_invoice_egp), 0) FROM proposals WHERE payment_verified = 0 AND status IN ('sent', 'accepted_unpaid', 'draft')"
            ).fetchone()[0]
        ),
        2,
    )
    evidence_environment = "" if include_mock else "AND r.environment = 'production'"
    membership = f"""FROM proposals p JOIN verified_proposal_receipts r ON p.id=r.proposal_id
        AND r.reference=p.payment_reference WHERE p.payment_verified=1 AND r.consumed_at IS NOT NULL
        {evidence_environment}"""
    paid_customers_count = int(conn.execute("SELECT COUNT(DISTINCT p.lead_id) " + membership).fetchone()[0])
    mrr_egp = round(float(conn.execute("SELECT COALESCE(SUM(p.monthly_amount_egp),0) " + membership).fetchone()[0]), 2)

    total_cash_outflow = round(
        direct_delivery + onboarding_costs + infra_costs + ai_costs + ad_spend + referral_commissions + refunds,
        2,
    )
    operating_cash_surplus = round(collected_cash - total_cash_outflow, 2)
    accounting_profit = round(recognized_revenue - (total_cash_outflow + tax_provisions + founder_labor), 2)

    # Breakdown by service & by employee
    rev_by_service = [
        {"service_code": r["service_code"] or "unassigned", "amount_egp": round(float(r["total"]), 2)}
        for r in conn.execute(
            f"SELECT service_code, SUM(amount_egp) AS total FROM financial_ledger WHERE entry_type = 'collected_cash' AND verified = 1 {mock_filter} GROUP BY service_code"
        ).fetchall()
    ]
    exp_by_employee = [
        {"employee_id": r["id"], "name_ar": r["name_ar"], "ai_cost_egp": round(float(r["ai_cost_egp"]), 4), "tokens_used": int(r["tokens_used"])}
        for r in conn.execute(
            "SELECT id, name_ar, ai_cost_egp, tokens_used FROM employees WHERE tokens_used > 0 ORDER BY ai_cost_egp DESC"
        ).fetchall()
    ]

    # Section 17 Provisional Month-1 Commercial Model
    provisional_month1 = {
        "label": "Provisional Month-1 Target Model (NOT actual realized revenue)",
        "target_customers": {"power_growth": 4, "power_sales": 2, "total": 6},
        "target_collected_revenue_egp": 18494.0,
        "breakdown": {
            "four_power_growth_egp": 7996.0,
            "two_power_sales_egp": 5998.0,
            "six_onboarding_fees_egp": 4500.0,
        },
        "estimated_costs_egp": 8100.0,
        "cost_breakdown": {
            "growth_delivery_egp": 2600.0,
            "sales_delivery_egp": 2000.0,
            "onboarding_delivery_egp": 1500.0,
            "infra_and_operating_egp": 1000.0,
            "referral_and_acquisition_egp": 1000.0,
        },
        "target_operating_cash_surplus_egp": 10394.0,
        "note_ar": "نموذج تخطيطي استرشادي فقط؛ لا يُحسب أي مبلغ كإيراد محصل إلا بعد إثبات الدفع الفعلي، ولا يُحسب الدفع المقدم كربح محاسبي قبل تقديم الخدمة.",
    }

    # Break-even calculation based on weighted average contribution (Power Growth = 1,999 - 650 = 1,349 EGP)
    avg_contribution_per_customer = 1499.0
    fixed_monthly_overhead = 1000.0
    breakeven_customers = max(1, int((fixed_monthly_overhead + avg_contribution_per_customer - 1) // avg_contribution_per_customer))

    return {
        "currency": "EGP",
        "as_of": now_cairo_iso(),
        "actual": {
            "collected_cash_egp": collected_cash,
            "recognized_revenue_egp": recognized_revenue,
            "unearned_deferred_revenue_egp": unearned_deferred,
            "mrr_egp": mrr_egp,
            "unpaid_invoices_egp": unpaid_invoices,
            "paying_customers_verified": paid_customers_count,
            "direct_delivery_costs_egp": direct_delivery,
            "onboarding_costs_egp": onboarding_costs,
            "infra_costs_egp": infra_costs,
            "ai_usage_costs_egp": ai_costs,
            "ad_spend_egp": ad_spend,
            "referral_commissions_egp": referral_commissions,
            "refunds_egp": refunds,
            "tax_provisions_egp": tax_provisions,
            "founder_labor_egp": founder_labor,
            "total_cash_outflow_egp": total_cash_outflow,
            "operating_cash_surplus_egp": operating_cash_surplus,
            "accounting_profit_egp": accounting_profit,
            "target_progress_pct": round((operating_cash_surplus / COMPANY_PROFILE["month_one_surplus_target_egp"]) * 100.0, 2)
            if operating_cash_surplus > 0
            else 0.0,
        },
        "provisional_month1_target": provisional_month1,
        "long_term_aspirational_targets_egp": {"month_1": 10000, "month_3": 15000, "month_6": 40000, "month_12": 100000},
        "break_even": {
            "fixed_monthly_overhead_egp": fixed_monthly_overhead,
            "avg_monthly_contribution_per_customer_egp": avg_contribution_per_customer,
            "break_even_active_customers": breakeven_customers,
        },
        "revenue_by_service": rev_by_service,
        "expenses_by_employee": exp_by_employee,
        "month_two_ad_controls": {
            "current_month": int(get_control(conn, "current_month", "1")),
            "ads_approved": get_control(conn, "month_two_ads_approved", "false").lower() == "true",
            "max_budget_cap_egp": float(get_control(conn, "month_two_ad_budget_cap_egp", "5000.0")),
        },
    }


def build_cohort_projections(
    scenario: str = "base",
    months: int = 12,
    starting_growth_customers: int = 4,
    starting_sales_customers: int = 2,
    monthly_new_customers: int = 3,
    monthly_churn_rate_pct: float = 10.0,
    cac_egp: float = 650.0,
    founder_hours_per_month: float = 40.0,
) -> dict[str, Any]:
    """Deterministic monthly cohort projection calculator (conservative / base / optimistic)."""
    multipliers = {
        "conservative": {"new_mult": 0.65, "churn_mult": 1.35, "cac_mult": 1.25},
        "base": {"new_mult": 1.0, "churn_mult": 1.0, "cac_mult": 1.0},
        "optimistic": {"new_mult": 1.4, "churn_mult": 0.75, "cac_mult": 0.85},
    }
    m = multipliers.get(scenario, multipliers["base"])
    effective_churn = min(0.60, (monthly_churn_rate_pct / 100.0) * m["churn_mult"])
    effective_cac = round(cac_egp * m["cac_mult"], 2)
    arpc = 2332.0  # Blended 2/3 Power Growth (1,999) + 1/3 Power Sales (2,999)
    variable_cost_per_customer = 766.0  # ~67.2% contribution margin
    setup_fee = 750.0
    onboarding_cost = 250.0
    founder_labor_cost = round(founder_hours_per_month * COMPANY_PROFILE["founder_hourly_rate_egp"], 2)

    active_customers = float(starting_growth_customers + starting_sales_customers)
    rows = []
    cumulative_cash = 0.0

    for month in range(1, months + 1):
        new_cust = round(monthly_new_customers * m["new_mult"], 1) if month > 1 else active_customers
        retained = round(active_customers * (1.0 - effective_churn), 1) if month > 1 else 0.0
        active_customers = round(retained + new_cust, 1) if month > 1 else active_customers
        renewal_rate_pct = round((1.0 - effective_churn) * 100.0, 1)

        recurring_rev = round(active_customers * arpc, 2)
        setup_rev = round(new_cust * setup_fee, 2)
        total_rev = round(recurring_rev + setup_rev, 2)

        variable_costs = round(active_customers * variable_cost_per_customer + new_cust * onboarding_cost, 2)
        fixed_infra = 0.0 if month == 1 else (1000.0 if month <= 3 else 2000.0)
        ad_and_acq_cost = 0.0 if month == 1 else round(min(5000.0 if month == 2 else 15000.0, new_cust * effective_cac), 2)
        tax_provision = round(max(0.0, total_rev - variable_costs - fixed_infra - ad_and_acq_cost) * 0.14, 2)

        operating_surplus = round(total_rev - variable_costs - fixed_infra - ad_and_acq_cost, 2)
        accounting_profit = round(operating_surplus - tax_provision - founder_labor_cost, 2)
        cumulative_cash = round(cumulative_cash + operating_surplus, 2)

        rows.append({
            "month": month,
            "new_customers": new_cust,
            "active_customers": active_customers,
            "renewal_rate_pct": renewal_rate_pct,
            "mrr_egp": recurring_rev,
            "setup_fees_egp": setup_rev,
            "total_revenue_egp": total_rev,
            "variable_costs_egp": variable_costs,
            "fixed_infra_egp": fixed_infra,
            "acquisition_cost_egp": ad_and_acq_cost,
            "founder_labor_egp": founder_labor_cost,
            "tax_provision_egp": tax_provision,
            "operating_cash_surplus_egp": operating_surplus,
            "accounting_profit_egp": accounting_profit,
            "cumulative_cash_egp": cumulative_cash,
        })

    monthly_contribution = arpc - variable_cost_per_customer
    cac_payback_months = round(effective_cac / monthly_contribution, 2) if monthly_contribution > 0 else 0.0
    ltv_egp = round((monthly_contribution / effective_churn), 2) if effective_churn > 0 else round(monthly_contribution * 24, 2)

    return {
        "scenario": scenario,
        "assumptions": {
            "arpc_egp": arpc,
            "variable_cost_per_customer_egp": variable_cost_per_customer,
            "contribution_margin_pct": calculate_contribution_margin_pct(arpc, variable_cost_per_customer),
            "effective_monthly_churn_pct": round(effective_churn * 100.0, 2),
            "effective_cac_egp": effective_cac,
            "cac_payback_months": cac_payback_months,
            "estimated_ltv_egp": ltv_egp,
            "ltv_to_cac_ratio": round(ltv_egp / effective_cac, 2) if effective_cac > 0 else 0.0,
            "founder_labor_monthly_egp": founder_labor_cost,
        },
        "cohorts": rows,
    }
