"""Export verified Power To Tech 5.0 database & static web assets into cloudflare_edge/ + root functions/ for 24/7 Cloudflare Pages + D1 deployment."""
from __future__ import annotations

import json
import shutil
import sqlite3
import sys
from pathlib import Path

BASE = Path("/Users/mac/Desktop/flamingo_beta2_mobile_fresh/power_to_tech")
EDGE = BASE / "cloudflare_edge"
FUNCS = BASE / "functions"
DB = BASE / "backend/data/power_to_tech.db"

sys.path.insert(0, str(BASE / "backend"))
from app.agents.registry import LIGHTWEIGHT_WORKERS
from app.agents.scheduler import DAILY_CAIRO_SCHEDULE
from app.config import COMPANY_PROFILE
from app.db import init_db
from app.main import PUBLIC_LANDING_HTML
from app.services.audience_growth import get_audience_growth_dashboard
from app.services.seed_real_data import seed_all_company_data
from app.services.standup import build_standup_meeting

# Ensure local SQLite DB has latest v5.0 schema & 31 employees before exporting
init_db(str(DB))
with sqlite3.connect(str(DB)) as _c:
    _c.row_factory = sqlite3.Row
    seed_all_company_data(_c)
    _c.commit()

# Preserve static/reels audio before clean rebuild
_saved_reels = BASE / "video_studio/audio/master_female_studio.m4a"
if (EDGE / "static/reels/master_female_studio.m4a").exists() and not _saved_reels.exists():
    shutil.copy2(EDGE / "static/reels/master_female_studio.m4a", _saved_reels)

if EDGE.exists():
    shutil.rmtree(EDGE)
(EDGE / "static/brand").mkdir(parents=True, exist_ok=True)
(EDGE / "static/standup").mkdir(parents=True, exist_ok=True)
(EDGE / "static/broll").mkdir(parents=True, exist_ok=True)
(EDGE / "static/reels").mkdir(parents=True, exist_ok=True)
(FUNCS / "api").mkdir(parents=True, exist_ok=True)
(FUNCS / "demos/live").mkdir(parents=True, exist_ok=True)

# 1. Copy compiled Flutter Web Control Center (/app/), Demos (/demos/), Brand Kit, B-roll, Reels Audio, Standup Audio
shutil.copytree(BASE / "web_dashboard", EDGE / "app")
shutil.copytree(BASE / "demos", EDGE / "demos")
for img in (BASE / "brand").glob("*"):
    if img.is_file() and img.stat().st_size < 10 * 1024 * 1024:
        shutil.copy2(img, EDGE / "static/brand" / img.name)
for broll in (BASE / "video_studio/broll").glob("*.jpg"):
    shutil.copy2(broll, EDGE / "static/broll" / broll.name)
if _saved_reels.exists():
    shutil.copy2(_saved_reels, EDGE / "static/reels/master_female_studio.m4a")
for aud in (BASE / "standup_audio/m4a").glob("*.m4a"):
    shutil.copy2(aud, EDGE / "static/standup" / aud.name)

# 2. Build Enhanced Public Landing HTML with Free Value Marketing Tools Hub (Section 07 Strategy G — ZERO admin/customer data!)
FREE_TOOLS_SECTION = """
    <section class="card" style="margin-top:20px;border-color:#10B981;">
      <h2>مركز الأدوات المجانية لأصحاب المشاريع في مصر (Power To Tech 5.0)</h2>
      <p style="color:#94A3B8">أدوات عملية مجانية 100% مقدمة من فريق عاصم للنمو العضوي — جربها فوراً لمشروعك:</p>
      <div class="grid">
        <div class="card">
          <h3>١) مولّد أفكار بوستات فيسبوك (7 أيام)</h3>
          <input id="tIdeaBiz" placeholder="اسم مشروعك" />
          <input id="tIdeaInd" placeholder="المجال (ملابس، مطعم، تجميل...)" />
          <button class="btn" type="button" onclick="runIdeas()">ولّد 7 أفكار مصرية</button>
          <div id="tIdeaOut" style="margin-top:10px;font-size:13px;color:#A7F3D0"></div>
        </div>
        <div class="card">
          <h3>٢) حاسبة ربحية المشروع والفرص الضائعة</h3>
          <input id="tOrders" type="number" value="80" placeholder="عدد الأوردرات شهرياً" />
          <input id="tAov" type="number" value="450" placeholder="متوسط الأوردر (ج.م)" />
          <input id="tCost" type="number" value="220" placeholder="تكلفة القطعة (ج.م)" />
          <button class="btn" type="button" onclick="runProfit()">احسب الربحية</button>
          <div id="tProfitOut" style="margin-top:10px;font-size:13px;color:#7DD3FC"></div>
        </div>
        <div class="card">
          <h3>٣) كاتب وصف منتج باللهجة المصرية</h3>
          <input id="tProdBiz" placeholder="اسم البراند" />
          <input id="tProdName" placeholder="اسم المنتج (مثال: هودي أوفر سايز)" />
          <input id="tProdPrice" type="number" value="750" placeholder="السعر بالجنيه" />
          <button class="btn" type="button" onclick="runDesc()">اكتب كابشن بيعي</button>
          <div id="tDescOut" style="margin-top:10px;font-size:13px;color:#FDE68A;white-space:pre-line"></div>
        </div>
        <div class="card">
          <h3>٤) أمثلة نصوص إعلانات مجانية (3 صيغ مصرية)</h3>
          <input id="tAdBiz" placeholder="اسم مشروعك" />
          <input id="tAdInd" placeholder="المجال (ملابس، مطاعم، تجميل...)" />
          <input id="tAdOffer" placeholder="العرض أو الميزة (مثال: توصيل خلال 24 ساعة)" />
          <button class="btn" type="button" onclick="runAds()">ولّد 3 نصوص إعلانات</button>
          <div id="tAdOut" style="margin-top:10px;font-size:13px;color:#C4B5FD;white-space:pre-line"></div>
        </div>
        <div class="card">
          <h3>٥) ديمو شات AI خدمة عملاء تفاعلي</h3>
          <select id="tSupSec">
            <option value="clothing">متجر ملابس (أسعار ومقاسات)</option>
            <option value="restaurant">مطعم / كافيه (منيو وتوصيل)</option>
            <option value="pharmacy">صيدلية (بقفل الأمان الطبي)</option>
          </select>
          <input id="tSupMsg" value="بكام الهودي وهل فيه توصيل؟" placeholder="جرّب اسأل المساعد الذكي..." />
          <button class="btn" type="button" onclick="runSupport()">جرّب المساعد الذكي الآن</button>
          <div id="tSupOut" style="margin-top:10px;font-size:13px;color:#6EE7B7"></div>
        </div>
        <div class="card">
          <h3>٦) خطة محتوى 30 يوم مجانية (Excel / CSV)</h3>
          <p style="font-size:13px;color:#CBD5E1">حمّل جدول المحتوى المصري الكامل (30 بوست وريلز لأصحاب المشاريع في مصر) جاهز للتعديل والجدولة مجاناً:</p>
          <a class="btn" href="/api/tools/calendar_csv" download="power_to_tech_30day_calendar.csv" style="text-decoration:none;display:inline-block;">⬇️ تحميل خطة الـ 30 يوم (CSV)</a>
        </div>
      </div>
    </section>
    <script>
      async function runIdeas(){
        const r = await fetch('/api/tools/content_ideas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({business_name:document.getElementById('tIdeaBiz').value||'مشروعك',industry:document.getElementById('tIdeaInd').value||'تجارة'})});
        const d = await r.json();
        document.getElementById('tIdeaOut').innerHTML = (d.ideas_ar||[]).map(x=>'• <b>'+x.day+'</b> ('+x.series+'): '+x.hook_ar).join('<br>');
      }
      async function runProfit(){
        const r = await fetch('/api/tools/profit_calculator',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({monthly_orders:+document.getElementById('tOrders').value,avg_order_value_egp:+document.getElementById('tAov').value,unit_cost_egp:+document.getElementById('tCost').value})});
        const d = await r.json();
        document.getElementById('tProfitOut').innerText = d.recommendation_ar || '';
      }
      async function runDesc(){
        const r = await fetch('/api/tools/product_description',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({business_name:document.getElementById('tProdBiz').value||'براندك',product_name:document.getElementById('tProdName').value||'منتجك',price_egp:+document.getElementById('tProdPrice').value})});
        const d = await r.json();
        document.getElementById('tDescOut').innerText = d.facebook_caption_ar || '';
      }
      async function runAds(){
        const r = await fetch('/api/tools/ad_copy_examples',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({business_name:document.getElementById('tAdBiz').value||'مشروعك',industry:document.getElementById('tAdInd').value||'تجارة',offer:document.getElementById('tAdOffer').value||'توصيل سريع ومعاينة'})});
        const d = await r.json();
        document.getElementById('tAdOut').innerText = (d.examples_ar||[]).map(x=>'['+x.framework+']\n'+x.copy_ar).join('\n\n');
      }
      async function runSupport(){
        const r = await fetch('/api/tools/support_demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sector:document.getElementById('tSupSec').value,message_ar:document.getElementById('tSupMsg').value})});
        const d = await r.json();
        document.getElementById('tSupOut').innerText = d.reply_ar || '';
      }
    </script>
"""

landing_html = PUBLIC_LANDING_HTML.replace(
    "</section>\n\n    <h2>باقات",
    '<div style="margin-top:18px;display:flex;gap:12px;flex-wrap:wrap">'
    '<a href="/app/" class="btn" style="text-decoration:none;display:inline-block;">فتح مركز قيادة المؤسس 5.0 (31 موظف ذكي) ←</a>'
    '<a href="https://www.facebook.com/profile.php?id=100071362991372" target="_blank" class="btn" style="text-decoration:none;display:inline-block;background:#1E293B;border:1px solid #38BDF8;">صفحة Power2Tech على فيسبوك</a>'
    '</div></section>\n\n    <h2>باقات',
).replace("  </div>\n  <script>", FREE_TOOLS_SECTION + "  </div>\n  <script>")

(EDGE / "index.html").write_text(landing_html, encoding="utf-8")
(EDGE / "landing.html").write_text(landing_html, encoding="utf-8")

# 3. Copy Cloudflare Pages Functions templates ONLY if missing (never overwrite live functions/ edits!)
for src_name, dst_rel in [
    ("health.js", "health.js"),
    ("api_catchall.js", "api/[[path]].js"),
    ("demo_live.js", "demos/live/[id].js"),
]:
    dst = FUNCS / dst_rel
    src = BASE / "cloudflare_edge_templates" / src_name
    if src.exists() and not dst.exists():
        shutil.copy2(src, dst)

# 4. Export verified DB seed snapshot into SERVER-SIDE functions/_data.js (NEVER placed in public cloudflare_edge/!)
conn = sqlite3.connect(str(DB))
conn.row_factory = sqlite3.Row


def fetch_all(q: str) -> list[dict]:
    return [dict(r) for r in conn.execute(q).fetchall()]


employees = []
for r in fetch_all("SELECT * FROM employees ORDER BY id ASC"):
    r["responsibilities"] = json.loads(r.pop("responsibilities_json"))
    r["permissions"] = json.loads(r.pop("permissions_json"))
    r["daily_objectives"] = json.loads(r.pop("daily_objectives_json"))
    employees.append(r)

leads = []
for r in fetch_all("SELECT * FROM leads ORDER BY qualification_score DESC"):
    r["observable_issues"] = json.loads(r.pop("observable_issues_json"))
    r["source_verified"] = bool(r["source_verified"])
    r["contact_eligible"] = bool(r["contact_eligible"])
    r["suppressed"] = bool(r["suppressed"])
    leads.append(r)

demos = []
for r in fetch_all("SELECT * FROM demos ORDER BY created_at DESC"):
    r["observable_problems"] = json.loads(r.pop("observable_problems_json"))
    r["opportunities"] = json.loads(r.pop("opportunities_json"))
    r["sample_ai_chat"] = json.loads(r.pop("sample_ai_chat_json"))
    demos.append(r)

packages = []
for r in fetch_all("SELECT * FROM service_packages ORDER BY category ASC, monthly_price_egp ASC"):
    r["included_items"] = json.loads(r.pop("included_items_json"))
    r["excluded_items"] = json.loads(r.pop("excluded_items_json"))
    p = float(r["monthly_price_egp"])
    c = float(r["direct_delivery_cost_egp"])
    r["contribution_margin_pct"] = round(((p - c) / p) * 100.0, 2) if p > 0 else 0.0
    packages.append(r)

competitions = []
for r in fetch_all("SELECT * FROM competitions ORDER BY id ASC"):
    r["side_a_ids"] = json.loads(r.pop("side_a_ids_json"))
    r["side_b_ids"] = json.loads(r.pop("side_b_ids_json"))
    r["side_a_metrics"] = json.loads(r.pop("side_a_metrics_json"))
    r["side_b_metrics"] = json.loads(r.pop("side_b_metrics_json"))
    competitions.append(r)

workspaces = []
for r in fetch_all("SELECT * FROM customer_workspaces ORDER BY created_at DESC"):
    for k in ("brand_memory", "catalog", "faqs", "delivery_zones", "content_calendar", "orders", "conversations"):
        r[k] = json.loads(r.pop(f"{k}_json"))
    r["pharmacy_safety_lock"] = bool(r["pharmacy_safety_lock"])
    r["is_demo_workspace"] = bool(r["is_demo_workspace"])
    workspaces.append(r)

outreach = fetch_all(
    "SELECT o.*, l.business_name, l.city, l.industry, l.consent_status, l.suppressed "
    "FROM outreach_queue o JOIN leads l ON l.id = o.lead_id ORDER BY o.created_at DESC"
)
competitors = fetch_all("SELECT * FROM competitors ORDER BY name ASC")
partners = fetch_all("SELECT * FROM partners ORDER BY id ASC")
content_items = fetch_all("SELECT * FROM content_items ORDER BY day_number ASC")
providers = fetch_all("SELECT * FROM ai_providers ORDER BY priority ASC")
for pr in providers:
    pr["api_key_masked"] = "CLOUDFLARE_SECRET_ENV" if pr["provider_id"].startswith("gemini") else ""
fb_row = conn.execute("SELECT value_json FROM memories WHERE memory_key='facebook_page_audit'").fetchone()
fb_audit = json.loads(fb_row["value_json"]) if fb_row else {}
fb_audit["relaunch_status"] = "DEPLOYED_LIVE"
fb_audit["launch_reel_url"] = "https://www.facebook.com/reel/1494829032832089"
standup_data = build_standup_meeting(conn)
audience_growth_data = get_audience_growth_dashboard(conn)
conn.close()

seed_bundle = {
    "company": COMPANY_PROFILE,
    "workers": LIGHTWEIGHT_WORKERS,
    "employees": employees,
    "leads": leads,
    "demos": demos,
    "outreach": outreach,
    "competitors": competitors,
    "packages": packages,
    "competitions": competitions,
    "partners": partners,
    "workspaces": workspaces,
    "content_items": content_items,
    "providers": providers,
    "schedule": DAILY_CAIRO_SCHEDULE,
    "facebook_audit": fb_audit,
    "standup": standup_data,
    "audience_growth": audience_growth_data,
}

(FUNCS / "_data.js").write_text(
    "export const SEED_DATA = " + json.dumps(seed_bundle, ensure_ascii=False) + ";\n",
    encoding="utf-8",
)
print(
    f"Exported Power To Tech 5.0 successfully: {len(employees)} employees, {len(leads)} leads, "
    f"{len(demos)} demos, {len(competitors)} competitors, {len(DAILY_CAIRO_SCHEDULE)} Cairo slots, "
    f"baseline={audience_growth_data['kpis']['current_followers']} followers."
)
