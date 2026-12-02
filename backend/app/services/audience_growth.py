"""Organic Facebook & Instagram Audience Growth Engine — EMP-031 عاصم | Assem (Section 07)."""
from __future__ import annotations

import json
import re
import sqlite3
import uuid
from typing import Any

from ..config import META_PAGE_ID, now_cairo_iso
from ..db import log_event

FORBIDDEN_GROWTH_PATTERNS = [
    re.compile(r"(buy\s+followers|شراء\s*متابعين|متابعين\s*وهميين|fake\s+(followers|accounts|comments))", re.IGNORECASE),
    re.compile(r"(engagement\s+farm|follow/unfollow|follow\s+bot|سبام|spam|mass\s+unsolicited)", re.IGNORECASE),
    re.compile(r"(fake\s+customer\s+stor|قصص\s*عملاء\s*وهمية|scrape\s+private|bypass\s+platform)", re.IGNORECASE),
    re.compile(r"(misleading\s+giveaway|مسابقة\s*مضللة|copyright\s+infring)", re.IGNORECASE),
]

BRANDED_CONTENT_SERIES = [
    {
        "code": "SERIES_SMART_MIN",
        "title_ar": "مشروعك أذكى في دقيقة",
        "format": "Vertical Reel (45-60s)",
        "day_cairo": "Saturday",
        "owner": "EMP-031",
        "collaborators": ["EMP-009", "EMP-011", "EMP-008"],
        "objective_ar": "حل عملي سريع لمشكلة حقيقية بيواجهها صاحب محل أو براند مصري كل أسبوع.",
    },
    {
        "code": "SERIES_MKT_MISTAKE",
        "title_ar": "غلطة تسويقية بتخسرك عملاء",
        "format": "Carousel + Reel Hook",
        "day_cairo": "Tuesday",
        "owner": "EMP-031",
        "collaborators": ["EMP-008", "EMP-009", "EMP-010"],
        "objective_ar": "كشف أخطاء شائعة في صفحات الفيسبوك والردود البطيئة وازاي تتصلح مجاناً.",
    },
    {
        "code": "SERIES_BEFORE_AFTER",
        "title_ar": "قبل وبعد الأتمتة",
        "format": "Real Product Demo Reel",
        "day_cairo": "Monday",
        "owner": "EMP-031",
        "collaborators": ["EMP-011", "EMP-015", "EMP-023"],
        "objective_ar": "مقارنة واقعية بين الرد اليدوي البطئ ونظام باور تو تيك للرد وتنظيم الأوردرات.",
    },
    {
        "code": "SERIES_AI_BIZ",
        "title_ar": "AI لمشروعك",
        "format": "Industry-Specific Reel",
        "day_cairo": "Wednesday",
        "owner": "EMP-031",
        "collaborators": ["EMP-009", "EMP-011", "EMP-006"],
        "objective_ar": "تطبيقات ذكاء اصطناعي عملية لكل قطاع (ملابس، مطاعم، سوبر ماركت، صيدليات، عيادات).",
    },
    {
        "code": "SERIES_FREE_TOOLS",
        "title_ar": "حلول مجانية لأصحاب البيزنس",
        "format": "Interactive Tool Post + CTA",
        "day_cairo": "Thursday",
        "owner": "EMP-031",
        "collaborators": ["EMP-008", "EMP-012", "EMP-003"],
        "objective_ar": "دعوة لتجربة أدوات Power To Tech المجانية وتحويل المهتمين لمتابعين وعملاء مؤهلين.",
    },
]

GROWTH_STRATEGIES = [
    {"code": "A", "name": "Educational Content", "name_ar": "محتوى تعليمي يحل مشاكل أصحاب المشاريع في مصر"},
    {"code": "B", "name": "Short-Form Video Growth", "name_ar": "ريلز مصرية قصيرة (3 أسبوعياً) بهوك قوي أول 3 ثواني"},
    {"code": "C", "name": "Branded Content Series", "name_ar": "5 سلاسل ثابتة تخلي صاحب المشروع يتابع الصفحة ويستنى الحلقة الجاية"},
    {"code": "D", "name": "Community Engagement", "name_ar": "الرد على التعليقات + قائمة مهام يدوية منظمة لجروبات أصحاب المشاريع"},
    {"code": "E", "name": "Collaboration Marketing", "name_ar": "تعاونات مجانية متبادلة مع صناع محتوى بيزنس ومصممين ووكالات"},
    {"code": "F", "name": "Profile & Search Optimization", "name_ar": "تحسين وصف الصفحة والـ Bio والبوست المثبت وروابط الموقع"},
    {"code": "G", "name": "Free Value Marketing Tools", "name_ar": "أدوات مجانية عملية (محلل البيزنس، مولد أفكار، حاسبة الربحية، كاتب وصف منتجات)"},
    {"code": "H", "name": "Authentic Audience Conversion", "name_ar": "دعوة المتفاعلين المهتمين بذكاء بدون سبام أو أتمتة مخالفة"},
]


def check_forbidden_growth_method(text: str) -> tuple[bool, str]:
    """Reem (EMP-029) & Assem (EMP-031) compliance guard against forbidden vanity/spam tactics."""
    for pat in FORBIDDEN_GROWTH_PATTERNS:
        if pat.search(text or ""):
            return True, f"BLOCKED_FORBIDDEN_GROWTH_METHOD: Matched prohibited tactic ({pat.pattern})."
    return False, "COMPLIANT_ORGANIC_METHOD"


def seed_audience_growth_baseline(conn: sqlite3.Connection) -> None:
    """Seed real verified Power2Tech baseline (46 followers on 2026-12-02) + initial ethical growth experiments."""
    now = now_cairo_iso()
    existing_snap = conn.execute("SELECT COUNT(*) FROM audience_snapshots").fetchone()[0]
    if existing_snap == 0:
        conn.execute(
            """
            INSERT INTO audience_snapshots (
                id, platform, page_id, snapshot_date, followers_count, net_new_followers, unfollows,
                organic_reach, non_follower_reach, engagement_rate_pct, video_completion_rate_pct,
                shares_count, profile_visits, website_visits, qualified_leads_attributed,
                paying_customers_attributed, page_restrictions, data_source, notes_ar, created_at
            ) VALUES (?, 'facebook', ?, '2026-12-02', 46, 0, 0, 0, 0, 0.0, 0.0, 0, 0, 0, 0, 0, 'none',
                      'verified_browser_audit_2026_12_02', ?, ?)
            """,
            (
                "SNAP-BASELINE-001",
                META_PAGE_ID,
                "نقطة الأساس الحقيقية لصفحة Power2Tech (Asset ID 146942974167044): 46 متابع حقيقي، صفر مخالفات، أول ريلز إطلاقي منشور لايف (reel/1494829032832089). في انتظار توكن Meta Insights API لجلب الوصول التلقائي.",
                now,
            ),
        )

    existing_exp = conn.execute("SELECT COUNT(*) FROM growth_experiments").fetchone()[0]
    if existing_exp == 0:
        seed_experiments = [
            (
                "EXP-ORG-001",
                "سلسلة «مشروعك أذكى في دقيقة» — هوك أول 3 ثواني لبراندات الملابس",
                "B",
                "مشروعك أذكى في دقيقة",
                "نشر 3 ريلز مصرية أسبوعياً بهوك يعالج مشكلة ضياع رسائل العملاء يرفع المتابعين الحقيقيين 40–80 صاحب مشروع في أسبوعين.",
                "EMP-031",
                ["EMP-009", "EMP-011", "EMP-008", "EMP-012"],
                "46 followers (2026-12-02 baseline)",
                "+100 to +300 genuine Egyptian SMB followers in Month 1",
            ),
            (
                "EXP-ORG-002",
                "بوابة الأدوات المجانية لأصحاب البيزنس (تحويل الزوار لمتابعين وعملاء)",
                "G",
                "حلول مجانية لأصحاب البيزنس",
                "تقديم 4 أدوات مجانية حقيقية على الموقع (محلل المشروع + مولد بوستات + حاسبة ربحية + كاتب وصف منتجات) يحول المهتمين لعملاء مؤهلين بتكلفة 0 جنيه.",
                "EMP-031",
                ["EMP-003", "EMP-008", "EMP-010"],
                "0 organic tool conversions",
                "15+ opted-in Egyptian SMB leads in Month 1",
            ),
            (
                "EXP-ORG-003",
                "تعاونات مجانية مع صناع محتوى التجارة الإلكترونية ومصممي الجرافيك في مصر",
                "E",
                "غلطة تسويقية بتخسرك عملاء",
                "محتوى تعليمي مشترك مع 5 صناع محتوى/مصممين مصريين يوسّع الوصول لغير المتابعين بدون إعلانات مدفوعة.",
                "EMP-031",
                ["EMP-019", "EMP-008", "EMP-009"],
                "0 collaborations",
                "3 published co-marketing posts/reels in Month 1",
            ),
        ]
        for row in seed_experiments:
            conn.execute(
                """
                INSERT INTO growth_experiments (
                    id, title_ar, strategy_code, content_series, hypothesis_ar, owner_employee_id,
                    collaborators_json, baseline_metric, target_metric, actual_result, status,
                    yassin_audit_status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_live_data', 'active', 'insufficient_data', ?, ?)
                """,
                (row[0], row[1], row[2], row[3], row[4], row[5], json.dumps(row[6]), row[7], row[8], now, now),
            )

    existing_q = conn.execute("SELECT COUNT(*) FROM growth_manual_queue").fetchone()[0]
    if existing_q == 0:
        manual_items = [
            (
                "GMQ-001",
                "pinned_post_cta",
                "facebook",
                "تثبيت بوست الإطلاق على صفحة Power2Tech مع رابط الأدوات المجانية",
                "افتح صفحة Power2Tech، انشر بوست الإطلاق وثبّته (Pin to top) مع رابط الموقع العام عشان كل زائر يجرب أداة التحليل المجاني.",
                "لو عندك محل ملابس أو مطعم أو براند في مصر ورسائل العملاء بتضيع منك بالليل.. جهزنالك أداة مجانية بتحلل صفحتك وتطلعلك خطة زيادة مبيعاتك في دقيقة 👇\nhttps://power-to-tech-ai-company.pages.dev/",
                "https://www.facebook.com/profile.php?id=100071362991372",
            ),
            (
                "GMQ-002",
                "community_value_post",
                "facebook_groups",
                "مشاركة قيمة تعليمية في جروبات أصحاب البراندات والمشاريع الصغيرة (يدوي بأمان)",
                "لأن جروبات فيسبوك بدون API رسمي للنشر الآلي، شارك النص التعليمي ده يدوياً في جروب أصحاب مشاريع واحد يومياً (بدون سبام أو روابط مباشرة في البوست إلا في أول تعليق).",
                "غلطة بتضيع نص مبيعات براندات الملابس في مصر: العميل بيسأل «بكام؟» الساعة 11 بالليل، الرد بييجي تاني يوم الظهر، بيكون اشترى من غيرك! الحل العملي في 3 خطوات: 1) كتالوج واضح بالأسعار والمقاسات 2) رد فوري منظم 3) متابعة محترمة بعد 24 ساعة. لو عايزين ملف خطة محتوى 30 يوم مجاني اكتبوا «خطة» في التعليقات.",
                "https://www.facebook.com/groups/",
            ),
            (
                "GMQ-003",
                "native_invite_review",
                "facebook",
                "مراجعة دعوة المتفاعلين الحقيقيين على ريلز الإطلاق لمتابعة الصفحة",
                "من إشعارات ريلز الإطلاق (reel/1494829032832089)، اضغط Invite يدوياً للمتفاعلين المهتمين فقط (لا نستخدم أي بوت دعوات جماعية).",
                "",
                "https://www.facebook.com/reel/1494829032832089",
            ),
        ]
        for item in manual_items:
            conn.execute(
                """
                INSERT INTO growth_manual_queue (
                    id, action_type, platform, title_ar, instructions_ar, draft_text_ar,
                    target_url, owner_employee_id, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 'EMP-031', 'pending_founder_action', ?, ?)
                """,
                (item[0], item[1], item[2], item[3], item[4], item[5], item[6], now, now),
            )


def get_audience_growth_dashboard(conn: sqlite3.Connection) -> dict[str, Any]:
    """Build complete Audience Growth Center payload for EMP-031 Assem."""
    snaps = [
        dict(r)
        for r in conn.execute("SELECT * FROM audience_snapshots ORDER BY created_at DESC LIMIT 30").fetchall()
    ]
    latest = snaps[0] if snaps else {
        "followers_count": 46,
        "net_new_followers": 0,
        "unfollows": 0,
        "organic_reach": 0,
        "non_follower_reach": 0,
        "engagement_rate_pct": 0.0,
        "video_completion_rate_pct": 0.0,
        "shares_count": 0,
        "profile_visits": 0,
        "website_visits": 0,
        "qualified_leads_attributed": 0,
        "paying_customers_attributed": 0,
        "page_restrictions": "none",
        "data_source": "verified_browser_audit_2026_12_02",
        "snapshot_date": "2026-12-02",
    }
    baseline = snaps[-1] if snaps else latest
    net_since_baseline = int(latest["followers_count"]) - int(baseline["followers_count"])

    experiments = []
    for r in conn.execute("SELECT * FROM growth_experiments ORDER BY created_at DESC").fetchall():
        d = dict(r)
        d["collaborators"] = json.loads(d.pop("collaborators_json"))
        experiments.append(d)

    manual_queue = [
        dict(r)
        for r in conn.execute("SELECT * FROM growth_manual_queue ORDER BY created_at DESC").fetchall()
    ]
    free_tools_count = conn.execute("SELECT COUNT(*) FROM free_tools_usage").fetchone()[0]
    free_tools_leads = conn.execute("SELECT COUNT(*) FROM free_tools_usage WHERE opted_in = 1").fetchone()[0]

    # Dynamic strategy generated directly from actual stored baseline (Acceptance TEST C!)
    followers_now = int(latest["followers_count"])
    recommended_focus_ar = (
        f"الصفحة حالياً عند {followers_now} متابع حقيقي (نمو صافي +{net_since_baseline} منذ نقطة الأساس {baseline['snapshot_date']}). "
        "المرحلة الحالية تركز على الوصول لغير المتابعين (Non-Follower Reach) عبر 3 ريلز مصرية أسبوعياً من سلسلة «مشروعك أذكى في دقيقة» و«غلطة تسويقية بتخسرك عملاء» + توجيه الزوار للأدوات المجانية، "
        "بهدف تجريبي واقعي +100 إلى +300 متابع حقيقي من أصحاب المشاريع في الشهر الأول بدون صرف جنيه إعلانات."
    )

    return {
        "owner": {"employee_id": "EMP-031", "name_ar": "عاصم", "name_en": "Assem", "role": "Organic Audience Growth Specialist", "manager_id": "EMP-003"},
        "page_id": META_PAGE_ID,
        "page_name": "Power2Tech",
        "baseline": baseline,
        "current": latest,
        "kpis": {
            "current_followers": followers_now,
            "baseline_followers": int(baseline["followers_count"]),
            "net_new_followers": net_since_baseline,
            "month_one_target_min": 100,
            "month_one_target_max": 300,
            "unfollows": int(latest["unfollows"]),
            "organic_reach": int(latest["organic_reach"]),
            "non_follower_reach": int(latest["non_follower_reach"]),
            "engagement_rate_pct": float(latest["engagement_rate_pct"]),
            "video_completion_rate_pct": float(latest["video_completion_rate_pct"]),
            "shares_count": int(latest["shares_count"]),
            "profile_visits": int(latest["profile_visits"]),
            "website_visits": int(latest["website_visits"]),
            "qualified_leads_attributed": int(latest["qualified_leads_attributed"]) + free_tools_leads,
            "paying_customers_attributed": int(latest["paying_customers_attributed"]),
            "free_tools_uses": free_tools_count,
        },
        "generated_strategy_ar": recommended_focus_ar,
        "strategies": GROWTH_STRATEGIES,
        "content_series": BRANDED_CONTENT_SERIES,
        "experiments": experiments,
        "manual_action_queue": manual_queue,
        "snapshots": snaps,
    }


def record_audience_snapshot(conn: sqlite3.Connection, payload: dict[str, Any]) -> dict[str, Any]:
    """Store a new dated Facebook/Instagram audience snapshot from Meta Insights API or verified audit."""
    now = now_cairo_iso()
    prev = conn.execute("SELECT followers_count FROM audience_snapshots ORDER BY created_at DESC LIMIT 1").fetchone()
    prev_count = int(prev["followers_count"]) if prev else 46
    new_count = int(payload.get("followers_count", prev_count))
    net_new = int(payload.get("net_new_followers", new_count - prev_count))
    snap_id = f"SNAP-{uuid.uuid4().hex[:8].upper()}"

    conn.execute(
        """
        INSERT INTO audience_snapshots (
            id, platform, page_id, snapshot_date, followers_count, net_new_followers, unfollows,
            organic_reach, non_follower_reach, engagement_rate_pct, video_completion_rate_pct,
            shares_count, profile_visits, website_visits, qualified_leads_attributed,
            paying_customers_attributed, page_restrictions, data_source, notes_ar, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            snap_id,
            payload.get("platform", "facebook"),
            payload.get("page_id", META_PAGE_ID),
            payload.get("snapshot_date", now[:10]),
            new_count,
            net_new,
            int(payload.get("unfollows", 0)),
            int(payload.get("organic_reach", 0)),
            int(payload.get("non_follower_reach", 0)),
            float(payload.get("engagement_rate_pct", 0.0)),
            float(payload.get("video_completion_rate_pct", 0.0)),
            int(payload.get("shares_count", 0)),
            int(payload.get("profile_visits", 0)),
            int(payload.get("website_visits", 0)),
            int(payload.get("qualified_leads_attributed", 0)),
            int(payload.get("paying_customers_attributed", 0)),
            payload.get("page_restrictions", "none"),
            payload.get("data_source", "meta_insights_api"),
            payload.get("notes_ar", ""),
            now,
        ),
    )
    log_event(conn, "audience.snapshot_recorded", "EMP-031", "B", {"snapshot_id": snap_id, "followers": new_count, "net_new": net_new})
    return dict(conn.execute("SELECT * FROM audience_snapshots WHERE id = ?", (snap_id,)).fetchone())


def create_growth_experiment(
    conn: sqlite3.Connection,
    title_ar: str,
    strategy_code: str,
    hypothesis_ar: str,
    content_series: str = "",
    collaborators: list[str] | None = None,
    target_metric: str = "+50 genuine followers",
) -> dict[str, Any]:
    blocked, reason = check_forbidden_growth_method(f"{title_ar} {hypothesis_ar}")
    if blocked:
        log_event(conn, "compliance.forbidden_growth_blocked", "EMP-029", "G", {"reason": reason, "title": title_ar})
        raise PermissionError(reason)

    now = now_cairo_iso()
    exp_id = f"EXP-{uuid.uuid4().hex[:8].upper()}"
    latest = conn.execute("SELECT followers_count FROM audience_snapshots ORDER BY created_at DESC LIMIT 1").fetchone()
    baseline = f"{latest['followers_count']} followers" if latest else "46 followers"
    conn.execute(
        """
        INSERT INTO growth_experiments (
            id, title_ar, strategy_code, content_series, hypothesis_ar, owner_employee_id,
            collaborators_json, baseline_metric, target_metric, actual_result, status,
            yassin_audit_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'EMP-031', ?, ?, ?, 'pending_live_data', 'active', 'insufficient_data', ?, ?)
        """,
        (exp_id, title_ar, strategy_code, content_series, hypothesis_ar, json.dumps(collaborators or ["EMP-008", "EMP-009", "EMP-011"]), baseline, target_metric, now, now),
    )
    log_event(conn, "audience.experiment_created", "EMP-031", "B", {"experiment_id": exp_id, "strategy": strategy_code})
    d = dict(conn.execute("SELECT * FROM growth_experiments WHERE id = ?", (exp_id,)).fetchone())
    d["collaborators"] = json.loads(d.pop("collaborators_json"))
    return d


# -------------------------------------------------------------------------
# STRATEGY G — FREE VALUE MARKETING TOOLS (Rate-Limited, Opt-In Lead Capture)
# -------------------------------------------------------------------------
def run_free_tool(conn: sqlite3.Connection, tool_name: str, payload: dict[str, Any], client_fp: str = "web") -> dict[str, Any]:
    """Execute free Egyptian SMB marketing tools with abuse rate limiting & optional opted-in lead capture."""
    now = now_cairo_iso()
    today_prefix = now[:10]
    usage_today = conn.execute(
        "SELECT COUNT(*) FROM free_tools_usage WHERE client_fingerprint = ? AND created_at LIKE ?",
        (client_fp, f"{today_prefix}%"),
    ).fetchone()[0]
    if usage_today >= 30:
        raise PermissionError("RATE_LIMIT_EXCEEDED: Free tool daily quota reached (30/day). Try again tomorrow.")

    business_name = str(payload.get("business_name") or "مشروعك").strip()
    industry = str(payload.get("industry") or "Clothing & Retail").strip()
    result: dict[str, Any] = {}

    if tool_name == "content_ideas":
        result = {
            "tool": "Egyptian Facebook Content Idea Generator",
            "business_name": business_name,
            "industry": industry,
            "ideas_ar": [
                {"day": "السبت", "series": "مشروعك أذكى في دقيقة", "hook_ar": f"أكتر سؤال بيجيلنا في {business_name} — وإزاي تختار الصح في 30 ثانية!"},
                {"day": "الأحد", "series": "شرح الخدمة والأسعار", "hook_ar": f"ليه عملاء {business_name} بيرجعوا يشتروا تاني؟ (السر في الخامة والشفافية في السعر)"},
                {"day": "الاثنين", "series": "قبل وبعد الأتمتة", "hook_ar": f"شوف إزاي بتطلب من {business_name} في دقيقتين بدل انتظار الرد بالساعات"},
                {"day": "الثلاثاء", "series": "غلطة تسويقية بتخسرك عملاء", "hook_ar": f"3 أخطاء الناس بتقع فيها لما تشتري في مجال {industry} — رقم 2 بيوفرلك فلوس كتير"},
                {"day": "الأربعاء", "series": "AI لمشروعك", "hook_ar": f"كواليس تجهيز أوردر حقيقي من {business_name} خطوة بخطوة"},
                {"day": "الخميس", "series": "حلول مجانية لأصحاب البيزنس", "hook_ar": f"لو عندك سؤال عن {industry} اكتبه في الكومنتات وهنرد عليك فوراً"},
                {"day": "الجمعة", "series": "عرض نهاية الأسبوع", "hook_ar": f"أفضل اختيار لعملاء {business_name} الأسبوع ده — اسأل في الرسايل على السعر الرسمي"},
            ],
        }
    elif tool_name == "profit_calculator":
        monthly_orders = max(1, int(payload.get("monthly_orders", 60)))
        avg_order_egp = max(1.0, float(payload.get("avg_order_value_egp", 450.0)))
        unit_cost_egp = max(0.0, float(payload.get("unit_cost_egp", 220.0)))
        ad_spend_egp = max(0.0, float(payload.get("monthly_ad_spend_egp", 3000.0)))
        fixed_egp = max(0.0, float(payload.get("fixed_overhead_egp", 4000.0)))
        gross_rev = monthly_orders * avg_order_egp
        cogs = monthly_orders * unit_cost_egp
        gross_profit = gross_rev - cogs
        net_profit = gross_profit - ad_spend_egp - fixed_egp
        margin_pct = round((gross_profit / gross_rev) * 100.0, 2)
        missed_reply_gain = round(monthly_orders * 0.25 * (avg_order_egp - unit_cost_egp), 2)
        result = {
            "tool": "Business Profitability Calculator",
            "monthly_revenue_egp": round(gross_rev, 2),
            "gross_profit_egp": round(gross_profit, 2),
            "gross_margin_pct": margin_pct,
            "net_profit_egp": round(net_profit, 2),
            "estimated_recoverable_profit_with_fast_replies_egp": missed_reply_gain,
            "recommendation_ar": (
                f"هامش ربحك الإجمالي {margin_pct}% وصافي الربح الحالي {net_profit:.0f} ج.م. "
                f"تحسين سرعة الردود والمحتوى المنتظم يقدر يسترجع تقريباً {missed_reply_gain:.0f} ج.م شهرياً من الطلبات اللي بتضيع."
            ),
        }
    elif tool_name == "product_description":
        product = str(payload.get("product_name") or "هودي قطن أوفر سايز").strip()
        price = payload.get("price_egp", 750)
        benefit = str(payload.get("key_benefit") or "خامة ممتازة وتوصيل سريع لكل المحافظات").strip()
        result = {
            "tool": "Egyptian Arabic Product Description Generator",
            "product_name": product,
            "facebook_caption_ar": (
                f"بتدور على {product} يجمع بين الجودة والسعر الصح؟ 👌\n"
                f"في {business_name} وفرنالك {product} بـ {benefit}.\n"
                f"💰 السعر الواضح: {price} جنيه فقط.\n"
                f"🚚 شحن سريع لحد باب البيت مع إمكانية المعاينة قبل الاستلام.\n"
                "📩 ابعتلنا «تفاصيل» في الرسايل أو كومنت وهنرد عليك فوراً!"
            ),
            "whatsapp_reply_ar": f"أهلاً بحضرتك في {business_name}! {product} متاح حالياً بسعر {price} ج.م ({benefit}). تحب تحجز مقاسك/طلبك ونوصلهولك؟",
        }
    else:
        raise ValueError(f"Unknown free tool: {tool_name}")

    lead_id = None
    opted_in = bool(payload.get("consent_opt_in")) and bool(payload.get("contact_value"))
    if opted_in:
        from .crm import create_lead
        lead, _ = create_lead(
            conn,
            {
                "business_name": business_name,
                "industry": industry,
                "city": payload.get("city", "Egypt"),
                "source_engine": f"Engine G — Free Tool ({tool_name})",
                "source_url": payload.get("page_or_website_url") or f"https://power-to-tech-ai-company.pages.dev/#tool-{tool_name}",
                "contact_channel": "whatsapp_or_email_opt_in",
                "contact_value": str(payload.get("contact_value")),
                "consent_status": "opted_in",
                "observable_issues": [f"Used free {tool_name} tool on Power To Tech website"],
                "assigned_hunter_id": "EMP-031",
            },
        )
        lead_id = lead["id"]

    conn.execute(
        """
        INSERT INTO free_tools_usage (id, tool_name, client_fingerprint, business_name, industry, opted_in, lead_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (f"FTU-{uuid.uuid4().hex[:8].upper()}", tool_name, client_fp, business_name, industry, 1 if opted_in else 0, lead_id, now),
    )
    result["lead_id"] = lead_id
    return result
