"""Engine H — Free Business Analyzer (Section 11)."""
from __future__ import annotations

import sqlite3
from typing import Any

from ..db import log_event
from .crm import create_lead


def run_free_business_analyzer(conn: sqlite3.Connection, data: dict[str, Any]) -> dict[str, Any]:
    """Evaluate a business owner's submission and optionally convert opted-in prospects into qualified inbound leads."""
    issues: list[str] = []
    recommendations: list[str] = []
    readiness_score = 100

    posts = int(data.get("posts_per_month", 4))
    if posts < 8:
        readiness_score -= 25
        issues.append(f"معدل النشر الشهري منخفض ({posts} منشور/شهر) مما يضعف الوصول العضوي.")
        recommendations.append("الانتظام بخطة 12–20 منشور شهرياً باللهجة المصرية + ريلز تعريفية قصيرة.")

    if not data.get("has_whatsapp_automation", False):
        readiness_score -= 25
        issues.append("لا توجد أتمتة للرد على استفسارات العملاء عبر واتساب أو ماسنجر.")
        recommendations.append("تفعيل مساعد ذكي رسمي للرد الفوري على الأسعار والمقاسات وتنظيم الطلبات 24/7.")

    if not data.get("has_online_catalog_or_menu", False):
        readiness_score -= 20
        issues.append("غياب كتالوج منتجات أو منيو رقمي واضح يبطئ قرار الشراء.")
        recommendations.append("إطلاق كتالوج أو منيو رقمي بأسعار مؤكدة وروابط طلب مباشرة.")

    inquiries = int(data.get("monthly_inquiries_estimate", 150))
    if inquiries >= 400 and not data.get("has_whatsapp_automation", False):
        recommended_package = "POWER SALES (2,999 EGP/month + 750 EGP setup)"
        recommended_pkg_id = "pkg_power_sales"
    elif inquiries >= 120 or not data.get("has_whatsapp_automation", False):
        recommended_package = "POWER GROWTH (1,999 EGP/month + 750 EGP setup)"
        recommended_pkg_id = "pkg_power_growth"
    else:
        recommended_package = "POWER START (999 EGP/month)"
        recommended_pkg_id = "pkg_power_start"

    lead_record = None
    if data.get("consent_opt_in", True):
        lead_record, _ = create_lead(
            conn,
            {
                "business_name": data["business_name"],
                "industry": data["industry"],
                "city": data.get("city", "Cairo"),
                "source_engine": "Engine H — Free Business Analyzer (Inbound)",
                "source_url": data["page_or_website_url"],
                "source_verified": True,
                "contact_channel": data.get("contact_channel", "whatsapp_opt_in"),
                "contact_value": data["contact_value"],
                "consent_status": "opted_in",
                "observable_issues": issues,
                "assigned_hunter_id": "EMP-004",
                "notes": f"Submitted Free Business Analyzer. Est inquiries/mo={inquiries}.",
            },
        )

    log_event(
        conn,
        "analyzer.completed",
        "EMP-007",
        "B",
        {"business_name": data["business_name"], "score": readiness_score, "inbound_lead_id": lead_record["id"] if lead_record else None},
    )

    return {
        "business_name": data["business_name"],
        "marketing_readiness_score": max(15, readiness_score),
        "observable_gaps_ar": issues,
        "recommendations_ar": recommendations,
        "recommended_package": recommended_package,
        "recommended_package_id": recommended_pkg_id,
        "converted_to_inbound_lead": lead_record is not None,
        "lead_id": lead_record["id"] if lead_record else None,
        "cta_ar": "حابب فريق سلمى يجهزلك نموذج عملي مجاني لمشروعك خلال 24 ساعة؟",
    }
