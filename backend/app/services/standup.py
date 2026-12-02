"""Daily Executive Standup Meeting Payload Builder — Power To Tech 5.0 (13:00 Africa/Cairo, 31 AI Employees)."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from ..config import now_cairo_iso


def build_standup_meeting(conn: sqlite3.Connection) -> dict[str, Any]:
    emp_rows = conn.execute("SELECT * FROM employees ORDER BY id ASC").fetchall()
    emp_map = {r["id"]: dict(r) for r in emp_rows}
    leads_count = conn.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    demos_count = conn.execute("SELECT COUNT(*) FROM demos").fetchone()[0]
    comp_count = conn.execute("SELECT COUNT(*) FROM competitors").fetchone()[0]
    tasks_done = conn.execute("SELECT COUNT(*) FROM tasks WHERE status IN ('completed', 'COMPLETED')").fetchone()[0]
    paid_count = conn.execute("SELECT COUNT(DISTINCT lead_id) FROM proposals WHERE payment_verified = 1").fetchone()[0]
    cash = conn.execute(
        "SELECT COALESCE(SUM(amount_egp), 0) FROM financial_ledger WHERE entry_type = 'collected_cash' AND verified = 1 AND is_mock_test = 0"
    ).fetchone()[0]
    snap = conn.execute("SELECT followers_count, net_new_followers FROM audience_snapshots ORDER BY created_at DESC LIMIT 1").fetchone()
    followers_now = int(snap["followers_count"]) if snap else 46
    net_new_followers = int(snap["net_new_followers"]) if snap else 0

    spoken_specs = [
        (
            "EMP-001", "emp_001_omar.m4a",
            f"أهلاً يا فندم في اجتماع الساعة 1:00 ظهراً بتوقيت القاهرة، أنا عمر المدير التنفيذي. فريق Power To Tech 5.0 بقى 33 موظف بانضمام عاصم وعمرو وبسمة، والشركة شغالة على سحابة Cloudflare المستقلة. هدفنا المباشر: 6 عملاء دافعين وفائض 10,000 جنيه مع +100 لـ 300 متابع حقيقي الشهر ده.",
            [f"تفعيل 33/33 موظف على 7 عمال خفاف وإنجاز {tasks_done} مهمة موثقة", "إطلاق محرك النمو العضوي (عاصم EMP-031) والتواصل متعدد القنوات الآمن (عمرو EMP-032) وتطوير الأعمال المجتمعي (بسمة EMP-033)", "التشغيل السحابي المستقل 24/7 (Cloudflare D1 + Cron + GitHub Cloud Video)"],
            ["إغلاق أول 6 عملاء دافعين بدون صرف إعلانات في الشهر الأول", "ربط توكنات Meta Graph وWhatsApp وTelegram الرسمية بموافقة المؤسس"],
            f"إغلاق أول عميل دافع فعلي (المحصل الحالي {cash:.0f} ج.م).",
        ),
        (
            "EMP-002", "emp_002_ziad.m4a",
            "أهلاً بحضرتك، أنا زياد مدير التكنولوجيا. طوّرنا النظام لـ Power To Tech 5.0 بقاعدة بيانات Cloudflare D1 دائمة وعامل Cron سحابي مستقل بيشتغل وجهازك مقفول، مع توقيت القاهرة الصيفي والشتوي تلقائياً.",
            ["ترقية المعمارية السحابية: Cloudflare Pages + D1 + Scheduled Cron Worker (0 جنيه)", "تفعيل توقيت Africa/Cairo الذكي (DST) وجميع واجهات Meta/WhatsApp/Telegram", "بناء نظام الصوت الهجين (Gemini Live/TTS + استوديو + ميكروفون المتصفح)"],
            ["استكمال ربط مفاتيح Cloudflare Secrets (Meta/WhatsApp/Telegram/Gemini)", "مراقبة حصص Free Tier بدون التحويل لأي خدمة مدفوعة"],
            "ريندر الفيديو الثقيل 30fps لا يزال محلياً؛ كل خطوات التحضير والجدولة سحابية بالكامل.",
        ),
        (
            "EMP-003", "emp_003_seif.m4a",
            f"أهلاً يا فندم، أنا سيف مدير النمو. مع يوسف وكريم ومريم وآدم وثقنا {comp_count} منافس و{leads_count} نشاط مصري حقيقي، ودلوقتي بنقود مع عاصم وليلى تجارب النمو العضوي بدون إعلانات.",
            [f"توثيق {comp_count} منافس في السوق المصري والعربي", f"تأهيل {leads_count} فرصة تجارية مصرية بدون تكرار", "توزيع الموارد 40% نية شراء / 25% وكالات / 20% علاقات وإحالات / 15% محتوى وأدوات"],
            ["توجيه الزيارات لـ 4 أدوات مجانية على الموقع العام", "متابعة بطولة النمو العضوي بين ليلى وعاصم بتدقيق ياسين"],
            "انتظار أول بيانات تحويل حية لإعادة توزيع الأوزان أسبوعياً.",
        ),
        (
            "EMP-031", None,
            f"أهلاً يا فندم، أنا عاصم مسؤول النمو العضوي للمتابعين. نقطة الأساس الحقيقية لصفحة Power2Tech هي {followers_now} متابع (صافي جديد +{net_new_followers}) بدون أي مخالفات. جهّزت 5 سلاسل مصرية ثابتة و3 تجارب نمو عضوي لرفع المتابعين الحقيقيين من 100 لـ 300 صاحب مشروع الشهر ده بدون أي سبام أو شراء متابعين.",
            [f"توثيق نقطة الأساس الحقيقية: {followers_now} متابع حقيقي على Power2Tech (صفر مخالفات)", "إطلاق 5 سلاسل محتوى مصرية («مشروعك أذكى في دقيقة»، «غلطة تسويقية»، «قبل وبعد الأتمتة»...)", "تفعيل قائمة الإجراءات اليدوية الآمنة للجروبات والدعوات + 4 أدوات مجانية"],
            ["نشر 3 ريلز أسبوعياً بهوك قوي أول 3 ثواني بالتعاون مع فارس ونور", "سحب Meta Insights تلقائياً فور إضافة META_PAGE_ACCESS_TOKEN"],
            "محتاجين ربط META_PAGE_ACCESS_TOKEN لجلب الوصول ونسبة إكمال الفيديو تلقائياً.",
        ),
        (
            "EMP-008", "emp_008_layla.m4a",
            "أهلاً يا فندم، أنا ليلى مديرة التسويق. صفحة Power2Tech اتحدثت بالهوية الجديدة والريلز الأول منشور لايف، وجدول الأسبوع الموحد جاهز من السبت للجمعة بجودة عالية بدون حشو.",
            ["تحديث هوية Power2Tech ونشر الريلز الأول لايف", "بناء جدول أسبوعي منظم (سبت فيديو مشكلة، أحد خدمات وأسعار، اثنين ديمو، ثلاثاء تعليمي، أربعاء ريل قطاعي، خميس أداة مجانية، جمعة أتمتة)", "مراجعة جودة السلاسل المشتركة مع عاصم ونور ويارا وفارس"],
            ["نشر بوست الإطلاق المثبت المرتبط بمركز الأدوات المجانية", "مقارنة أداء المحتوى التعليمي مقابل محتوى نمو المتابعين مع عاصم"],
            "ربط النشر التلقائي الرسمي عبر Meta Graph API v22.0.",
        ),
        (
            "EMP-013", "emp_013_mazen.m4a",
            f"تحياتي يا فندم، أنا مازن مدير المبيعات. سلمى جهزت {demos_count} عروض ديمو مخصصة لايف، وويبهوك WhatsApp Business Cloud API جاهز لاستقبال استفسارات العملاء وتوزيعها بين أحمد ورنا بالتساوي.",
            [f"تشغيل {demos_count} عروض مخصصة لايف + خط تعاون آلي (آدم ← سلمى ← هاجر ← ريم ← مبيعات)", "تجهيز أتمتة مبيعات واتساب الرسمية بتوضيح شفاف إنه مساعد ذكي", "توزيع عادل 50/50 بين أحمد (استشاري) ورنا (قيمة)"],
            ["إرسال أول 5 روابط ديمو للأنشطة المؤهلة", "ربط توكن الإرسال الرسمي لواتساب للرد الفوري 24/7"],
            "بدء أول تواصل فعلي وتحويل أول عميل لدفع مؤكد.",
        ),
        (
            "EMP-019", "emp_019_sherif.m4a",
            "أنا شريف مدير الشراكات. حددنا 3 وكالات تسويق في الإسكندرية والقاهرة لشراكات White Label، وفعلنا برنامج عمولة 15% مع هنا، وخالد جاهز لتنشيط العملاء القدامى.",
            ["حصر 3 وكالات تسويق مستهدفة لباقة White-Label بـ 4,500 ج", "تجهيز برنامج إحالات 15% مع هنا (EMP-020)", "خطة تنشيط رسائل Power2Tech التاريخية باحترام كامل لعدم الإزعاج"],
            ["توقيع أول وكالة شريكة هذا الأسبوع", "مراجعة الـ 3 رسائل القديمة في Inbox الصفحة"],
            "إغلاق أول اتفاق وكالة White-Label.",
        ),
        (
            "EMP-022", "emp_022_mahmoud.m4a",
            "أهلاً بحضرتك، أنا محمود مدير العمليات. آية جهزت 4 قوالب مساحات عملاء معزولة، وعلي جهّز تكاملات Meta وWhatsApp وTelegram، وحسن أخذ نسخة احتياطية كاملة قبل ترقية 5.0.",
            ["نسخ احتياطي سليم 100% قبل ترقية Power To Tech 5.0", "جاهزية 4 مساحات عملاء معزولة (ملابس، مطاعم، سوبر ماركت، صيدلية بقفل طبي)", "جاهزية تسليم أول عميل في أقل من 48 ساعة"],
            ["تشغيل أول Onboarding حقيقي فور أول دفع مؤكد", "مراقبة زمن التنفيذ وتقارير Cron السحابية"],
            "لا توجد عوائق تشغيلية — الجاهزية 100%.",
        ),
        (
            "EMP-027", "emp_027_mostafa.m4a",
            f"أنا مصطفى المدير المالي مع ريم للأمان وياسين للتدقيق. النقد المحصل المؤكد {cash:.0f} جنيه والمصروف 0 جنيه بكل شفافية. كل الباقات هامش مساهمتها ≥ 65%، وإعلانات الشهر الأول مقفولة عند صفر جنيه.",
            [f"الحسابات الحتمية: كاش محصل {cash:.0f} ج | عملاء دافعون {paid_count}/6 | مصروفات 0 ج", "حماية هامش المساهمة ≥ 65% وقفل إعلانات الشهر 1 (0 ج) وسقف الشهر 2 (5,000 ج بموافقة)", "تدقيق ريم وياسين: أوضاع التشغيل الثلاثة + مفاتيح التحكم المنفصلة مفعلة"],
            ["تسجيل أول تحويل InstaPay مؤكد فور وصوله", "إرسال الملخص المالي اليومي الساعة 21:00 عبر تليجرام"],
            "تحقيق أول عميل دافع للوصول لنقطة التعادل.",
        ),
    ]

    spoken_segments = []
    for emp_id, audio_file, transcript, done_list, next_list, blocker in spoken_specs:
        e = emp_map.get(emp_id, {})
        spoken_segments.append({
            "employee_id": emp_id,
            "name_ar": e.get("name_ar", emp_id),
            "name_en": e.get("name_en", ""),
            "role": e.get("role", ""),
            "department": e.get("department", ""),
            "department_code": e.get("department_code", ""),
            "avatar_color": e.get("avatar_color", "#2563EB"),
            "audio_url": f"/static/standup/{audio_file}" if audio_file else None,
            "transcript_ar": transcript,
            "done_items": done_list,
            "next_items": next_list,
            "blocker_ar": blocker,
        })

    all_reports = []
    for r in emp_rows:
        e = dict(r)
        objs = json.loads(e["daily_objectives_json"])
        last_task = conn.execute(
            "SELECT objective, completion_evidence, updated_at FROM tasks WHERE assigned_employee_id = ? AND status IN ('completed', 'COMPLETED') ORDER BY updated_at DESC LIMIT 1",
            (e["id"],),
        ).fetchone()
        all_reports.append({
            "employee_id": e["id"],
            "name_ar": e["name_ar"],
            "name_en": e["name_en"],
            "role": e["role"],
            "department": e["department"],
            "department_code": e["department_code"],
            "avatar_color": e["avatar_color"],
            "status": e["status"],
            "tasks_completed": int(e["tasks_completed"]),
            "done_summary_ar": last_task["objective"] if last_task else (objs[0] if objs else e["role"]),
            "next_objective_ar": objs[0] if objs else e["role"],
            "last_update": last_task["updated_at"] if last_task else e["updated_at"],
        })

    return {
        "meeting_title_ar": "غرفة اجتماعات Power To Tech 5.0 — Standup يومي 1:00 ظهراً بتوقيت القاهرة",
        "scheduled_time_cairo": "13:00",
        "timezone": "Africa/Cairo",
        "generated_at": now_cairo_iso(),
        "monitor_mode": False,
        "interactive_voice_enabled": True,
        "google_meet_launch_url": "https://meet.google.com/new",
        "google_meet_note_ar": "اجتماع تفاعلي حي يومياً الساعة 1:00 ظهراً بتوقيت القاهرة: اسمع القادة، اتكلم بالميكروفون أو الشات باللهجة المصرية، ناقش أي موظف من الـ 33، وحوّل قراراتك لمهام حقيقية فوراً.",
        "spoken_segments": spoken_segments,
        "all_33_reports": all_reports,
        "all_31_reports": all_reports,
        "all_30_reports": all_reports,  # Backwards compatibility
    }
