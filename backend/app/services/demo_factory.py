"""Personalized Demo Factory — EMP-015 Salma (Section 12)."""
from __future__ import annotations

import html
import json
import sqlite3
import uuid
from datetime import datetime, timedelta
from typing import Any

from pathlib import Path
from ..config import CAIRO_TZ, DEMOS_DIR, now_cairo_iso
from ..db import log_event
import os


def _active_demos_dir() -> Path:
    d = Path(os.environ.get("PTT_DEMOS_DIR", str(DEMOS_DIR)))
    d.mkdir(parents=True, exist_ok=True)
    return d


def _build_industry_template(business_name: str, industry: str, issues: list[str]) -> dict[str, Any]:
    ind = industry.lower()
    if any(k in ind for k in ("clothing", "fashion", "streetwear")):
        sample_post = (
            f"جاهزين لكوليكشن الموسم الجديد من {business_name}؟\n"
            "خامات قطن مصري تقيل وتقفيل يليق بستايلك — متاح دلوقتي بكل المقاسات.\n"
            "ابعتلنا كلمة «مقاس» في الرسايل وهنرشحلك المقاس المناسب ونأكدلك الأوردر في ثواني!"
        )
        sample_chat = [
            {"sender": "customer", "text": "مساء الخير، الهودي الأوفر سايز متاح مقاس L والتوصيل للإسكندرية بكام؟"},
            {
                "sender": "ai_assistant",
                "text": (
                    f"أهلاً بحضرتك في {business_name} (مساعد ذكي تجريبي من Power To Tech)!\n"
                    "مقاس L متاح حالياً بالألوان الموجودة في الكتالوج الرسمي، والتوصيل بيتم خلال 48–72 ساعة.\n"
                    "تحب نثبتلك الأوردر دلوقتي ولا تشوف جدول المقاسات الأول؟"
                ),
            },
        ]
        opportunities = [
            "تحويل استفسارات المقاسات والألوان في الكومنتات والـ DMs لأوردرات منظمة 24/7",
            "نشر ريلز أسبوعية قصيرة تبرز الخامة وطريقة التنسيق لزيادة المبيعات العضوية",
            "ربط الردود الذكية بكتالوج أسعار ومقاسات محدث لمنع ضياع العملاء وقت الضغط",
        ]
        sample_design = "/static/brand/sample_fashion_demo.png"
    elif any(k in ind for k in ("restaurant", "cafe", "food")):
        sample_post = (
            f"محتار تتغدى إيه النهارده؟ {business_name} مجهزلك أطباق طازة وسخنة لحد باب البيت!\n"
            "شوف المنيو الرقمي بالأسعار المحدثة واطلب مباشرة من غير انتظار على التليفون."
        )
        sample_chat = [
            {"sender": "customer", "text": "لو سمحت المنيو إيه وهل في توصيل لسموحة؟"},
            {
                "sender": "ai_assistant",
                "text": (
                    f"أهلاً بحضرتك في {business_name} (مساعد ذكي تجريبي من Power To Tech)!\n"
                    "تقدر تتصفح المنيو الرقمي المحدث هنا، والتوصيل متاح لمناطق التغطية المعتمدة.\n"
                    "ابعتلنا اختياراتك وهنأكد معاك الأوردر ووقت التوصيل فوراً."
                ),
            },
        ]
        opportunities = [
            "إنشاء منيو رقمي سريع الاستجابة بالأسعار المحدثة بدلاً من صور المنيو غير الواضحة",
            "أتمتة الرد على أسئلة العنوان ومواعيد العمل ومناطق التوصيل عبر واتساب وماسنجر",
            "جدولة عروض نهاية الأسبوع والوجبات العائلية بانتظام على فيسبوك وإنستجرام",
        ]
        sample_design = "/static/brand/sample_restaurant_demo.png"
    elif any(k in ind for k in ("agency", "marketing")):
        sample_post = (
            f"شراكة White-Label ذكية مع {business_name}:\n"
            "وسّع باقات عملائك بإضافة أتمتة الردود والمبيعات بالذكاء الاصطناعي وتوليد محتوى وريلز بهوية وكالتك الكاملة وهامش ربح واضح."
        )
        sample_chat = [
            {"sender": "customer", "text": "هل نقدر نقدم أتمتة واتساب ومحتوى AI لعملائنا باسم وكالتنا؟"},
            {
                "sender": "ai_assistant",
                "text": (
                    "أهلاً بكم! أيوة، برنامج White-Label من Power To Tech بيوفر تنفيذ خلفي كامل، "
                    "مساحة عمل معزولة لكل عميل، والتزام NDA كامل تحت اسم وكالتكم."
                ),
            },
        ]
        opportunities = [
            "تقديم خدمة أتمتة المبيعات والمحتوى بالذكاء الاصطناعي لعملاء الوكالة بدون توظيف فريق تقني إضافي",
            "الحصول على أسعار جملة (Wholesale) بهامش ربح تنافسي للوكالة",
            "تقليل وقت تسليم تصاميم السوشيال ميديا والريلز الأسبوعية",
        ]
        sample_design = "/static/brand/sample_agency_whitelabel.png"
    else:
        sample_post = (
            f"في {business_name}، وقتك يهمنا وجودة الخدمة أولويتنا.\n"
            "دلوقتي تقدر تعرف كل تفاصيل عروضنا وأسعارنا وتحجز أو تطلب في أقل من دقيقة!"
        )
        sample_chat = [
            {"sender": "customer", "text": "مساء الخير، إيه تفاصيل العروض المتاحة وإزاي أطلب؟"},
            {
                "sender": "ai_assistant",
                "text": (
                    f"أهلاً بحضرتك في {business_name} (نموذج تجريبي من Power To Tech)!\n"
                    "نقدر نساعدك بالأسعار الرسمية وتفاصيل التوصيل، ولو حابب تتواصل مع فريقنا بنحولك فوراً."
                ),
            },
        ]
        opportunities = [
            "تنظيم خطة نشر منتظمة باللهجة المصرية القريبة من العميل",
            "الرد الفوري على استفسارات الأسعار والطلبات على مدار اليوم",
            "توحيد الكتالوج الرقمي وتسهيل تحويل المتابعين إلى عملاء فعليين",
        ]
        sample_design = "/static/brand/facebook_cover.png"

    return {
        "summary_ar": (
            f"مراجعة مبدئية مجانية لنشاط {business_name} ({industry}) بناءً على المعلومات العامة المتاحة فقط، "
            "مُعدة بواسطة فريق Power To Tech لتوضيح كيف يمكن تطوير المحتوى وأتمتة الردود والمبيعات بأقل تكلفة تشغيلية."
        ),
        "observable_problems": issues or ["فرصة لتحسين انتظام المحتوى وأتمتة الرد على استفسارات العملاء"],
        "opportunities": opportunities,
        "sample_post_ar": sample_post,
        "sample_design_path": sample_design,
        "sample_ai_chat": sample_chat,
    }


def _render_demo_html(demo: dict[str, Any], package: dict[str, Any]) -> str:
    esc = html.escape
    problems_li = "".join(f"<li>{esc(p)}</li>" for p in demo["observable_problems"])
    opps_li = "".join(f"<li>{esc(o)}</li>" for o in demo["opportunities"])
    chat_html = "".join(
        f'<div class="msg {esc(m["sender"])}"><strong>{"العميل" if m["sender"] == "customer" else "المساعد الذكي (نموذج تجريبي)"}:</strong><p>{esc(m["text"]).replace(chr(10), "<br/>")}</p></div>'
        for m in demo["sample_ai_chat"]
    )
    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>عرض تجريبي خاص — {esc(demo['business_name'])} | Power To Tech</title>
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Tahoma, Arial, sans-serif; background: #090D1A; color: #F8FAFC; margin: 0; padding: 24px; line-height: 1.7; }}
    .wrap {{ max-width: 860px; margin: 0 auto; }}
    .badge {{ display: inline-block; background: rgba(37,99,235,0.2); border: 1px solid #2563EB; color: #93C5FD; padding: 6px 14px; border-radius: 999px; font-size: 13px; }}
    .disclaimer {{ background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.45); color: #FDE68A; padding: 12px 16px; border-radius: 12px; margin: 16px 0; font-size: 13px; }}
    .card {{ background: #111827; border: 1px solid #1F2937; border-radius: 16px; padding: 22px; margin-bottom: 18px; }}
    h1 {{ font-size: 28px; margin: 12px 0 6px; }}
    h2 {{ font-size: 19px; color: #38BDF8; margin-top: 0; }}
    .price {{ font-size: 28px; font-weight: 800; color: #10B981; }}
    .msg {{ padding: 12px 14px; border-radius: 12px; margin-bottom: 10px; }}
    .msg.customer {{ background: #1E293B; border-right: 3px solid #60A5FA; }}
    .msg.ai_assistant {{ background: #064E3B; border-right: 3px solid #10B981; }}
    .cta {{ display: inline-block; background: linear-gradient(135deg, #2563EB, #10B981); color: #fff; text-decoration: none; padding: 14px 26px; border-radius: 12px; font-weight: 700; margin-top: 10px; }}
    .meta {{ color: #94A3B8; font-size: 13px; }}
  </style>
</head>
<body>
  <div class="wrap">
    <span class="badge">Power To Tech — عرض مخصص خاص (صالح حتى {esc(demo['expires_at'][:10])})</span>
    <h1>تحليل مبدئي ونموذج خدمة لـ {esc(demo['business_name'])}</h1>
    <p class="meta">القطاع: {esc(demo['industry'])} | كود النموذج: {esc(demo['id'])}</p>

    <div class="disclaimer">
      <strong>إفصاح مهم:</strong> هذا نموذج توضيحي خاص مُعد بواسطة فريق Power To Tech لأغراض العرض المبدئي فقط، ولا يُعد نشراً رسمياً باسم {esc(demo['business_name'])} ولا يستخدم أي بيانات داخلية خاصة.
    </div>

    <div class="card">
      <h2>1. ملخص المراجعة المبدئية</h2>
      <p>{esc(demo['summary_ar'])}</p>
      <h3>نقاط ملاحظة عامة:</h3>
      <ul>{problems_li}</ul>
      <h3>فرص التطوير المقترحة:</h3>
      <ul>{opps_li}</ul>
    </div>

    <div class="card">
      <h2>2. نموذج بوست تسويقي باللهجة المصرية</h2>
      <p style="white-space: pre-line; background:#0F172A; padding:14px; border-radius:10px;">{esc(demo['sample_post_ar'])}</p>
    </div>

    <div class="card">
      <h2>3. نموذج محادثة مساعد مبيعات ذكي (AI Chat Demo)</h2>
      {chat_html}
    </div>

    <div class="card">
      <h2>4. الباقة المناسبة والعرض التجاري الواضح</h2>
      <p><strong>{esc(package['name_en'])} — {esc(package['name_ar'])}</strong></p>
      <div class="price">{package['monthly_price_egp']:.0f} جنيه / شهرياً</div>
      <p class="meta">رسوم التأسيس (مرة واحدة): {package['setup_fee_egp']:.0f} جنيه | عدد التعديلات: {package['revision_limit']} | مدة التجهيز: {package['delivery_sla_days']} أيام عمل</p>
      <p class="meta">ميزانية الإعلانات الممولة ورسوم رسائل Meta الرسمية منفصلة عن قيمة الباقة وتُدفع مباشرة للمنصات.</p>
      <a class="cta" href="https://www.facebook.com/profile.php?id=100071362991372" target="_blank">تواصل مع Power To Tech لتفعيل الخدمة</a>
    </div>

    <p class="meta">Power To Tech — ركز في شغلك وسيب التسويق والمبيعات علينا | Your Intelligent Business Partner</p>
  </div>
</body>
</html>
"""


def generate_personalized_demo(
    conn: sqlite3.Connection,
    lead_id: str,
    expires_in_days: int = 14,
) -> dict[str, Any]:
    lead = conn.execute("SELECT * FROM leads WHERE id = ?", (lead_id,)).fetchone()
    if not lead:
        raise KeyError(f"Lead not found: {lead_id}")

    pkg_id = lead["recommended_package_id"] or "pkg_power_growth"
    pkg = conn.execute("SELECT * FROM service_packages WHERE id = ?", (pkg_id,)).fetchone()
    if not pkg:
        pkg = conn.execute("SELECT * FROM service_packages LIMIT 1").fetchone()
    pkg_dict = dict(pkg)

    issues = json.loads(lead["observable_issues_json"])
    tpl = _build_industry_template(lead["business_name"], lead["industry"], issues)
    demo_id = f"DEMO-{uuid.uuid4().hex[:8].upper()}"
    created_at = now_cairo_iso()
    expires_at = (datetime.now(CAIRO_TZ) + timedelta(days=expires_in_days)).isoformat(timespec="seconds")
    html_file = _active_demos_dir() / f"{demo_id.lower()}.html"

    demo_obj = {
        "id": demo_id,
        "lead_id": lead_id,
        "business_name": lead["business_name"],
        "industry": lead["industry"],
        "summary_ar": tpl["summary_ar"],
        "observable_problems": tpl["observable_problems"],
        "opportunities": tpl["opportunities"],
        "sample_post_ar": tpl["sample_post_ar"],
        "sample_design_path": tpl["sample_design_path"],
        "sample_ai_chat": tpl["sample_ai_chat"],
        "recommended_package_id": pkg_dict["id"],
        "offer_price_egp": float(pkg_dict["monthly_price_egp"]),
        "setup_fee_egp": float(pkg_dict["setup_fee_egp"]),
        "html_path": f"/demos/{html_file.name}",
        "expires_at": expires_at,
        "status": "ready",
        "created_at": created_at,
    }
    html_file.write_text(_render_demo_html(demo_obj, pkg_dict), encoding="utf-8")

    conn.execute(
        """
        INSERT INTO demos (
            id, lead_id, business_name, industry, summary_ar, observable_problems_json,
            opportunities_json, sample_post_ar, sample_design_path, sample_ai_chat_json,
            recommended_package_id, offer_price_egp, setup_fee_egp, html_path,
            expires_at, status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?)
        """,
        (
            demo_id, lead_id, lead["business_name"], lead["industry"], tpl["summary_ar"],
            json.dumps(tpl["observable_problems"], ensure_ascii=False),
            json.dumps(tpl["opportunities"], ensure_ascii=False),
            tpl["sample_post_ar"], tpl["sample_design_path"],
            json.dumps(tpl["sample_ai_chat"], ensure_ascii=False),
            pkg_dict["id"], float(pkg_dict["monthly_price_egp"]), float(pkg_dict["setup_fee_egp"]),
            f"/demos/{html_file.name}", expires_at, created_at,
        ),
    )
    if lead["stage"] in ("Discovered", "Qualified"):
        conn.execute("UPDATE leads SET stage = 'Demo Prepared', updated_at = ? WHERE id = ?", (created_at, lead_id))

    log_event(
        conn,
        "demo.generated",
        "EMP-015",
        "D",
        {"demo_id": demo_id, "lead_id": lead_id, "html_path": f"/demos/{html_file.name}", "expires_at": expires_at},
    )
    return demo_obj


def list_demos(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM demos ORDER BY created_at DESC").fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["observable_problems"] = json.loads(d.pop("observable_problems_json"))
        d["opportunities"] = json.loads(d.pop("opportunities_json"))
        d["sample_ai_chat"] = json.loads(d.pop("sample_ai_chat_json"))
        out.append(d)
    return out
