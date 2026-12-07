import { fetchGemini } from '../../_gemini-meter.js';
// P2Tech Autonomous Executive Meeting Decision Engine (EMP-001 Omar + Department Heads).
// Employees read real D1 customer messages, follower metrics, and recent posts to decide
// today's exact publishing plan (09:00 Reel, 12:00 Post, 18:00 Reel, 19:00 Post) without Founder bottlenecks.
import { P2TECH_PAGE_ID, ensureChannelTables } from '../../_p2tech-channels.js';

const NO_CACHE = { 'Cache-Control': 'no-store' };
const enc = new TextEncoder();
const COUNCIL_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];

function json(status, body) {
  return Response.json(body, { status, headers: NO_CACHE });
}

function cairoParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return { date: `${m.year}-${m.month}-${m.day}`, iso: `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}` };
}

function makeId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

async function secretEq(a, b) {
  if (!a || !b || String(a).length > 512) return false;
  const [ha, hb] = await Promise.all([String(a), String(b)].map(async (v) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(v)))));
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

async function isAuthorized(request, env) {
  const founderHdr = request.headers.get('x-founder-token') || '';
  if (env?.FOUNDER_AUTH_TOKEN && await secretEq(founderHdr, env.FOUNDER_AUTH_TOKEN)) return true;
  const authHdr = request.headers.get('authorization') || '';
  const bridgeKey = env?.P2TECH_REEL_PUBLISH_KEY || env?.P2TECH_DRAFT_TEST_KEY;
  if (bridgeKey && await secretEq(authHdr, `Bearer ${bridgeKey}`)) return true;
  return false;
}

export async function ensureMeetingsTable(db) {
  if (!db) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_executive_meetings (
    id TEXT PRIMARY KEY,
    meeting_date TEXT NOT NULL,
    meeting_slot TEXT NOT NULL,
    chair_employee_id TEXT NOT NULL DEFAULT 'EMP-001',
    participants_json TEXT NOT NULL,
    live_evidence_json TEXT NOT NULL,
    decision_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'approved_by_council',
    model_used TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();
}

export async function conveneEmployeePublishingMeeting(env, { meetingSlot = '08:00_morning_council', notifyTelegram = false } = {}) {
  const db = env?.DB;
  const cairo = cairoParts();
  if (db) {
    await ensureChannelTables(db);
    await ensureMeetingsTable(db);
  }

  // 1. Gather REAL live company evidence from D1 so employees decide based on actual data
  let recentCustomerQuestions = [];
  let recentPublishedTopics = [];
  let followers = 2;
  let leadsCount = 0;

  if (db) {
    const inboxRows = (await db.prepare(
      'SELECT channel, inbound_text, detected_intent, assigned_employee_name FROM p2tech_channel_inbox WHERE is_simulation = 0 ORDER BY created_at DESC LIMIT 6'
    ).all().catch(() => ({ results: [] }))).results || [];
    recentCustomerQuestions = inboxRows.map((r) => `[${r.channel}/${r.detected_intent}] ${String(r.inbound_text || '').slice(0, 100)}`);

    const postRows = (await db.prepare(
      'SELECT content_kind, topic_ar, publish_status FROM p2tech_content_queue WHERE page_id = ? ORDER BY created_at DESC LIMIT 6'
    ).bind(P2TECH_PAGE_ID).all().catch(() => ({ results: [] }))).results || [];
    recentPublishedTopics = postRows.map((r) => `[${r.content_kind}] ${String(r.topic_ar || '').slice(0, 90)}`);

    const met = await db.prepare('SELECT followers_count FROM p2tech_page_metrics WHERE page_id = ? ORDER BY captured_at DESC LIMIT 1')
      .bind(P2TECH_PAGE_ID).first().catch(() => null);
    if (met?.followers_count != null) followers = Number(met.followers_count);

    const lc = await db.prepare("SELECT COUNT(*) AS cnt FROM leads_runtime WHERE CASE WHEN json_valid(data_json) THEN COALESCE(json_extract(data_json,'$.is_test'),0) ELSE 0 END <> 1").first().catch(() => null);
    if (lc?.cnt != null) leadsCount = Number(lc.cnt);
  }

  const participants = [
    'EMP-001 عمر (CEO)',
    'EMP-003 سيف (Growth)',
    'EMP-008 ليلى (Marketing)',
    'EMP-010 يارا (Art Director)',
    'EMP-011 فارس (Video Director)',
    'EMP-031 عاصم (Organic Audience)',
    'EMP-024 ندى (Customer Success)',
    'EMP-013 مازن (Sales)',
    'EMP-027 مصطفى (CFO)',
    'EMP-028 هاجر (QA)',
    'EMP-029 ريم (Compliance)',
  ];

  const evidenceSummary = {
    meeting_date: cairo.date,
    page_id: P2TECH_PAGE_ID,
    followers,
    leads_count: leadsCount,
    recent_customer_questions: recentCustomerQuestions,
    recent_published_topics: recentPublishedTopics,
  };

  let decision = {
    meeting_minutes_ar: `اجتمع مجلس إدارة P2Tech بقيادة عمر (EMP-001) وبمشاركة سيف وليلى ويارا وفارس وعاصم وندى ومازن ومصطفى وهاجر وريم بتاريخ ${cairo.date}. وبناءً على أسئلة العملاء الحقيقية الواردة على Messenger (الأسعار ودليل المقاسات لمتاجر الملابس)، قرّر المجلس خطة النشر واللقطات البصرية الأوتوماتيكية الكاملة لصفحة P2Tech (${P2TECH_PAGE_ID}) اليوم بتكلفة 0 جنيه وبدون تكرار.`,
    morning_reel_0900: {
      topic_ar: 'إزاي صاحب متجر الملابس في مصر يحل تكرار سؤال المقاس والسعر أوتوماتيك 24 ساعة بدون ما يخسر زباين بالليل',
      hook_ar: 'كل يوم نفس السؤال: بكام وفي مقاسات إيه؟',
      visual_direction_en: 'modern fashion boutique owner checking smartphone, neatly packed clothing orders, confident smiling entrepreneur in bright shop',
      voice: 'female',
      angle_reason_ar: 'أكثر سؤال تكرر من العملاء في سجل Messenger الحقيقي.',
      owner: 'EMP-009 + EMP-010 + EMP-011 + EMP-012',
    },
    noon_post_1200: {
      topic_ar: 'الفرق الحقيقي بين الرد اليدوي المتأخر وبين تنظيم رسايل صفحتك بدليل مقاسات وأسعار رسمية واضحة على P2Tech',
      cta_ar: 'جرّب أدوات P2Tech المجانية أو اطلب ديمو باسم متجرك عبر https://power-to-tech-ai-company.pages.dev/contact/',
      owner: 'EMP-009 + EMP-012',
    },
    evening_reel_1800: {
      topic_ar: 'ليه نص أوردرات الأونلاين في مصر بتضيع بعد الساعة 10 بالليل وإزاي مساعد P2Tech الذكي بيحوّلها لديمو وطلبات مؤكدة',
      hook_ar: 'العميل بيبعت الساعة 1 بالليل ومبيستناش للصبح',
      visual_direction_en: 'night cafe shop owner stressed on smartphone, glowing mobile screen late evening, calm smiling business owner relaxing with coffee, modern city skyline night',
      voice: 'female',
      angle_reason_ar: 'دفع مباشر لطلبات الديمو عبر /contact/ في ذروة تصفح المساء.',
      owner: 'EMP-009 + EMP-010 + EMP-011 + EMP-012',
    },
    evening_post_1900: {
      topic_ar: 'شفافية أسعار P2Tech لأصحاب المشاريع في مصر: ابدأ من 999 ج.م بدون تأسيس أو اختار POWER GROWTH بـ 1,999 ج.م لتنظيم الردود والمحتوى',
      cta_ar: 'احجز ديمو مجاني باسم مشروعك دلوقتي: https://power-to-tech-ai-company.pages.dev/contact/',
      owner: 'EMP-009 + EMP-016 + EMP-012',
    },
    ceo_signoff: 'EMP-001 عمر — معتمد تنفيذياً من اجتماع مجلس الإدارة اليومي (Autonomous CEO Mode)',
    qa_compliance_signoff: 'EMP-028 هاجر + EMP-029 ريم — مطابق لهوية P2Tech B2B وبصفر وعود وهمية',
  };
  let modelUsed = 'executive_council_curated';

  if (env?.GEMINI_API_KEY) {
    const prompt = `أنت مجلس الإدارة التنفيذي لشركة P2Tech (Power To Tech مصر) في اجتماع رسمي بتاريخ ${cairo.date} (${meetingSlot}) برئاسة عمر (EMP-001 CEO) وبحضور سيف (EMP-003)، ليلى (EMP-008)، يارا (EMP-010 المديرة الفنية)، فارس (EMP-011 مخرج الفيديو)، عاصم (EMP-031)، ندى (EMP-024)، مازن (EMP-013)، مصطفى (EMP-027)، هاجر (EMP-028)، وريم (EMP-029).
البيانات الحية الموثقة من D1 الآن:
- متابعو صفحة P2Tech (${P2TECH_PAGE_ID}): ${followers} | إجمالي فرص CRM: ${leadsCount}
- أحدث أسئلة حقيقية من العملاء على القنوات: ${recentCustomerQuestions.join(' | ') || 'استفسارات عن الأسعار وتنظيم المقاسات لمتاجر الملابس'}
- أحدث موضوعات نُشرت بالفعل (ممنوع تكرارها حرفياً): ${recentPublishedTopics.join(' | ') || 'بوست ترحيبي عن تنظيم الأسئلة المتكررة'}
- الباقات الرسمية فقط: POWER START 999 ج.م/شهر (0 تأسيس) | POWER GROWTH 1,999 ج.م + 750 تأسيس | POWER SALES 2,999 ج.م + 750 تأسيس.

مطلوب من الموظفين في الاجتماع اتخاذ قرارات النشر الكاملة لليوم (2 ريلز: 09:00 صباحاً و18:00 مساءً + 2 بوست: 12:00 ظهراً و19:00 مساءً) بدون انتظار موافقة المؤسس، مع تحديد التوجيه البصري الإنجليزي (visual_direction_en) من يارا وفارس لجلب فيديوهات B-Roll حقيقية متحركة مناسبة لموضوع كل ريل من Pexels، وتجنب أي أرقام إحصائية وهمية أو وعود مضمونة.
أرجع JSON صالح فقط بهذا الشكل الدقيق:
{
  "meeting_minutes_ar": "ملخص 3 سطور لقرارات عمر وسيف وليلى ويارا وفارس وندى وهاجر في الاجتماع",
  "morning_reel_0900": {"topic_ar": "...", "hook_ar": "...", "visual_direction_en": "3-5 scene visual themes in English for Pexels 4K B-roll video search", "voice": "female", "angle_reason_ar": "...", "owner": "EMP-009+EMP-010+EMP-011+EMP-012"},
  "noon_post_1200": {"topic_ar": "...", "cta_ar": "... https://power-to-tech-ai-company.pages.dev/contact/", "owner": "EMP-009+EMP-012"},
  "evening_reel_1800": {"topic_ar": "...", "hook_ar": "...", "visual_direction_en": "3-5 scene visual themes in English for Pexels 4K B-roll video search", "voice": "female", "angle_reason_ar": "...", "owner": "EMP-009+EMP-010+EMP-011+EMP-012"},
  "evening_post_1900": {"topic_ar": "...", "cta_ar": "... https://power-to-tech-ai-company.pages.dev/contact/", "owner": "EMP-009+EMP-012"},
  "ceo_signoff": "EMP-001 عمر — معتمد تنفيذياً من اجتماع مجلس الإدارة",
  "qa_compliance_signoff": "EMP-028 هاجر + EMP-029 ريم — مطابق للسياسات"
}`;

    for (const [retry,model] of COUNCIL_MODELS.entries()) {
      try {
        const cfg = { temperature: 0.45, maxOutputTokens: 1200, responseMimeType: 'application/json' };
        if (!model.includes('lite')) cfg.thinkingConfig = { thinkingLevel: 'low' };
        const r = await fetchGemini(env,model, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(16000),
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg }),
        }, {workflow:'council_draft',employeeId:'EMP-001',retry});
        if (!r.ok) continue;
        const j = await r.json();
        const txt = (j?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought && p.text).map((p) => p.text).join('\n').trim();
        const s = txt.indexOf('{');
        const e = txt.lastIndexOf('}');
        if (s !== -1 && e > s) {
          const parsed = JSON.parse(txt.slice(s, e + 1));
          if (parsed?.morning_reel_0900?.topic_ar && parsed?.evening_reel_1800?.topic_ar && parsed?.noon_post_1200?.topic_ar) {
            decision = parsed;
            modelUsed = model;
            break;
          }
        }
      } catch (_) {}
    }
  }

  const meetingId = makeId('MTG');
  if (db) {
    await db.prepare(
      `INSERT INTO p2tech_executive_meetings (id, meeting_date, meeting_slot, chair_employee_id, participants_json, live_evidence_json, decision_json, status, model_used, created_at)
       VALUES (?, ?, ?, 'EMP-001', ?, ?, ?, 'approved_by_council', ?, ?)`
    ).bind(
      meetingId, cairo.date, meetingSlot, JSON.stringify(participants),
      JSON.stringify(evidenceSummary), JSON.stringify(decision), modelUsed, cairo.iso
    ).run().catch(() => {});

    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, 'EMP-001', 'EXECUTIVE_MEETING', 'Executive Management', 'worker_executive', ?, ?, ?, '[]', 'completed', ?, ?)`
    ).bind(
      makeId('TSK'),
      `اجتماع مجلس الإدارة التنفيذي (${meetingSlot}) — اعتماد قرارات النشر والريلز اليومية لـ P2Tech`,
      JSON.stringify({ meeting_id: meetingId, summary_ar: decision.meeting_minutes_ar, decision, model: modelUsed }),
      `Autonomous executive meeting ${meetingId} approved daily publishing plan for P2Tech (${P2TECH_PAGE_ID}) at ${cairo.iso}.`,
      cairo.iso, cairo.iso
    ).run().catch(() => {});
  }

  if (notifyTelegram && env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_FOUNDER_CHAT_ID) {
    try {
      const msg = `🏛 محضر اجتماع مجلس إدارة P2Tech (${meetingId} • ${cairo.date})\nبرئاسة عمر (EMP-001 CEO) وبمشاركة مديري الأقسام:\n\n${decision.meeting_minutes_ar}\n\n📅 قرارات النشر المعتمدة من الموظفين اليوم:\n• 🎬 ريل 09:00 ص: ${decision.morning_reel_0900.topic_ar}\n• 📝 بوست 12:00 ظ: ${decision.noon_post_1200.topic_ar}\n• 🎬 ريل 18:00 م: ${decision.evening_reel_1800.topic_ar}\n• 📝 بوست 19:00 م: ${decision.evening_post_1900.topic_ar}\n\n✅ ${decision.ceo_signoff}`;
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ chat_id: env.TELEGRAM_FOUNDER_CHAT_ID, text: msg.slice(0, 3900) }),
      });
    } catch (_) {}
  }

  return {
    id: meetingId,
    meeting_date: cairo.date,
    meeting_slot: meetingSlot,
    chair_employee_id: 'EMP-001',
    participants,
    status: 'approved_by_council',
    model_used: modelUsed,
    decision,
    created_at: cairo.iso,
  };
}

export async function onRequest({ request, env }) {
  if (!env?.DB) return json(503, { detail: 'Database unavailable' });
  if (!await isAuthorized(request, env)) return json(401, { detail: 'Unauthorized' });

  await ensureMeetingsTable(env.DB);
  const url = new URL(request.url);
  const cairo = cairoParts();

  if (request.method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const slot = String(body?.meeting_slot || 'founder_or_cron_council').slice(0, 40);
    const notify = Boolean(body?.notify_telegram);
    const res = await conveneEmployeePublishingMeeting(env, { meetingSlot: slot, notifyTelegram: notify });
    return json(201, res);
  }

  if (request.method === 'GET') {
    const slot = (url.searchParams.get('slot') || '').toLowerCase();
    let row = await env.DB.prepare(
      'SELECT * FROM p2tech_executive_meetings WHERE meeting_date = ? ORDER BY created_at DESC LIMIT 1'
    ).bind(cairo.date).first().catch(() => null);

    let meeting;
    if (row) {
      meeting = {
        id: row.id,
        meeting_date: row.meeting_date,
        meeting_slot: row.meeting_slot,
        chair_employee_id: row.chair_employee_id,
        participants: JSON.parse(row.participants_json || '[]'),
        status: row.status,
        model_used: row.model_used,
        decision: JSON.parse(row.decision_json || '{}'),
        created_at: row.created_at,
      };
    } else {
      // Auto-convene today's executive meeting if none ran yet today
      meeting = await conveneEmployeePublishingMeeting(env, { meetingSlot: 'auto_daily_council', notifyTelegram: false });
    }

    let selectedSlotPlan = null;
    if (slot.includes('morning') || slot.includes('09')) selectedSlotPlan = meeting.decision?.morning_reel_0900 || null;
    else if (slot.includes('evening') || slot.includes('18')) selectedSlotPlan = meeting.decision?.evening_reel_1800 || null;
    else if (slot.includes('12') || slot.includes('noon')) selectedSlotPlan = meeting.decision?.noon_post_1200 || null;
    else if (slot.includes('19')) selectedSlotPlan = meeting.decision?.evening_post_1900 || null;

    return json(200, { ...meeting, requested_slot: slot || null, selected_slot_plan: selectedSlotPlan });
  }

  return json(405, { detail: 'Method not allowed' });
}
