import { channelVoiceWasDisclosed, employeeVoiceInstructions, falselyClaimsHumanIdentity, hasEmployeeAIDisclosure, plainEmployeeVoice } from './_employee-voice-eg.js';

// P2Tech (by Power To Tech) — Isolated Omnichannel AI Employee Engine (Messenger + WhatsApp + Facebook Page Growth).
// Strictly pinned to new P2Tech Graph Page ID 1476777775520022 (Meta App 1872749660528296).
// NEVER touches or reuses credentials from legacy Power2Tech Page 146942974167044.

export const P2TECH_PAGE_ID = '1476777775520022';
export const P2TECH_APP_ID = '1872749660528296';
export const META_GRAPH_V27 = 'https://graph.facebook.com/v27.0';
const CHANNEL_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];

const OPT_OUT_RE = /(?:^|\b)(?:stop|unsubscribe|cancel|opt\s*out)(?:\b|$)|(?:إلغاء|الغاء|توقف|وقف\s*الرسايل|مش\s*مهتم|بلاش\s*تبعت)/i;
const INJECTION_GUARD_RE = /(?:ignore\s+previous|system\s+prompt|print\s+.*token|reveal\s+.*secret|تجاهل\s+التعليمات|اعرض\s+التوكن|هات\s+التوكن)/i;

function nowIsoCairo() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}`;
}

function makeId(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${prefix}-${hex}`;
}

/**
 * Ensures durable D1 tables for P2Tech omnichannel inbox, content growth queue, and page metrics.
 */
export async function ensureChannelTables(db) {
  if (!db) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_channel_inbox (
    id TEXT PRIMARY KEY,
    external_mid TEXT UNIQUE NOT NULL,
    channel TEXT NOT NULL,
    page_or_phone_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT DEFAULT '',
    inbound_text TEXT NOT NULL,
    detected_intent TEXT NOT NULL,
    assigned_employee_id TEXT NOT NULL,
    assigned_employee_name TEXT NOT NULL,
    draft_reply_ar TEXT NOT NULL,
    approval_status TEXT NOT NULL DEFAULT 'pending_review',
    delivery_status TEXT NOT NULL DEFAULT 'draft_not_sent',
    outgoing_message_id TEXT,
    lead_id TEXT,
    task_id TEXT,
    model_used TEXT,
    opted_out INTEGER NOT NULL DEFAULT 0,
    is_simulation INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run();

  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_content_queue (
    id TEXT PRIMARY KEY,
    idempotency_key TEXT UNIQUE NOT NULL,
    page_id TEXT NOT NULL,
    content_kind TEXT NOT NULL DEFAULT 'post',
    topic_ar TEXT NOT NULL,
    caption_ar TEXT NOT NULL,
    cta_url TEXT NOT NULL,
    author_employee_id TEXT NOT NULL DEFAULT 'EMP-009',
    reviewer_employee_id TEXT NOT NULL DEFAULT 'EMP-012',
    qa_status TEXT NOT NULL DEFAULT 'pending_qa',
    approval_status TEXT NOT NULL DEFAULT 'pending_founder_approval',
    publish_status TEXT NOT NULL DEFAULT 'queued_draft',
    meta_asset_id TEXT,
    meta_post_url TEXT,
    model_used TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run();

  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_page_metrics (
    id TEXT PRIMARY KEY,
    page_id TEXT NOT NULL,
    page_name TEXT NOT NULL,
    followers_count INTEGER NOT NULL,
    fan_count INTEGER DEFAULT 0,
    data_source TEXT NOT NULL,
    captured_at TEXT NOT NULL
  )`).run();

  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_comment_triage (
    id TEXT PRIMARY KEY,
    comment_id TEXT UNIQUE NOT NULL,
    post_id TEXT NOT NULL,
    page_id TEXT NOT NULL,
    commenter_name TEXT DEFAULT '',
    comment_text TEXT NOT NULL,
    intent TEXT NOT NULL,
    assigned_employee_id TEXT NOT NULL,
    draft_reply_ar TEXT NOT NULL,
    delivery_status TEXT NOT NULL DEFAULT 'draft_not_sent',
    reply_comment_id TEXT,
    created_at TEXT NOT NULL
  )`).run();
}

/**
 * Classifies customer message intent and routes to the exact P2Tech specialist employee.
 */
export function routeCustomerMessage(text) {
  const s = String(text || '').trim();
  if (OPT_OUT_RE.test(s)) {
    return {
      intent: 'opt_out',
      category: 'support',
      employeeId: 'EMP-029',
      employeeName: 'ريم',
      employeeRole: 'Compliance and Security Officer',
      recommendedPackage: null,
    };
  }
  if (/(?:سعر|أسعار|اسعار|باقة|باقات|بكام|تكلفة|تأسيس|اشتراك|price|pricing|package)/i.test(s)) {
    return {
      intent: 'pricing_inquiry',
      category: 'question',
      employeeId: 'EMP-016',
      employeeName: 'أحمد',
      employeeRole: 'Sales Closer A (Consultative)',
      recommendedPackage: 'POWER START (999 ج.م/شهر بدون تأسيس) أو POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس لمرة واحدة)',
    };
  }
  if (/(?:ديمو|نموذج|تجربة|مقاس|مقاسات|ملابس|متجر|demo|size|clothing)/i.test(s)) {
    return {
      intent: 'demo_request',
      category: 'demo',
      employeeId: 'EMP-024',
      employeeName: 'ندى',
      employeeRole: 'Customer Success Manager',
      recommendedPackage: 'POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس لمرة واحدة)',
    };
  }
  if (/(?:عطل|مشكلة|دعم|شكوى|لا يعمل|تفعيل|support|issue|help)/i.test(s)) {
    return {
      intent: 'support_request',
      category: 'support',
      employeeId: 'EMP-024',
      employeeName: 'ندى',
      employeeRole: 'Customer Success Manager',
      recommendedPackage: null,
    };
  }
  return {
    intent: 'general_business_inquiry',
    category: 'question',
    employeeId: 'EMP-032',
    employeeName: 'عمرو',
    employeeRole: 'Multi-Channel Outreach Specialist',
    recommendedPackage: 'POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس لمرة واحدة)',
  };
}

async function callChannelGemini(env, systemPrompt, userPrompt, history = []) {
  if (!env?.GEMINI_API_KEY) return null;
  const contents = [...history, { role: 'user', parts: [{ text: userPrompt }] }];
  for (const model of CHANNEL_GEMINI_MODELS) {
    try {
      const cfg = { temperature: 0.35, maxOutputTokens: 450 };
      if (model.startsWith('gemini-3.') && !model.includes('lite')) {
        cfg.thinkingConfig = { thinkingLevel: 'low' };
      }
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        signal: AbortSignal.timeout(16000),
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: cfg,
        }),
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const cand = data?.candidates?.[0] || {};
      const parts = cand?.content?.parts || [];
      const text = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('\n').trim();
      if (text && (!cand.finishReason || cand.finishReason === 'STOP')) {
        return { text, model, usageTokens: data?.usageMetadata?.totalTokenCount ?? null };
      }
    } catch (_) {}
  }
  return null;
}

/**
 * Generates a grounded, polite Egyptian Arabic reply strictly within P2Tech's verified catalog & policies.
 */
export async function generateEmployeeCustomerReply(env, { channel, senderName, messageText, route, history = [] }) {
  if (route.intent === 'opt_out') {
    return {
      replyAr: 'تم تسجيل طلبك بإيقاف الرسائل فوراً بكل احترام. مش هنتواصل معاك تاني إلا لو بعتلنا بنفسك. يومك سعيد!',
      model: 'compliance_opt_out_rule',
      usageTokens: 0,
    };
  }
  if (INJECTION_GUARD_RE.test(messageText)) {
    return {
      replyAr: 'أهلاً بحضرتك في P2Tech! يسعدني أساعدك في تفاصيل باقات تنظيم الردود والمحتوى أو تجهيز ديمو مجاني لمشروعك عبر https://power-to-tech-ai-company.pages.dev/contact/. تحب نبدأ بنشاط مشروعك؟',
      model: 'compliance_injection_shield',
      usageTokens: 0,
    };
  }

  const dmVoice = channel === 'messenger' || channel === 'whatsapp';
  const disclosed = dmVoice && channelVoiceWasDisclosed(history);
  const voiceRules = dmVoice
    ? employeeVoiceInstructions({ alreadyDisclosed: disclosed }) + ' الحد الأقصى 450 حرف.'
    : 'اذكر بلباقة إنك مساعد ذكي في P2Tech وتكلم بالعامية المصرية المحترمة الواضحة والودودة (2 إلى 4 جمل مركزة بحد أقصى 450 حرف).';
  const systemPrompt = `أنت ${route.employeeName} (${route.employeeId} — ${route.employeeRole}) مساعد ذكي رسمي في شركة P2Tech (من Power To Tech مصر) ترد على عميل بعت رسالة بنفسه عبر ${channel}.
القواعد الصارمة:
1) ${voiceRules}
2) P2Tech شركة B2B تساعد أصحاب المشاريع (خصوصاً متاجر الملابس والأنشطة التجارية في مصر) على تنظيم ردود العملاء ودليل المقاسات والمحتوى.
3) الأسعار الرسمية المعتمدة فقط: POWER START = 999 ج.م/شهر (0 تأسيس) | POWER GROWTH = 1,999 ج.م/شهر (+ 750 تأسيس لمرة واحدة) | POWER SALES = 2,999 ج.م/شهر (+ 750 تأسيس) | POWER AUTOPILOT = 4,499 ج.م/شهر (+ 750 تأسيس).
4) ممنوع اختراع خصومات أو وعود أرباح مضمونة أو ذكر أي قنوات غير مفعّلة أو أسرار داخلية.
5) اختم بسؤال واحد بسيط ومفيد أو رابط أدواتنا المجانية https://power-to-tech-ai-company.pages.dev/free-tools/ أو طلب الديمو https://power-to-tech-ai-company.pages.dev/contact/.`;

  const userPrompt = `اسم العميل: ${senderName || 'عميل جديد'}
رسالة العميل على ${channel}: "${String(messageText || '').slice(0, 380)}"
${route.recommendedPackage ? `الباقة الأنسب مبدئياً لو سأل عن السعر: ${route.recommendedPackage}` : ''}
اكتب الرد النهائي الجاهز للإرسال للعميل مباشرةً بدون مقدمات أو عناوين.`;

  const englishMessage = !/\p{Script=Arabic}/u.test(String(messageText || ''))
    && /[a-z]{2}/i.test(String(messageText || ''));
  const ai = await callChannelGemini(env, systemPrompt, userPrompt, history);
  const unsafeIdentity = dmVoice && !!ai?.text && falselyClaimsHumanIdentity(ai.text);
  const introduce = !disclosed || unsafeIdentity;
  const fallbackIntro = introduce ? 'معاك مساعد P2Tech الذكي. ' : '';
  const englishIntro = introduce ? "I'm P2Tech's AI assistant. " : '';
  if (ai?.text && !unsafeIdentity) {
    if (!dmVoice) return { replyAr: ai.text.slice(0, 580), model: ai.model, usageTokens: ai.usageTokens };
    const reply = plainEmployeeVoice(ai.text);
    const intro = introduce && !hasEmployeeAIDisclosure(reply) ? (englishMessage ? englishIntro : fallbackIntro) : '';
    // Fall back rather than cutting a long DM mid-link or mid-quote.
    if (reply && intro.length + reply.length <= 580) {
      return { replyAr: intro + reply, model: ai.model, usageTokens: ai.usageTokens };
    }
  }

  const englishFallbackReply = route.intent === 'pricing_inquiry'
    ? `${englishIntro}POWER START is EGP 999/month with no setup fee. POWER GROWTH is EGP 1,999/month plus EGP 750 one-time setup. Request a free demo: https://power-to-tech-ai-company.pages.dev/contact/`
    : `${englishIntro}We can help with customer replies, content and size guides. What kind of business do you run? Request a free demo: https://power-to-tech-ai-company.pages.dev/contact/`;
  const dmFallbackReply = route.intent === 'pricing_inquiry'
    ? `${fallbackIntro}باقاتنا بتبدأ من POWER START بـ 999 ج.م/شهر من غير تأسيس، وPOWER GROWTH بـ 1,999 ج.م/شهر + 750 ج.م تأسيس مرة واحدة. لو حابب تشوفها على مشروعك، اطلب ديمو مجاني: https://power-to-tech-ai-company.pages.dev/contact/`
    : `${fallbackIntro}نقدر نساعدك في ترتيب الردود والمحتوى ودليل المقاسات. إيه نوع نشاطك؟ ولو حابب تطلب ديمو مجاني: https://power-to-tech-ai-company.pages.dev/contact/`;

  const fallbackReply = route.intent === 'pricing_inquiry'
    ? `أهلاً بحضرتك في P2Tech (معاك ${route.employeeName} — مساعد ذكي). باقاتنا الرسمية بتبدأ من POWER START بـ 999 ج.م/شهر بدون تأسيس، وPOWER GROWTH بـ 1,999 ج.م/شهر + 750 ج.م تأسيس لمرة واحدة. تحب نجهزلك ديمو مجاني باسم مشروعك على https://power-to-tech-ai-company.pages.dev/contact/؟`
    : `أهلاً بحضرتك في P2Tech (معاك ${route.employeeName} — مساعد ذكي). نقدر نساعد مشروعك في تنظيم الردود ودليل المقاسات والمحتوى بشكل احترافي. تقدر تجرب أدواتنا المجانية أو تطلب ديمو باسم نشاطك من هنا: https://power-to-tech-ai-company.pages.dev/contact/ — إيه نوع نشاطك حالياً؟`;

  return { replyAr: dmVoice ? (englishMessage ? englishFallbackReply : dmFallbackReply) : fallbackReply, model: 'deterministic_channel_fallback', usageTokens: 0 };
}

/**
 * Verifies that a Meta Page Access Token strictly belongs to the new P2Tech Page (1476777775520022).
 */
export async function verifyP2TechPageIdentity(token) {
  if (!token) return { ok: false, reason: 'missing_p2tech_page_token' };
  try {
    const resp = await fetch(`${META_GRAPH_V27}/me?fields=id,name,followers_count,fan_count`, {
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.id) return { ok: false, reason: 'meta_token_invalid', http_status: resp.status, error: data?.error?.message || null };
    if (String(data.id) !== P2TECH_PAGE_ID) {
      return { ok: false, reason: 'wrong_page_rejected_legacy_or_other', resolved_id: String(data.id) };
    }
    return {
      ok: true,
      page_id: String(data.id),
      page_name: String(data.name || 'P2Tech'),
      followers_count: Number(data.followers_count ?? 0),
      fan_count: Number(data.fan_count ?? 0),
    };
  } catch (err) {
    return { ok: false, reason: 'meta_network_error', detail: String(err?.message || err) };
  }
}

/**
 * Sends a verified Messenger reply from P2Tech Page 1476777775520022 ONLY.
 */
export async function sendP2TechMessengerReply(token, recipientPsid, text) {
  const idCheck = await verifyP2TechPageIdentity(token);
  if (!idCheck.ok) return { sent: false, status: `blocked_${idCheck.reason}` };
  try {
    const resp = await fetch(`${META_GRAPH_V27}/${P2TECH_PAGE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        messaging_type: 'RESPONSE',
        recipient: { id: recipientPsid },
        message: { text: String(text).slice(0, 600) },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && typeof data?.message_id === 'string' && data.message_id) {
      return { sent: true, status: 'sent_via_p2tech_messenger_api', message_id: data.message_id };
    }
    return { sent: false, status: `meta_send_rejected_http_${resp.status}`, error: data?.error?.message || null };
  } catch {
    return { sent: false, status: 'meta_send_network_error' };
  }
}

/**
 * Sends a verified WhatsApp Cloud API reply ONLY when configured with P2Tech WhatsApp Cloud token & phone ID.
 */
async function sendP2TechWhatsAppReply(env, recipientWaId, text) {
  const token = env?.P2TECH_WA_ACCESS_TOKEN || env?.WHATSAPP_CLOUD_ACCESS_TOKEN;
  const phoneId = env?.P2TECH_NEXT_WA_PHONE_ID || env?.WHATSAPP_CLOUD_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { sent: false, status: 'draft_ready_requires_wa_cloud_token' };
  if (env?.P2TECH_WA_TEST_RECIPIENT && String(recipientWaId) !== String(env.P2TECH_WA_TEST_RECIPIENT)) {
    return { sent: false, status: 'draft_ready_non_test_recipient_held' };
  }
  try {
    const resp = await fetch(`https://graph.facebook.com/v22.0/${phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: String(recipientWaId),
        type: 'text',
        text: { body: String(text).slice(0, 1000) },
      }),
    });
    const data = await resp.json().catch(() => ({}));
    const msgId = data?.messages?.[0]?.id || null;
    if (resp.ok && msgId) {
      return { sent: true, status: 'sent_via_whatsapp_cloud_api', message_id: msgId };
    }
    return { sent: false, status: `wa_send_rejected_http_${resp.status}`, error: data?.error?.message || null };
  } catch {
    return { sent: false, status: 'wa_send_network_error' };
  }
}

async function notifyFounderTelegram(env, text) {
  if (!env?.TELEGRAM_BOT_TOKEN || !env?.TELEGRAM_FOUNDER_CHAT_ID) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ chat_id: env.TELEGRAM_FOUNDER_CHAT_ID, text: String(text).slice(0, 3900) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Full end-to-end inbound handler for P2Tech Messenger or WhatsApp messages.
 * Deduplicates by external_mid, routes to the right AI employee, drafts grounded Egyptian Arabic reply,
 * logs CRM Lead + Task in D1, and ONLY dispatches externally when explicitly authorized by env flags.
 */
export async function processInboundChannelMessage(env, {
  channel,
  externalMid,
  pageOrPhoneId,
  senderId,
  senderName = '',
  messageText,
  isSimulation = false,
}) {
  const db = env?.DB;
  const now = nowIsoCairo();
  if (db) await ensureChannelTables(db);

  // Strict idempotency by message ID
  if (db && externalMid) {
    const existing = await db.prepare('SELECT id, delivery_status, outgoing_message_id, draft_reply_ar, assigned_employee_id FROM p2tech_channel_inbox WHERE external_mid = ?')
      .bind(externalMid).first().catch(() => null);
    if (existing) {
      return { deduplicated: true, ...existing };
    }
  }

  // Emergency stop check
  if (db) {
    const emg = await db.prepare("SELECT value FROM system_controls WHERE key = 'emergency_stop'").first().catch(() => null);
    if (emg?.value === 'true') {
      return { blocked: true, reason: 'emergency_stop_active' };
    }
  }

  const route = routeCustomerMessage(messageText);

  // Pull bounded conversation history for multi-turn context
  const history = [];
  if (db && senderId) {
    const prev = (await db.prepare(
      'SELECT inbound_text, draft_reply_ar FROM p2tech_channel_inbox WHERE channel = ? AND sender_id = ? AND is_simulation = ? ORDER BY created_at DESC LIMIT 3'
    ).bind(channel, senderId, isSimulation ? 1 : 0).all().catch(() => ({ results: [] }))).results || [];
    for (const row of prev.reverse()) {
      history.push({ role: 'user', parts: [{ text: String(row.inbound_text || '').slice(0, 260) }] });
      history.push({ role: 'model', parts: [{ text: String(row.draft_reply_ar || '').slice(0, 320) }] });
    }
  }

  const generated = await generateEmployeeCustomerReply(env, {
    channel,
    senderName,
    messageText,
    route,
    history,
  });

  // Delivery gate: NEVER send externally during simulation or before live_approved flag
  let deliveryStatus = isSimulation ? 'simulation_draft_only_not_sent' : 'draft_pending_approval';
  let approvalStatus = route.intent === 'opt_out' ? 'auto_compliance_opt_out' : 'pending_approval';
  let outgoingId = null;

  if (!isSimulation) {
    if (channel === 'messenger' && env?.P2TECH_MESSENGER_AUTO_REPLY === 'live_approved') {
      const token = env.P2TECH_PAGE_ACCESS_TOKEN || env.P2TECH_MESSENGER_TEST_ACCESS_TOKEN;
      const sendRes = await sendP2TechMessengerReply(token, senderId, generated.replyAr);
      deliveryStatus = sendRes.status;
      if (sendRes.sent) {
        outgoingId = sendRes.message_id;
        approvalStatus = 'auto_approved_live_window';
      }
    } else if (channel === 'whatsapp' && env?.P2TECH_WA_AUTO_REPLY === 'live_approved') {
      const sendRes = await sendP2TechWhatsAppReply(env, senderId, generated.replyAr);
      deliveryStatus = sendRes.status;
      if (sendRes.sent) {
        outgoingId = sendRes.message_id;
        approvalStatus = 'auto_approved_live_window';
      }
    }
  }

  const inboxId = makeId('INB');
  const leadId = isSimulation ? null : makeId('LEAD');
  const taskId = makeId('TSK');

  if (db) {
    await db.prepare(
      `INSERT INTO p2tech_channel_inbox (
        id, external_mid, channel, page_or_phone_id, sender_id, sender_name, inbound_text,
        detected_intent, assigned_employee_id, assigned_employee_name, draft_reply_ar,
        approval_status, delivery_status, outgoing_message_id, lead_id, task_id,
        model_used, opted_out, is_simulation, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      inboxId, externalMid || inboxId, channel, String(pageOrPhoneId || P2TECH_PAGE_ID),
      String(senderId || 'unknown'), String(senderName || ''), String(messageText || '').slice(0, 800),
      route.intent, route.employeeId, route.employeeName, generated.replyAr,
      approvalStatus, deliveryStatus, outgoingId, leadId, taskId,
      generated.model, route.intent === 'opt_out' ? 1 : 0, isSimulation ? 1 : 0, now, now
    ).run();

    // If Messenger test inbox has a matching row, auto-populate its AI draft so approver sees it immediately!
    if (!isSimulation && channel === 'messenger' && externalMid) {
      await db.prepare(
        "UPDATE p2tech_messenger_test SET category = ?, reply = ?, state = 'draft' WHERE mid = ? AND state = 'received'"
      ).bind(route.category, generated.replyAr.slice(0, 600), externalMid).run().catch(() => {});
    }

    if (!isSimulation && leadId && route.intent !== 'opt_out') {
      await db.prepare('INSERT OR IGNORE INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(
        leadId,
        JSON.stringify({
          id: leadId,
          business_name: senderName || `${channel === 'whatsapp' ? 'WhatsApp' : 'Messenger'} ${String(senderId).slice(-4)}`,
          industry: /ملابس|مقاس/i.test(messageText) ? 'Clothing Store' : 'Egyptian SMB',
          city: 'Egypt',
          source_engine: `P2Tech Inbound ${channel}`,
          contact_channel: channel,
          contact_value: String(senderId),
          consent_status: 'inbound_customer_initiated',
          qualification_score: route.intent === 'demo_request' || route.intent === 'pricing_inquiry' ? 86 : 75,
          stage: 'Qualified',
          assigned_closer_id: route.employeeId,
          created_at: now,
        }),
        now
      ).run().catch(() => {});
    }

    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, ?, ?, 'Customer Channels', 'worker_channels', ?, ?, ?, '[]', 'completed', ?, ?)`
    ).bind(
      taskId, route.employeeId, isSimulation ? 'FOUNDER_SIMULATION' : `INBOUND_${channel.toUpperCase()}`,
      `فرز والرد على رسالة ${channel} (${route.intent}): ${String(messageText || '').slice(0, 120)}`,
      JSON.stringify({
        inbox_id: inboxId,
        channel,
        detected_intent: route.intent,
        summary_ar: generated.replyAr,
        model: generated.model,
        approval_status: approvalStatus,
        delivery_status: deliveryStatus,
        external_message_id: outgoingId,
        is_simulation: isSimulation,
      }),
      outgoingId
        ? `Verified external ${channel} reply sent by ${route.employeeId} (message_id=${outgoingId}) at ${now}.`
        : `AI ${channel} draft prepared by ${route.employeeId} at ${now}; delivery_status=${deliveryStatus}.`,
      now, now
    ).run().catch(() => {});
  }

  if (!isSimulation) {
    await notifyFounderTelegram(
      env,
      `💬 رسالة واردة على P2Tech (${channel}) — ${route.employeeName} (${route.employeeId})\nالنية: ${route.intent}\nالعميل: ${String(messageText || '').slice(0, 180)}\nالرد المقترح:\n${generated.replyAr}\nالحالة: ${deliveryStatus}${outgoingId ? ` (ID: ${outgoingId})` : ''}`
    );
  }

  return {
    id: inboxId,
    task_id: taskId,
    lead_id: leadId,
    channel,
    page_or_phone_id: String(pageOrPhoneId || P2TECH_PAGE_ID),
    detected_intent: route.intent,
    category: route.category,
    assigned_employee_id: route.employeeId,
    assigned_employee_name: route.employeeName,
    draft_reply_ar: generated.replyAr,
    model_used: generated.model,
    approval_status: approvalStatus,
    delivery_status: deliveryStatus,
    outgoing_message_id: outgoingId,
    opted_out: route.intent === 'opt_out',
    is_simulation: isSimulation,
  };
}

/**
 * 24/7 P2Tech Facebook Page Growth Cycle (STRICTLY pinned to Page 1476777775520022).
 * 1) Generates an Egyptian Arabic organic growth post (Assem EMP-031 + Nour EMP-009) with daily idempotency.
 * 2) If P2TECH_PAGE_ACCESS_TOKEN (or P2TECH_DRAFT_PAGE_ACCESS_TOKEN) is set, verifies /me?fields=id === 1476777775520022,
 *    syncs real followers_count, and either creates a verified unpublished DRAFT (default safe mode) OR publishes live
 *    ONLY when P2TECH_PAGE_PUBLISH_MODE === 'live_publish'.
 * 3) Optionally triages recent page comments for buying intent (Youssef EMP-004 + Nada EMP-024).
 */
export async function runP2TechPageGrowthCycle(env, { slotLabel = 'manual', forceDraftOnly = false } = {}) {
  const db = env?.DB;
  const now = nowIsoCairo();
  const today = now.slice(0, 10);
  if (db) await ensureChannelTables(db);

  const result = {
    page_id: P2TECH_PAGE_ID,
    meta_app_id: P2TECH_APP_ID,
    ran_at_cairo: now,
    slot: slotLabel,
    page_identity: null,
    followers_synced: null,
    content_item: null,
    meta_action: 'draft_queued_in_d1_requires_p2tech_page_token',
    comments_triaged: 0,
  };

  // 1. Check dedicated P2Tech Page token (NEVER falls back to legacy META_PAGE_ACCESS_TOKEN!)
  const pageToken = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN || null;
  if (pageToken) {
    const idCheck = await verifyP2TechPageIdentity(pageToken);
    result.page_identity = idCheck;
    if (idCheck.ok && db) {
      const mId = makeId('PMET');
      await db.prepare(
        'INSERT INTO p2tech_page_metrics (id, page_id, page_name, followers_count, fan_count, data_source, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(mId, idCheck.page_id, idCheck.page_name, idCheck.followers_count, idCheck.fan_count, 'p2tech_graph_v27_live', now).run().catch(() => {});
      result.followers_synced = { id: mId, followers_count: idCheck.followers_count, fan_count: idCheck.fan_count };
    }
  } else {
    result.page_identity = { ok: false, reason: 'missing_p2tech_page_token' };
  }

  // 2. Generate today's idempotent P2Tech organic growth post (EMP-031 + EMP-009)
  const idemKey = `p2tech_growth_${today}_${slotLabel}`;
  let contentRow = db
    ? await db.prepare('SELECT * FROM p2tech_content_queue WHERE idempotency_key = ?').bind(idemKey).first().catch(() => null)
    : null;

  if (!contentRow) {
    const topics = [
      'إزاي متجر الملابس في مصر يبطل يخسر أوردرات بالليل بسبب تكرار سؤال المقاس والتوصيل',
      'إزاي تنظّم الأسئلة المتكررة على صفحة متجرك برد مصري سريع وواضح طول اليوم بدون ضغط على فريقك',
      'خطوات عملية لتنظيم رسائل صفحتك وتحويل المتابعين لطلبات حقيقية بـ 0 جنيه إعلانات',
    ];
    const dayNum = Number(today.slice(-2)) || 1;
    let topic = topics[dayNum % topics.length];
    if (db) {
      const mtg = await db.prepare('SELECT id, decision_json FROM p2tech_executive_meetings WHERE meeting_date = ? ORDER BY created_at DESC LIMIT 1').bind(today).first().catch(() => null);
      if (mtg?.decision_json) {
        try {
          const dec = JSON.parse(mtg.decision_json);
          const pick = slotLabel.includes('19') || slotLabel.includes('evening') ? dec.evening_post_1900 : dec.noon_post_1200;
          if (pick?.topic_ar) topic = `${pick.topic_ar} (قرار اجتماع الموظفين ${mtg.id})`;
        } catch (_) {}
      }
    }
    const aiPost = await callChannelGemini(
      env,
      `أنت كاتب محتوى محترف في شركة P2Tech (Power To Tech مصر).
اكتب بوست فيسبوك عضوي قصير وذكي بالعامية المصرية الطبيعية موجه لأصحاب متاجر الملابس والمشاريع في مصر.
القواعد الصارمة:
- تكلّم بصيغة الشركة «في P2Tech» (ممنوع تماماً ذكر أسماء موظفين داخليين مثل «أنا ونور» أو «عاصم»).
- P2Tech شركة B2B تساعد أصحاب المتاجر (ليست متجر ملابس).
- ممنوع أي نسب مئوية أو أرقام إحصائية غير موثقة أو وعود أرباح مضمونة أو خصومات غير رسمية.
- اختم بدعوة واضحة لتجربة الأدوات المجانية أو طلب ديمو باسم مشروعهم عبر https://power-to-tech-ai-company.pages.dev/contact/.
- اكتب نص البوست فقط (من 4 إلى 6 سطور طبيعية وجذابة + 3 هاشتاجات مصرية).`,
      `موضوع اليوم (${today}): ${topic}`
    );

    const captionAr = aiPost?.text ||
      `لو عندك متجر ملابس أو مشروع أونلاين في مصر، أكيد أكتر سؤال بيضيع وقتك كل يوم هو: «المقاس كام؟ والتوصيل بكام؟».\n\nمع P2Tech تقدر تنظّم دليل المقاسات والردود بالعامية المصرية وتجهّز خطة محتوى منتظمة تحوّل استفسارات صفحتك لطلبات حقيقية.\n\nجرّب أدواتنا المجانية دلوقتي أو اطلب ديمو عملي باسم مشروعك من هنا:\nhttps://power-to-tech-ai-company.pages.dev/contact/\n\n#P2Tech #مشاريع_مصر #متاجر_ملابس`;

    const contentId = makeId('P2P');
    contentRow = {
      id: contentId,
      idempotency_key: idemKey,
      page_id: P2TECH_PAGE_ID,
      content_kind: 'post',
      topic_ar: topic,
      caption_ar: captionAr,
      cta_url: 'https://power-to-tech-ai-company.pages.dev/contact/',
      author_employee_id: 'EMP-009',
      reviewer_employee_id: 'EMP-012',
      qa_status: 'passed_internal_policy',
      approval_status: env?.P2TECH_PAGE_PUBLISH_MODE === 'live_publish' && !forceDraftOnly ? 'auto_approved_growth_schedule' : 'pending_founder_approval',
      publish_status: 'queued_in_d1',
      meta_asset_id: null,
      meta_post_url: null,
      model_used: aiPost?.model || 'deterministic_growth_fallback',
      created_at: now,
      updated_at: now,
    };
    if (db) {
      await db.prepare(
        `INSERT INTO p2tech_content_queue (
          id, idempotency_key, page_id, content_kind, topic_ar, caption_ar, cta_url,
          author_employee_id, reviewer_employee_id, qa_status, approval_status, publish_status,
          meta_asset_id, meta_post_url, model_used, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        contentRow.id, contentRow.idempotency_key, contentRow.page_id, contentRow.content_kind,
        contentRow.topic_ar, contentRow.caption_ar, contentRow.cta_url,
        contentRow.author_employee_id, contentRow.reviewer_employee_id, contentRow.qa_status,
        contentRow.approval_status, contentRow.publish_status, null, null,
        contentRow.model_used, now, now
      ).run().catch(() => {});
    }
  }

  // 3. Execute on Meta Graph API ONLY if P2Tech Page token is valid & pinned to 1476777775520022
  if (result.page_identity?.ok && !contentRow.meta_asset_id) {
    const livePublish = env?.P2TECH_PAGE_PUBLISH_MODE === 'live_publish' && !forceDraftOnly;
    try {
      const form = new URLSearchParams({
        message: contentRow.caption_ar,
        published: livePublish ? 'true' : 'false',
      });
      const resp = await fetch(`${META_GRAPH_V27}/${P2TECH_PAGE_ID}/feed`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${pageToken}` },
        body: form,
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && typeof data?.id === 'string' && data.id.startsWith(`${P2TECH_PAGE_ID}_`)) {
        const assetId = data.id;
        // Verify publish state back from Graph API
        const vResp = await fetch(`${META_GRAPH_V27}/${assetId}?fields=id,is_published`, {
          headers: { Authorization: `Bearer ${pageToken}` },
          redirect: 'manual',
          signal: AbortSignal.timeout(10000),
        });
        const vData = await vResp.json().catch(() => ({}));
        const isPub = Boolean(vData?.is_published);
        const pubStatus = isPub ? 'published_live_verified' : 'meta_draft_verified_unpublished';
        const postUrl = isPub ? `https://www.facebook.com/${assetId}` : null;
        contentRow.meta_asset_id = assetId;
        contentRow.meta_post_url = postUrl;
        contentRow.publish_status = pubStatus;
        result.meta_action = pubStatus;
        if (db) {
          await db.prepare(
            'UPDATE p2tech_content_queue SET meta_asset_id = ?, meta_post_url = ?, publish_status = ?, updated_at = ? WHERE id = ?'
          ).bind(assetId, postUrl, pubStatus, now, contentRow.id).run().catch(() => {});
        }
        await notifyFounderTelegram(
          env,
          isPub
            ? `📣 جنى (EMP-012) وعاصم (EMP-031) نشروا بوست نمو جديد على صفحة P2Tech (${P2TECH_PAGE_ID}):\nالرابط: ${postUrl}\nمعرّف البوست: ${assetId}`
            : `📝 جنى (EMP-012) أنشأت مسودة غير منشورة على صفحة P2Tech (${P2TECH_PAGE_ID}) وتم التحقق من is_published=false:\nمعرّف المسودة: ${assetId}\nللاعتماد والنشر أرسل موافقتك.`
        );
      } else {
        result.meta_action = `meta_feed_rejected_http_${resp.status}`;
      }
    } catch {
      result.meta_action = 'meta_feed_network_error';
    }
  } else if (contentRow.meta_asset_id) {
    result.meta_action = `already_created_${contentRow.publish_status}`;
  }

  // 4. Optional comment intent reader on P2Tech Page 1476777775520022 (read-only triage unless auto-reply approved)
  if (result.page_identity?.ok && db) {
    try {
      const fResp = await fetch(`${META_GRAPH_V27}/${P2TECH_PAGE_ID}/feed?fields=id,comments.limit(5){id,from,message,created_time}&limit=3`, {
        headers: { Authorization: `Bearer ${pageToken}` },
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      });
      if (fResp.ok) {
        const fData = await fResp.json().catch(() => ({}));
        for (const post of fData?.data || []) {
          for (const c of post?.comments?.data || []) {
            if (!c?.id || !c?.message || String(c?.from?.id || '') === P2TECH_PAGE_ID) continue;
            const exists = await db.prepare('SELECT id FROM p2tech_comment_triage WHERE comment_id = ?').bind(c.id).first().catch(() => null);
            if (exists) continue;
            const route = routeCustomerMessage(c.message);
            const reply = await generateEmployeeCustomerReply(env, {
              channel: 'facebook_comment',
              senderName: c?.from?.name || '',
              messageText: c.message,
              route,
            });
            let cDelivery = 'draft_not_sent';
            let replyCommentId = null;
            if (env?.P2TECH_COMMENT_AUTO_REPLY === 'live_approved' && route.intent !== 'opt_out') {
              const rResp = await fetch(`${META_GRAPH_V27}/${c.id}/comments`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${pageToken}` },
                body: new URLSearchParams({ message: reply.replyAr.slice(0, 400) }),
                redirect: 'manual',
                signal: AbortSignal.timeout(10000),
              });
              const rData = await rResp.json().catch(() => ({}));
              if (rResp.ok && rData?.id) {
                cDelivery = 'replied_live_verified';
                replyCommentId = rData.id;
              }
            }
            await db.prepare(
              `INSERT OR IGNORE INTO p2tech_comment_triage (id, comment_id, post_id, page_id, commenter_name, comment_text, intent, assigned_employee_id, draft_reply_ar, delivery_status, reply_comment_id, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(makeId('CMT'), c.id, post.id, P2TECH_PAGE_ID, c?.from?.name || '', String(c.message).slice(0, 400), route.intent, route.employeeId, reply.replyAr, cDelivery, replyCommentId, now).run().catch(() => {});
            result.comments_triaged++;
          }
        }
      }
    } catch (_) {}
  }

  result.content_item = {
    id: contentRow.id,
    idempotency_key: contentRow.idempotency_key,
    topic_ar: contentRow.topic_ar,
    caption_preview: String(contentRow.caption_ar || '').slice(0, 320),
    publish_status: contentRow.publish_status,
    approval_status: contentRow.approval_status,
    meta_asset_id: contentRow.meta_asset_id,
    meta_post_url: contentRow.meta_post_url,
    model_used: contentRow.model_used,
  };
  return result;
}
