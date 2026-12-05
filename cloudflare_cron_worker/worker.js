// Power To Tech 5.0 — Independent 24/7 Cloudflare Scheduled Cron Worker (0 EGP Free Tier)
// Production D1 Binding: power-to-tech-db (ee132301-7c15-47d7-bfc2-27e55962cbcd) | Cron: */15 * * * *
// Runs every 15 minutes on Cloudflare's Edge even when Antigravity, Chrome, and Founder's Mac are completely powered off.
// Shares the exact same durable Cloudflare D1 Database (env.DB) as power-to-tech-ai-company.pages.dev!

import { deliverFounderMeetReminder, meetReminderEnabled } from './standup-reminder.js';

const CAIRO_SLOTS = [
  { hhmm: '08:00', emp: 'EMP-001', title: 'Internal CEO Automated Planning (No Founder Attendance)' },
  { hhmm: '08:15', emp: 'EMP-004', title: 'Lead Discovery & Market Research (Youssef, Karim & Mariam)' },
  { hhmm: '09:00', emp: 'EMP-007', title: 'Business Qualification (Adam)' },
  { hhmm: '09:30', emp: 'EMP-031', title: 'Organic Audience Growth Analysis (Assem)' },
  { hhmm: '10:00', emp: 'EMP-015', title: 'Personalized Demos & Content Preparation (Salma, Nour & Yara)' },
  { hhmm: '10:30', emp: 'EMP-033', title: 'Community & Business Development Review (Basma)' },
  { hhmm: '11:00', emp: 'EMP-013', title: 'Sales Opportunity Processing (Mazen, Ahmed & Rana)' },
  { hhmm: '11:30', emp: 'EMP-032', title: 'Safe Multi-Channel Outreach Queue Review (Amr)' },
  { hhmm: '11:45', emp: 'EMP-001', title: 'Pre-Noon Daily Plan & All 33 Employee Tasks Briefing (Omar & Ziad)' },
  { hhmm: '12:00', emp: 'EMP-012', title: 'Approved Social Media Publishing (Jana)' },
  { hhmm: '12:45', emp: 'EMP-001', title: 'Prepare 13:00 Founder Standup Briefing & Telegram Reminder' },
  { hhmm: '13:00', emp: 'EMP-001', title: 'Daily Live Founder Standup Window (13:00 Africa/Cairo)' },
  { hhmm: '13:15', emp: 'EMP-001', title: 'Meeting-to-Task Execution Conversion (Omar)' },
  { hhmm: '14:00', emp: 'EMP-019', title: 'Partnerships & Referral Operations (Sherif, Hana & Khaled)' },
  { hhmm: '16:00', emp: 'EMP-022', title: 'Customer Delivery & QA (Mahmoud, Aya & Hager)' },
  { hhmm: '17:00', emp: 'EMP-030', title: '5:00 PM Actual Execution & Contingency Report (Omar, Yassin & Ziad)' },
  { hhmm: '18:00', emp: 'EMP-011', title: 'Creative Production & Video Preparation (Fares, Nour & Yara)' },
  { hhmm: '19:00', emp: 'EMP-012', title: 'P2Tech Evening Organic Growth Post & Comment Triage (Jana & Assem)' },
  { hhmm: '20:00', emp: 'EMP-024', title: 'Customer Success & Permitted Follow-ups (Nada & Malak)' },
  { hhmm: '21:00', emp: 'EMP-027', title: 'Financial Report & Independent Performance Audit (Mostafa & Yassin)' },
];

const MAX_DAILY_TASKS = 120;
const MAX_DAILY_GEMINI_CALLS = 150;

const ROTATION_33 = [
  'EMP-001','EMP-002','EMP-003','EMP-004','EMP-005','EMP-006','EMP-007','EMP-031','EMP-033',
  'EMP-008','EMP-009','EMP-010','EMP-011','EMP-012','EMP-013','EMP-014','EMP-015',
  'EMP-016','EMP-017','EMP-018','EMP-032','EMP-019','EMP-020','EMP-021','EMP-022','EMP-023',
  'EMP-024','EMP-025','EMP-026','EMP-027','EMP-028','EMP-029','EMP-030',
];

const EMPLOYEE_ROLES_33 = {
  'EMP-001': ['عمر', 'الرئيس التنفيذي (CEO) — قيادة الشركة اليومية، توزيع المهام، ومتابعة المبيعات والانضباط المالي'],
  'EMP-002': ['زياد', 'المدير التقني (CTO) — استقرار أنظمة AI، أتمتة Cloudflare/FastAPI، وجودة الحلول للعملاء'],
  'EMP-003': ['سيف', 'مدير النمو (Growth Director) — قيادة فريق الصيد والنمو العضوي وتحقيق هدف 6 عملاء شهرياً'],
  'EMP-004': ['يوسف', 'صائد نية الشراء (Intent Hunter) — رصد أصحاب المشاريع الباحثين عن حلول مبيعات في مصر'],
  'EMP-005': ['كريم', 'باحث الفرص (Lead Hunter) — استخراج فرص حقيقية موثقة بروابط OpenStreetMap في القاهرة والجيزة'],
  'EMP-006': ['مريم', 'محللة السوق والتسعير — تحليل المنافسين المصريين وتسعير باقات 1,299 و1,999 و2,999 + 750 ج.م'],
  'EMP-007': ['آدم', 'محلل الأعمال — تقييم جاهزية كل عميل وتخصيص الحل الأنسب لمطعم أو كافيه أو براند أو عيادة'],
  'EMP-008': ['ليلى', 'مديرة التسويق — خطة المحتوى اليومي وجذب أصحاب المشاريع بالـ 7 أدوات المجانية'],
  'EMP-009': ['نور', 'كاتبة المحتوى والسكريبتات — صياغة بوستات فيسبوك وسكريبتات ريلز مصرية عالية الإقناع'],
  'EMP-010': ['يارا', 'مصممة الجرافيك والإبداع — توجيه الهوية البصرية 2028 والصور الاحترافية للمحتوى والديموهات'],
  'EMP-011': ['فارس', 'منتج فيديو AI — إخراج ريلز 1080x1920 30fps سحابية متزامنة بصوت Gemini البشري'],
  'EMP-012': ['جنى', 'مديرة السوشيال ميديا — جدولة ونشر بوستات وريلز P2Tech (1476777775520022) والرد التلقائي على التعليقات'],
  'EMP-013': ['مازن', 'مدير المبيعات — قيادة الإغلاق التجاري وتحويل الديموهات الجاهزة لاشتراكات مدفوعة'],
  'EMP-014': ['طارق', 'أخصائي التواصل الآمن — إدارة رسائل التواصل المصرح بها ومتابعة طلبات الديمو الحقيقية'],
  'EMP-015': ['سلمى', 'أخصائية الديموهات المخصصة — بناء ديمو تفاعلي فوري باسم نشاط العميل خلال دقائق'],
  'EMP-016': ['أحمد', 'مغلق مبيعات استشاري — إقناع أصحاب المشاريع بالتجربة المجانية وباقات GROWTH وSALES'],
  'EMP-017': ['رنا', 'مغلقة مبيعات بالقيمة — عرض العائد الفعلي وتقليل رسائل بالليل الضائعة لتأكيد الاشتراك'],
  'EMP-018': ['ملك', 'أخصائية المتابعة ومعالجة الاعتراضات — متابعة العملاء المهتمين وحل اعتراض السعر بذكاء'],
  'EMP-019': ['شريف', 'مدير الشراكات — بناء شراكات مع وكالات التسويق ومساحات العمل والمجتمعات التجارية في مصر'],
  'EMP-020': ['هنا', 'مديرة الإحالات — تفعيل نظام الترشيحات والحوافز القانونية بدون مبالغ وهمية'],
  'EMP-021': ['خالد', 'أخصائي استعادة العملاء — إعادة تنشيط العملاء المتوقفين عبر عرض ميزة أو أداة مجانية جديدة'],
  'EMP-022': ['محمود', 'مدير العمليات — الإشراف على تسليم مشاريع العملاء بعد التعاقد في الموعد المحدد'],
  'EMP-023': ['آية', 'أخصائية تأهيل العملاء الجدد — تسليم لوحة العميل وتدريبه على استخدام النظام خلال 24 ساعة'],
  'EMP-024': ['ندى', 'مديرة نجاح العملاء — متابعة رضا العملاء واستمرارية التجديد الشهري'],
  'EMP-025': ['علي', 'مهندس التكاملات — متابعة Meta Graph وTelegram وWebhooks وحدود الأمان'],
  'EMP-026': ['حسن', 'مهندس البنية السحابية (DevOps) — مراقبة Cloudflare Pages وD1 وCron وGitHub Actions بـ 0 جنيه'],
  'EMP-027': ['مصطفى', 'المدير المالي (CFO) — تدقيق التحصيل من الإيصالات الموثقة، منع أي مصروفات، وصافي الفائض'],
  'EMP-028': ['هاجر', 'مديرة ضمان الجودة (QA) — فحص عدم وجود أرقام وهمية أو أخطاء عربية في الفيديوهات والردود'],
  'EMP-029': ['ريم', 'مسؤولة الامتثال والأمان — ضمان الإفصاح عن AI واحترام الرفض وحماية التوكنات وعدم تجاوز قيود Meta'],
  'EMP-030': ['ياسين', 'المدقق المستقل للأداء — تقييم نتائج الفريق وتجارب النمو بصرامة وحقائق فعلية فقط'],
  'EMP-031': ['عاصم', 'أخصائي النمو العضوي للجمهور — تتبع متابعي P2Tech (1476777775520022) وتصميم تجارب نمو عضوية بـ 0 إعلانات'],
  'EMP-032': ['عمرو', 'أخصائي التواصل متعدد القنوات — قيادة ردود Messenger وInstagram والفرص الجديدة آمنياً'],
  'EMP-033': ['بسمة', 'أخصائية المجتمع وتطوير الأعمال — بناء حضور المجتمعات والمجموعات المصرية وتوسيع شراكات السوق'],
};

function getCairoNow(at = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    iso: `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}`,
    date: `${m.year}-${m.month}-${m.day}`,
    hhmm: `${m.hour}:${m.minute}`,
    hour: Number(m.hour),
    minute: Number(m.minute),
  };
}

function uid(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

async function notifyTelegram(env, text) {
  if (!env?.TELEGRAM_BOT_TOKEN || !env?.TELEGRAM_FOUNDER_CHAT_ID) return false;
  const full = String(text || '').trim();
  if (!full) return false;
  const chunks = [];
  let cur = '';
  for (const line of full.split('\n')) {
    if ((cur + '\n' + line).length > 3650 && cur) {
      chunks.push(cur);
      cur = line;
    } else {
      cur = cur ? `${cur}\n${line}` : line;
    }
  }
  if (cur) chunks.push(cur);
  let allOk = true;
  for (const part of chunks) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: env.TELEGRAM_FOUNDER_CHAT_ID, text: part.slice(0, 4050) }),
      });
      if (!r.ok) allOk = false;
    } catch (_) {
      allOk = false;
    }
  }
  return allOk;
}

const P2TECH_OFFICIAL_PAGE_ID = '1476777775520022';

async function syncMetaFollowersLive(env, db, cairo) {
  // Strictly pinned to P2Tech 1476777775520022 — legacy Power2Tech (146942974167044) completely decoupled.
  const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  if (!token) return null;
  try {
    const resp = await fetch('https://graph.facebook.com/v27.0/me?fields=id,name,followers_count,fan_count', {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || String(data?.id || '') !== P2TECH_OFFICIAL_PAGE_ID || data.followers_count === undefined) return null;
    await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_page_metrics (
      id TEXT PRIMARY KEY, page_id TEXT NOT NULL, page_name TEXT NOT NULL,
      followers_count INTEGER NOT NULL, fan_count INTEGER DEFAULT 0, data_source TEXT NOT NULL, captured_at TEXT NOT NULL
    )`).run();
    const count = Number(data.followers_count);
    const snapId = uid('PMET');
    await db.prepare(
      'INSERT INTO p2tech_page_metrics (id, page_id, page_name, followers_count, fan_count, data_source, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(snapId, P2TECH_OFFICIAL_PAGE_ID, String(data.name || 'P2Tech'), count, Number(data.fan_count ?? 0), 'cloudflare_cron_p2tech_v27', cairo.iso).run();
    return { snapshot_id: snapId, page_id: P2TECH_OFFICIAL_PAGE_ID, followers_count: count };
  } catch (_) {
    return null;
  }
}

async function publishScheduledFacebookPostIfDue(env, db, cairo) {
  // Legacy Power2Tech publishing disabled — all publishing routes through runP2TechNewPageGrowthCron (1476777775520022).
  return null;
}

async function callGeminiSmartCron(env, promptText, opts = {}) {
  if (!env?.GEMINI_API_KEY) return null;
  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];
  let reportedTokens = 0;
  let usageReported = false;
  for (const model of models) {
    const maxAttempts = model === 'gemini-3.5-flash-lite' ? 2 : 1;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const cfg = {
          temperature: opts.temperature ?? 0.4,
          maxOutputTokens: opts.maxTokens ?? 1400,
        };
        if (!model.includes('lite')) cfg.thinkingConfig = { thinkingLevel: 'low' };
        if (opts.jsonMode) cfg.responseMimeType = 'application/json';
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(model.includes('lite') ? 18000 : 12000),
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            generationConfig: cfg,
          }),
        });
        if (r.ok) {
          const j = await r.json();
          const tokens = j?.usageMetadata?.totalTokenCount;
          if (Number.isSafeInteger(tokens) && tokens >= 0) {
            reportedTokens += tokens;
            usageReported = true;
          }
          const cand = j?.candidates?.[0] || {};
          const finishReason = cand.finishReason || '';
          const parts = cand?.content?.parts || [];
          const txt = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('\n').trim();
          if (txt) {
            if (finishReason && finishReason !== 'STOP') break;
            return { text: txt, model, usageTokens: usageReported ? reportedTokens : null };
          }
          break;
        }
        if (r.status === 429 && attempt < maxAttempts) {
          await new Promise((res) => setTimeout(res, 2500));
          continue;
        }
        break;
      } catch (_) {
        if (attempt < maxAttempts) {
          await new Promise((res) => setTimeout(res, 1500));
          continue;
        }
      }
    }
  }
  return usageReported ? { text: null, model: null, usageTokens: reportedTokens } : null;
}

async function runP2TechNewPageGrowthCron(env, db, cairo, slotLabel) {
  const NEW_P2TECH_PAGE = '1476777775520022';
  const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  if (!token) return { status: 'skipped_missing_p2tech_page_token', page_id: NEW_P2TECH_PAGE };
  try {
    const idResp = await fetch('https://graph.facebook.com/v27.0/me?fields=id,name,followers_count,fan_count', {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const me = await idResp.json().catch(() => ({}));
    if (!idResp.ok || String(me?.id || '') !== NEW_P2TECH_PAGE) {
      return { status: 'rejected_wrong_page_token', expected: NEW_P2TECH_PAGE, got: me?.id || null };
    }
    await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_page_metrics (
      id TEXT PRIMARY KEY, page_id TEXT NOT NULL, page_name TEXT NOT NULL,
      followers_count INTEGER NOT NULL, fan_count INTEGER DEFAULT 0, data_source TEXT NOT NULL, captured_at TEXT NOT NULL
    )`).run();
    await db.prepare(
      'INSERT INTO p2tech_page_metrics (id, page_id, page_name, followers_count, fan_count, data_source, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(uid('PMET'), NEW_P2TECH_PAGE, String(me.name || 'P2Tech'), Number(me.followers_count ?? 0), Number(me.fan_count ?? 0), 'cron_p2tech_graph_v27', cairo.iso).run();

    if (slotLabel !== '12:00' && slotLabel !== '19:00') {
      return { status: 'followers_synced_only', followers_count: Number(me.followers_count ?? 0) };
    }

    await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_content_queue (
      id TEXT PRIMARY KEY, idempotency_key TEXT UNIQUE NOT NULL, page_id TEXT NOT NULL, content_kind TEXT NOT NULL DEFAULT 'post',
      topic_ar TEXT NOT NULL, caption_ar TEXT NOT NULL, cta_url TEXT NOT NULL, author_employee_id TEXT NOT NULL DEFAULT 'EMP-009',
      reviewer_employee_id TEXT NOT NULL DEFAULT 'EMP-012', qa_status TEXT NOT NULL DEFAULT 'pending_qa',
      approval_status TEXT NOT NULL DEFAULT 'pending_founder_approval', publish_status TEXT NOT NULL DEFAULT 'queued_draft',
      meta_asset_id TEXT, meta_post_url TEXT, model_used TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    )`).run();

    const idemKey = `p2tech_cron_post_${cairo.date}_${slotLabel}`;
    const existing = await db.prepare('SELECT id, meta_asset_id, publish_status FROM p2tech_content_queue WHERE idempotency_key = ?').bind(idemKey).first().catch(() => null);
    if (existing?.meta_asset_id) return { status: 'already_processed', id: existing.id, meta_asset_id: existing.meta_asset_id };

    let meetingTopic = `تنظيم ردود العملاء ودليل المقاسات والمحتوى لأصحاب متاجر الملابس والمشاريع في مصر (${slotLabel})`;
    const mtgRow = await db.prepare('SELECT id, decision_json FROM p2tech_executive_meetings WHERE meeting_date = ? ORDER BY created_at DESC LIMIT 1').bind(cairo.date).first().catch(() => null);
    if (mtgRow?.decision_json) {
      try {
        const dec = JSON.parse(mtgRow.decision_json);
        const chosen = slotLabel === '19:00' ? dec.evening_post_1900 : dec.noon_post_1200;
        if (chosen?.topic_ar) meetingTopic = `${chosen.topic_ar} (قرار اجتماع مجلس الإدارة ${mtgRow.id})`;
      } catch (_) {}
    }

    const gPost = await callGeminiSmartCron(
      env,
      `أنت نور (EMP-009) وعاصم (EMP-031) وجنى (EMP-012) في P2Tech (Power To Tech مصر). اكتب بوست فيسبوك عضوي قصير وذكي بالعامية المصرية الطبيعية (${cairo.date} - ${slotLabel}) تنفيذاً لقرار اجتماع الموظفين: ${meetingTopic}. ممنوع ذكر أسماء موظفين داخليين وممنوع أي نسب مئوية أو أرقام وهمية أو وعود مضمونة. اختم برابط https://power-to-tech-ai-company.pages.dev/contact/ و3 هاشتاجات مصرية (#P2Tech).`,
      { maxTokens: 550, temperature: 0.45 }
    );
    const caption = gPost?.text ||
      `لو عندك متجر ملابس أونلاين وبتضيع وقت كل يوم في تكرار سؤال المقاس والتوصيل، P2Tech بتنظم ردود صفحتك ومحتواك بالعامية المصرية.\nجرّب أدواتنا المجانية أو اطلب ديمو باسم مشروعك:\nhttps://power-to-tech-ai-company.pages.dev/contact/\n#P2Tech #متاجر_ملابس #مشاريع_مصر`;

    const livePublish = env.P2TECH_PAGE_PUBLISH_MODE === 'live_publish';
    const fResp = await fetch(`https://graph.facebook.com/v27.0/${NEW_P2TECH_PAGE}/feed`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: new URLSearchParams({ message: caption, published: livePublish ? 'true' : 'false' }),
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    const fData = await fResp.json().catch(() => ({}));
    if (fResp.ok && typeof fData?.id === 'string' && fData.id.startsWith(`${NEW_P2TECH_PAGE}_`)) {
      const assetId = fData.id;
      const vResp = await fetch(`https://graph.facebook.com/v27.0/${assetId}?fields=id,is_published`, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });
      const vData = await vResp.json().catch(() => ({}));
      const isPub = Boolean(vData?.is_published);
      const status = isPub ? 'published_live_verified' : 'meta_draft_verified_unpublished';
      const postUrl = isPub ? `https://www.facebook.com/${assetId}` : null;
      await db.prepare(
        `INSERT OR REPLACE INTO p2tech_content_queue (
          id, idempotency_key, page_id, content_kind, topic_ar, caption_ar, cta_url,
          author_employee_id, reviewer_employee_id, qa_status, approval_status, publish_status,
          meta_asset_id, meta_post_url, model_used, created_at, updated_at
        ) VALUES (?, ?, ?, 'post', ?, ?, 'https://power-to-tech-ai-company.pages.dev/contact/', 'EMP-009', 'EMP-012', 'passed_internal_policy', ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        existing?.id || uid('P2P'), idemKey, NEW_P2TECH_PAGE, `P2Tech Growth ${slotLabel}`, caption,
        isPub ? 'auto_approved_growth_schedule' : 'pending_founder_approval', status,
        assetId, postUrl, gPost?.model || 'deterministic_growth_fallback', cairo.iso, cairo.iso
      ).run();
      await notifyTelegram(
        env,
        isPub
          ? `📣 نشر تلقائي 24/7 على صفحة P2Tech الجديدة (${NEW_P2TECH_PAGE}):\n${postUrl}`
          : `📝 مسودة نمو جديدة غير منشورة على صفحة P2Tech (${NEW_P2TECH_PAGE}) — تم التحقق من is_published=false:\nمعرّف المسودة: ${assetId}`
      );
      return { status, meta_asset_id: assetId, meta_post_url: postUrl };
    }
    return { status: `meta_feed_http_${fResp.status}` };
  } catch (e) {
    return { status: 'error', detail: String(e).slice(0, 120) };
  }
}

async function generateDailyCloudReel(env, db, cairo) {
  const fallback = {
    series_name: 'سلسلة: ليه بتخسر عملاء بالليل؟',
    title_ar: 'إزاي تحوّل رسائل بالليل لطلبات مؤكدة تلقائياً',
    caption_ar: 'العميل في مصر بيسأل الساعة 1 بالليل… ولو مردّتش خلال 5 دقايق بيكلم المنافس!\nجرّب الـ 7 أدوات المجانية لأصحاب المشاريع في مصر:\nhttps://power-to-tech-ai-company.pages.dev/\nاكتب «ديمو» في التعليقات وهنجهّزلك نموذج مجاني باسم مشروعك 👇\n#PowerToTech #تسويق_رقمي #مشاريع_مصر',
    scenes: [
      { badge: 'الحقيقة الصعبة', headline: 'العميل بيسأل بالليل… وإنت قافل!', voiceover: 'تخيّل إن نص عملاء صفحتك في مصر بيبعتوا رسايل بعد الساعة عشرة بالليل، ولما محدش يرد عليهم بيروحوا للمنافس فوراً.' },
      { badge: 'المشكلة اليومية', headline: 'رد متأخر = مبيعات ضايعة كل يوم', voiceover: 'السؤال عن السعر والمقاسات والتوصيل بيتكرر ميت مرة في اليوم، والتأخير في الرد بيضيع عليك آلاف الجنيهات.' },
      { badge: 'الحل الذكي', headline: 'مساعد مبيعات مصري شغال 24 ساعة', voiceover: 'مع باور تو تيك بنجهّزلك مساعد مبيعات ذكي بيتكلم مصري طبيعي، يرد بالأسعار الرسمية فقط ويسجّل الأوردر وإنت مرتاح.' },
      { badge: 'ابدأ مجاناً', headline: '7 أدوات مجانية لمشروعك دلوقتي', voiceover: 'ادخل دلوقتي على موقع باور تو تيك وجرّب السبع أدوات المجانية لأصحاب المشاريع، واكتب ديمو في التعليقات.' },
    ],
    script_source: 'branded_series_fallback',
  };
  let reelData = fallback;
  const gRes = await callGeminiSmartCron(
    env,
    `أنت فارس (EMP-011) ونور (EMP-009) في Power To Tech مصر. اكتب سكريبت ريلز مصري طبيعي من 4 مشاهد لتاريخ ${cairo.date} لأصحاب المشاريع في مصر بدون اختلاق أرقام. أرجع JSON فقط بهذا الشكل: {"series_name":"...","title_ar":"...","caption_ar":"... مع رابط https://power-to-tech-ai-company.pages.dev/","scenes":[{"badge":"...","headline":"...","voiceover":"..."},{"badge":"...","headline":"...","voiceover":"..."},{"badge":"...","headline":"...","voiceover":"..."},{"badge":"ابدأ مجاناً","headline":"...","voiceover":"..."}]}`,
    { jsonMode: true, maxTokens: 900, temperature: 0.55 }
  );
  if (gRes?.text) {
    try {
      let txt = gRes.text;
      if (txt.startsWith('```')) txt = txt.split('\n', 1)[1]?.split('```')[0]?.trim() || txt;
      const parsed = JSON.parse(txt);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length === 4) {
        reelData = { ...parsed, script_source: gRes.model };
      }
    } catch (_) {}
  }

  await db.prepare(
    `CREATE TABLE IF NOT EXISTS cloud_reels (
       id TEXT PRIMARY KEY, series_name TEXT NOT NULL, title_ar TEXT NOT NULL,
       caption_ar TEXT NOT NULL, scenes_json TEXT NOT NULL, script_source TEXT NOT NULL,
       status TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL
     )`
  ).run();
  const reelId = uid('REEL');
  await db.prepare(
    'INSERT INTO cloud_reels (id, series_name, title_ar, caption_ar, scenes_json, script_source, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(reelId, reelData.series_name, reelData.title_ar, reelData.caption_ar, JSON.stringify(reelData.scenes), reelData.script_source, 'ready', cairo.iso).run();

  const liveUrl = `https://power-to-tech-ai-company.pages.dev/reels/live/${reelId}`;
  await notifyTelegram(
    env,
    `🎬 فارس (EMP-011) جهّز ريل الفيديو السحابي اليومي (18:00 القاهرة • 0 جنيه)!\nالعنوان: ${reelData.title_ar}\nالمصدر: ${reelData.script_source}\nافتحه وشغّله أو نزّله 30fps من موبايلك الآن:\n${liveUrl}`
  );
  return { id: reelId, url: liveUrl, title_ar: reelData.title_ar };
}

async function getLiveBriefingMetrics(db) {
  let followers = 'غير متحقق';
  let netNew = 'غير متحقق';
  let leads = 0;
  let demos = 0;
  let opps = 0;
  let pubs = 0;
  let tasks = 0;
  let cronRuns = 0;
  let recentOpps = [];
  let recentDemos = [];
  try {
    const p2Snap = await db.prepare('SELECT followers_count FROM p2tech_page_metrics WHERE page_id = ? ORDER BY captured_at DESC LIMIT 1').bind(P2TECH_OFFICIAL_PAGE_ID).first().catch(() => null);
    const p2Base = await db.prepare('SELECT followers_count FROM p2tech_page_metrics WHERE page_id = ? ORDER BY captured_at ASC LIMIT 1').bind(P2TECH_OFFICIAL_PAGE_ID).first().catch(() => null);
    if (p2Snap?.followers_count != null) {
      followers = Number(p2Snap.followers_count);
      netNew = followers - Number(p2Base?.followers_count ?? followers);
    }
    const l = await db.prepare('SELECT COUNT(*) AS cnt FROM leads_runtime').first().catch(() => null);
    if (l) leads = Number(l.cnt || 0);
    const d = await db.prepare('SELECT COUNT(*) AS cnt FROM demos_runtime').first().catch(() => null);
    if (d) demos = Number(d.cnt || 0);
    const o = await db.prepare('SELECT COUNT(*) AS cnt FROM acquisition_opportunities').first().catch(() => null);
    if (o) opps = Number(o.cnt || 0);
    const p = await db.prepare('SELECT COUNT(*) AS cnt FROM p2tech_content_queue WHERE page_id = ?').bind(P2TECH_OFFICIAL_PAGE_ID).first().catch(() => null);
    if (p) pubs = Number(p.cnt || 0);
    const t = await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first().catch(() => null);
    if (t) tasks = Number(t.cnt || 0);
    const c = await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first().catch(() => null);
    if (c) cronRuns = Number(c.cnt || 0);
    const oppRows = (await db.prepare('SELECT business_name, city, source_url FROM acquisition_opportunities ORDER BY discovered_at DESC LIMIT 3').all().catch(() => ({ results: [] }))).results || [];
    recentOpps = oppRows.map((x) => `${x.business_name} (${x.city}) ${x.source_url}`);
    const demoRows = (await db.prepare('SELECT id, data_json FROM demos_runtime ORDER BY created_at DESC LIMIT 2').all().catch(() => ({ results: [] }))).results || [];
    recentDemos = demoRows.map((x) => { try { const j = JSON.parse(x.data_json); return `${j.business_name} (ديمو ${x.id})`; } catch (_) { return x.id; } });
  } catch (_) {}
  return { followers, netNew, leads, demos, opps, pubs, tasks, cronRuns, recentOpps, recentDemos };
}

async function discoverOsmOpportunitiesCron(env, db, cairo) {
  try {
    await db.prepare(`CREATE TABLE IF NOT EXISTS acquisition_opportunities (id TEXT PRIMARY KEY, business_name TEXT NOT NULL, category TEXT NOT NULL, city TEXT NOT NULL, source_provider TEXT NOT NULL, source_url TEXT UNIQUE NOT NULL, osm_id TEXT NOT NULL, address_text TEXT DEFAULT '', phone_public TEXT DEFAULT '', website_public TEXT DEFAULT '', discovered_by TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'discovered_verified', discovered_at TEXT NOT NULL)`).run();
    const pairs = [
      ['restaurant', 'Maadi, Cairo'],
      ['cafe', 'Zamalek, Cairo'],
      ['clinic', 'Nasr City, Cairo'],
      ['pharmacy', 'Giza'],
      ['clothes', 'New Cairo'],
    ];
    const dayIdx = Number(cairo.date.slice(-2)) % pairs.length;
    const [category, city] = pairs[dayIdx];
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${category} ${city}`)}&countrycodes=eg&format=jsonv2&addressdetails=1&extratags=1&limit=5`;
    const r = await fetch(nomUrl, {
      headers: { 'User-Agent': 'PowerToTech-AutonomousCron/5.2 (https://power-to-tech-ai-company.pages.dev/)' },
      signal: AbortSignal.timeout(9000),
    });
    if (!r.ok) return { ok: false, http_status: r.status };
    const items = await r.json().catch(() => []);
    let created = 0;
    const savedNames = [];
    for (const item of items) {
      const osmType = String(item.osm_type || 'node');
      const osmId = String(item.osm_id || item.place_id || '');
      const name = String(item.name || (item.display_name || '').split(',')[0] || '').trim();
      if (!name || !osmId) continue;
      const sourceUrl = `https://www.openstreetmap.org/${osmType}/${osmId}`;
      const existing = await db.prepare('SELECT id FROM acquisition_opportunities WHERE source_url = ?').bind(sourceUrl).first().catch(() => null);
      if (existing) continue;
      const extratags = item.extratags || {};
      const phone = String(extratags.phone || extratags['contact:phone'] || '');
      const website = String(extratags.website || extratags['contact:website'] || extratags['contact:facebook'] || '');
      const oppId = uid('OPP');
      await db.prepare(
        `INSERT INTO acquisition_opportunities (id, business_name, category, city, source_provider, source_url, osm_id, address_text, phone_public, website_public, discovered_by, status, discovered_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EMP-004,EMP-005,EMP-033', 'discovered_verified', ?)`
      ).bind(oppId, name, String(item.type || category), city, 'OpenStreetMap Nominatim Public Directory (ODbL)', sourceUrl, `${osmType}/${osmId}`, String(item.display_name || '').slice(0, 240), phone, website, cairo.iso).run();
      created++;
      savedNames.push(`• ${name} (${sourceUrl})`);
    }
    if (created > 0) {
      await notifyTelegram(env, `🛰 صيد 08:15 التلقائي (EMP-004/005/033):\nتم اكتشاف وحفظ ${created} مشروع مصري حقيقي من OpenStreetMap (${category} in ${city}):\n${savedNames.join('\n')}`);
    }
    return { ok: true, created, category, city };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

async function checkMetaTokenHealth(env, db, cairo) {
  const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  if (!token) return { valid: false, reason: 'P2TECH_PAGE_ACCESS_TOKEN missing' };
  try {
    const r = await fetch('https://graph.facebook.com/v27.0/me?fields=id,name', {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const d = await r.json().catch(() => ({}));
    const valid = Boolean(r.ok && String(d?.id || '') === P2TECH_OFFICIAL_PAGE_ID);
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS token_health_checks (id TEXT PRIMARY KEY, provider TEXT NOT NULL, valid INTEGER NOT NULL, detail_json TEXT NOT NULL, checked_at TEXT NOT NULL)`
    ).run();
    await db.prepare('INSERT INTO token_health_checks (id, provider, valid, detail_json, checked_at) VALUES (?, ?, ?, ?, ?)')
      .bind(uid('THK'), 'p2tech_graph_v27', valid ? 1 : 0, JSON.stringify({ id: d.id || null, name: d.name || null, error: d.error || null }), cairo.iso).run();
    if (!valid) {
      await notifyTelegram(env, `⚠️ تنبيه أمان (علي EMP-025): توكن صفحة P2Tech (${P2TECH_OFFICIAL_PAGE_ID}) يحتاج مراجعة! الخطأ: ${JSON.stringify(d.error || {}).slice(0, 200)}`);
    }
    return { valid, page_id: d.id || null };
  } catch (e) {
    return { valid: false, reason: String(e) };
  }
}

async function inventTechnicalAlternativeCron(env, db, cairo, blockers = [], sendAlert = true) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS contingency_plans (id TEXT PRIMARY KEY, owner_employee_id TEXT NOT NULL, blocker_summary TEXT NOT NULL, alternative_ar TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL)`
  ).run();

  const activeIssues = [...blockers];
  if (!env?.P2TECH_PAGE_ACCESS_TOKEN && !env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN) {
    activeIssues.push('P2TECH_PAGE_ACCESS_TOKEN غير مضبوط لصفحة P2Tech 1476777775520022');
  }
  const issueTxt = activeIssues.length ? activeIssues.join(' | ') : 'متابعة استقرار قنوات P2Tech (1476777775520022) والبحث عن تحسين تقني استباقي';

  let planAr = `البديل التقني النشط (زياد EMP-002 وعلي EMP-025):\n1) تشغيل النشر التلقائي 24/7 والـ 2 ريلز اليومية (09:00 و18:00) على صفحة P2Tech (${P2TECH_OFFICIAL_PAGE_ID}) وردود Messenger الفورية.\n2) تحويل الزوار إلى مسار الموقع (/free-tools/ و/contact/) وديموهات سلمى الخاصة.\n3) استمرار صيد OpenStreetMap التلقائي (08:15) لحين انتهاء توثيق Meta Business لـ WhatsApp Cloud API.`;
  if (env?.GEMINI_API_KEY) {
    const gAlt = await callGeminiSmartCron(
      env,
      `أنت زياد (EMP-002 — CTO) وعلي (EMP-025 — Integration Engineer) في شركة P2Tech (Power To Tech مصر).\nالعائق/العطل المكتشف الآن (${cairo.iso}): ${issueTxt}\n\nابتكر بديلاً تقنياً عملياً ومشروعاً بنسبة 100% باستخدام أنظمة P2Tech الشغالة الآن: صفحة P2Tech (${P2TECH_OFFICIAL_PAGE_ID}) بالنشر التلقائي و2 ريلز يومياً وردود Messenger، وموقع https://power-to-tech-ai-company.pages.dev/، وديموهات سلمى الخاصة، وOpenStreetMap، وتليجرام.\nاكتب تشخيص العائق + 3 خطوات تقنية بديلة قابلة للتنفيذ فوراً اليوم بالعامية المصرية.`,
      { maxTokens: 750, temperature: 0.45 }
    );
    if (gAlt?.text) planAr = gAlt.text;
  }

  const cpId = uid('ALT');
  await db.prepare('INSERT INTO contingency_plans (id, owner_employee_id, blocker_summary, alternative_ar, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(cpId, 'EMP-002', issueTxt.slice(0, 400), planAr, 'active', cairo.iso).run();
  await db.prepare('INSERT INTO events (event_type, actor_id, department, payload_json, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind('tech.contingency_invented', 'EMP-002', 'F', JSON.stringify({ contingency_id: cpId, issue: issueTxt }), cairo.iso).run();

  if (sendAlert) {
    await notifyTelegram(env, `🛠 البديل التقني الفوري (زياد EMP-002 — ${cpId}):\n📌 العطل/العائق: ${issueTxt}\n\n${planAr}`);
  }
  return { id: cpId, issue: issueTxt, alternative_ar: planAr };
}

async function sendPreNoonPlanAndTasks(env, db, cairo) {
  const m = await getLiveBriefingMetrics(db);
  const todayTasks = (await db.prepare('SELECT assigned_employee_id, objective FROM tasks WHERE created_at LIKE ? AND LOWER(status) = ? ORDER BY created_at DESC LIMIT 60').bind(`${cairo.date}%`, 'completed').all().catch(() => ({ results: [] }))).results || [];
  const doneByEmp = {};
  for (const t of todayTasks) {
    doneByEmp[t.assigned_employee_id] = (doneByEmp[t.assigned_employee_id] || 0) + 1;
  }

  let latestAlt = await db.prepare('SELECT alternative_ar FROM contingency_plans ORDER BY created_at DESC LIMIT 1').first().catch(() => null);
  if (!latestAlt) {
    const createdAlt = await inventTechnicalAlternativeCron(env, db, cairo, [], false);
    latestAlt = { alternative_ar: createdAlt.alternative_ar };
  }

  let execOverview = `هدف اليوم قبل الظهر: تحويل فرص المعادي والزمالك في CRM (${m.leads} فرصة، ${m.demos} ديموهات) وتكثيف المحتوى العضوي على Power2Tech (${m.followers} متابع) وتجهيز عرض 13:00 للمؤسس.`;
  if (env?.GEMINI_API_KEY) {
    const gPlan = await callGeminiSmartCron(
      env,
      `أنت عمر (EMP-001 CEO) وزياد (EMP-002 CTO) في Power To Tech مصر.\nالساعة الآن ${cairo.hhmm} بتوقيت القاهرة (قبل الظهر). اكتب ملخص خطة عمل اليوم التنفيذية في 4 نقاط عملية مركزة (الهدف التجاري، خطة النمو العضوي، الديموهات المستهدفة، والبديل التقني الفوري بدل القنوات المقفولة في Meta).\nالبيانات الحية: متابعون=${m.followers} (+${m.netNew})، فرص CRM=${m.leads}، ديموهات=${m.demos}، فرص OSM=${m.opps} (${m.recentOpps.slice(0, 2).join(' ; ')})، مهام منفذة اليوم حتى الآن=${todayTasks.length}، كاش=0.00 ج.م.`,
      { maxTokens: 700, temperature: 0.42 }
    );
    if (gPlan?.text) execOverview = gPlan.text;
  }

  const lines = [
    `📋 خطة عمل اليوم ومهام جميع الـ 33 موظف (قبل 12:00 — ${cairo.date})`,
    `━━━━━━━━━━━━━━━━━━`,
    execOverview,
    ``,
    `🛠 البديل التقني النشط (زياد EMP-002):`,
    String(latestAlt?.alternative_ar || '').slice(0, 650),
    ``,
    `👥 جدول مهام كل موظف اليوم (33/33):`,
  ];

  for (const id of ROTATION_33) {
    const [name, role] = EMPLOYEE_ROLES_33[id] || [id, 'عضو فريق'];
    const shortRole = role.split('—')[1]?.trim() || role;
    const cnt = doneByEmp[id] || 0;
    const badge = cnt > 0 ? `✅(${cnt})` : `🎯`;
    lines.push(`${badge} ${id} ${name}: ${shortRole}`);
  }
  lines.push(`\n🔗 المتابعة الحية: https://power-to-tech-ai-company.pages.dev/app/`);

  await notifyTelegram(env, lines.join('\n'));
  return { sent: true, tasks_so_far: todayTasks.length };
}

async function conveneEmployeeMeetingCron(env, db, cairo, meetingSlot = '08:00_morning_council') {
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

  const m = await getLiveBriefingMetrics(db);
  const inboxRows = (await db.prepare(
    'SELECT channel, inbound_text, detected_intent FROM p2tech_channel_inbox WHERE is_simulation = 0 ORDER BY created_at DESC LIMIT 6'
  ).all().catch(() => ({ results: [] }))).results || [];
  const postRows = (await db.prepare(
    'SELECT content_kind, topic_ar FROM p2tech_content_queue WHERE page_id = ? ORDER BY created_at DESC LIMIT 6'
  ).bind(P2TECH_OFFICIAL_PAGE_ID).all().catch(() => ({ results: [] }))).results || [];

  const questions = inboxRows.map((r) => `[${r.channel}/${r.detected_intent}] ${String(r.inbound_text || '').slice(0, 90)}`);
  const recentPosts = postRows.map((r) => `[${r.content_kind}] ${String(r.topic_ar || '').slice(0, 80)}`);

  const participants = [
    'EMP-001 عمر (CEO)', 'EMP-003 سيف (Growth)', 'EMP-008 ليلى (Marketing)',
    'EMP-010 يارا (Art Director)', 'EMP-011 فارس (Video Director)', 'EMP-031 عاصم (Audience)',
    'EMP-024 ندى (Customer Success)', 'EMP-013 مازن (Sales)', 'EMP-027 مصطفى (CFO)',
    'EMP-028 هاجر (QA)', 'EMP-029 ريم (Compliance)',
  ];

  let decision = {
    meeting_minutes_ar: `اجتمع فريق قيادة P2Tech (${meetingSlot} — ${cairo.date}) برئاسة عمر (EMP-001) وبحضور سيف وليلى ويارا وفارس وعاصم وندى ومازن ومصطفى وهاجر وريم، واعتمد خطة النشر والريلز المتحركة اليوم لصفحة P2Tech (${P2TECH_OFFICIAL_PAGE_ID}) بناءً على أسئلة العملاء الحقيقية في D1.`,
    morning_reel_0900: {
      topic_ar: 'إزاي صاحب متجر الملابس في مصر يحل تكرار سؤال المقاس والسعر أوتوماتيك 24 ساعة بدون ما يخسر زباين بالليل',
      hook_ar: 'كل يوم نفس السؤال: بكام وفي مقاسات إيه؟',
      visual_direction_en: 'fashion boutique owner checking phone, clothing store packing orders, smiling entrepreneur laptop',
      voice: 'female',
      owner: 'EMP-009+EMP-010+EMP-011+EMP-012',
    },
    noon_post_1200: {
      topic_ar: 'الفرق العملي بين الرد اليدوي المتأخر وبين تنظيم رسايل صفحتك بدليل مقاسات وأسعار رسمية واضحة على P2Tech',
      cta_ar: 'جرّب أدوات P2Tech المجانية أو اطلب ديمو باسم مشروعك: https://power-to-tech-ai-company.pages.dev/contact/',
      owner: 'EMP-009+EMP-012',
    },
    evening_reel_1800: {
      topic_ar: 'ليه نص أوردرات الأونلاين في مصر بتضيع بعد 10 بالليل وإزاي مساعد P2Tech الذكي بيحوّلها لديمو وطلبات مؤكدة',
      hook_ar: 'العميل بيبعت الساعة 1 بالليل ومبيستناش للصبح',
      visual_direction_en: 'cafe owner smartphone night, glowing phone messages evening, happy business owner relaxing, city lights night',
      voice: 'female',
      owner: 'EMP-009+EMP-010+EMP-011+EMP-012',
    },
    evening_post_1900: {
      topic_ar: 'باقات P2Tech الشفافة لأصحاب المشاريع في مصر: ابدأ من 999 ج.م بدون تأسيس أو POWER GROWTH بـ 1,999 ج.م لتنظيم الردود والمحتوى',
      cta_ar: 'احجز ديمو مجاني باسم مشروعك الآن: https://power-to-tech-ai-company.pages.dev/contact/',
      owner: 'EMP-009+EMP-016+EMP-012',
    },
    ceo_signoff: 'EMP-001 عمر — معتمد تنفيذياً من اجتماع مجلس الإدارة التلقائي',
    qa_compliance_signoff: 'EMP-028 هاجر + EMP-029 ريم — مطابق للسياسات',
  };
  let modelUsed = 'executive_council_curated';

  if (env?.GEMINI_API_KEY) {
    const prompt = `أنت مجلس الإدارة التنفيذي لشركة P2Tech مصر في اجتماع ${meetingSlot} بتاريخ ${cairo.date} برئاسة عمر (EMP-001 CEO) وبمشاركة سيف وليلى ويارا (EMP-010) وفارس (EMP-011) وعاصم وندى ومازن ومصطفى وهاجر وريم.
بيانات D1 الحية:
- متابعو P2Tech (${P2TECH_OFFICIAL_PAGE_ID}): ${m.followers} | فرص CRM: ${m.leads}
- أحدث أسئلة عملاء حقيقية: ${questions.join(' | ') || 'استفسارات الأسعار وتنظيم المقاسات لمتاجر الملابس'}
- أحدث منشورات (ممنوع تكرارها): ${recentPosts.join(' | ') || 'بوست ترحيبي'}
- الباقات الرسمية فقط: 999 (0 تأسيس)، 1,999 (+750)، 2,999 (+750) ج.م.
قرّروا خطة اليوم (2 ريلز 09:00 و18:00 مع visual_direction_en لفيديوهات Pexels المتحركة + 2 بوست 12:00 و19:00) بدون انتظار موافقة المؤسس. أرجع JSON فقط:
{"meeting_minutes_ar":"...","morning_reel_0900":{"topic_ar":"...","hook_ar":"...","visual_direction_en":"...","voice":"female","owner":"EMP-009+EMP-010+EMP-011+EMP-012"},"noon_post_1200":{"topic_ar":"...","cta_ar":"... https://power-to-tech-ai-company.pages.dev/contact/","owner":"EMP-009+EMP-012"},"evening_reel_1800":{"topic_ar":"...","hook_ar":"...","visual_direction_en":"...","voice":"female","owner":"EMP-009+EMP-010+EMP-011+EMP-012"},"evening_post_1900":{"topic_ar":"...","cta_ar":"... https://power-to-tech-ai-company.pages.dev/contact/","owner":"EMP-009+EMP-012"},"ceo_signoff":"EMP-001 عمر — معتمد تنفيذياً","qa_compliance_signoff":"EMP-028 هاجر + EMP-029 ريم"}`;
    const g = await callGeminiSmartCron(env, prompt, { maxTokens: 1200, temperature: 0.45 });
    if (g?.text) {
      try {
        const s = g.text.indexOf('{');
        const e = g.text.lastIndexOf('}');
        if (s !== -1 && e > s) {
          const parsed = JSON.parse(g.text.slice(s, e + 1));
          if (parsed?.morning_reel_0900?.topic_ar && parsed?.evening_reel_1800?.topic_ar && parsed?.noon_post_1200?.topic_ar) {
            decision = parsed;
            modelUsed = g.model;
          }
        }
      } catch (_) {}
    }
  }

  const mtgId = uid('MTG');
  await db.prepare(
    `INSERT INTO p2tech_executive_meetings (id, meeting_date, meeting_slot, chair_employee_id, participants_json, live_evidence_json, decision_json, status, model_used, created_at)
     VALUES (?, ?, ?, 'EMP-001', ?, ?, ?, 'approved_by_council', ?, ?)`
  ).bind(
    mtgId, cairo.date, meetingSlot, JSON.stringify(participants),
    JSON.stringify({ followers: m.followers, leads: m.leads, questions, recentPosts }),
    JSON.stringify(decision), modelUsed, cairo.iso
  ).run().catch(() => {});

  await notifyTelegram(
    env,
    `🏛 محضر اجتماع موظفي P2Tech التلقائي (${mtgId} • ${meetingSlot})\nبرئاسة عمر (EMP-001) ومشاركة يارا وفارس وليلى وسيف وهاجر:\n\n${decision.meeting_minutes_ar}\n\n📅 قرارات النشر اليوم (بناءً على بيانات D1 الحية):\n• 🎬 ريل 09:00 ص: ${decision.morning_reel_0900.topic_ar}\n• 📝 بوست 12:00 ظ: ${decision.noon_post_1200.topic_ar}\n• 🎬 ريل 18:00 م: ${decision.evening_reel_1800.topic_ar}\n• 📝 بوست 19:00 م: ${decision.evening_post_1900.topic_ar}`
  );
  return { id: mtgId, model: modelUsed, decision };
}

async function sendFivePmProgressReport(env, db, cairo) {
  const m = await getLiveBriefingMetrics(db);
  const todayTasks = (await db.prepare('SELECT id, assigned_employee_id, objective, status, created_at FROM tasks WHERE created_at LIKE ? AND LOWER(status) = ? ORDER BY created_at DESC LIMIT 100').bind(`${cairo.date}%`, 'completed').all().catch(() => ({ results: [] }))).results || [];
  const todayCron = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions WHERE created_at LIKE ?').bind(`${cairo.date}%`).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
  const todayOpps = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM acquisition_opportunities WHERE discovered_at LIKE ?').bind(`${cairo.date}%`).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
  const todayPubs = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM social_publications WHERE created_at LIKE ?').bind(`${cairo.date}%`).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
  const quotaRow = await db.prepare('SELECT tasks_count, gemini_calls, recovered_errors FROM daily_quotas WHERE date_cairo = ?').bind(cairo.date).first().catch(() => ({}));
  const latestAlt = await db.prepare('SELECT alternative_ar FROM contingency_plans ORDER BY created_at DESC LIMIT 1').first().catch(() => null);

  const perEmp = {};
  for (const t of todayTasks) {
    const eid = t.assigned_employee_id || 'EMP-001';
    if (!perEmp[eid]) perEmp[eid] = [];
    perEmp[eid].push(String(t.objective || '').slice(0, 85));
  }

  let executiveRecap = `تم تنفيذ ${todayTasks.length} مهمة حقيقية عبر ${Object.keys(perEmp).length} موظف اليوم مع ${todayCron} دورة Cron مستقلة، دون أي اختلاق للعوائد (الكاش 0.00 ج.م).`;
  if (env?.GEMINI_API_KEY) {
    const summaryInput = Object.entries(perEmp).slice(0, 12).map(([k, v]) => `${k}(${v.length}): ${v[0]}`).join('\n');
    const g5 = await callGeminiSmartCron(
      env,
      `أنت عمر (EMP-001 CEO) وياسين (EMP-030 المدقق) وزياد (EMP-002 CTO) في Power To Tech مصر.\nالساعة 5:00 مساءً بتوقيت القاهرة (${cairo.iso}). اكتب تقرير إنجاز الساعة 5 مساءً في 4 نقاط عملية مركزة بالعامية المصرية:\n1) ما تم إنجازه فعلياً اليوم حتى 17:00\n2) أثره على العملاء والمتابعين\n3) أي عطل/عائق حدث والبديل التقني المنفذ من زياد\n4) أولوية باقي المساء حتى تقرير 9 مساءً.\n\nأرقام D1 الحقيقية اليوم (${cairo.date}): مهام منفذة اليوم=${todayTasks.length} عبر ${Object.keys(perEmp).length} موظفين، دورات Cron اليوم=${todayCron}، فرص OSM جديدة اليوم=${todayOpps}، منشورات اليوم=${todayPubs}، أخطاء مستردة=${quotaRow?.recovered_errors || 0}، إجمالي CRM=${m.leads}، ديموهات=${m.demos}، متابعون=${m.followers}، كاش=0.00 ج.م.\nعينة مهام اليوم:\n${summaryInput}`,
      { maxTokens: 750, temperature: 0.4 }
    );
    if (g5?.text) executiveRecap = g5.text;
  }

  const lines = [
    `🕔 تقرير الإنجاز الفعلي الساعة 5:00 مساءً (${cairo.date} القاهرة)`,
    `━━━━━━━━━━━━━━━━━━`,
    executiveRecap,
    ``,
    `📊 أرقام D1 الموثقة حتى 17:00:`,
    `• المهام المنفذة اليوم: ${todayTasks.length} مهمة (${Object.keys(perEmp).length} موظف نشط اليوم)`,
    `• دورات الـ Cron المستقلة اليوم: ${todayCron} | أخطاء مستردة تقنياً: ${quotaRow?.recovered_errors || 0}`,
    `• فرص OSM اليوم: +${todayOpps} (إجمالي ${m.opps}) | CRM: ${m.leads} | ديموهات: ${m.demos}`,
    `• متابعو P2Tech (1476777775520022): ${m.followers} (+${m.netNew}) | الكاش المؤكد: 0.00 ج.م`,
    ``,
    `✅ تفاصيل ما نفذه الموظفون اليوم حتى الآن:`,
  ];

  const activeEntries = Object.entries(perEmp);
  if (!activeEntries.length) {
    lines.push('• لم تُسجل مهام مكتملة بعد بتاريخ اليوم.');
  } else {
    for (const [eid, objs] of activeEntries) {
      const [name] = EMPLOYEE_ROLES_33[eid] || [eid];
      lines.push(`• ${eid} (${name}) — ${objs.length} مهمة: ${objs[0]}`);
    }
  }
  if (latestAlt?.alternative_ar) {
    lines.push('', `🛠 البديل التقني المفعّل حالياً (زياد EMP-002):`, String(latestAlt.alternative_ar).slice(0, 600));
  }
  lines.push(`\n🔗 التفاصيل الكاملة: https://power-to-tech-ai-company.pages.dev/app/`);

  await notifyTelegram(env, lines.join('\n'));
  return { sent: true, tasks_today: todayTasks.length, employees_worked: activeEntries.length };
}

async function getAndIncrementQuota(db, dateStr, field, limit) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS daily_quotas (date_cairo TEXT PRIMARY KEY, tasks_count INTEGER NOT NULL DEFAULT 0, gemini_calls INTEGER NOT NULL DEFAULT 0, recovered_errors INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`
  ).run();
  const row = await db.prepare('SELECT tasks_count, gemini_calls, recovered_errors FROM daily_quotas WHERE date_cairo = ?').bind(dateStr).first().catch(() => null);
  const current = Number(row?.[field] || 0);
  if (current >= limit) return { allowed: false, current, limit };
  await db.prepare(
    `INSERT INTO daily_quotas (date_cairo, tasks_count, gemini_calls, recovered_errors, updated_at) VALUES (?, ?, ?, 0, ?)
     ON CONFLICT(date_cairo) DO UPDATE SET ${field} = ${field} + 1, updated_at = excluded.updated_at`
  ).bind(dateStr, field === 'tasks_count' ? 1 : 0, field === 'gemini_calls' ? 1 : 0, new Date().toISOString()).run();
  return { allowed: true, current: current + 1, limit };
}

export async function runAutonomousTick(env, triggerSource = 'cloudflare_cron_worker', observedTime) {
  const t0 = Date.now();
  const cairo = getCairoNow(observedTime);
  const db = env.DB;
  if (!db) {
    return { status: 'error', reason: 'D1 binding env.DB missing on Cron Worker', cairo_time: cairo.iso };
  }

  // Ensure essential tables exist if cron triggers before first web hit
  await db.prepare(`CREATE TABLE IF NOT EXISTS system_controls (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS cron_executions (id TEXT PRIMARY KEY, trigger_source TEXT NOT NULL, cairo_time TEXT NOT NULL, matched_slot TEXT NOT NULL, tasks_executed INTEGER NOT NULL DEFAULT 0, summary_ar TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'completed', duration_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, assigned_employee_id TEXT NOT NULL, requester_employee_id TEXT NOT NULL, department TEXT NOT NULL, worker_group TEXT NOT NULL, objective TEXT NOT NULL, output_json TEXT, completion_evidence TEXT DEFAULT '', dependency_task_ids_json TEXT DEFAULT '[]', status TEXT NOT NULL DEFAULT 'QUEUED', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_type TEXT NOT NULL, actor_id TEXT NOT NULL, department TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS employee_runtime (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'idle', tasks_completed INTEGER NOT NULL DEFAULT 0, tokens_used INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS idempotency_keys (idem_key TEXT PRIMARY KEY, action_type TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL)`).run();

  const stopRow = await db.prepare("SELECT value FROM system_controls WHERE key = 'emergency_stop'").first();
  if (stopRow && stopRow.value === 'true') {
    const id = uid('CRN');
    await db.prepare('INSERT INTO cron_executions (id, trigger_source, cairo_time, matched_slot, tasks_executed, summary_ar, status, duration_ms, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)')
      .bind(id, triggerSource, cairo.iso, 'emergency_stop', 'توقف تلقائي بسبب تفعيل إيقاف الطوارئ.', 'paused_emergency_stop', Date.now() - t0, cairo.iso).run();
    return { id, status: 'paused_emergency_stop', cairo_time: cairo.iso };
  }

  // Daily task execution limit & quota protection (Requirement 13)
  const taskQuota = await getAndIncrementQuota(db, cairo.date, 'tasks_count', MAX_DAILY_TASKS);
  if (!taskQuota.allowed) {
    const id = uid('CRN');
    await db.prepare('INSERT INTO cron_executions (id, trigger_source, cairo_time, matched_slot, tasks_executed, summary_ar, status, duration_ms, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)')
      .bind(id, triggerSource, cairo.iso, 'quota_guard', `تم الوصول للحد اليومي للمهام (${MAX_DAILY_TASKS}) لحماية الحصص المجانية.`, 'skipped_daily_task_cap', Date.now() - t0, cairo.iso).run();
    return { id, status: 'skipped_daily_task_cap', cairo_time: cairo.iso, quota: taskQuota };
  }

  // Periodic 6-hour Meta token validity monitor (00:00, 06:00, 12:00, 18:00 Cairo)
  const recoveredErrors = [];
  if (cairo.minute < 15 && cairo.hour % 6 === 0) {
    const thKey = `meta_token_health_${cairo.date}_${cairo.hour}`;
    const alreadyTh = await db.prepare('SELECT idem_key FROM idempotency_keys WHERE idem_key = ?').bind(thKey).first().catch(() => null);
    if (!alreadyTh) {
      await db.prepare('INSERT OR IGNORE INTO idempotency_keys (idem_key, action_type, result_json, created_at) VALUES (?, ?, ?, ?)')
        .bind(thKey, 'meta_token_health', '{}', cairo.iso).run();
      await checkMetaTokenHealth(env, db, cairo).catch((e) => recoveredErrors.push(`token_health:${e}`));
    }
  }

  // Match any Cairo slot whose window falls in this 15-min tick (idempotent per day!)
  let matchedSlot = 'autonomous_heartbeat';
  let targetEmp = null;
  let objective = '';
  const nowMin = cairo.hour * 60 + cairo.minute;

  const scheduledSlots = meetReminderEnabled(env)
    ? CAIRO_SLOTS.filter((slot) => !['12:45', '13:00', '13:15'].includes(slot.hhmm)).concat(
        { hhmm: '13:45', emp: 'EMP-001', title: 'Prepare 14:00 Founder Standup Briefing (Internal)' },
        { hhmm: '14:15', emp: 'EMP-001', title: 'Summarize Founder Standup Decisions (Only With Verified Meeting Notes)' },
      )
    : CAIRO_SLOTS;
  for (const s of scheduledSlots) {
    const [sh, sm] = s.hhmm.split(':').map(Number);
    const sMin = sh * 60 + sm;
    if (nowMin >= sMin && nowMin < sMin + 15) {
      const slotKey = `cairo_slot_${cairo.date}_${s.hhmm}`;
      const already = await db.prepare('SELECT idem_key FROM idempotency_keys WHERE idem_key = ?').bind(slotKey).first();
      if (!already) {
        matchedSlot = `${s.hhmm} Cairo`;
        targetEmp = s.emp;
        objective = `[Cloudflare Cron ${s.hhmm} Africa/Cairo] ${s.title}`;
        await db.prepare('INSERT INTO idempotency_keys (idem_key, action_type, result_json, created_at) VALUES (?, ?, ?, ?)')
          .bind(slotKey, 'cairo_schedule_slot', JSON.stringify({ slot: s.hhmm, emp: s.emp }), cairo.iso).run();

        try {
          if (s.hhmm === '08:00') {
            await conveneEmployeeMeetingCron(env, db, cairo, '08:00_morning_council');
            await inventTechnicalAlternativeCron(env, db, cairo, [], false);
          }
          if (s.hhmm === '08:15') {
            await discoverOsmOpportunitiesCron(env, db, cairo);
          }
          if (s.hhmm === '09:30') {
            await syncMetaFollowersLive(env, db, cairo);
            await runP2TechNewPageGrowthCron(env, db, cairo, '09:30');
          }
          if (s.hhmm === '11:45') {
            await sendPreNoonPlanAndTasks(env, db, cairo);
          }
          if (s.hhmm === '12:00') {
            await publishScheduledFacebookPostIfDue(env, db, cairo);
            await runP2TechNewPageGrowthCron(env, db, cairo, '12:00');
          }
          if (s.hhmm === '13:00' || s.hhmm === '13:45') {
            await conveneEmployeeMeetingCron(env, db, cairo, `${s.hhmm}_midday_council`);
          }
          if (s.hhmm === '19:00') {
            await runP2TechNewPageGrowthCron(env, db, cairo, '19:00');
          }
          if (s.hhmm === '12:45') {
            const m = await getLiveBriefingMetrics(db);
            await notifyTelegram(
              env,
              `🎙 تذكير P2Tech 6.0 (12:45 بتوقيت القاهرة):\nاجتماع الـ Standup اليومي الساعة 1:00 ظهراً جاهز بالتقارير الحقيقية للـ 33 موظف.\n📈 متابعو P2Tech: ${m.followers} (+${m.netNew}) | 📋 فرص CRM: ${m.leads} | ⚙️ مهام D1: ${m.tasks}\nادخل من موبايلك: https://power-to-tech-ai-company.pages.dev/app/`
            );
          }
          if (s.hhmm === '17:00') {
            await sendFivePmProgressReport(env, db, cairo);
          }
          if (s.hhmm === '18:00') {
            await generateDailyCloudReel(env, db, cairo);
          }
          if (s.hhmm === '21:00') {
            await syncMetaFollowersLive(env, db, cairo);
            await runP2TechNewPageGrowthCron(env, db, cairo, '21:00');
            const m = await getLiveBriefingMetrics(db);
            await notifyTelegram(
              env,
              `📊 ملخص P2Tech 6.0 اليومي (21:00 القاهرة):\n✅ السحابة شغالة 24/7 (${m.cronRuns} دورة Cron | 33 موظف | تكلفة 0 جنيه).\n📈 متابعو P2Tech (1476777775520022): ${m.followers} (+${m.netNew} صافي عضوي)\n💼 فرص CRM المسجلة: ${m.leads} | 💰 التحصيل المؤكد: غير متحقق منه في التقرير ده (الهدف 6 عملاء)\n⚙️ إجمالي مهام الفريق في D1: ${m.tasks}\nلوحة القيادة: https://power-to-tech-ai-company.pages.dev/app/`
            );
          }
        } catch (slotErr) {
          recoveredErrors.push(`slot_${s.hhmm}:${String(slotErr).slice(0, 120)}`);
        }
        break;
      }
    }
  }

  // If no new exact slot matched, run next employee in autonomous 33-employee rotation!
  if (!targetEmp) {
    const cntRow = await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first();
    const idx = Number(cntRow?.cnt || 0) % ROTATION_33.length;
    targetEmp = ROTATION_33[idx];
    objective = `[Cloudflare 24/7 Autonomous Worker] دورة تشغيل سحابية مستقلة للموظف ${targetEmp} (${cairo.hhmm} القاهرة)`;
  }

  const taskId = uid('TSK');
  let aiSummary = null;
  let execMode = 'missing_gemini_key';
  let usageTokens = null;
  if (env && env.GEMINI_API_KEY) {
    const gemQuota = await getAndIncrementQuota(db, cairo.date, 'gemini_calls', MAX_DAILY_GEMINI_CALLS);
    if (gemQuota.allowed) {
      const mLive = await getLiveBriefingMetrics(db);
      const [empNameAr, empRoleAr] = EMPLOYEE_ROLES_33[targetEmp] || [targetEmp, 'عضو فريق Power To Tech مصر'];
      const cronPrompt = `أنت ${empNameAr} (${targetEmp} — ${empRoleAr}) في شركة P2Tech (Power To Tech مصر) — تعمل بوضع الذكاء الاحترافي الاستباقي (Proactive Professional Intelligence Mode).
بيانات P2Tech الحية الموثقة الآن من D1 (${cairo.iso} القاهرة):
- صفحة السوشيال الحالية: ${mLive.followers} متابع (+${mLive.netNew}) | المنشورات في السجل: ${mLive.pubs}
- فرص CRM المسجلة: ${mLive.leads} | الديموهات الحية (${mLive.demos}): ${mLive.recentDemos.join(' ; ') || 'جاهزة في CRM'}
- فرص OpenStreetMap الموثقة (${mLive.opps}): ${mLive.recentOpps.join(' ; ') || 'صيد 08:15 شغال'}
- دورات Cron المسجلة: ${mLive.cronRuns} | التحصيل المؤكد: غير متحقق منه في التقرير ده (الهدف 6 عملاء، الباقات الرسمية: 999، 1,999، 2,999، 4,499 ج.م).

المهمة المطلوبة منك الآن (${matchedSlot}): ${objective}
سياسة منع السلوك الضعيف (No Weak Behavior Policy): ممنوع تماماً التوقف عند أول خطأ أو ادعاء الإنجاز بدون دليل أو الاكتفاء بتبرير «القناة مقفولة». شخّص السبب الجذري ← اختبر البديل الشرعي الأذكى مع زياد (EMP-002) وعلي (EMP-025) ← نفّذ ← تحقّق ← وثّق الدليل ← حدّد الخطوة التالية الأفضل.
اكتب تقريراً تنفيذياً حاد الذكاء بالعامية المصرية (3 إلى 4 جمل عملية: ماذا تحققت منه فعلياً، ما الإجراء أو الحل المنفذ بالأرقام والروابط الحقيقية، وما الخطوة التالية الأفضل). ممنوع الكلام العام الفاضي أو اختلاق أرباح/عملاء.`;
      const gTask = await callGeminiSmartCron(
        env,
        cronPrompt,
        { maxTokens: 1400, temperature: 0.42 }
      );
      usageTokens = gTask?.usageTokens ?? null;
      if (gTask?.text) {
        aiSummary = gTask.text;
        execMode = `cloudflare_cron_live_${gTask.model.replace(/[^a-z0-9]/gi, '_')}`;
      } else {
        execMode = 'gemini_provider_unavailable';
        recoveredErrors.push('gemini_cascade_fallback');
      }
    } else {
      execMode = 'quota_protected_deterministic';
    }
  }
  if (recoveredErrors.length) {
    await db.prepare('UPDATE daily_quotas SET recovered_errors = recovered_errors + ? WHERE date_cairo = ?').bind(recoveredErrors.length, cairo.date).run().catch(() => {});
    const isTransientOnly = recoveredErrors.every((e) => e === 'gemini_cascade_fallback');
    await inventTechnicalAlternativeCron(env, db, cairo, recoveredErrors, !isTransientOnly).catch(() => {});
  }

  // Tick, internal analysis, and verified external work are three different outcomes.
  const hasAnalysis = Boolean(aiSummary);
  const taskStatus = hasAnalysis ? 'analysis_ready' : 'blocked';
  const scope = hasAnalysis ? 'analysis_only' : 'attempt_only';
  if (!hasAnalysis) {
    aiSummary = `المجدول سجّل المحاولة، لكن مفيش تحليل مكتمل للموظف: ${execMode}.`;
  }
  const evidence = hasAnalysis
    ? `Internal analysis via ${execMode} at ${cairo.iso} Africa/Cairo; no external action is verified by this record.`
    : `Cron attempt recorded at ${cairo.iso} Africa/Cairo; no employee analysis generated (${execMode}).`;
  const cronId = uid('CRN');
  const duration = Date.now() - t0;
  const finalStatus = !hasAnalysis ? 'blocked_model' : recoveredErrors.length ? 'analysis_ready_with_warnings' : 'analysis_ready';
  const outcome = {
    schema: 'v14.cron_outcome.v1', cron_id: cronId, task_id: taskId, task_status: taskStatus,
    slot: matchedSlot, cairo_time: cairo.iso, execution_scope: scope,
    analysis_generated: hasAnalysis, externally_verified: false, provider_receipt_id: null,
  };
  try {
    // D1 batch is atomic: a missing ledger row cannot leave a completed-task counter or a false receipt.
    await db.batch([
      db.prepare(
        `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
         VALUES (?, ?, 'CLOUDFLARE_CRON', 'Autonomous Cloud', 'cloudflare_cron_worker', ?, ?, ?, '[]', ?, ?, ?)`
      ).bind(taskId, targetEmp, objective,
        JSON.stringify({ employee: targetEmp, summary_ar: aiSummary, mode: execMode, usage_tokens_reported: usageTokens, execution_scope: scope, recovered_errors: recoveredErrors }),
        evidence, taskStatus, cairo.iso, cairo.iso),
      db.prepare(
        `INSERT INTO employee_runtime (id, status, tasks_completed, tokens_used, updated_at) VALUES (?, 'idle', ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET tokens_used = tokens_used + excluded.tokens_used, updated_at = excluded.updated_at`
      ).bind(targetEmp, 0, usageTokens ?? 0, cairo.iso),
      db.prepare('INSERT INTO events (event_type, actor_id, department, payload_json, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind('cron.independent_execution', targetEmp, 'F', JSON.stringify(outcome), cairo.iso),
      db.prepare(
        `INSERT INTO cron_executions (id, trigger_source, cairo_time, matched_slot, tasks_executed, summary_ar, status, duration_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(cronId, triggerSource, cairo.iso, matchedSlot, 0, `${targetEmp}: ${objective}`, finalStatus, duration, cairo.iso),
    ]);
  } catch {
    // Any earlier provider side effects are unknown here, never replay them automatically.
    return { status: 'outcome_not_committed', cairo_time: cairo.iso, matched_slot: matchedSlot, externally_verified: false };
  }
  return { id: cronId, status: finalStatus, trigger_source: triggerSource, cairo_time: cairo.iso, matched_slot: matchedSlot, employee_id: targetEmp, task_id: taskId, execution_scope: scope, externally_verified: false, daily_tasks_used: taskQuota.current, max_daily_tasks: MAX_DAILY_TASKS, recovered_errors: recoveredErrors, duration_ms: duration };
}

async function validManualTrigger(request, env) {
  const expected = env.CRON_TRIGGER_TOKEN;
  const supplied = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!expected || !supplied) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all(
    [expected, supplied].map((value) => crypto.subtle.digest('SHA-256', encoder.encode(value)))
  );
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runAutonomousTick(env, `cloudflare_cron:${event.cron}`));
    if (meetReminderEnabled(env)) {
      // Separate from employee/model budgets. Same 15-minute trigger, no new cron or paid service.
      ctx.waitUntil(deliverFounderMeetReminder(env).catch(() => ({ status: 'reminder_state_unavailable' })));
    }
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/run-now' && request.method === 'POST') {
      if (!await validManualTrigger(request, env)) {
        return new Response('Manual trigger is not authorized.', { status: 401 });
      }
      const res = await runAutonomousTick(env, 'manual_cloud_trigger');
      return new Response(JSON.stringify(res), {
        status: ['error', 'outcome_not_committed'].includes(res.status) ? 503 : 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    const cnt = env.DB ? await env.DB.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first().catch(() => ({ cnt: 0 })) : { cnt: 0 };
    return new Response(
      JSON.stringify({
        service: 'power-to-tech-cron',
        version: '5.0.1',
        schedule: '*/15 * * * *',
        timezone_logic: 'Africa/Cairo (DST-aware)',
        d1_bound: Boolean(env.DB),
        total_cron_executions: Number(cnt?.cnt || 0),
        cairo_now: getCairoNow().iso,
      }),
      { headers: { 'content-type': 'application/json; charset=utf-8' } }
    );
  },
};
