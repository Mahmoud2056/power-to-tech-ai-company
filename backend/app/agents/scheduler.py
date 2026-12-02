"""Africa/Cairo Daily Operations Scheduler & Early Warning Self-Improvement Engine (Sections 24 & 25)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..config import now_cairo_iso
from ..db import get_control, log_event
from .orchestrator import create_task_contract

DAILY_CAIRO_SCHEDULE = [
    {"time_cairo": "08:00", "employee_id": "EMP-001", "title": "Morning Executive Meeting (Omar)", "objective": "Review verified facts, blockers, daily priorities, and Month-1 10,000 EGP target."},
    {"time_cairo": "08:15", "employee_id": "EMP-004", "title": "Growth Opportunity Discovery (Youssef & Karim)", "objective": "Discover genuine buying-intent Egyptian businesses and deduplicate records."},
    {"time_cairo": "09:00", "employee_id": "EMP-007", "title": "Prospect Qualification (Adam)", "objective": "Score public business issues objectively and recommend suitable service packages."},
    {"time_cairo": "10:00", "employee_id": "EMP-015", "title": "Personalized Demonstrations (Salma)", "objective": "Prepare expiring private demo pages for top qualified prospects."},
    {"time_cairo": "11:00", "employee_id": "EMP-014", "title": "Eligible Outreach Preparation (Tarek)", "objective": "Draft personalized Egyptian Arabic first-contact messages for compliance and founder queue."},
    {"time_cairo": "12:00", "employee_id": "EMP-013", "title": "Founder Approval Queue & Sales Review (Mazen)", "objective": "Present compliance-checked outreach drafts and active proposals for Founder approval."},
    {"time_cairo": "14:00", "employee_id": "EMP-019", "title": "Partnership & Referral Operations (Sherif & Hana)", "objective": "Advance white-label agency partnerships and freelancer referral agreements."},
    {"time_cairo": "16:00", "employee_id": "EMP-022", "title": "Customer Delivery & QA (Mahmoud & Hager)", "objective": "Review deliverables against acceptance criteria, Arabic quality, and SLA timelines."},
    {"time_cairo": "18:00", "employee_id": "EMP-008", "title": "Organic Content & Video Production (Layla & Fares)", "objective": "Produce rolling 30-day Egyptian Arabic posts and 3 weekly vertical marketing videos."},
    {"time_cairo": "20:00", "employee_id": "EMP-024", "title": "Customer Success & Sales Analysis (Nada & Ahmed/Rana)", "objective": "Review renewals, customer satisfaction, and consultative vs value conversion metrics."},
    {"time_cairo": "21:00", "employee_id": "EMP-027", "title": "CFO Financial Report, CEO Decisions & Competition Audit (Mostafa, Omar, Yassin)", "objective": "Publish daily verified P&L, cash surplus, and audited employee competition scores."},
]


def run_scheduled_slot(conn: sqlite3.Connection, time_cairo: str) -> dict[str, Any]:
    """Trigger a specific Africa/Cairo scheduled job and produce concise structured output."""
    if get_control(conn, "daily_schedule_enabled", "true").lower() != "true":
        return {"status": "paused", "reason": "Daily schedule disabled in system_controls."}

    slot = next((s for s in DAILY_CAIRO_SCHEDULE if s["time_cairo"] == time_cairo), None)
    if not slot:
        raise ValueError(f"Unknown schedule slot: {time_cairo}")

    task = create_task_contract(
        conn,
        assigned_employee_id=slot["employee_id"],
        requester_employee_id="SCHEDULER_CAIRO",
        objective=f"[{slot['time_cairo']} Africa/Cairo] {slot['title']}: {slot['objective']}",
        priority=2,
        validation_criteria="Concise structured meeting output: verified facts, blockers, decisions, tasks, approvals.",
    )
    from .orchestrator import execute_task
    done = execute_task(conn, task["id"])
    log_event(
        conn,
        "scheduler.slot_executed",
        slot["employee_id"],
        "A",
        {"time_cairo": time_cairo, "task_id": done["id"], "status": done["status"]},
    )
    return {
        "slot": slot,
        "timezone": "Africa/Cairo",
        "executed_at": now_cairo_iso(),
        "structured_output": {
            "verified_facts": done.get("completion_evidence"),
            "current_blockers": [] if done["status"] == "completed" else [done.get("error_message")],
            "decisions": done.get("output"),
            "responsible_employee": slot["employee_id"],
            "task_id": done["id"],
            "status": done["status"],
        },
    }


def evaluate_early_warnings(conn: sqlite3.Connection, create_corrective_tasks: bool = False) -> dict[str, Any]:
    """Detect Section 25 operational, commercial, financial, and security early warnings."""
    warnings: list[dict[str, Any]] = []

    verified_sales = conn.execute(
        "SELECT COUNT(*) FROM proposals WHERE payment_verified = 1"
    ).fetchone()[0]
    if verified_sales == 0:
        warnings.append({
            "code": "NO_VERIFIED_SALES_YET",
            "severity": "high",
            "owner": "EMP-013",
            "title_ar": "لم يتم تسجيل أول عملية بيع مؤكدة الدفع بعد",
            "detail": "Zero verified paid customers recorded so far. Prioritize approving first 5 personalized outreach drafts and agency white-label pitches.",
        })

    total_leads = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    qualified_leads = conn.execute("SELECT COUNT(*) FROM leads WHERE qualification_score >= 60").fetchone()[0]
    if total_leads > 0 and (qualified_leads / total_leads) < 0.35:
        warnings.append({
            "code": "LOW_QUALIFICATION_RATE",
            "severity": "medium",
            "owner": "EMP-003",
            "title_ar": "انخفاض نسبة تأهيل الفرص التجارية",
            "detail": f"Only {qualified_leads}/{total_leads} leads qualified. Tighten Intent Hunter filtering.",
        })

    # Check contribution margin on active packages (< 65% threshold)
    pkgs = conn.execute("SELECT code, name_en, monthly_price_egp, direct_delivery_cost_egp FROM service_packages WHERE active = 1").fetchall()
    for p in pkgs:
        price = float(p["monthly_price_egp"])
        cost = float(p["direct_delivery_cost_egp"])
        if price > 0:
            margin = ((price - cost) / price) * 100.0
            if margin < 65.0:
                warnings.append({
                    "code": f"UNPROFITABLE_PACKAGE_{p['code']}",
                    "severity": "high",
                    "owner": "EMP-027",
                    "title_ar": f"هامش مساهمة الباقة {p['name_en']} أقل من 65%",
                    "detail": f"Margin is {margin:.1f}% (price {price} EGP, direct cost {cost} EGP). Revise scope or price before selling.",
                })

    # Check AI token quota utilization > 80%
    providers = conn.execute("SELECT provider_id, token_budget, tokens_used FROM ai_providers WHERE enabled = 1").fetchall()
    for pr in providers:
        budget = int(pr["token_budget"])
        used = int(pr["tokens_used"])
        if budget > 0 and (used / budget) >= 0.80:
            warnings.append({
                "code": f"AI_QUOTA_HIGH_{pr['provider_id']}",
                "severity": "high",
                "owner": "EMP-002",
                "title_ar": f"استهلاك حصة مزود الذكاء الاصطناعي {pr['provider_id']} تجاوز 80%",
                "detail": f"{used}/{budget} tokens consumed.",
            })

    # Check cloud deployment verification status
    cloud_status = get_control(conn, "cloud_deployment_status", "")
    if "pending" in cloud_status:
        warnings.append({
            "code": "CLOUD_24_7_PENDING_FOUNDER_SIGNUP",
            "severity": "medium",
            "owner": "EMP-026",
            "title_ar": "النشر السحابي 24/7 في انتظار تسجيل حساب السحابة المجاني",
            "detail": "System verified locally; AWS Free Tier ($100-$200 credits) or Cloudflare/Render signup requires Founder account confirmation.",
        })

    created_tasks = []
    if create_corrective_tasks:
        for w in warnings:
            t = create_task_contract(
                conn,
                assigned_employee_id=w["owner"],
                requester_employee_id="EMP-030",
                objective=f"[Early Warning {w['code']}] {w['title_ar']} — {w['detail']}",
                priority=1 if w["severity"] == "high" else 2,
            )
            created_tasks.append(t["id"])

    return {
        "evaluated_at": now_cairo_iso(),
        "warning_count": len(warnings),
        "warnings": warnings,
        "corrective_tasks_created": created_tasks,
    }
