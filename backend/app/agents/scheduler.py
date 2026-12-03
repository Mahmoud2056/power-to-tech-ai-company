"""Africa/Cairo Daily Autonomous Schedule (15 Slots, 13:00 Official Founder Standup) & Early Warning Engine (Sections 21 & 27)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..config import META_PAGE_ACCESS_TOKEN, TELEGRAM_BOT_TOKEN, WHATSAPP_CLOUD_ACCESS_TOKEN, now_cairo_iso
from ..db import get_control, log_event
from .orchestrator import create_task_contract

# Section 21 exact Africa/Cairo schedule (DST-aware)
DAILY_CAIRO_SCHEDULE = [
    {"time_cairo": "08:00", "employee_id": "EMP-001", "founder_required": False, "title": "Internal CEO Automated Planning (Omar — No Founder Attendance)", "objective": "Run internal automated company planning across all 7 workers without requiring founder attendance."},
    {"time_cairo": "08:15", "employee_id": "EMP-004", "founder_required": False, "title": "Lead Discovery & Market Research (Youssef, Karim & Mariam)", "objective": "Discover genuine buying-intent Egyptian businesses, deduplicate records, and track market trends."},
    {"time_cairo": "09:00", "employee_id": "EMP-007", "founder_required": False, "title": "Business Qualification (Adam)", "objective": "Qualify discovered businesses using observable public evidence and recommend profitable packages."},
    {"time_cairo": "09:30", "employee_id": "EMP-031", "founder_required": False, "title": "Organic Audience Growth Analysis (Assem)", "objective": "Analyze Power2Tech follower baseline, net growth, unfollows, organic reach, and top-performing content."},
    {"time_cairo": "10:00", "employee_id": "EMP-015", "founder_required": False, "title": "Personalized Demos & Content Preparation (Salma, Nour & Yara)", "objective": "Prepare private expiring personalized demos and Egyptian Arabic marketing content."},
    {"time_cairo": "10:30", "employee_id": "EMP-033", "founder_required": False, "title": "Community & Business Development Review (Basma)", "objective": "Identify genuine Egyptian SMB community & partnership opportunities from authorized public sources without spam."},
    {"time_cairo": "11:00", "employee_id": "EMP-013", "founder_required": False, "title": "Sales Opportunity Processing (Mazen, Tarek, Ahmed & Rana)", "objective": "Advance eligible sales pipeline opportunities and prepare compliance-checked commercial proposals."},
    {"time_cairo": "11:30", "employee_id": "EMP-032", "founder_required": False, "title": "Safe Multi-Channel Outreach Queue (Amr)", "objective": "Prepare consent-verified, rate-limited outreach drafts across Messenger, Instagram, WhatsApp, Email, and Telegram."},
    {"time_cairo": "11:45", "employee_id": "EMP-001", "founder_required": False, "title": "Pre-Noon Daily Plan & All 33 Employee Tasks Briefing (Omar & Ziad)", "objective": "Send Founder the complete daily execution plan, each of the 33 employees' daily tasks, and Ziad's technical contingency plan before 12:00 Cairo via Telegram."},
    {"time_cairo": "12:00", "employee_id": "EMP-012", "founder_required": False, "title": "Approved Social Media Publishing (Jana)", "objective": "Publish approved organic posts/reels via official Meta Graph API with duplicate prevention."},
    {"time_cairo": "12:45", "employee_id": "EMP-001", "founder_required": False, "title": "Prepare 13:00 Founder Meeting Briefing & Reminder (Omar)", "objective": "Compile real DB evidence from all relevant departments and send pre-meeting reminder via Telegram."},
    {"time_cairo": "13:00", "employee_id": "EMP-001", "founder_required": True, "title": "Daily Live Founder Standup Meeting (13:00 Africa/Cairo)", "objective": "Official 10-15 minute daily live voice standup with Founder across relevant department leads; if founder absent, publish written summary without unattended paid voice."},
    {"time_cairo": "13:15", "employee_id": "EMP-001", "founder_required": False, "title": "Meeting-to-Task Execution Conversion (Omar)", "objective": "Convert all approved meeting decisions and action items into real backend dependent tasks."},
    {"time_cairo": "14:00", "employee_id": "EMP-019", "founder_required": False, "title": "Partnerships & Referral Operations (Sherif, Hana & Khaled)", "objective": "Advance white-label agency partnerships, referral commission partners, and historical client revival."},
    {"time_cairo": "16:00", "employee_id": "EMP-022", "founder_required": False, "title": "Customer Delivery & Quality Assurance (Mahmoud, Aya & Hager)", "objective": "Enforce SLA delivery, Egyptian Arabic quality gates, and tenant workspace readiness."},
    {"time_cairo": "17:00", "employee_id": "EMP-030", "founder_required": False, "title": "5:00 PM Actual Execution & Contingency Report (Omar, Yassin & Ziad)", "objective": "Audit all completed tasks, leads, demos, social posts, errors recovered, and Ziad's active technical workarounds at 17:00 Cairo and deliver via Telegram."},
    {"time_cairo": "18:00", "employee_id": "EMP-011", "founder_required": False, "title": "Creative Production & Video Preparation (Fares, Nour & Yara)", "objective": "Prepare hooks, scripts, storyboards, subtitles, and cloud-compatible assets for 3 weekly vertical reels."},
    {"time_cairo": "20:00", "employee_id": "EMP-024", "founder_required": False, "title": "Customer Success & Permitted Follow-ups (Nada & Malak)", "objective": "Review renewals, customer satisfaction, and authorized follow-up opportunities."},
    {"time_cairo": "21:00", "employee_id": "EMP-027", "founder_required": False, "title": "Financial Report & Independent Performance Audit (Mostafa & Yassin)", "objective": "Publish deterministic P&L, cash surplus, competition audits, and early-warning corrective actions."},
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
        priority=1 if time_cairo in ("12:45", "13:00", "13:15") else 2,
        validation_criteria="Concise structured output grounded strictly in verified database records.",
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
            "current_blockers": [] if done["status"] in ("completed", "COMPLETED") else [done.get("error_message")],
            "decisions": done.get("output"),
            "responsible_employee": slot["employee_id"],
            "task_id": done["id"],
            "status": done["status"],
        },
    }


def evaluate_early_warnings(conn: sqlite3.Connection, create_corrective_tasks: bool = False) -> dict[str, Any]:
    """Detect Section 27 commercial, audience growth, financial, quota, integration, and security early warnings."""
    warnings: list[dict[str, Any]] = []

    verified_sales = conn.execute(
        "SELECT COUNT(*) FROM proposals WHERE payment_verified = 1"
    ).fetchone()[0]
    if verified_sales == 0:
        warnings.append({
            "code": "NO_VERIFIED_SALES_YET",
            "severity": "high",
            "owner": "EMP-013",
            "title_ar": "لم يتم تسجيل أول عميل دافع مؤكد بعد (هدف الشهر الأول: 6 عملاء)",
            "detail": "Zero verified paid customers recorded. Prioritize personalized demo outreach and white-label agency pitches.",
        })

    # Audience growth baseline & unfollows check (EMP-031 Assem)
    snap = conn.execute(
        "SELECT followers_count, net_new_followers, unfollows, organic_reach, data_source FROM audience_snapshots ORDER BY created_at DESC LIMIT 1"
    ).fetchone()
    if snap:
        if int(snap["net_new_followers"]) <= 0:
            warnings.append({
                "code": "WEAK_ORGANIC_AUDIENCE_GROWTH",
                "severity": "medium",
                "owner": "EMP-031",
                "title_ar": f"نمو المتابعين العضوي لا يزال عند نقطة الأساس ({snap['followers_count']} متابع)",
                "detail": "Net new followers = 0 since baseline. Launch Assem's 5 Egyptian branded content series and 3 weekly reels.",
            })
        if int(snap["unfollows"]) >= 5:
            warnings.append({
                "code": "INCREASING_UNFOLLOWS",
                "severity": "medium",
                "owner": "EMP-031",
                "title_ar": f"ارتفاع معدل إلغاء المتابعة ({snap['unfollows']} متابع)",
                "detail": "Review recent content relevance and posting cadence with Layla.",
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

    # Unprofitable packages check (< 65% contribution margin)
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

    # AI token quota check (> 80%)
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
                "detail": f"{used}/{budget} tokens consumed. Pause nonessential AI tasks before quota exhaustion.",
            })

    # Official API authorization status checks (honest reporting — never pretend connected)
    if not META_PAGE_ACCESS_TOKEN:
        warnings.append({
            "code": "META_GRAPH_TOKEN_NOT_CONFIGURED",
            "severity": "medium",
            "owner": "EMP-025",
            "title_ar": "ربط Meta Graph API الرسمي بانتظار توكن صفحة Power2Tech",
            "detail": "Set META_PAGE_ACCESS_TOKEN in Cloudflare Secrets to enable server-side Facebook publishing & live Insights.",
        })
    if not WHATSAPP_CLOUD_ACCESS_TOKEN:
        warnings.append({
            "code": "WHATSAPP_CLOUD_TOKEN_NOT_CONFIGURED",
            "severity": "medium",
            "owner": "EMP-025",
            "title_ar": "WhatsApp Business Cloud API بانتظار توكن الإرسال الرسمي",
            "detail": "Inbound webhook & AI sales flow are active; set WHATSAPP_CLOUD_ACCESS_TOKEN & PHONE_NUMBER_ID to dispatch live outbound WhatsApp replies.",
        })
    if not TELEGRAM_BOT_TOKEN:
        warnings.append({
            "code": "TELEGRAM_FOUNDER_BOT_NOT_CONFIGURED",
            "severity": "low",
            "owner": "EMP-025",
            "title_ar": "بوت تليجرام الخاص بالمؤسس جاهز وبانتظار TELEGRAM_BOT_TOKEN",
            "detail": "Create a private bot via @BotFather and add TELEGRAM_BOT_TOKEN + TELEGRAM_FOUNDER_CHAT_ID in Cloudflare Secrets.",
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
