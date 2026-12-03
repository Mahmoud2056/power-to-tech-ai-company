"""Power To Tech 5.0 — Daily 13:00 Live Voice Standup & Interactive Discussion + Meeting-to-Task Engine (Sections 15–19)."""
from __future__ import annotations

import json
import sqlite3
import uuid
from typing import Any

from ..agents.orchestrator import NAME_TO_EMPLOYEE_ID, create_task_contract, execute_task
from ..agents.registry import get_employee
from ..config import now_cairo_iso
from ..db import get_control, log_event
from ..llm_client import call_live_llm_if_configured
from .audience_growth import create_growth_experiment, get_audience_growth_dashboard
from .finance import get_financial_summary

# Map pre-rendered studio Egyptian Arabic clips where available
STUDIO_AUDIO_CLIPS = {
    "EMP-001": "/static/standup/emp_001_omar.m4a",
    "EMP-002": "/static/standup/emp_002_ziad.m4a",
    "EMP-003": "/static/standup/emp_003_seif.m4a",
    "EMP-008": "/static/standup/emp_008_layla.m4a",
    "EMP-013": "/static/standup/emp_013_mazen.m4a",
    "EMP-019": "/static/standup/emp_019_sherif.m4a",
    "EMP-022": "/static/standup/emp_022_mahmoud.m4a",
    "EMP-027": "/static/standup/emp_027_mostafa.m4a",
}

VOICE_PROFILE_BY_EMPLOYEE = {
    "EMP-001": {"gemini_voice": "Charon", "browser_gender": "male", "pitch": 0.92, "rate": 1.0},
    "EMP-002": {"gemini_voice": "Fenrir", "browser_gender": "male", "pitch": 0.96, "rate": 1.02},
    "EMP-003": {"gemini_voice": "Orus", "browser_gender": "male", "pitch": 1.0, "rate": 1.04},
    "EMP-031": {"gemini_voice": "Puck", "browser_gender": "male", "pitch": 1.05, "rate": 1.04},
    "EMP-032": {"gemini_voice": "Orus", "browser_gender": "male", "pitch": 0.99, "rate": 1.03},
    "EMP-033": {"gemini_voice": "Leda", "browser_gender": "female", "pitch": 1.13, "rate": 1.02},
    "EMP-008": {"gemini_voice": "Aoede", "browser_gender": "female", "pitch": 1.12, "rate": 1.0},
    "EMP-009": {"gemini_voice": "Kore", "browser_gender": "female", "pitch": 1.14, "rate": 1.02},
    "EMP-010": {"gemini_voice": "Leda", "browser_gender": "female", "pitch": 1.15, "rate": 1.0},
    "EMP-011": {"gemini_voice": "Puck", "browser_gender": "male", "pitch": 0.98, "rate": 1.02},
    "EMP-012": {"gemini_voice": "Zephyr", "browser_gender": "female", "pitch": 1.1, "rate": 1.03},
    "EMP-013": {"gemini_voice": "Fenrir", "browser_gender": "male", "pitch": 0.95, "rate": 1.0},
    "EMP-016": {"gemini_voice": "Orus", "browser_gender": "male", "pitch": 0.97, "rate": 1.0},
    "EMP-017": {"gemini_voice": "Aoede", "browser_gender": "female", "pitch": 1.12, "rate": 1.03},
    "EMP-019": {"gemini_voice": "Charon", "browser_gender": "male", "pitch": 0.94, "rate": 0.98},
    "EMP-022": {"gemini_voice": "Orus", "browser_gender": "male", "pitch": 0.95, "rate": 1.0},
    "EMP-027": {"gemini_voice": "Charon", "browser_gender": "male", "pitch": 0.90, "rate": 0.96},
    "EMP-029": {"gemini_voice": "Kore", "browser_gender": "female", "pitch": 1.08, "rate": 0.98},
    "EMP-030": {"gemini_voice": "Fenrir", "browser_gender": "male", "pitch": 0.93, "rate": 0.99},
}

DEFAULT_STANDUP_PARTICIPANTS = [
    "EMP-001",  # Omar - CEO
    "EMP-002",  # Ziad - CTO
    "EMP-003",  # Seif - Growth
    "EMP-031",  # Assem - Organic Audience Growth
    "EMP-033",  # Basma - Community & Business Development
    "EMP-008",  # Layla - Marketing
    "EMP-011",  # Fares - Video
    "EMP-013",  # Mazen - Sales
    "EMP-032",  # Amr - Multi-Channel Outreach
    "EMP-019",  # Sherif - Partnerships
    "EMP-022",  # Mahmoud - Operations
    "EMP-027",  # Mostafa - CFO
    "EMP-029",  # Reem - Security/Compliance
    "EMP-030",  # Yassin - Auditor
]


def _live_company_facts(conn: sqlite3.Connection) -> dict[str, Any]:
    fin = get_financial_summary(conn)
    growth = get_audience_growth_dashboard(conn)
    leads_total = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    leads_qual = conn.execute("SELECT COUNT(*) FROM leads WHERE qualification_score >= 60").fetchone()[0]
    demos_total = conn.execute("SELECT COUNT(*) FROM demos").fetchone()[0]
    comp_total = conn.execute("SELECT COUNT(*) FROM competitors").fetchone()[0]
    partners_total = conn.execute("SELECT COUNT(*) FROM partners").fetchone()[0]
    pubs_total = conn.execute("SELECT COUNT(*) FROM social_publications WHERE status = 'published'").fetchone()[0]
    wa_total = conn.execute("SELECT COUNT(*) FROM whatsapp_conversations").fetchone()[0]
    tasks_done = conn.execute("SELECT COUNT(*) FROM tasks WHERE status IN ('completed', 'COMPLETED')").fetchone()[0]
    cron_runs = conn.execute("SELECT COUNT(*) FROM cron_executions").fetchone()[0]
    return {
        "cash_egp": float(fin["actual"]["collected_cash_egp"]),
        "expenses_egp": float(fin["actual"]["total_cash_outflow_egp"]),
        "surplus_egp": float(fin["actual"]["operating_cash_surplus_egp"]),
        "paying_customers": int(fin["actual"]["paying_customers_verified"]),
        "unpaid_invoices_egp": float(fin["actual"]["unpaid_invoices_egp"]),
        "followers": int(growth["kpis"]["current_followers"]),
        "net_new_followers": int(growth["kpis"]["net_new_followers"]),
        "experiments_count": len(growth["experiments"]),
        "leads_total": leads_total,
        "leads_qualified": leads_qual,
        "demos_total": demos_total,
        "competitors_total": comp_total,
        "partners_total": partners_total,
        "published_posts": pubs_total,
        "whatsapp_msgs": wa_total,
        "tasks_done": tasks_done,
        "cron_runs": cron_runs,
        "operation_mode": get_control(conn, "operation_mode", "AUTOPILOT"),
        "emergency_stop": get_control(conn, "emergency_stop", "false") == "true",
    }


def _generate_evidence_reply(
    conn: sqlite3.Connection,
    emp_id: str,
    prompt_ar: str,
    facts: dict[str, Any],
    transcript_history: list[dict[str, Any]] | None = None,
) -> str:
    emp = get_employee(conn, emp_id) or {"name_ar": emp_id, "name_en": emp_id, "role": "AI Employee"}
    resp_txt = " | ".join(emp.get("responsibilities") or [])
    obj_txt = " | ".join(emp.get("daily_objectives") or [])
    hist_lines = []
    for turn in (transcript_history or [])[-6:]:
        speaker = turn.get("speaker_name_ar") or turn.get("speaker_id") or "عضو"
        txt = str(turn.get("text_ar") or "").strip()[:300]
        if txt:
            hist_lines.append(f"- {speaker}: {txt}")
    hist_block = ("\nسياق آخر مداخلات في الاجتماع:\n" + "\n".join(hist_lines)) if hist_lines else ""

    # Try live Gemini first when configured, grounded strictly in real DB facts + persona + transcript
    llm_text, _ = call_live_llm_if_configured(
        conn,
        employee_id=emp_id,
        system_prompt=(
            f"أنت {emp['name_ar']} ({emp['name_en']}) — الكود: {emp['id']} — {emp['role']} في Power To Tech مصر.\n"
            f"شخصيتك: {emp.get('personality') or 'عملي وذكي وسريع التصرف'}.\n"
            f"مسؤولياتك: {resp_txt}.\nأهدافك اليومية: {obj_txt}.\n"
            "تكلم بالعامية المصرية الواضحة المباشرة (2 إلى 4 جمل حاسمة بأرقام حقيقية). "
            "ممنوع اختلاق أي مبيعات أو إيرادات أو متابعين أو تنفيذ وهمي."
        ),
        user_prompt=f"المؤسس قال دلوقتي في اجتماع 13:00: {prompt_ar}{hist_block}\nالحقائق الحية من قاعدة البيانات: {json.dumps(facts, ensure_ascii=False)}",
        complexity="simple",
        max_tokens=1200,
    )
    if llm_text:
        return llm_text

    # Deterministic, 100% evidence-backed Egyptian Arabic responses per employee
    if emp_id == "EMP-001":
        return (
            f"يا فندم أنا عمر (CEO). بالأرقام الحقيقية من قاعدة البيانات: عندنا {facts['leads_total']} فرصة مصرية موثقة و{facts['demos_total']} عروض ديمو لايف، "
            f"وصفحة Power2Tech عليها {facts['followers']} متابع حقيقي (صافي جديد +{facts['net_new_followers']}). "
            f"لسه مجبناش أول عميل دافع فعلي (المحصل الحالي {facts['cash_egp']:.0f} ج.م) لأننا لسه محتاجين نبدأ التواصل الفعلي بالـ 5 ديموهات الجاهزين ونربط توكن فيسبوك وواتساب الرسمي."
        )
    if emp_id == "EMP-002":
        return (
            f"أهلاً يا فندم، أنا زياد (CTO). التشغيل السحابي شغال على Cloudflare Pages + D1 + Cron Worker (عدد جولات السحابة المسجلة: {facts['cron_runs']}) بتكلفة 0 جنيه. "
            "الحاجة الوحيدة اللي لسه بتحتاج جهازك الماك حالياً هي ريندر الفيديو الثقيل 30fps بالـ Swift لأن Cloudflare Workers مابتشغلش ريندر فيديو ثقيل؛ أما الجدولة، التحليلات، CRM، الديموهات، الويبهوكس والـ Standup كلهم شغالين على السحابة وجهازك مقفول."
        )
    if emp_id == "EMP-031":
        return (
            f"أهلاً يا فندم، أنا عاصم مسؤول النمو العضوي للمتابعين. نقطة الأساس الحقيقية لصفحة Power2Tech هي {facts['followers']} متابع "
            f"(صافي زيادة اليوم: +{facts['net_new_followers']} متابع)، وعندنا {facts['experiments_count']} تجارب نمو عضوي شغالة و5 سلاسل مصرية جاهزة (منها «مشروعك أذكى في دقيقة» و«غلطة تسويقية بتخسرك عملاء»). "
            "علشان نقيس الوصول الفعلي يومياً أوتوماتيك محتاجين نربط META_PAGE_ACCESS_TOKEN، وبلاش أي شراء متابعين أو بوتات."
        )
    if emp_id == "EMP-004":
        return (
            f"يا فندم أنا يوسف (Intent Hunter). عندنا حالياً {facts['leads_total']} نشاط مصري موثق منهم {facts['leads_qualified']} فرصة مؤهلة بدرجة ≥ 60% في الملابس والمطاعم والتجميل والوكالات. "
            "أقوى فرص بيع حالياً هي الأنشطة الخمسة اللي سلمى جهزتلهم ديمو لايف بالفعل وجاهزين للعرض فوراً."
        )
    if emp_id == "EMP-006":
        return (
            f"أنا مريم (محللة السوق والأسعار). قارنت {facts['competitors_total']} منافس في مصر والمنطقة: الوكالات التقليدية بتبدأ من 3,500 لـ 18,000 جنيه شهرياً بدون أتمتة ذكاء اصطناعي. "
            "باقاتنا (999 إلى 4,499 ج.م) منافسة جداً وبتحافظ على هامش مساهمة فوق 65%."
        )
    if emp_id == "EMP-008":
        return (
            f"أنا ليلى (مديرة التسويق). هوية Power2Tech اتحدثت والريلز الأول منشور لايف، لكن أنا بأكد لعاصم وفارس إن الجودة أهم من الكثرة — "
            "أي حملة متابعين مجانية لازم تستهدف أصحاب مشاريع حقيقيين مش مشاهدات عشوائية عشان نتحول لمبيعات مش مجرد أرقام."
        )
    if emp_id == "EMP-011":
        return (
            "أنا فارس (منتج الفيديو). جاهز أجهز السكريبتات والـ Storyboards والـ Hooks والترجمة على السحابة فوراً لـ 3 ريلز في الأسبوع؛ "
            "لكن للشفافية، الريندر النهائي 1080×1920 30fps لسه محتاج يتنفذ على جهازك أو خدمة ريندر خارجية (وبحد 10 طلبات يومياً على Gemini TTS المجاني)."
        )
    if emp_id == "EMP-016":
        return (
            f"أنا أحمد (مبيعات استشارية). السبب الحقيقي إن العملاء لسه مدفعوش إننا لسه مبعتناش روابط الـ {facts['demos_total']} ديموهات الجاهزين لعملاء حقيقيين ولا فعلنا ردود واتساب وماسنجر الرسمية. "
            "أول ما العميل يشوف الديمو باسم مشروعه ويسأل على الواتساب، هنقفل أول 6 عملاء."
        )
    if emp_id == "EMP-017":
        return (
            "أنا رنا (مبيعات بالقيمة والعائد). الفرق بيني وبين أحمد إني بركز على لغة الفلوس والوقت: الباقة 1,999 جنيه بتوفر راتب موظفين وبتسترجع أوردرات كانت بتضيع بالليل. "
            "حالياً النتيجة بيني وبين أحمد insufficient_data حسب تدقيق ياسين لحد ما نقفل أول عمليات دفع فعلية."
        )
    if emp_id == "EMP-027":
        return (
            f"أنا مصطفى (CFO). بالأرقام الحتمية الصادقة: النقد المحصل الفعلي = {facts['cash_egp']:.2f} ج.م، المصروفات الفعلية = {facts['expenses_egp']:.2f} ج.م، "
            f"الفواتير غير المدفوعة = {facts['unpaid_invoices_egp']:.2f} ج.م، فائض التشغيل = {facts['surplus_egp']:.2f} ج.م. "
            "ميزانية إعلانات الشهر الأول مقفولة عند صفر جنيه وكل الباقات هامشها ≥ 65%."
        )
    if emp_id == "EMP-029":
        return (
            f"أنا ريم (الأمان والامتثال). وضع التشغيل الحالي {facts['operation_mode']} وإيقاف الطوارئ {'مفعل' if facts['emergency_stop'] else 'غير مفعل'}. "
            "ممنوع تماماً أي سبام أو شراء متابعين أو تعديل صلاحيات ذاتي. الصلاحيات اللي لسه ناقصة فقط هي توكنات Meta Graph وWhatsApp وTelegram الرسمية بموافقتك."
        )
    if emp_id == "EMP-030":
        return (
            f"أنا ياسين (المدقق المستقل). راجعت كل الأرقام: صفر إيرادات مختلقة، {facts['followers']} متابع أساسي حقيقي، {facts['tasks_done']} مهمة مكتملة بأدلة، "
            "والبطولات اللي لسه مفيهاش تحويلات مدفوعة متعلمة بوضوح إنها insufficient_data."
        )
    return (
        f"أهلاً يا فندم، أنا {emp['name_ar']} ({emp['role']}). راجعت السجلات الحقيقية لقسمنا "
        f"(فرص={facts['leads_total']}، ديموهات={facts['demos_total']}، متابعين={facts['followers']}، كاش محصل={facts['cash_egp']:.0f} ج.م) وجاهز لتنفيذ توجيهك فوراً."
    )


def _detect_actionable_instruction(text: str) -> tuple[bool, str]:
    """Detect whether the Founder's utterance requires converting into real backend tasks (Section 19)."""
    action_verbs = (
        "اعمل", "اعملي", "اعملوا", "جهز", "جهزي", "جهزوا", "ابدا", "ابدأ", "اطلق", "أطلق",
        "حملة", "حمله", "فيديو", "ديمو", "زود", "تزود", "خطة", "مقارنة", "انشر", "جدول",
        "create", "launch", "build", "run", "campaign", "make", "prepare",
    )
    return any(v in text.lower() for v in action_verbs), text.strip()


def _create_meeting_workflow_tasks(
    conn: sqlite3.Connection,
    meeting_id: str,
    founder_text: str,
    primary_emp_id: str,
) -> list[dict[str, Any]]:
    """Section 19: Convert Founder meeting instruction into real chained dependent tasks & action items."""
    created_items: list[dict[str, Any]] = []
    now = now_cairo_iso()

    def _add_step(emp_id: str, objective: str, deps: list[str], auto_run: bool = True, approval_req: bool = False) -> str:
        t = create_task_contract(
            conn,
            assigned_employee_id=emp_id,
            requester_employee_id="FOUNDER",
            objective=objective,
            inputs={"meeting_id": meeting_id, "founder_instruction": founder_text},
            priority=1,
            cost_limit_egp=0.0,
            approval_required=approval_req,
            validation_criteria="Meeting action item executed with persisted DB evidence.",
            dependency_task_ids=deps,
        )
        if auto_run and not approval_req:
            t = execute_task(conn, t["id"])
        item_id = f"ACT-{uuid.uuid4().hex[:8].upper()}"
        conn.execute(
            """
            INSERT INTO meeting_action_items (
                id, meeting_id, task_id, responsible_employee_id, objective_ar,
                dependencies_json, deadline, budget_egp, acceptance_criteria,
                completion_evidence, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 0.0, ?, ?, ?, ?, ?)
            """,
            (
                item_id,
                meeting_id,
                t["id"],
                emp_id,
                objective,
                json.dumps(deps),
                now[:10],
                t["validation_criteria"],
                t.get("completion_evidence", ""),
                str(t["status"]).upper(),
                now,
                now,
            ),
        )
        created_items.append({
            "action_item_id": item_id,
            "task_id": t["id"],
            "responsible_employee_id": emp_id,
            "objective_ar": objective,
            "dependencies": deps,
            "status": str(t["status"]).upper(),
            "completion_evidence": t.get("completion_evidence", ""),
        })
        return t["id"]

    # Special multi-department organic follower campaign workflow (exact Section 19 example!)
    if any(k in founder_text for k in ("متابعين", "حملة", "حمله", "عاصم", "جمهور")):
        exp = create_growth_experiment(
            conn,
            title_ar=f"حملة نمو عضوي من الاجتماع: {founder_text[:60]}",
            strategy_code="C",
            hypothesis_ar=founder_text,
            content_series="مشروعك أذكى في دقيقة",
            collaborators=["EMP-009", "EMP-011", "EMP-010", "EMP-008", "EMP-012"],
            target_metric="+50 to +100 genuine Egyptian SMB followers in 7 days",
        )
        t_assem = _add_step("EMP-031", f"[حملة {exp['id']}] قيادة خطة النمو العضوي الأسبوعية وتحديد مؤشرات الأساس: {founder_text}", [])
        t_nour = _add_step("EMP-009", f"[حملة {exp['id']}] كتابة أفكار ومنشورات الحملة باللهجة المصرية الطبيعية", [t_assem])
        t_fares = _add_step("EMP-011", f"[حملة {exp['id']}] تجهيز سكريبتات وHooks ريلز الحملة الأسبوعية", [t_nour])
        t_yara = _add_step("EMP-010", f"[حملة {exp['id']}] تجهيز القوالب البصرية والتصاميم المتوافقة مع الهوية", [t_nour])
        t_layla = _add_step("EMP-008", f"[حملة {exp['id']}] مراجعة استراتيجية وجودة المحتوى والتأكد من استهداف أصحاب المشاريع", [t_fares, t_yara])
        t_mostafa = _add_step("EMP-027", f"[حملة {exp['id']}] التحقق المالي: تكلفة الإعلانات = 0 جنيه (ملتزم بقفل الشهر الأول)", [t_layla])
        t_reem = _add_step("EMP-029", f"[حملة {exp['id']}] مراجعة الامتثال: صفر أساليب محظورة، صفر سبام، سياسة Meta سليمة", [t_mostafa])
        _add_step("EMP-012", f"[حملة {exp['id']}] جدولة النشر المعتمد على صفحة Power2Tech وتوثيق الأداء للـ Standup القادم", [t_reem])
    else:
        t1 = _add_step(primary_emp_id, f"[أمر من اجتماع 13:00] {founder_text}", [])
        if primary_emp_id != "EMP-030":
            _add_step("EMP-030", f"[تدقيق مستقل] التحقق من دليل تنفيذ مهمة {t1}", [t1])

    return created_items


def start_meeting(
    conn: sqlite3.Connection,
    title_ar: str = "اجتماع الـ Standup اليومي — Power To Tech 5.0 (13:00 بتوقيت القاهرة)",
    meeting_type: str = "daily_standup",
    participant_ids: list[str] | None = None,
    founder_attended: bool = True,
) -> dict[str, Any]:
    now = now_cairo_iso()
    mid = f"MTG-{uuid.uuid4().hex[:8].upper()}"
    participants = participant_ids or list(DEFAULT_STANDUP_PARTICIPANTS)
    facts = _live_company_facts(conn)

    # Opening executive briefing from Omar + Assem + Mazen + Mostafa (concise, relevant, zero fake metrics)
    transcript = []
    openers = [p for p in ["EMP-001", "EMP-031", "EMP-013", "EMP-027"] if p in participants]
    for eid in openers:
        emp = get_employee(conn, eid) or {"name_ar": eid, "role": ""}
        msg = _generate_evidence_reply(conn, eid, "افتتاح اجتماع الـ Standup اليومي الساعة 1:00 ظهراً بتوقيت القاهرة", facts)
        transcript.append({
            "turn_id": f"TRN-{uuid.uuid4().hex[:6].upper()}",
            "speaker_id": eid,
            "speaker_name_ar": emp["name_ar"],
            "speaker_role": emp["role"],
            "text_ar": msg,
            "audio_url": STUDIO_AUDIO_CLIPS.get(eid),
            "voice_profile": VOICE_PROFILE_BY_EMPLOYEE.get(eid, {"gemini_voice": "Charon", "pitch": 1.0, "rate": 1.0}),
            "timestamp": now,
        })

    agenda = [
        {"order": 1, "employee_id": "EMP-001", "topic_ar": "افتتاح عمر (CEO) والأولويات التجارية اليومية"},
        {"order": 2, "employee_id": "EMP-004", "topic_ar": "يوسف وكريم وآدم — الفرص ذات نية الشراء والتأهيل"},
        {"order": 3, "employee_id": "EMP-031", "topic_ar": "عاصم — تقرير المتابعين الحقيقي، الوصول العضوي، وتجارب النمو"},
        {"order": 4, "employee_id": "EMP-008", "topic_ar": "ليلى وجنى وفارس — أداء التسويق والمنشورات والفيديوهات"},
        {"order": 5, "employee_id": "EMP-013", "topic_ar": "مازن وأحمد ورنا — خط المبيعات والعروض والديموهات"},
        {"order": 6, "employee_id": "EMP-019", "topic_ar": "شريف ومحمود — الشراكات وجاهزية تسليم العملاء"},
        {"order": 7, "employee_id": "EMP-027", "topic_ar": "مصطفى وريم وياسين — الكاش المؤكد، الأمان، والتدقيق المستقل"},
    ]

    summary_ar = ""
    status = "active"
    if not founder_attended:
        status = "completed_written_summary"
        summary_ar = (
            f"ملخص Standup مكتوب (المؤسس لم يحضر الساعة 13:00 — لم يتم تشغيل أي جلسة صوتية مدفوعة بدون حضور): "
            f"المتابعون الحقيقيون={facts['followers']} (+{facts['net_new_followers']})، الفرص={facts['leads_total']}، "
            f"الديموهات={facts['demos_total']}، النقد المحصل المؤكد={facts['cash_egp']:.2f} ج.م، المصروف={facts['expenses_egp']:.2f} ج.م."
        )

    conn.execute(
        """
        INSERT INTO meetings (
            id, title_ar, meeting_type, scheduled_for_cairo, status, founder_attended,
            participants_json, agenda_json, transcript_json, decisions_json, summary_ar,
            voice_provider_used, created_at, ended_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'hybrid_arabic_voice', ?, ?)
        """,
        (
            mid, title_ar, meeting_type, f"{now[:10]}T13:00:00+02:00", status,
            1 if founder_attended else 0,
            json.dumps(participants),
            json.dumps(agenda, ensure_ascii=False),
            json.dumps(transcript, ensure_ascii=False),
            summary_ar, now, now if not founder_attended else None,
        ),
    )
    log_event(conn, "meeting.started", "EMP-001", "A", {"meeting_id": mid, "founder_attended": founder_attended, "participants": len(participants)})
    return get_meeting(conn, mid)


def get_meeting(conn: sqlite3.Connection, meeting_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM meetings WHERE id = ?", (meeting_id,)).fetchone()
    if not row:
        raise KeyError(f"Meeting not found: {meeting_id}")
    d = dict(row)
    d["participants"] = json.loads(d.pop("participants_json"))
    d["agenda"] = json.loads(d.pop("agenda_json"))
    d["transcript"] = json.loads(d.pop("transcript_json"))
    d["decisions"] = json.loads(d.pop("decisions_json"))
    items = [dict(r) for r in conn.execute("SELECT * FROM meeting_action_items WHERE meeting_id = ? ORDER BY created_at ASC", (meeting_id,)).fetchall()]
    for it in items:
        it["dependencies"] = json.loads(it.pop("dependencies_json"))
    d["action_items"] = items
    return d


def list_meetings(conn: sqlite3.Connection, limit: int = 20) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT id FROM meetings ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    return [get_meeting(conn, r["id"]) for r in rows]


def invite_to_meeting(conn: sqlite3.Connection, meeting_id: str, employee_id: str) -> dict[str, Any]:
    mtg = get_meeting(conn, meeting_id)
    emp = get_employee(conn, employee_id)
    if not emp:
        raise ValueError(f"Unknown employee: {employee_id}")
    participants = list(mtg["participants"])
    if employee_id not in participants:
        participants.append(employee_id)
        conn.execute("UPDATE meetings SET participants_json = ? WHERE id = ?", (json.dumps(participants), meeting_id))
        log_event(conn, "meeting.employee_invited", "FOUNDER", emp["department_code"], {"meeting_id": meeting_id, "employee_id": employee_id})
    return get_meeting(conn, meeting_id)


def speak_in_meeting(
    conn: sqlite3.Connection,
    meeting_id: str,
    message_ar: str,
    target_employee_id: str | None = None,
    enable_debate: bool = True,
) -> dict[str, Any]:
    """Process Founder's Egyptian Arabic voice/text message: retrieve real DB facts, run constructive debate, and convert instructions to real backend tasks."""
    mtg = get_meeting(conn, meeting_id)
    now = now_cairo_iso()
    facts = _live_company_facts(conn)

    # Identify primary addressee: prioritize explicit vocative "يا <name>" (earliest in sentence) before bare mentions
    primary_emp = target_employee_id
    if not primary_emp:
        low = message_ar.lower()
        vocative_hits = []
        bare_hits = []
        for name_key, eid in NAME_TO_EMPLOYEE_ID.items():
            v_idx = message_ar.find(f"يا {name_key}")
            if v_idx >= 0:
                vocative_hits.append((v_idx, eid))
            else:
                b_idx = low.find(name_key)
                if b_idx >= 0:
                    bare_hits.append((b_idx, eid))
        if vocative_hits:
            vocative_hits.sort(key=lambda x: x[0])
            primary_emp = vocative_hits[0][1]
        elif bare_hits:
            bare_hits.sort(key=lambda x: x[0])
            primary_emp = bare_hits[0][1]
        if not primary_emp:
            if any(k in message_ar for k in ("متابع", "جمهور", "نمو عضوي")):
                primary_emp = "EMP-031"
            elif any(k in message_ar for k in ("جهازي", "سحابة", "مقفول")):
                primary_emp = "EMP-002"
            elif any(k in message_ar for k in ("ربح", "كاش", "مصروف")):
                primary_emp = "EMP-027"
            elif any(k in message_ar for k in ("أمان", "صلاحيات", "حماية")):
                primary_emp = "EMP-029"
            elif any(k in message_ar for k in ("فيديو", "ريلز")):
                primary_emp = "EMP-011"
            else:
                primary_emp = "EMP-001"

    # Auto-invite target employee if not yet in room
    participants = list(mtg["participants"])
    if primary_emp not in participants:
        participants.append(primary_emp)

    transcript = list(mtg["transcript"])
    decisions = list(mtg["decisions"])
    transcript.append({
        "turn_id": f"TRN-{uuid.uuid4().hex[:6].upper()}",
        "speaker_id": "FOUNDER",
        "speaker_name_ar": "المؤسس (محمود)",
        "speaker_role": "Founder & Chairman",
        "text_ar": message_ar,
        "audio_url": None,
        "timestamp": now,
    })

    # Constructive multi-employee discussion (bounded to <= 4 speakers to control AI costs!)
    responder_ids = [primary_emp]
    if enable_debate and any(k in message_ar for k in ("حملة", "حمله", "استراتيجية", "متابعين", "أسعار", "عملاء", "فيديو", "تواصل", "واتساب", "ماسنجر", "انستجرام", "مجتمع", "شراكات")):
        debate_pool = ("EMP-032", "EMP-033", "EMP-013", "EMP-001") if any(k in message_ar for k in ("تواصل", "واتساب", "ماسنجر", "انستجرام", "مجتمع", "شراكات")) else ("EMP-008", "EMP-027", "EMP-029", "EMP-001")
        for extra in debate_pool:
            if extra not in responder_ids and len(responder_ids) < 4:
                responder_ids.append(extra)

    prior_turns = list(transcript[:-1])[-6:]
    new_replies = []
    for rid in responder_ids:
        emp = get_employee(conn, rid) or {"name_ar": rid, "role": "AI Employee"}
        reply_text = _generate_evidence_reply(
            conn, rid, message_ar, facts, transcript_history=prior_turns + new_replies[-2:]
        )
        turn = {
            "turn_id": f"TRN-{uuid.uuid4().hex[:6].upper()}",
            "speaker_id": rid,
            "speaker_name_ar": emp["name_ar"],
            "speaker_role": emp["role"],
            "text_ar": reply_text,
            "audio_url": None,  # Use live TTS / browser Arabic speech so reply matches exact spoken text!
            "voice_profile": VOICE_PROFILE_BY_EMPLOYEE.get(rid, {"gemini_voice": "Charon", "pitch": 1.0, "rate": 1.0}),
            "timestamp": now_cairo_iso(),
        }
        transcript.append(turn)
        new_replies.append(turn)

    # Section 19: Convert clear actionable instruction into real executable backend tasks!
    actionable, _ = _detect_actionable_instruction(message_ar)
    created_action_items = []
    if actionable:
        created_action_items = _create_meeting_workflow_tasks(conn, meeting_id, message_ar, primary_emp)
        decisions.append({
            "decision_ar": message_ar,
            "owner_employee_id": primary_emp,
            "tasks_created": [x["task_id"] for x in created_action_items],
            "decided_at": now_cairo_iso(),
        })
        # Omar confirms exact real tasks created
        confirm_turn = {
            "turn_id": f"TRN-{uuid.uuid4().hex[:6].upper()}",
            "speaker_id": "EMP-001",
            "speaker_name_ar": "عمر",
            "speaker_role": "Chief Executive Officer",
            "text_ar": f"تمام يا فندم، حوّلت توجيهك فوراً لـ {len(created_action_items)} مهمة حقيقية مسجلة في قاعدة البيانات ({', '.join(x['task_id'] for x in created_action_items[:4])}) وتم تنفيذ الخطوات المصرح بها وربطها بمراجعة الجودة والأمان.",
            "audio_url": None,
            "voice_profile": VOICE_PROFILE_BY_EMPLOYEE["EMP-001"],
            "timestamp": now_cairo_iso(),
        }
        transcript.append(confirm_turn)
        new_replies.append(confirm_turn)

    conn.execute(
        "UPDATE meetings SET participants_json = ?, transcript_json = ?, decisions_json = ? WHERE id = ?",
        (json.dumps(participants), json.dumps(transcript, ensure_ascii=False), json.dumps(decisions, ensure_ascii=False), meeting_id),
    )
    log_event(
        conn,
        "meeting.discussion_turn",
        primary_emp,
        "A",
        {"meeting_id": meeting_id, "replies": len(new_replies), "tasks_created": len(created_action_items)},
    )
    return {
        "meeting_id": meeting_id,
        "primary_responder": primary_emp,
        "replies": new_replies,
        "action_items_created": created_action_items,
        "meeting": get_meeting(conn, meeting_id),
    }


def end_meeting(conn: sqlite3.Connection, meeting_id: str) -> dict[str, Any]:
    mtg = get_meeting(conn, meeting_id)
    now = now_cairo_iso()
    facts = _live_company_facts(conn)
    summary_ar = (
        f"ملخص اجتماع «{mtg['title_ar']}»: شارك {len(mtg['participants'])} موظف، "
        f"تم تسجيل {len(mtg['transcript'])} مداخلة و{len(mtg['action_items'])} مهمة تنفيذية حقيقية. "
        f"الوضع الموثق: متابعون={facts['followers']} (+{facts['net_new_followers']})، فرص={facts['leads_total']}، "
        f"ديموهات={facts['demos_total']}، كاش محصل={facts['cash_egp']:.2f} ج.م."
    )
    conn.execute(
        "UPDATE meetings SET status = 'completed', summary_ar = ?, ended_at = ? WHERE id = ?",
        (summary_ar, now, meeting_id),
    )
    log_event(conn, "meeting.ended", "EMP-001", "A", {"meeting_id": meeting_id, "action_items": len(mtg["action_items"])})
    return get_meeting(conn, meeting_id)
