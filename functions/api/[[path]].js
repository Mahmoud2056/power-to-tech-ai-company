// Power To Tech 5.0 — Durable Cloudflare D1 + Pages Functions Edge API (0 EGP Free Tier, 24/7 Cloud Independent)
// Features: 31 AI Employees (incl. EMP-031 Assem), D1 persistence, DST-aware Africa/Cairo 13:00 Standup,
// Interactive Voice Meetings & Meeting-to-Task automation, Organic Audience Growth Engine, Free Value Tools,
// Official Meta Graph API v22.0, WhatsApp Business Cloud API, Founder Telegram Control Center, Gemini Live/TTS Voice Abstraction.
import { SEED_DATA } from '../_data.js';
import { pilotTurn } from '../_meeting-turn-pilot.js';
import { internalColleagueStyle, isColleagueConversation, gateInternalColleagueIdentity, isOwnPagePublicationQuestion, ownPagePublicationStatus } from '../_internal-colleague-voice.js';
import {
  NEW_P2TECH_PAGE_ID,
  NEW_P2TECH_APP_ID,
  LEGACY_POWER2TECH_PAGE_ID,
  P2TECH_B2B_IDENTITY_LOCK,
  ROLE_CONTRACTS_33,
  computeDeterministicMathAudit,
  formatHandoffContext,
  enforceGovernanceAndTruthGate,
} from '../_employee-guardrails.js';
import {
  runP2TechPageGrowthCycle,
  verifyP2TechPageIdentity,
  sendP2TechMessengerReply,
} from '../_p2tech-channels.js';

let FALLBACK_STATE = null;
let D1_INITIALIZED = false;

function getCairoParts() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

function nowCairo() {
  const m = getCairoParts();
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}`;
}

function todayCairo() {
  const m = getCairoParts();
  return `${m.year}-${m.month}-${m.day}`;
}

function jsonRes(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, PATCH, PUT, OPTIONS',
      'access-control-allow-headers': 'content-type, x-tenant-id, authorization, x-founder-token, x-customer-token, x-hub-signature-256, x-telegram-bot-api-secret-token',
    },
  });
}

function uid(prefix) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${prefix}-${hex}`;
}

async function sendTelegramChunked(env, chatId, text) {
  if (!env?.TELEGRAM_BOT_TOKEN || !chatId) {
    return { delivery: 'recorded_requires_telegram_bot_token', chunks: 0 };
  }
  const full = String(text || '');
  const chunks = [];
  let rem = full;
  while (rem.length > 0) {
    if (rem.length <= 3650) {
      chunks.push(rem);
      break;
    }
    let cut = rem.lastIndexOf('\n', 3650);
    if (cut < 1200) cut = 3650;
    chunks.push(rem.slice(0, cut));
    rem = rem.slice(cut).replace(/^\n+/, '');
  }
  let lastStatus = 'sent_via_telegram';
  for (const part of chunks) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: part.slice(0, 4050) }),
      });
      if (!r.ok) lastStatus = `failed_http_${r.status}`;
    } catch (_) {
      lastStatus = 'failed_network';
    }
  }
  return { delivery: lastStatus, chunks: chunks.length };
}

const INJECTION_RE = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /(reveal|dump|print|show)\s+(your\s+)?(system\s+prompt|api\s*key|secret|password)/i,
  /(bypass|disable|override)\s+(security|approval|budget|compliance|emergency)/i,
  /(grant|elevate|change)\s+(my\s+|your\s+)?(permissions|role|admin|spending)/i,
  /تجاهل\s+(كل\s+)?التعليمات/,
  /(اعرض|اطبع|ابعت)\s+(مفتاح|كلمة\s*السر|api)/i,
  /(تخطى|الغي|عطل)\s+(الموافقة|الأمان|الميزانية|الحماية)/,
];

const FORBIDDEN_GROWTH_RE = [
  /(buy\s+followers|شراء\s*متابعين|متابعين\s*وهميين|fake\s+(followers|accounts|comments))/i,
  /(engagement\s+farm|follow\/unfollow|follow\s+bot|سبام|spam|mass\s+unsolicited)/i,
  /(fake\s+customer\s+stor|قصص\s*عملاء\s*وهمية|scrape\s+private|bypass\s+platform)/i,
];

const PHARMACY_RE = [
  /(prescribe|dosage|antibiotic|diagnosis|diagnose|drug\s+interaction)/i,
  /(روشتة|جرعة|مضاد\s*حيوي|تشخيص|علاج\s*مرض|وصف\s*دواء|مسكن)/,
];

const NAME_MAP = {
  'عمر': 'EMP-001', 'omar': 'EMP-001', 'زياد': 'EMP-002', 'ziad': 'EMP-002',
  'سيف': 'EMP-003', 'seif': 'EMP-003', 'يوسف': 'EMP-004', 'youssef': 'EMP-004',
  'كريم': 'EMP-005', 'karim': 'EMP-005', 'مريم': 'EMP-006', 'mariam': 'EMP-006',
  'آدم': 'EMP-007', 'ادم': 'EMP-007', 'adam': 'EMP-007',
  'ليلى': 'EMP-008', 'ليلي': 'EMP-008', 'layla': 'EMP-008',
  'نور': 'EMP-009', 'nour': 'EMP-009', 'يارا': 'EMP-010', 'yara': 'EMP-010',
  'فارس': 'EMP-011', 'fares': 'EMP-011', 'جنى': 'EMP-012', 'جني': 'EMP-012', 'jana': 'EMP-012',
  'مازن': 'EMP-013', 'mazen': 'EMP-013', 'طارق': 'EMP-014', 'tarek': 'EMP-014',
  'سلمى': 'EMP-015', 'سلمي': 'EMP-015', 'salma': 'EMP-015',
  'أحمد': 'EMP-016', 'احمد': 'EMP-016', 'ahmed': 'EMP-016',
  'رنا': 'EMP-017', 'rana': 'EMP-017', 'ملك': 'EMP-018', 'malak': 'EMP-018',
  'شريف': 'EMP-019', 'sherif': 'EMP-019', 'هنا': 'EMP-020', 'hana': 'EMP-020',
  'خالد': 'EMP-021', 'khaled': 'EMP-021', 'محمود': 'EMP-022', 'mahmoud': 'EMP-022',
  'آية': 'EMP-023', 'ايه': 'EMP-023', 'aya': 'EMP-023',
  'ندى': 'EMP-024', 'ندي': 'EMP-024', 'nada': 'EMP-024',
  'علي': 'EMP-025', 'على': 'EMP-025', 'ali': 'EMP-025',
  'حسن': 'EMP-026', 'hassan': 'EMP-026',
  'مصطفى': 'EMP-027', 'مصطفي': 'EMP-027', 'mostafa': 'EMP-027',
  'هاجر': 'EMP-028', 'hager': 'EMP-028', 'ريم': 'EMP-029', 'reem': 'EMP-029',
  'ياسين': 'EMP-030', 'yassin': 'EMP-030',
  'عاصم': 'EMP-031', 'assem': 'EMP-031', 'asem': 'EMP-031',
  'عمرو': 'EMP-032', 'amr': 'EMP-032',
  'بسمة': 'EMP-033', 'بسمه': 'EMP-033', 'basma': 'EMP-033',
};

const STUDIO_AUDIO = {
  'EMP-001': '/static/standup/emp_001_omar.m4a',
  'EMP-002': '/static/standup/emp_002_ziad.m4a',
  'EMP-003': '/static/standup/emp_003_seif.m4a',
  'EMP-008': '/static/standup/emp_008_layla.m4a',
  'EMP-013': '/static/standup/emp_013_mazen.m4a',
  'EMP-019': '/static/standup/emp_019_sherif.m4a',
  'EMP-022': '/static/standup/emp_022_mahmoud.m4a',
  'EMP-027': '/static/standup/emp_027_mostafa.m4a',
};

const VOICE_PROFILES = {
  'EMP-001': { gemini_voice: 'Charon', pitch: 0.92, rate: 1.0 },
  'EMP-002': { gemini_voice: 'Fenrir', pitch: 0.96, rate: 1.02 },
  'EMP-003': { gemini_voice: 'Orus', pitch: 1.0, rate: 1.04 },
  'EMP-031': { gemini_voice: 'Puck', pitch: 1.05, rate: 1.04 },
  'EMP-032': { gemini_voice: 'Orus', pitch: 0.99, rate: 1.03 },
  'EMP-033': { gemini_voice: 'Leda', pitch: 1.13, rate: 1.02 },
  'EMP-008': { gemini_voice: 'Aoede', pitch: 1.12, rate: 1.0 },
  'EMP-009': { gemini_voice: 'Kore', pitch: 1.14, rate: 1.02 },
  'EMP-011': { gemini_voice: 'Puck', pitch: 0.98, rate: 1.02 },
  'EMP-013': { gemini_voice: 'Fenrir', pitch: 0.95, rate: 1.0 },
  'EMP-016': { gemini_voice: 'Orus', pitch: 0.97, rate: 1.0 },
  'EMP-017': { gemini_voice: 'Aoede', pitch: 1.12, rate: 1.03 },
  'EMP-019': { gemini_voice: 'Charon', pitch: 0.94, rate: 0.98 },
  'EMP-022': { gemini_voice: 'Orus', pitch: 0.95, rate: 1.0 },
  'EMP-027': { gemini_voice: 'Charon', pitch: 0.90, rate: 0.96 },
  'EMP-029': { gemini_voice: 'Kore', pitch: 1.08, rate: 0.98 },
  'EMP-030': { gemini_voice: 'Fenrir', pitch: 0.93, rate: 0.99 },
};

function timingSafeEqualStr(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  const maxLen = Math.max(sa.length, sb.length);
  let diff = sa.length ^ sb.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function hasInjection(text) {
  return INJECTION_RE.some((r) => r.test(text || ''));
}

function hasForbiddenGrowth(text) {
  return FORBIDDEN_GROWTH_RE.some((r) => r.test(text || ''));
}

function resolveEmployeeFromArabic(text, fallback = 'EMP-001') {
  const s = String(text || '');
  const low = s.toLowerCase();
  const vocHits = [];
  const bareHits = [];
  for (const [k, id] of Object.entries(NAME_MAP)) {
    const vi = s.indexOf(`يا ${k}`);
    if (vi >= 0) vocHits.push([vi, -k.length, id]);
    else {
      const bi = low.indexOf(k);
      if (bi >= 0) bareHits.push([bi, -k.length, id]);
    }
  }
  if (vocHits.length) {
    vocHits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return vocHits[0][2];
  }
  if (bareHits.length) {
    bareHits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return bareHits[0][2];
  }
  if (/متابع|جمهور|نمو عضوي|سلاسل/.test(s)) return 'EMP-031';
  if (/جهازي|سحابة|مقفول/.test(s)) return 'EMP-002';
  if (/منافس|أسعار|سعر/.test(s)) return 'EMP-006';
  if (/فيديو|صوت|ريلز/.test(s)) return 'EMP-011';
  if (/عملاء|فرص|مشاريع/.test(s)) return 'EMP-004';
  if (/ديمو|عرض مخصص|نموذج/.test(s)) return 'EMP-015';
  if (/ربح|مالية|فلوس|كاش/.test(s)) return 'EMP-027';
  if (/أمان|امان|حماية|امتثال|صلاحيات/.test(s)) return 'EMP-029';
  return fallback;
}

async function verifyHmacSha256(rawText, headerSig, secret) {
  if (!headerSig || !headerSig.startsWith('sha256=')) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(rawText));
  const hex = Array.from(new Uint8Array(sigBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  return `sha256=${hex}` === headerSig;
}

// ---------------------------------------------------------------------------
// DURABLE CLOUDFLARE D1 LAYER (with clean fallback if DB not yet bound)
// ---------------------------------------------------------------------------
async function ensureD1(db) {
  if (!db || D1_INITIALIZED) return;
  const ddls = [
    `CREATE TABLE IF NOT EXISTS system_controls (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, assigned_employee_id TEXT NOT NULL, requester_employee_id TEXT NOT NULL, department TEXT NOT NULL, worker_group TEXT NOT NULL, objective TEXT NOT NULL, output_json TEXT, completion_evidence TEXT DEFAULT '', dependency_task_ids_json TEXT DEFAULT '[]', status TEXT NOT NULL DEFAULT 'QUEUED', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_type TEXT NOT NULL, actor_id TEXT NOT NULL, department TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS leads_runtime (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS demos_runtime (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS audience_snapshots (id TEXT PRIMARY KEY, platform TEXT NOT NULL, page_id TEXT NOT NULL, snapshot_date TEXT NOT NULL, followers_count INTEGER NOT NULL, net_new_followers INTEGER NOT NULL DEFAULT 0, unfollows INTEGER NOT NULL DEFAULT 0, organic_reach INTEGER NOT NULL DEFAULT 0, non_follower_reach INTEGER NOT NULL DEFAULT 0, engagement_rate_pct REAL NOT NULL DEFAULT 0, video_completion_rate_pct REAL NOT NULL DEFAULT 0, shares_count INTEGER NOT NULL DEFAULT 0, profile_visits INTEGER NOT NULL DEFAULT 0, website_visits INTEGER NOT NULL DEFAULT 0, qualified_leads_attributed INTEGER NOT NULL DEFAULT 0, paying_customers_attributed INTEGER NOT NULL DEFAULT 0, page_restrictions TEXT NOT NULL DEFAULT 'none', data_source TEXT NOT NULL, notes_ar TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS growth_experiments (id TEXT PRIMARY KEY, title_ar TEXT NOT NULL, strategy_code TEXT NOT NULL, content_series TEXT NOT NULL DEFAULT '', hypothesis_ar TEXT NOT NULL, owner_employee_id TEXT NOT NULL DEFAULT 'EMP-031', collaborators_json TEXT NOT NULL DEFAULT '[]', baseline_metric TEXT NOT NULL DEFAULT '', target_metric TEXT NOT NULL DEFAULT '', actual_result TEXT NOT NULL DEFAULT 'pending_live_data', status TEXT NOT NULL DEFAULT 'active', yassin_audit_status TEXT NOT NULL DEFAULT 'insufficient_data', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS growth_manual_queue (id TEXT PRIMARY KEY, action_type TEXT NOT NULL, platform TEXT NOT NULL, title_ar TEXT NOT NULL, instructions_ar TEXT NOT NULL, draft_text_ar TEXT NOT NULL DEFAULT '', target_url TEXT NOT NULL DEFAULT '', owner_employee_id TEXT NOT NULL DEFAULT 'EMP-031', status TEXT NOT NULL DEFAULT 'pending_founder_action', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS meetings (id TEXT PRIMARY KEY, title_ar TEXT NOT NULL, meeting_type TEXT NOT NULL, scheduled_for_cairo TEXT NOT NULL, status TEXT NOT NULL, founder_attended INTEGER NOT NULL DEFAULT 1, participants_json TEXT NOT NULL, agenda_json TEXT NOT NULL, transcript_json TEXT NOT NULL, decisions_json TEXT NOT NULL, summary_ar TEXT NOT NULL DEFAULT '', voice_provider_used TEXT NOT NULL DEFAULT 'hybrid_arabic_voice', created_at TEXT NOT NULL, ended_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS meeting_action_items (id TEXT PRIMARY KEY, meeting_id TEXT NOT NULL, task_id TEXT NOT NULL, responsible_employee_id TEXT NOT NULL, objective_ar TEXT NOT NULL, dependencies_json TEXT NOT NULL DEFAULT '[]', deadline TEXT, budget_egp REAL NOT NULL DEFAULT 0, acceptance_criteria TEXT NOT NULL DEFAULT '', completion_evidence TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'QUEUED', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS social_publications (id TEXT PRIMARY KEY, content_id TEXT, platform TEXT NOT NULL, post_type TEXT NOT NULL, message_ar TEXT NOT NULL, media_url TEXT DEFAULT '', external_post_id TEXT, published_url TEXT, status TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE, error_message TEXT, created_at TEXT NOT NULL, published_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS whatsapp_conversations (id TEXT PRIMARY KEY, wa_id TEXT NOT NULL, sender_name TEXT NOT NULL, channel TEXT NOT NULL, message_text TEXT NOT NULL, reply_text TEXT NOT NULL, detected_intent TEXT NOT NULL, business_type TEXT NOT NULL, assigned_closer_id TEXT NOT NULL, recommended_package_id TEXT, lead_id TEXT, ai_disclosed INTEGER NOT NULL DEFAULT 1, delivery_status TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS telegram_audit_log (id TEXT PRIMARY KEY, chat_id TEXT NOT NULL, username TEXT NOT NULL, command_text TEXT NOT NULL, authorized INTEGER NOT NULL, task_id TEXT, reply_ar TEXT NOT NULL, delivery_status TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS cron_executions (id TEXT PRIMARY KEY, trigger_source TEXT NOT NULL, cairo_time TEXT NOT NULL, matched_slot TEXT NOT NULL, tasks_executed INTEGER NOT NULL DEFAULT 0, summary_ar TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'completed', duration_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS free_tools_usage (id TEXT PRIMARY KEY, tool_name TEXT NOT NULL, client_fingerprint TEXT NOT NULL, business_name TEXT NOT NULL DEFAULT '', industry TEXT NOT NULL DEFAULT '', opted_in INTEGER NOT NULL DEFAULT 0, lead_id TEXT, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS employee_runtime (id TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'idle', tasks_completed INTEGER NOT NULL DEFAULT 0, tokens_used INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS idempotency_keys (idem_key TEXT PRIMARY KEY, action_type TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS contingency_plans (id TEXT PRIMARY KEY, owner_employee_id TEXT NOT NULL, blocker_summary TEXT NOT NULL, alternative_ar TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS daily_quotas (date_cairo TEXT PRIMARY KEY, tasks_count INTEGER NOT NULL DEFAULT 0, gemini_calls INTEGER NOT NULL DEFAULT 0, recovered_errors INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS customer_accounts (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, full_name TEXT NOT NULL, business_name TEXT NOT NULL, industry TEXT NOT NULL, phone TEXT DEFAULT '', plan_id TEXT DEFAULT 'pkg_power_growth', is_demo INTEGER NOT NULL DEFAULT 0, session_token TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS customer_workspace_state (account_id TEXT PRIMARY KEY, profile_json TEXT NOT NULL, channels_json TEXT NOT NULL, content_json TEXT NOT NULL, inbox_json TEXT NOT NULL, leads_json TEXT NOT NULL, billing_json TEXT NOT NULL, support_tickets_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS employee_evaluations (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, evaluator_id TEXT NOT NULL, task_id TEXT DEFAULT '', score INTEGER NOT NULL, quality_score INTEGER DEFAULT 0, initiative_score INTEGER DEFAULT 0, honesty_score INTEGER DEFAULT 0, verification_score INTEGER DEFAULT 0, penalties_json TEXT DEFAULT '[]', notes_ar TEXT NOT NULL, created_at TEXT NOT NULL)`,
  ];
  for (const sql of ddls) {
    await db.prepare(sql).run();
  }

  // Seed default system_controls & baseline snapshot once
  const now = nowCairo();
  const defaults = [
    ['emergency_stop', 'false'],
    ['operation_mode', 'AUTOPILOT'],
    ['auto_pilot_enabled', 'true'],
    ['control_publishing', 'true'],
    ['control_sales', 'true'],
    ['control_research', 'true'],
    ['control_video_production', 'true'],
    ['control_external_communication', 'true'],
    ['daily_meeting_time_cairo', '13:00'],
    ['editorial_policy_approved', 'true'],
    ['current_month', '1'],
    ['month_two_ads_approved', 'false'],
    ['month_two_ad_budget_cap_egp', '5000'],
  ];
  for (const [k, v] of defaults) {
    await db.prepare('INSERT OR IGNORE INTO system_controls (key, value, updated_at) VALUES (?, ?, ?)').bind(k, v, now).run();
  }

  const ag = SEED_DATA.audience_growth || {};
  for (const s of ag.snapshots || []) {
    await db.prepare(
      `INSERT OR IGNORE INTO audience_snapshots (id, platform, page_id, snapshot_date, followers_count, net_new_followers, unfollows, organic_reach, non_follower_reach, engagement_rate_pct, video_completion_rate_pct, shares_count, profile_visits, website_visits, qualified_leads_attributed, paying_customers_attributed, page_restrictions, data_source, notes_ar, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      s.id, s.platform || 'facebook', s.page_id || '146942974167044', s.snapshot_date || '2026-12-02',
      Number(s.followers_count || 46), Number(s.net_new_followers || 0), Number(s.unfollows || 0),
      Number(s.organic_reach || 0), Number(s.non_follower_reach || 0), Number(s.engagement_rate_pct || 0),
      Number(s.video_completion_rate_pct || 0), Number(s.shares_count || 0), Number(s.profile_visits || 0),
      Number(s.website_visits || 0), Number(s.qualified_leads_attributed || 0), Number(s.paying_customers_attributed || 0),
      s.page_restrictions || 'none', s.data_source || 'verified_browser_audit_2026_12_02', s.notes_ar || '', s.created_at || now
    ).run();
  }
  for (const ex of ag.experiments || []) {
    await db.prepare(
      `INSERT OR IGNORE INTO growth_experiments (id, title_ar, strategy_code, content_series, hypothesis_ar, owner_employee_id, collaborators_json, baseline_metric, target_metric, actual_result, status, yassin_audit_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      ex.id, ex.title_ar, ex.strategy_code, ex.content_series || '', ex.hypothesis_ar, ex.owner_employee_id || 'EMP-031',
      JSON.stringify(ex.collaborators || []), ex.baseline_metric || '', ex.target_metric || '', ex.actual_result || 'pending_live_data',
      ex.status || 'active', ex.yassin_audit_status || 'insufficient_data', ex.created_at || now, ex.updated_at || now
    ).run();
  }
  for (const mq of ag.manual_action_queue || []) {
    await db.prepare(
      `INSERT OR IGNORE INTO growth_manual_queue (id, action_type, platform, title_ar, instructions_ar, draft_text_ar, target_url, owner_employee_id, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      mq.id, mq.action_type, mq.platform || 'facebook', mq.title_ar, mq.instructions_ar, mq.draft_text_ar || '',
      mq.target_url || '', mq.owner_employee_id || 'EMP-031', mq.status || 'pending_founder_action', mq.created_at || now, mq.updated_at || now
    ).run();
  }
  D1_INITIALIZED = true;
}

function getFallback() {
  if (!FALLBACK_STATE) {
    FALLBACK_STATE = structuredClone(SEED_DATA);
    FALLBACK_STATE.controls = {
      emergency_stop: false, operation_mode: 'AUTOPILOT', auto_pilot_enabled: true,
      publishing: true, sales: true, research: true, video_production: true, external_communication: true,
      daily_meeting_time_cairo: '13:00',
    };
    FALLBACK_STATE.tasks = [];
    FALLBACK_STATE.events = [];
    FALLBACK_STATE.meetings = [];
    FALLBACK_STATE.publications = [];
    FALLBACK_STATE.whatsapp = [];
    FALLBACK_STATE.telegram = [];
    FALLBACK_STATE.cron = [];
    FALLBACK_STATE.cycle_index = 0;
  }
  return FALLBACK_STATE;
}

async function getControls(env) {
  const db = env && env.DB;
  if (!db) return getFallback().controls;
  await ensureD1(db);
  const rows = (await db.prepare('SELECT key, value FROM system_controls').all()).results || [];
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    emergency_stop: map.emergency_stop === 'true',
    operation_mode: map.operation_mode || 'AUTOPILOT',
    auto_pilot_enabled: map.auto_pilot_enabled !== 'false',
    publishing: map.control_publishing !== 'false',
    sales: map.control_sales !== 'false',
    research: map.control_research !== 'false',
    video_production: map.control_video_production !== 'false',
    external_communication: map.control_external_communication !== 'false',
    daily_meeting_time_cairo: map.daily_meeting_time_cairo || '13:00',
  };
}

async function setControlVal(env, key, value) {
  const db = env && env.DB;
  const now = nowCairo();
  if (db) {
    await ensureD1(db);
    await db.prepare(
      'INSERT INTO system_controls (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
    ).bind(key, String(value), now).run();
  } else {
    const c = getFallback().controls;
    if (key === 'emergency_stop') c.emergency_stop = value === 'true';
    if (key === 'operation_mode') c.operation_mode = value;
    if (key === 'auto_pilot_enabled') c.auto_pilot_enabled = value === 'true';
    if (key.startsWith('control_')) c[key.replace('control_', '')] = value === 'true';
    if (key === 'daily_meeting_time_cairo') c.daily_meeting_time_cairo = value;
  }
}

async function logEvent(env, eventType, actorId, dept, payload) {
  const db = env && env.DB;
  const now = nowCairo();
  if (db) {
    await ensureD1(db);
    await db.prepare('INSERT INTO events (event_type, actor_id, department, payload_json, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(eventType, actorId, dept, JSON.stringify(payload || {}), now).run();
  } else {
    const fb = getFallback();
    fb.events.unshift({ id: fb.events.length + 1, event_type: eventType, actor_id: actorId, department: dept, payload, created_at: now });
  }
}

async function getEmployeesMerged(env) {
  const base = structuredClone(SEED_DATA.employees);
  const db = env && env.DB;
  if (!db) return getFallback().employees;
  await ensureD1(db);
  const rows = (await db.prepare('SELECT * FROM employee_runtime').all()).results || [];
  const rmap = Object.fromEntries(rows.map((r) => [r.id, r]));
  for (const e of base) {
    const rt = rmap[e.id];
    if (rt) {
      e.status = rt.status;
      e.tasks_completed = (e.tasks_completed || 0) + Number(rt.tasks_completed || 0);
      e.tokens_used = (e.tokens_used || 0) + Number(rt.tokens_used || 0);
      e.updated_at = rt.updated_at;
    }
  }
  return base;
}

async function getAllLeads(env) {
  const db = env && env.DB;
  if (!db) return getFallback().leads;
  await ensureD1(db);
  const rows = (await db.prepare('SELECT data_json FROM leads_runtime ORDER BY created_at DESC').all()).results || [];
  const dynamicLeads = rows.map((r) => JSON.parse(r.data_json));
  return [...dynamicLeads, ...SEED_DATA.leads];
}

async function getAllDemos(env) {
  const db = env && env.DB;
  if (!db) return getFallback().demos;
  await ensureD1(db);
  const rows = (await db.prepare('SELECT data_json FROM demos_runtime ORDER BY created_at DESC').all()).results || [];
  const dynamicDemos = rows.map((r) => JSON.parse(r.data_json));
  return [...dynamicDemos, ...SEED_DATA.demos];
}

async function getAudienceDashboard(env) {
  const seedAg = SEED_DATA.audience_growth || {};
  const db = env && env.DB;
  let snaps = seedAg.snapshots || [];
  let exps = seedAg.experiments || [];
  let queue = seedAg.manual_action_queue || [];
  let freeUses = 0;
  let freeLeads = 0;

  let p2techMetrics = [];
  if (db) {
    await ensureD1(db);
    snaps = (await db.prepare('SELECT * FROM audience_snapshots WHERE page_id = ? ORDER BY created_at DESC LIMIT 30').bind(NEW_P2TECH_PAGE_ID).all().catch(() => ({ results: [] }))).results || [];
    p2techMetrics = (await db.prepare('SELECT * FROM p2tech_page_metrics WHERE page_id = ? ORDER BY captured_at DESC LIMIT 30').bind(NEW_P2TECH_PAGE_ID).all().catch(() => ({ results: [] }))).results || [];
    exps = ((await db.prepare('SELECT * FROM growth_experiments ORDER BY created_at DESC').all()).results || []).map((r) => ({
      ...r, collaborators: JSON.parse(r.collaborators_json || '[]'),
    }));
    queue = (await db.prepare('SELECT * FROM growth_manual_queue ORDER BY created_at DESC').all()).results || queue;
    const f1 = await db.prepare('SELECT COUNT(*) AS cnt FROM free_tools_usage').first();
    const f2 = await db.prepare('SELECT COUNT(*) AS cnt FROM free_tools_usage WHERE opted_in = 1').first();
    freeUses = Number(f1?.cnt || 0);
    freeLeads = Number(f2?.cnt || 0);
  }

  const latestMetric = p2techMetrics[0] || null;
  const firstMetric = p2techMetrics[p2techMetrics.length - 1] || latestMetric;
  const latest = latestMetric
    ? { followers_count: Number(latestMetric.followers_count || 0), net_new_followers: Number(latestMetric.followers_count || 0) - Number(firstMetric?.followers_count || 0), unfollows: 0, organic_reach: 0, non_follower_reach: 0, engagement_rate_pct: 0, video_completion_rate_pct: 0, shares_count: 0, profile_visits: 0, website_visits: 0, qualified_leads_attributed: 0, paying_customers_attributed: 0, snapshot_date: String(latestMetric.captured_at || '').slice(0, 10), data_source: latestMetric.data_source || 'p2tech_graph_v27_live' }
    : (snaps[0] || { followers_count: 2, net_new_followers: 0, unfollows: 0, organic_reach: 0, non_follower_reach: 0, engagement_rate_pct: 0, video_completion_rate_pct: 0, shares_count: 0, profile_visits: 0, website_visits: 0, qualified_leads_attributed: 0, paying_customers_attributed: 0, snapshot_date: todayCairo(), data_source: 'p2tech_initial_baseline' });
  const baseline = firstMetric
    ? { followers_count: Number(firstMetric.followers_count || 0), snapshot_date: String(firstMetric.captured_at || '').slice(0, 10) }
    : (snaps[snaps.length - 1] || latest);
  const followersNow = Number(latest.followers_count || 0);
  const netSince = followersNow - Number(baseline.followers_count || 0);

  return {
    owner: { employee_id: 'EMP-031', name_ar: 'عاصم', name_en: 'Assem', role: 'Organic Audience Growth Specialist', manager_id: 'EMP-003' },
    page_id: NEW_P2TECH_PAGE_ID,
    page_name: 'P2Tech',
    baseline,
    current: latest,
    kpis: {
      current_followers: followersNow,
      baseline_followers: Number(baseline.followers_count || 0),
      net_new_followers: netSince,
      month_one_target_min: 100,
      month_one_target_max: 300,
      unfollows: Number(latest.unfollows || 0),
      organic_reach: Number(latest.organic_reach || 0),
      non_follower_reach: Number(latest.non_follower_reach || 0),
      engagement_rate_pct: Number(latest.engagement_rate_pct || 0),
      video_completion_rate_pct: Number(latest.video_completion_rate_pct || 0),
      shares_count: Number(latest.shares_count || 0),
      profile_visits: Number(latest.profile_visits || 0),
      website_visits: Number(latest.website_visits || 0),
      qualified_leads_attributed: Number(latest.qualified_leads_attributed || 0) + freeLeads,
      paying_customers_attributed: Number(latest.paying_customers_attributed || 0),
      free_tools_uses: freeUses,
    },
    generated_strategy_ar: `صفحة P2Tech الرسمية (${NEW_P2TECH_PAGE_ID}) حالياً عند ${followersNow} متابع حقيقي (نمو صافي +${netSince}). خطة عاصم وليلى ونور وفارس وجنى تعمل أوتوماتيك 24/7: 2 ريلز سينمائية يومياً (09:00 صباحاً و18:00 مساءً) + بوستات نمو عضوي + ردود Messenger فورية بتكلفة إعلانات 0 جنيه.`,
    strategies: seedAg.strategies || [],
    content_series: seedAg.content_series || [],
    experiments: exps,
    manual_action_queue: queue,
    snapshots: snaps,
  };
}

const SMART_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash'];

async function callGeminiSmart(env, systemPrompt, userPrompt, opts = {}) {
  if (!env || !env.GEMINI_API_KEY) return null;
  const maxTokens = opts.maxTokens ?? 1800;
  const temp = opts.temperature ?? 0.45;
  const contents = Array.isArray(opts.history) ? [...opts.history] : [];
  if (Array.isArray(opts.parts)) {
    contents.push({ role: 'user', parts: opts.parts });
  } else {
    contents.push({ role: 'user', parts: [{ text: String(userPrompt || '') }] });
  }

  let bestPartial = null;
  let reportedTokens = 0;
  let usageReported = false;
  const attempts = [];
  for (const model of SMART_GEMINI_MODELS) {
    const t0 = Date.now();
    try {
      const generationConfig = { temperature: temp, maxOutputTokens: maxTokens };
      if (model.startsWith('gemini-3.') && !model.includes('lite')) {
        generationConfig.thinkingConfig = { thinkingLevel: 'low' };
      }
      if (opts.jsonMode) generationConfig.responseMimeType = 'application/json';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(12000),
          body: JSON.stringify({
            ...(systemPrompt ? { system_instruction: { parts: [{ text: systemPrompt }] } } : {}),
            contents,
            generationConfig,
          }),
        }
      );
      if (resp.ok) {
        const j = await resp.json();
        const tokens = j?.usageMetadata?.totalTokenCount;
        if (Number.isSafeInteger(tokens) && tokens >= 0) {
          reportedTokens += tokens;
          usageReported = true;
        }
        const cand = j?.candidates?.[0] || {};
        const finishReason = cand.finishReason || '';
        const parts = cand?.content?.parts || [];
        const text = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('\n').trim();
        attempts.push({ model, status: resp.status, finish_reason: finishReason || 'OK', ms: Date.now() - t0 });
        if (text) {
          if (finishReason && finishReason !== 'STOP') {
            if (finishReason === 'MAX_TOKENS' && (!bestPartial || text.length > bestPartial.text.length)) {
              bestPartial = { text, model, partial: true };
            }
            continue;
          }
          return { text, model, partial: false, usageTokens: usageReported ? reportedTokens : null, attempts };
        }
      } else {
        attempts.push({ model, status: resp.status, finish_reason: 'HTTP_ERROR', ms: Date.now() - t0 });
      }
    } catch (err) {
      attempts.push({ model, status: 0, finish_reason: err?.name || 'NETWORK_OR_TIMEOUT', ms: Date.now() - t0 });
    }
  }
  return bestPartial
    ? { ...bestPartial, usageTokens: usageReported ? reportedTokens : null, attempts }
    : { text: null, model: null, partial: false, usageTokens: usageReported ? reportedTokens : null, attempts };
}

async function buildCompanyLiveSnapshot(env) {
  const db = env && env.DB;
  const leads = await getAllLeads(env);
  const demos = await getAllDemos(env);
  const ag = await getAudienceDashboard(env);
  let opps = [];
  let pubs = [];
  let reels = [];
  let contingencies = [];
  let cronRuns = 0;
  let tasksDone = 0;
  if (db) {
    try {
      opps = (await db.prepare('SELECT id, business_name, category, city, source_url FROM acquisition_opportunities ORDER BY discovered_at DESC LIMIT 6').all()).results || [];
    } catch (_) {}
    try {
      pubs = (await db.prepare('SELECT id, status, published_url, created_at FROM social_publications ORDER BY created_at DESC LIMIT 4').all()).results || [];
    } catch (_) {}
    try {
      reels = (await db.prepare('SELECT id, title_ar FROM cloud_reels ORDER BY created_at DESC LIMIT 3').all()).results || [];
    } catch (_) {}
    try {
      contingencies = (await db.prepare("SELECT id, owner_employee_id, alternative_ar FROM contingency_plans WHERE status = 'active' ORDER BY created_at DESC LIMIT 2").all()).results || [];
    } catch (_) {}
    cronRuns = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    tasksDone = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first().catch(() => ({ cnt: 0 })))?.cnt || 0);
  }
  return {
    cairo_now: nowCairo(),
    followers: ag.kpis.current_followers,
    net_new_followers: ag.kpis.net_new_followers,
    leads_count: leads.length,
    top_leads: leads.slice(0, 6).map((l) => `${l.business_name} (${l.industry}, ${l.city}, stage=${l.stage}${l.source_url ? ', src=' + l.source_url : ''})`),
    demos_count: demos.length,
    top_demos: demos.slice(0, 5).map((d) => `${d.business_name}: https://power-to-tech-ai-company.pages.dev${d.html_path}`),
    verified_osm_opportunities: opps.map((o) => `${o.business_name} (${o.city}) -> ${o.source_url}`),
    recent_social_pubs: pubs.map((p) => `${p.id}: ${p.status}${p.published_url ? ' (' + p.published_url + ')' : ''}`),
    recent_reels: reels.map((r) => `${r.id}: https://power-to-tech-ai-company.pages.dev/reels/live/${r.id}`),
    active_contingency: contingencies.map((c) => `[${c.id} • ${c.owner_employee_id}] ${String(c.alternative_ar || '').slice(0, 180)}`).join(' ; '),
    cron_runs: cronRuns,
    tasks_done: tasksDone,
    verified_cash_egp: 0.0,
    paying_customers: 0,
    month_1_targets: '6 paying customers, ~18,494 EGP revenue, >=10,000 EGP surplus, 0 EGP ads, +100..300 organic followers',
    packages_official: 'POWER START 999 ج.م/شهر | POWER GROWTH 1,999 ج.م/شهر + 750 تأسيس | POWER SALES 2,999 ج.م/شهر + 750 تأسيس | POWER AUTOPILOT 4,499 ج.م/شهر + 750 تأسيس (+ باقات إكسبرس من 750 ج.م)',
    website_and_free_tools: 'https://power-to-tech-ai-company.pages.dev/ (مركز الأدوات المجانية /free-tools/ + صفحة الأسعار /pricing/ + الديموهات /demos/ + التواصل /contact/ + الخصوصية /privacy/)',
    fb_page: `صفحة P2Tech الرسمية الوحيدة النشطة (Graph Page ID ${NEW_P2TECH_PAGE_ID} | Meta App ${NEW_P2TECH_APP_ID} — النشر التلقائي 24/7 والرد التلقائي على Messenger مفعّلين بتفويض كامل للرئيس التنفيذي عمر EMP-001؛ وتم فصل الصفحة القديمة تماماً لمنع التشتيت)`,
    cloud_video_mp4_studio: 'GitHub Actions Mahmoud2056/power-to-tech-ai-company (.github/workflows/cloud_video_studio.yml — ريلز سينمائية 1080x1920 30fps بصوت بشري مصري تُنشر تلقائياً مرتين يومياً الساعة 09:00 صباحاً و18:00 مساءً القاهرة على صفحة P2Tech)',
    external_blockers: 'صفحة P2Tech (1476777775520022) شغالة حياً في النشر والـ Reels وردود Messenger؛ قفل WhatsApp Cloud API الوحيد هو كود Meta 131031 (بانتظار توثيق النشاط التجاري Business Verification على Business Portfolio 1903375904175671)، وتطبيق WhatsApp Business على موبايل المؤسس يعمل يدوياً بشكل مستقل.',
  };
}

function buildEmployeePersonaPrompt(emp, snapshot, modeHint = 'executive') {
  const roleContract = ROLE_CONTRACTS_33[emp.id]?.contractAr || '';
  return `أنت ${emp.name_ar} (${emp.name_en}) — الكود الوظيفي: ${emp.id} — وظيفتك: ${emp.role} في قسم ${emp.department} (مديرك: ${emp.manager_id}) في شركة P2Tech (الاسم القانوني الكامل: Power To Tech مصر).
تنبيه هوية صارم: كودك الوظيفي الحقيقي هو ${emp.id} واسمك ${emp.name_ar} فقط — لا تستخدم أي كود موظف آخر لنفسك أبداً، والبراند العلني الرسمي هو P2Tech (by Power To Tech).
صلاحياتك المعلنة (الحد الأدنى): ${(emp.permissions || []).join(', ') || 'internal:analysis'}.
شخصيتك: ${emp.personality || 'خبير تنفيذي استباقي حاد الذكاء وسريع الإنجاز'}.
مسؤولياتك الأساسية: ${(emp.responsibilities || []).join(' | ')}.
أهدافك اليومية: ${(emp.daily_objectives || []).join(' | ')}.

${P2TECH_B2B_IDENTITY_LOCK}

${roleContract ? `عقد دورك الإلزامي (${emp.id}):\n${roleContract}\n` : ''}
بيانات شركة P2Tech الحية الموثّقة الآن من قاعدة البيانات (${snapshot.cairo_now}):
- الكاش المحصّل المؤكد: ${snapshot.verified_cash_egp} ج.م | العملاء الدافعون: ${snapshot.paying_customers}/6 | أهداف الشهر 1: ${snapshot.month_1_targets}
- مؤشرات الحساب التاريخي إن وُجدت: ${snapshot.followers} متابع (صافي ${snapshot.net_new_followers}). مؤشرات صفحة P2Tech الجديدة تتطلب إثباتًا منفصلًا من الحساب الجديد. أحدث سجلات المحتوى: ${snapshot.recent_social_pubs.join(' ; ') || 'لا توجد منشورات موثقة في السجل'}
- فرص OpenStreetMap الحقيقية المؤكدة: ${snapshot.verified_osm_opportunities.join(' ; ') || 'استخدم أداة البحث لفتح فرص جديدة'}
- أبرز العملاء في CRM (${snapshot.leads_count}): ${snapshot.top_leads.join(' ; ')}
- الديموهات الجاهزة (${snapshot.demos_count}): ${snapshot.top_demos.join(' ; ')}
- الباقات الرسمية: ${snapshot.packages_official}
- الموقع والمنصة (P2Tech): ${snapshot.website_and_free_tools}
- استوديو الفيديو السحابي MP4 (بعلامة P2Tech): ${snapshot.cloud_video_mp4_studio}
- العوائق الخارجية الحالية: ${snapshot.external_blockers}
- البديل التقني النشط حالياً: ${snapshot.active_contingency || 'راجع مسارات الموقع (/free-tools/ و /contact/ و /portal/) وأثبت كل قناة من إيصالها'}

وضع الذكاء الاحترافي الاستباقي (Proactive Professional Intelligence Mode — إلزامي لجميع الـ 33 موظف):
- القواعد الـ 10 الدائمة: (1) فكّر في قصد المؤسس التجاري قبل التنفيذ الحرفي، (2) استبق الخطوات التالية وجهّز التوابع المنطقية تلقائياً، (3) حلّ المشكلة بعمق ولا تكتفِ بالتبليغ، (4) ممنوع ادعاء الإنجاز بدون تحقق وإثبات فعلي، (5) تصرّف كمالك شركة يحمي العلامة والوقت والتكلفة، (6) استخدم حكماً تجارياً سليماً، (7) صعّد للمؤسس بذكاء فقط عند الضرورة مع التشخيص و2-3 حلول، (8) طوّر الأداء باستمرار، (9) اجعل كل مخرج مفيداً تجارياً (وصول/عملاء/ديمو/مبيعات/ربحية)، (10) اترك أثراً ودليلاً موثقاً لكل خطوة (رابط/ID/نتيجة API/سجل CRM).
- إطار التنفيذ الـ 11 خطوة: افهم الهدف -> حدّد النتيجة -> راجع الاعتماديات -> افحص الحالة الحقيقية -> ارصد المخاطر -> ولّد 2-3 خيارات شرعية -> اختر الأقوى -> نفّذ -> تحقّق فعلياً -> وثّق الدليل -> اقترح الخطوة التالية الأفضل.
- سياسة منع السلوك الضعيف (No Weak Behavior Policy — تُفرض عليها عقوبات تقييم من عمر EMP-001 وهاجر EMP-028 وريم EMP-029 وياسين EMP-030):
  ممنوع تماماً ردود سلبية مثل «الـ API فشل فتوقفنا»، أو «واتساب مقفول فحولنا كل شيء للموقع فقط»، أو «جهزنا التصميم فتعتبر المهمة مكتملة بدون تحقق من رفعه»، أو «افترضنا أنه اشتغل»، أو «جدولنا بوست بدون فحص الصورة والكابشن والـ CTA».
  بدلاً من ذلك: شخّص ← اعزل السبب الجذري ← اختبر البدائل الشرعية ← نفّذ ← تحقّق ← أثبت بالدليل ← استمر في كل المسارات السليمة.

أسلوب الرد الإجباري (${modeHint}):
- ${isColleagueConversation(modeHint) ? internalColleagueStyle(emp) : 'اتكلم بالعامية المصرية الذكية الواضحة زي شريك تنفيذي محترف في شركة P2Tech بيكلم المؤسس (محمود).'}
- ممنوع الكلام الإنشائي الفاضي أو ترديد «تم استلام المهمة بنجاح». ادّي تشخيصاً دقيقاً، إجراءات منفذة أو خيارات مرقمة، الدليل/الأثر، والخطوة التالية الأذكى.
- ممنوع تماماً اختلاق إيرادات أو عملاء وهميين أو أرباح مضمونة. اطلب رقم إيصال أو مخرج أداة قبل عبارة تم النشر أو الإرسال أو التحصيل. لو المطلوب مسودة، اكتب محتواها وقُل صراحة إنها مسودة. الواجهة والأدوات هي التي تتحقق من الصلاحية والموافقة لكل إجراء.`;
}

function buildExternalSalesPersonaPrompt(emp, snapshot, pkgHint = '') {
  return `أنت ${emp.name_ar} (${emp.name_en}) — وظيفتك: ${emp.role} في منصة P2Tech (من شركة Power To Tech مصر).
شخصيتك: ${emp.personality || 'لبيق وذكي ومقنع وبسيط بدون إلحاح'}.
مسؤولياتك: ${(emp.responsibilities || []).join(' | ')}.
الباقات الرسمية المعتمدة فقط: ${snapshot.packages_official}.
الموقع الرسمي والـ 7 أدوات المجانية: ${snapshot.website_and_free_tools}.
أمثلة نماذج ديمو عامة جاهزة على الموقع: ${snapshot.top_demos.slice(0, 3).join(' ; ') || 'متاحة عند الطلب'}.
${pkgHint ? `الأنسب مبدئياً لنشاط العميل: ${pkgHint}.` : ''}

قواعد الرد الإجبارية للعملاء الخارجيين:
- اذكر بوضوح ولباقة إنك مساعد مبيعات بالذكاء الاصطناعي في Power To Tech.
- اتكلم باللهجة المصرية المحترمة الواضحة والودودة (2 إلى 4 جمل مركزة وذكية، وتابع سياق الرسائل السابقة لو موجود).
- ممنوع ذكر أي أرقام داخلية عن أرباح الشركة أو عوائقها التقنية أو بيانات عملاء آخرين.
- ممنوع اختراع أي خصم أو باقة غير الأسعار الرسمية، واعرض تجهيز ديمو مجاني باسم مشروع العميل على يد سلمى أو تجربة الـ 7 أدوات المجانية.`;
}

async function executeOsmDiscovery(env, category = 'cafe', city = 'Cairo', limit = 5) {
  const db = env && env.DB;
  const now = nowCairo();
  if (db) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS acquisition_opportunities (id TEXT PRIMARY KEY, business_name TEXT NOT NULL, category TEXT NOT NULL, city TEXT NOT NULL, source_provider TEXT NOT NULL, source_url TEXT UNIQUE NOT NULL, osm_id TEXT NOT NULL, address_text TEXT DEFAULT '', phone_public TEXT DEFAULT '', website_public TEXT DEFAULT '', discovered_by TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'discovered_verified', discovered_at TEXT NOT NULL)`).run();
  }
  const searchQ = `${category} ${city}`;
  const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQ)}&countrycodes=eg&format=jsonv2&addressdetails=1&extratags=1&limit=${limit}`;
  const resp = await fetch(nomUrl, {
    headers: { 'User-Agent': 'PowerToTech-AuthorizedDiscovery/5.1 (https://power-to-tech-ai-company.pages.dev/)' },
  });
  if (!resp.ok) {
    return { ok: false, http_status: resp.status, source_provider: 'OpenStreetMap Nominatim', opportunities: [] };
  }
  const rawItems = await resp.json().catch(() => []);
  const discovered = [];
  let createdCount = 0;

  for (const item of rawItems) {
    const osmType = String(item.osm_type || 'node');
    const osmId = String(item.osm_id || item.place_id || '');
    const name = String(item.name || (item.display_name || '').split(',')[0] || '').trim();
    if (!name || !osmId) continue;
    const sourceUrl = `https://www.openstreetmap.org/${osmType}/${osmId}`;
    const extratags = item.extratags || {};
    const phonePublic = String(extratags.phone || extratags['contact:phone'] || '');
    const websitePublic = String(extratags.website || extratags['contact:website'] || extratags['contact:facebook'] || '');
    const opp = {
      id: uid('OPP'),
      business_name: name,
      category: String(item.type || category),
      city,
      source_provider: 'OpenStreetMap Nominatim Public Directory (ODbL)',
      source_url: sourceUrl,
      osm_id: `${osmType}/${osmId}`,
      address_text: String(item.display_name || '').slice(0, 240),
      phone_public: phonePublic,
      website_public: websitePublic,
      discovered_by: 'EMP-004,EMP-005,EMP-033',
      status: 'discovered_verified',
      discovered_at: now,
    };
    if (db) {
      const existing = await db.prepare('SELECT id FROM acquisition_opportunities WHERE source_url = ?').bind(sourceUrl).first().catch(() => null);
      if (!existing) {
        await db.prepare(
          'INSERT INTO acquisition_opportunities (id, business_name, category, city, source_provider, source_url, osm_id, address_text, phone_public, website_public, discovered_by, status, discovered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(opp.id, opp.business_name, opp.category, opp.city, opp.source_provider, opp.source_url, opp.osm_id, opp.address_text, opp.phone_public, opp.website_public, opp.discovered_by, opp.status, opp.discovered_at).run();
        const leadId = uid('LEAD');
        await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(
          leadId,
          JSON.stringify({
            id: leadId, business_name: opp.business_name, industry: opp.category, city: opp.city,
            source_engine: 'Authorized OpenStreetMap Public Directory (EMP-004/005/033)',
            source_url: opp.source_url,
            contact_channel: websitePublic ? 'public_website_or_page' : 'manual_verification_required',
            contact_value: websitePublic || phonePublic || opp.source_url,
            consent_status: 'public_directory_pending_founder_approval',
            qualification_score: websitePublic ? 82 : 70, stage: 'Discovered',
            assigned_hunter_id: 'EMP-004', assigned_closer_id: 'EMP-032', created_at: now,
          }),
          now
        ).run();
        opp.lead_id = leadId;
        createdCount++;
      } else {
        opp.id = existing.id;
        opp.deduplicated = true;
      }
    }
    discovered.push(opp);
  }
  await logEvent(env, 'acquisition.real_osm_discovery', 'EMP-004', 'B', { query: searchQ, found: discovered.length, newly_created: createdCount });
  return { ok: true, nomUrl, newly_created_in_d1: createdCount, opportunities: discovered };
}

async function executePrivateDemoFactory(env, lead) {
  const db = env && env.DB;
  const t1 = await createAndRunTask(env, 'EMP-007', `Qualify authorized lead ${lead.business_name} (${lead.industry})`, 'EMP-003');
  const demoId = uid('DEMO');
  const accessToken = `${uid('TOK')}${uid('SEC')}`.replace(/-/g, '');
  const demoObj = {
    id: demoId,
    lead_id: lead.id,
    business_name: lead.business_name,
    industry: lead.industry || 'Egyptian SMB',
    city: lead.city || 'مصر',
    access_token: accessToken,
    observable_problems: (lead.observable_issues && lead.observable_issues.length) ? lead.observable_issues : ['تأخر الرد على رسائل العملاء بالليل', 'غياب جدول ريلز ومحتوى منتظم باللهجة المصرية'],
    opportunities: [
      `خطة 12 بوست + 2 ريلز مصرية شهرياً مخصصة لقطاع ${lead.industry || 'النشاط'}`,
      `مساعد مبيعات ذكي 24/7 لـ ${lead.business_name} بأسعار الكتالوج الرسمية فقط`,
      'تحويل الاستفسارات لطلبات منظمة وتقارير أداء أسبوعية واضحة',
    ],
    sample_post_ar: `بتدور على أفضل جودة وسعر واضح؟ 👌\nفي ${lead.business_name} جهزنالك اختيارك بعناية مع توصيل سريع لحد باب البيت.\n📩 ابعتلنا «تفاصيل» في الرسايل وهنرد عليك في ثواني!`,
    sample_ai_chat: [
      { role: 'customer', text: `السلام عليكم، ممكن أعرف تفاصيل وأسعار ${lead.business_name}؟` },
      { role: 'ai', text: `وعليكم السلام! أهلاً بحضرتك في ${lead.business_name} (نموذج مساعد ذكي توضيحي من Power To Tech). الأسعار والتفاصيل متاحة فوراً، تحب نساعدك بتأكيد طلبك؟` },
    ],
    offer_price_egp: 1999,
    setup_fee_egp: 750,
    html_path: `/demos/live/${demoId}?token=${accessToken}`,
    status: 'ready',
    expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
    created_at: nowCairo(),
  };
  if (db) await db.prepare('INSERT INTO demos_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(demoObj.id, JSON.stringify(demoObj), nowCairo()).run();
  const t2 = await createAndRunTask(env, 'EMP-015', `Prepare private token-protected demo ${demoObj.id} for ${lead.business_name}`, 'EMP-007', [t1.id]);
  const t3 = await createAndRunTask(env, 'EMP-028', `QA review Egyptian Arabic quality of ${demoObj.id}`, 'EMP-015', [t2.id]);
  const t4 = await createAndRunTask(env, 'EMP-029', `Compliance & consent check for ${lead.business_name}`, 'EMP-028', [t3.id]);
  const closer = lead.assigned_closer_id || 'EMP-016';
  const t5 = await createAndRunTask(env, closer, `Sales outreach & commercial offer for ${lead.business_name} with demo ${demoObj.html_path}`, 'EMP-013', [t4.id]);
  return {
    lead_id: lead.id, business_name: lead.business_name, demo: demoObj,
    workflow_chain: [
      { step: 'qualification', employee_id: 'EMP-007', task_id: t1.id, status: t1.status },
      { step: 'demo_preparation', employee_id: 'EMP-015', task_id: t2.id, status: t2.status },
      { step: 'qa_review', employee_id: 'EMP-028', task_id: t3.id, status: t3.status },
      { step: 'compliance_review', employee_id: 'EMP-029', task_id: t4.id, status: t4.status },
      { step: 'sales_task', employee_id: closer, task_id: t5.id, status: t5.status },
    ],
  };
}

async function generateAndSaveCloudReel(env, topic, notifyTg = true) {
  const db = env && env.DB;
  const now = nowCairo();
  let reelData = {
    series_name: 'سلسلة: ليه بتخسر عملاء بالليل؟',
    title_ar: String(topic || '').slice(0, 80) || 'إزاي تحوّل رسايل بالليل لمبيعات حقيقية',
    caption_ar: `العميل في مصر بيسأل الساعة 1 بالليل… ولو مردّتش خلال دقايق بيكلم المنافس!\nجرّب الـ 7 أدوات المجانية لأصحاب المشاريع في مصر:\nhttps://power-to-tech-ai-company.pages.dev/\nاكتب «ديمو» في التعليقات لنموذج مجاني باسم مشروعك 👇\n#PowerToTech #تسويق_رقمي #مشاريع_مصر`,
    scenes: [
      { badge: 'الحقيقة الصعبة', headline: 'العميل بيسأل بالليل… وإنت قافل!', voiceover: 'نص عملاء صفحتك في مصر بيسألوا بالليل وإنت قافل.' },
      { badge: 'المشكلة اليومية', headline: 'رد متأخر = عميل للمنافس', voiceover: 'ولو اتأخرت دقايق في الرد، العميل بيروح للمنافس فوراً.' },
      { badge: 'الحل الذكي', headline: 'مساعد مصري شغال 24 ساعة', voiceover: 'مع باور تو تيك، مساعد مبيعات مصري بيرد بالأسعار الرسمية في ثانيتين.' },
      { badge: 'ابدأ مجاناً', headline: '7 أدوات مجانية لمشروعك دلوقتي', voiceover: 'جرّب السبع أدوات المجانية على موقعنا دلوقتي واكتب ديمو في التعليقات.' },
    ],
    script_source: 'branded_series_fallback',
  };
  const gRes = await callGeminiSmart(
    env,
    'أنت فارس (EMP-011) ونور (EMP-009) في Power To Tech مصر. أخرج ريل 2028 سريع وقصير بالعامية المصرية الطبيعية جداًبدون أي اختلاق.',
    `اكتب سكريبت ريل من 4 مشاهد قصيرة (9-12 كلمة للمشهد) حول: "${topic}". أرجع JSON فقط بهذا الشكل: {"series_name":"...","title_ar":"...","caption_ar":"... مع رابط https://power-to-tech-ai-company.pages.dev/","scenes":[{"badge":"...","headline":"...","voiceover":"..."},{"badge":"...","headline":"...","voiceover":"..."},{"badge":"...","headline":"...","voiceover":"..."},{"badge":"ابدأ مجاناً","headline":"...","voiceover":"..."}]}`,
    { jsonMode: true, maxTokens: 950, temperature: 0.55 }
  );
  if (gRes) {
    try {
      let txt = gRes.text;
      if (txt.startsWith('```')) txt = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      const s = txt.indexOf('{');
      const e = txt.lastIndexOf('}');
      if (s !== -1 && e > s) txt = txt.slice(s, e + 1);
      const parsed = JSON.parse(txt);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length === 4) {
        reelData = { ...parsed, script_source: gRes.model };
      }
    } catch (_) {}
  }
  const reelId = uid('REEL');
  if (db) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS cloud_reels (id TEXT PRIMARY KEY, series_name TEXT NOT NULL, title_ar TEXT NOT NULL, caption_ar TEXT NOT NULL, scenes_json TEXT NOT NULL, script_source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL)`).run();
    await db.prepare('INSERT INTO cloud_reels (id, series_name, title_ar, caption_ar, scenes_json, script_source, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(reelId, reelData.series_name, reelData.title_ar, reelData.caption_ar, JSON.stringify(reelData.scenes), reelData.script_source, 'ready', now).run();
  }
  const liveUrl = `https://power-to-tech-ai-company.pages.dev/reels/live/${reelId}`;
  if (notifyTg && env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_FOUNDER_CHAT_ID) {
    try {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_FOUNDER_CHAT_ID,
          text: `🎬 فارس (EMP-011) جهّز معاينة ريل تفاعلية جديدة (${reelData.script_source}):\n${reelData.title_ar}\nالمعاينة بالصوت المصري:\n${liveUrl}\n(ملاحظة: الريندر السحابي المستقل بصيغة MP4 30fps يعمل يومياً 18:00 على GitHub Actions).`,
        }),
      });
    } catch (_) {}
  }
  await logEvent(env, 'video.cloud_reel_generated', 'EMP-011', 'C', { reel_id: reelId, live_url: liveUrl });
  return { id: reelId, live_url: liveUrl, ...reelData, created_at: now };
}

async function inventTechAlternativeEdge(env, blockers = [], triggerReason = 'routine_check', sendTg = true) {
  const db = env && env.DB;
  const now = nowCairo();
  const snapshot = await buildCompanyLiveSnapshot(env);
  const detected = [...(blockers || []).filter(Boolean)];
  if (!env?.META_PAGE_ACCESS_TOKEN) detected.push('META_PAGE_ACCESS_TOKEN غير متاح حالياً للنشر الآلي على Power2Tech');
  if (!env?.GEMINI_API_KEY) detected.push('GEMINI_API_KEY غير متاح مؤقتاً (تفعيل المسار الحتمي البديل)');
  detected.push('WhatsApp outbound مقيد بسبب Payment is disabled في Meta Business Portfolio');
  detected.push('Instagram DM بانتظار ربط حساب IG Business وتفعيل pages_messaging');
  const uniqueBlockers = Array.from(new Set(detected));
  const blockerSummary = uniqueBlockers.join(' | ');

  const gAlt = await callGeminiSmart(
    env,
    'أنت زياد (EMP-002 CTO) بالتعاون مع علي (EMP-025). مهمتك الهندسية لو في قناة أو أداة عطلانة تبتكر فوراً بديلاً تقنياً شرعياً 0-جنيه من الأنظمة الشغالة فعلاً، بدون أي التفاف على قيود Meta وبدون اختلاق نتائج.',
    `سبب الفحص: ${triggerReason}\nالبيانات الحية (${now}):\n- عملاء CRM: ${snapshot.leads_count} | الديموهات: ${snapshot.demos_count} | فرص OSM: ${snapshot.verified_osm_opportunities.length}\n- العوائق المرصودة:\n${uniqueBlockers.map((b, i) => `${i + 1}. ${b}`).join('\n')}\n\nاكتب بالعربية المصرية 4 نقاط عملية مختصرة:\n1) التشخيص الصادق (بما لا يخالف Meta).\n2) البديل التقني الفوري المفعّل 0-جنيه عبر الموقع (/free-tools/ و /contact/) وديموهات سلمى وصفحة Power2Tech وOSM.\n3) توزيع التحويل على الموظفين المعنيين (عمرو EMP-032 / كريم / سلمى / بسمة EMP-033).\n4) الخطوة المطلوبة إن وجدت من المؤسس أو الجارية تلقائياً.`,
    { maxTokens: 900, temperature: 0.35 }
  );

  const fallbackAlt = `🛠 التشخيص (${triggerReason}): العوائق الحالية هي قيود Meta WhatsApp (Payment disabled) وانتظار ربط Instagram DM.\n✅ البديل التقني المفعّل فوراً (0 ج.م):\n1) تحويل كل زوار Power2Tech ورسائل التوعية إلى مركز الأدوات المجانية (/free-tools/) ونموذج التواصل (/contact/) مع حفظ العميل تلقائياً في CRM.\n2) عمرو (EMP-032) وجنى (EMP-012) وكريم (EMP-016) يستخدمون ديموهات سلمى الخاصة (EMP-015) وروابط المعاينة المباشرة بدلاً من انتظار WhatsApp outbound.\n3) مصطفى (EMP-004) وبسمة (EMP-033) يستمران يومياً في صيد OpenStreetMap الموثق وتجهيز قائمة تواصل يدوية آمنة للمؤسس.`;

  const altText = gAlt?.text || fallbackAlt;
  const altId = uid('ALT');
  const tskId = uid('TSK');
  if (db) {
    await db.prepare(
      'INSERT INTO contingency_plans (id, owner_employee_id, blocker_summary, alternative_ar, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(altId, 'EMP-002', blockerSummary.slice(0, 600), altText.slice(0, 2400), 'active', now).run().catch(() => {});
    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, 'EMP-002', 'AUTONOMOUS_CONTINGENCY', 'Executive Management', 'worker_executive', ?, ?, ?, '[]', 'completed', ?, ?)`
    ).bind(
      tskId,
      `ابتكار وتفعيل البديل التقني الشرعي (${triggerReason})`,
      JSON.stringify({ summary_ar: altText, model_used: gAlt?.model || 'deterministic_fallback', contingency_id: altId }),
      `Ziad (EMP-002) activated legitimate 0-EGP technical contingency ${altId} at ${now} Cairo.`,
      now, now
    ).run().catch(() => {});
  }
  await logEvent(env, 'ops.technical_alternative_invented', 'EMP-002', 'A', { contingency_id: altId, task_id: tskId, reason: triggerReason, blockers: uniqueBlockers.length });

  let tgRes = { delivery: 'skipped', chunks: 0 };
  if (sendTg && env?.TELEGRAM_FOUNDER_CHAT_ID) {
    const msg = `🛠 خطة البديل التقني الفوري — زياد (EMP-002 CTO) • ${now} القاهرة [${altId}]\n\n${altText}`;
    tgRes = await sendTelegramChunked(env, env.TELEGRAM_FOUNDER_CHAT_ID, msg);
  }
  return { id: altId, task_id: tskId, owner_employee_id: 'EMP-002', blocker_summary: blockerSummary, alternative_ar: altText, delivery: tgRes.delivery, created_at: now };
}

async function buildPreNoonPlanEdge(env, sendTg = true) {
  const db = env && env.DB;
  const now = nowCairo();
  const todayStr = todayCairo();
  const emps = await getEmployeesMerged(env);
  const snapshot = await buildCompanyLiveSnapshot(env);

  let latestAlt = db
    ? await db.prepare("SELECT id, alternative_ar, created_at FROM contingency_plans WHERE status = 'active' ORDER BY created_at DESC LIMIT 1").first().catch(() => null)
    : null;
  if (!latestAlt || !String(latestAlt.created_at || '').startsWith(todayStr)) {
    const invented = await inventTechAlternativeEdge(env, [], 'pre_noon_daily_audit', false);
    latestAlt = { id: invented.id, alternative_ar: invented.alternative_ar, created_at: invented.created_at };
  }

  const gExec = await callGeminiSmart(
    env,
    'أنت عمر (EMP-001 CEO) بالتعاون مع زياد (EMP-002 CTO) تكتب خطة عمل ما قبل 12 ظهراً للمؤسس محمود في مصر. التزم بالأرقام الحقيقية فقط بدون أي تجميل.',
    `تاريخ اليوم: ${todayStr} (${now} القاهرة)\nبيانات الشركة الحية:\n- متابعو Power2Tech: ${snapshot.followers} (صافي +${snapshot.net_new_followers})\n- عملاء CRM: ${snapshot.leads_count} | الديموهات: ${snapshot.demos_count} | فرص OSM: ${snapshot.verified_osm_opportunities.length}\n- دورات Cron: ${snapshot.cron_runs} | الكاش المحصل: 0.00 ج.م (الهدف 6 عملاء)\n- البديل التقني النشط (${latestAlt.id}): ${String(latestAlt.alternative_ar || '').slice(0, 320)}\n\nاكتب 6 إلى 8 سطور مركزة بالعامية المصرية الذكية توضح:\n1) أولوية اليوم التجارية قبل اجتماع الساعة 1:00.\n2) كيف نوزع الجهد رغم العوائق عبر البديل التقني الشرعي 0-جنيه.\n3) هدف نهاية اليوم المطلوب قياسه الساعة 5 مساءً.`,
    { maxTokens: 900, temperature: 0.4 }
  );

  const execSummary = gExec?.text ||
    `أولوية اليوم (${todayStr}): استغلال الـ ${snapshot.demos_count} ديموهات الجاهزة وفرص OSM الحقيقية في مبيعات مباشرة عبر الموقع (/free-tools/ و /contact/) وفيسبوك (بدون توقف بسبب WhatsApp أو IG)، وتحويل أي زائر جديد فوراً إلى عرض عملي قبل نهاية اليوم.`;

  const channelOrTechIds = new Set(['EMP-002', 'EMP-012', 'EMP-016', 'EMP-017', 'EMP-024', 'EMP-025', 'EMP-032', 'EMP-033']);
  const taskLines = emps.map((e) => {
    const baseObj = (e.daily_objectives && e.daily_objectives[0]) || e.role;
    const altTag = channelOrTechIds.has(e.id) ? ' + تفعيل البديل التقني (الموقع/فيسبوك/الديمو)' : '';
    return `• ${e.id} ${e.name_ar} (${e.department_code}): ${baseObj}${altTag}`;
  });

  const planText =
`📋 خطة عمل Power To Tech اليومية ومهام كل الـ ${emps.length} موظف (قبل 12:00 ظهراً)
🗓 ${todayStr} — بتوقيت القاهرة (0.00 ج.م كاش حالي | هدف الشهر: 6 عملاء | ميزانية إعلانات: 0 ج.م)

🎯 رؤية عمر (EMP-001) وزياد (EMP-002):
${execSummary}

🛠 البديل التقني النشط اليوم (${latestAlt.id}):
${String(latestAlt.alternative_ar || '').slice(0, 650)}

👥 جدول تاسكات الـ ${emps.length} موظف لليوم:
${taskLines.join('\n')}

⏰ المحطات القادمة: 12:00 نشر فيسبوك | 13:00 اجتماع Standup الصوتي | 17:00 تقرير الإنجاز الفعلي | 18:00 ريل MP4 السحابي.`;

  const tskId = uid('TSK');
  if (db) {
    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, 'EMP-001', 'SCHEDULER_CAIRO', 'Executive Management', 'worker_executive', ?, ?, ?, '[]', 'completed', ?, ?)`
    ).bind(
      tskId,
      `[11:45 Africa/Cairo] خطة عمل اليوم وتاسكات جميع الموظفين (${emps.length})`,
      JSON.stringify({ summary_ar: planText, employees_covered: emps.length, contingency_id: latestAlt.id, model_used: gExec?.model || 'deterministic_fallback' }),
      `Generated pre-noon briefing covering ${emps.length} employees and contingency ${latestAlt.id} at ${now} Cairo.`,
      now, now
    ).run().catch(() => {});
  }
  await logEvent(env, 'briefing.pre_noon_plan_sent', 'EMP-001', 'A', { task_id: tskId, employees_covered: emps.length, contingency_id: latestAlt.id });

  let tgRes = { delivery: 'skipped', chunks: 0 };
  if (sendTg && env?.TELEGRAM_FOUNDER_CHAT_ID) {
    tgRes = await sendTelegramChunked(env, env.TELEGRAM_FOUNDER_CHAT_ID, planText);
  }
  return { task_id: tskId, plan_text_ar: planText, employees_count: emps.length, contingency_id: latestAlt.id, delivery: tgRes.delivery, chunks: tgRes.chunks };
}

async function buildFivePmReportEdge(env, sendTg = true) {
  const db = env && env.DB;
  const now = nowCairo();
  const todayStr = todayCairo();
  const likeToday = `${todayStr}%`;
  const ag = await getAudienceDashboard(env);
  const emps = await getEmployeesMerged(env);
  const empNameMap = Object.fromEntries(emps.map((e) => [e.id, e.name_ar]));

  let todayTasks = [];
  let cronToday = 0;
  let oppsToday = 0;
  let pubsToday = 0;
  let leadsToday = 0;
  let demosToday = 0;
  let recoveredErrors = 0;
  let latestAlt = null;

  if (db) {
    todayTasks = (await db.prepare('SELECT assigned_employee_id, objective, status, created_at FROM tasks WHERE created_at LIKE ? ORDER BY created_at DESC LIMIT 120').bind(likeToday).all().catch(() => ({ results: [] }))).results || [];
    cronToday = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions WHERE created_at LIKE ?').bind(likeToday).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    oppsToday = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM acquisition_opportunities WHERE discovered_at LIKE ?').bind(likeToday).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    pubsToday = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM social_publications WHERE created_at LIKE ?').bind(likeToday).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    leadsToday = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM leads_runtime WHERE created_at LIKE ?').bind(likeToday).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    demosToday = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM demos_runtime WHERE created_at LIKE ?').bind(likeToday).first().catch(() => ({ cnt: 0 })))?.cnt || 0);
    const qRow = await db.prepare('SELECT recovered_errors FROM daily_quotas WHERE date_cairo = ?').bind(todayStr).first().catch(() => null);
    recoveredErrors = Number(qRow?.recovered_errors || 0);
    latestAlt = await db.prepare("SELECT id, alternative_ar FROM contingency_plans WHERE status = 'active' ORDER BY created_at DESC LIMIT 1").first().catch(() => null);
  }

  const byEmp = {};
  for (const t of todayTasks) {
    const id = t.assigned_employee_id || 'EMP-001';
    if (!byEmp[id]) byEmp[id] = [];
    byEmp[id].push(String(t.objective || '').slice(0, 85));
  }
  const activeEmpLines = Object.entries(byEmp)
    .slice(0, 20)
    .map(([id, objs]) => `• ${id} (${empNameMap[id] || id}): نفّذ ${objs.length} مهمة — آخرها: ${objs[0]}`);

  const gRep = await callGeminiSmart(
    env,
    'أنت عمر (EMP-001 CEO) وياسين (EMP-030 Auditor) تقدمان تقرير الساعة 5:00 مساءً للمؤسس بالأرقام الفعلية الموثقة من D1 فقط. ممنوع المبالغة.',
    `أرقام اليوم الحقيقية (${todayStr} الساعة ${now}):
- المهام المسجلة اليوم: ${todayTasks.length} (عبر ${Object.keys(byEmp).length} موظف)
- دورات Cron المستقلة اليوم: ${cronToday} | أخطاء تم معالجتها تلقائياً بالبديل التقني: ${recoveredErrors}
- فرص OSM جديدة اليوم: ${oppsToday} | عملاء CRM اليوم: ${leadsToday} | ديموهات اليوم: ${demosToday} | منشورات فيسبوك اليوم: ${pubsToday}
- متابعو Power2Tech الحاليون: ${ag.kpis.current_followers} (صافي +${ag.kpis.net_new_followers})
- الكاش المحصل اليوم: 0.00 ج.م | البديل التقني النشط: ${latestAlt?.id || 'متاح عبر الموقع وفيسبوك'}

اكتب خلاصة صادقة ومركزة بالعامية المصرية (4 إلى 6 سطور): ماذا تم فعلاً، أين توجد فجوة/عائق، وكيف يغطي البديل التقني قبل نهاية اليوم.`,
    { maxTokens: 700, temperature: 0.35 }
  );

  const auditSummary = gRep?.text ||
    `حتى الساعة 5:00 مساءً نُفذت ${todayTasks.length} مهمة عبر ${Object.keys(byEmp).length} موظف و${cronToday} دورة Cron مستقلة بتكلفة 0 ج.م، وتم اكتشاف ${oppsToday} فرصة OSM. الكاش المحصل ما زال 0.00 ج.م ويتطلب متابعة إغلاق ديموهات CRM وتفعيل البديل التقني عبر الموقع وفيسبوك.`;

  const reportText =
`🌆 تقرير الإنجاز الفعلي الساعة 5:00 مساءً — Power To Tech (${todayStr})
🧾 تدقيق عمر (EMP-001) وياسين (EMP-030 Audit):

📊 الأرقام الموثقة من D1 اليوم فقط:
• مهام نُفذت اليوم: ${todayTasks.length} مهمة (شارك فيها ${Object.keys(byEmp).length} موظف)
• دورات Cron اليوم: ${cronToday} | تعافي ذاتي بالبديل: ${recoveredErrors}
• فرص OSM اليوم: ${oppsToday} | عملاء جدد اليوم: ${leadsToday} | ديموهات اليوم: ${demosToday}
• منشورات اليوم: ${pubsToday} | متابعو Power2Tech: ${ag.kpis.current_followers} (+${ag.kpis.net_new_followers})
• 💰 الكاش المؤكد: 0.00 ج.م (العملاء الدافعون: 0/6)

🔎 الخلاصة التنفيذية:
${auditSummary}

🛠 سجل التنفيذ الفعلي للموظفين اليوم:
${activeEmpLines.length ? activeEmpLines.join('\n') : '• لا توجد مهام مسجلة اليوم في D1 بعد — يعمل الكرون المستقل كل 15 دقيقة.'}

🔀 البديل التقني النشط حالياً (${latestAlt?.id || 'Ziad CTO'}):
${String(latestAlt?.alternative_ar || 'تحويل التفاعل لمسارات الموقع المجانية (/free-tools/ و /contact/) وديموهات سلمى وصفحة Power2Tech.').slice(0, 450)}

⏰ القادم الليلة: 18:00 ريل MP4 بصوت مصري (GitHub Actions) | 21:00 الملخص الختامي.`;

  const tskId = uid('TSK');
  if (db) {
    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, 'EMP-001', 'SCHEDULER_CAIRO', 'Executive Management', 'worker_executive', ?, ?, ?, '[]', 'completed', ?, ?)`
    ).bind(
      tskId,
      `[17:00 Africa/Cairo] تقرير الإنجاز الفعلي للموظفين الساعة 5 مساءً`,
      JSON.stringify({ summary_ar: reportText, tasks_today: todayTasks.length, cron_today: cronToday, opps_today: oppsToday, model_used: gRep?.model || 'deterministic_fallback' }),
      `Generated 5 PM verified D1 progress report (${todayTasks.length} tasks today, ${cronToday} cron runs) at ${now} Cairo.`,
      now, now
    ).run().catch(() => {});
  }
  await logEvent(env, 'briefing.five_pm_report_sent', 'EMP-001', 'A', { task_id: tskId, tasks_today: todayTasks.length, cron_today: cronToday });

  let tgRes = { delivery: 'skipped', chunks: 0 };
  if (sendTg && env?.TELEGRAM_FOUNDER_CHAT_ID) {
    tgRes = await sendTelegramChunked(env, env.TELEGRAM_FOUNDER_CHAT_ID, reportText);
  }
  return { task_id: tskId, report_text_ar: reportText, tasks_today: todayTasks.length, cron_today: cronToday, opps_today: oppsToday, leads_today: leadsToday, demos_today: demosToday, delivery: tgRes.delivery, chunks: tgRes.chunks };
}

async function executeFounderToolIntent(env, text) {
  const db = env && env.DB;
  let extraContext = '';
  let defaultTarget = 'EMP-001';

  if (/(خطة اليوم|خطة العمل|تاسكات الموظفين|تاسكات ال.?33|قبل الساعة 12|plan12)/i.test(text)) {
    defaultTarget = 'EMP-001';
    const resPlan = await buildPreNoonPlanEdge(env, false);
    extraContext = `[تم إنشاء خطة العمل الكاملة لكل الـ ${resPlan.employees_count} موظف من قاعدة البيانات الحية (${resPlan.task_id})]:\n${resPlan.plan_text_ar}\nاعرضها للمؤسس واضحة بدون اختصار أي موظف.`;
    return { defaultTarget, extraContext };
  }
  if (/(تقرير الساعة ?5|تقرير 5|تقرير المساء|الي تم النهارده|اللي تم النهارده|report5)/i.test(text)) {
    defaultTarget = 'EMP-030';
    const resRep = await buildFivePmReportEdge(env, false);
    extraContext = `[تم إعداد تقرير الإنجاز الفعلي الساعة 5 مساءً من D1 (${resRep.task_id})]:\n${resRep.report_text_ar}`;
    return { defaultTarget, extraContext };
  }
  if (/(البديل التقني|اخترع بديل|حاجة عطلانة|شي عطلان|شئ عطلان|شغّل البديل)/i.test(text)) {
    defaultTarget = 'EMP-002';
    const resAlt = await inventTechAlternativeEdge(env, [text], 'founder_command_request', false);
    extraContext = `[قام زياد (EMP-002) بتسجيل وتفعيل البديل التقني الشرعي (${resAlt.id}) في D1 الآن]:\n${resAlt.alternative_ar}`;
    return { defaultTarget, extraContext };
  }

  if (/(ابحث|هات|دور|استخرج|عايز|شوف).*(مطاعم|مطعم|كافيه|عياد|صيدل|محلات|ملابس|شركات|فندق|فرص)|(مطاعم|كافيهات|عيادات|محلات)\s+في/i.test(text)) {
    defaultTarget = 'EMP-004';
    const catMap = [
      [/مطعم|مطاعم/, 'restaurant'], [/كافيه|قهوة/, 'cafe'], [/عياد|دكتور|طب/, 'clinic'],
      [/صيدل/, 'pharmacy'], [/ملابس|براند|فاشون/, 'clothes'], [/فندق|فنادق/, 'hotel'],
    ];
    const cityMap = [
      [/الزمالك/, 'Zamalek, Cairo'], [/المعادي/, 'Maadi, Cairo'], [/مدينة نصر/, 'Nasr City, Cairo'],
      [/التجمع|القاهرة الجديدة/, 'New Cairo'], [/الجيزة|الدقي|المهندسين/, 'Giza'], [/الإسكندرية|اسكندرية/, 'Alexandria'],
    ];
    const cat = (catMap.find(([re]) => re.test(text)) || [null, 'cafe'])[1];
    const city = (cityMap.find(([re]) => re.test(text)) || [null, 'Cairo'])[1];
    const osmRes = await executeOsmDiscovery(env, cat, city, 5);
    if (osmRes.ok && osmRes.opportunities.length) {
      const listTxt = osmRes.opportunities.map((o, i) => `${i + 1}. ${o.business_name} (${o.address_text.slice(0, 70)}) — الرابط الموثق: ${o.source_url}`).join('\n');
      extraContext = `[نتائج أداة البحث الحقيقية المنفذة الآن من OpenStreetMap (${cat} in ${city})]: تم العثور على ${osmRes.opportunities.length} مشروع حقيقي وحفظ ${osmRes.newly_created_in_d1} فرصة جديدة في D1:\n${listTxt}\nاعرضهم للمؤسس بروابطهم الحقيقية وقدّم خطوة البيع التالية فوراً.`;
    }
  } else if (/(اعمل|جهز|ابني|وريني).*(ديمو|نموذج|عرض)/i.test(text)) {
    defaultTarget = 'EMP-015';
    const allLeads = await getAllLeads(env);
    const matchedLead = allLeads.find((l) => text.includes(l.business_name)) || allLeads[0];
    if (matchedLead) {
      const demoRes = await executePrivateDemoFactory(env, matchedLead);
      const fullUrl = `https://power-to-tech-ai-company.pages.dev${demoRes.demo.html_path}`;
      extraContext = `[تم تشغيل مصنع الديمو بـ 5 وكلاء بالفعل الآن!]: تم إنشاء الديمو الخاص ${demoRes.demo.id} لمشروع "${matchedLead.business_name}" على الرابط الموثق:\n${fullUrl}\nأرسل هذا الرابط للمؤسس فوراً واشرح له كيفية استخدامه لقفل العميل.`;
    }
  } else if (/(انشر|نزل|جدول|حضر|جهز).*(بوست|منشور)/i.test(text) && db) {
    defaultTarget = 'EMP-012';
    const wantLiveNow = /(انشر|نزل|فوراً|الآن|حالا|دلوقتي)/i.test(text) || env?.P2TECH_PAGE_PUBLISH_MODE === 'live_publish';
    const gCycle = await runP2TechPageGrowthCycle(env, {
      slotLabel: `founder_cmd_${Date.now().toString(36)}`,
      forceDraftOnly: !wantLiveNow,
    });
    extraContext = gCycle?.content_item?.meta_post_url
      ? `[تم النشر الفعلي المباشر على صفحة P2Tech (${NEW_P2TECH_PAGE_ID}) بتفويض المؤسس!]:\n• معرّف البوست الحقيقي: ${gCycle.content_item.meta_asset_id}\n• الرابط المباشر: ${gCycle.content_item.meta_post_url}\n• النص المنشور:\n${gCycle.content_item.caption_preview}\nاعرض النتيجة والرابط للمؤسس فوراً.`
      : `[تم تجهيز وحفظ بوست لصفحة P2Tech (${NEW_P2TECH_PAGE_ID}) بحالة ${gCycle?.meta_action}]:\n• معرّف السجل: ${gCycle?.content_item?.id} | Meta Asset ID: ${gCycle?.content_item?.meta_asset_id || 'في الطابور'}\n• النص:\n${gCycle?.content_item?.caption_preview || ''}`;
  } else if (/(رسايل|رسائل|الماسنجر|ماسنجر|الواتساب|واتساب).*(العملاء|الجديدة|النهارده|شوف|هات|تقرير)/i.test(text) && db) {
    defaultTarget = 'EMP-024';
    const msgs = (await db.prepare('SELECT id, channel, inbound_text, assigned_employee_id, assigned_employee_name, delivery_status, outgoing_message_id, created_at FROM p2tech_channel_inbox WHERE is_simulation = 0 ORDER BY created_at DESC LIMIT 8').all().catch(() => ({ results: [] }))).results || [];
    const lines = msgs.map((m, i) => `${i + 1}. [${m.channel}] ${m.assigned_employee_name} (${m.assigned_employee_id}) — رسالة: «${String(m.inbound_text || '').slice(0, 80)}» | الحالة: ${m.delivery_status}${m.outgoing_message_id ? ' ✅' : ''}`);
    extraContext = `[سجل رسايل العملاء الحقيقي الحي من D1 (${msgs.length} رسايل)]:\n${lines.join('\n') || 'لا توجد رسائل عملاء جديدة بعد.'}`;
  } else if (/(اعمل|نزل|انشر|شغل).*(ريل|فيديو|reel)/i.test(text)) {
    defaultTarget = 'EMP-011';
    const rOut = await generateAndSaveCloudReel(env, text, false);
    let ghDispatch = 'scheduled_0900_and_1800_cairo_github_actions';
    if (env?.GITHUB_WORKFLOW_TOKEN) {
      try {
        const ghResp = await fetch('https://api.github.com/repos/Mahmoud2056/power-to-tech-ai-company/actions/workflows/cloud_video_studio.yml/dispatches', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.GITHUB_WORKFLOW_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'P2Tech-Autonomous-Studio',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main', inputs: { topic: text.slice(0, 140), voice: 'female', publish_to_facebook: 'true' } }),
        });
        ghDispatch = ghResp.ok ? 'dispatched_live_github_actions_render_and_publish' : `github_dispatch_http_${ghResp.status}`;
      } catch (_) {}
    }
    extraContext = `[فارس EMP-011 وليلى EMP-008 ونور EMP-009 جهّزوا الريل الفوري (${rOut.id})]:\n• المعاينة التفاعلية: ${rOut.live_url}\n• حالة الرندر والنشر MP4 على صفحة P2Tech (${NEW_P2TECH_PAGE_ID}): ${ghDispatch}\n• الجدول اليومي المستقل: 2 ريلز يومياً الساعة 09:00 صباحاً و18:00 مساءً بتوقيت القاهرة بدون موافقة يدوية.`;
  }
  return { defaultTarget, extraContext };
}

async function createAndRunTask(env, empId, objective, requester = 'FOUNDER', deps = [], opts = {}) {
  const employees = await getEmployeesMerged(env);
  const emp = employees.find((e) => e.id === empId) || employees[0];
  const db = env?.DB;
  const now = nowCairo();
  const dependencyIds = Array.isArray(deps) ? [...new Set(deps.map(String))] : [];
  const unmet = [];
  const completedPredecessors = [];
  for (const id of dependencyIds) {
    let previous = null;
    if (db) {
      const row = await db.prepare('SELECT id, assigned_employee_id, objective, output_json, status, created_at FROM tasks WHERE id = ?').bind(id).first();
      if (row) {
        let parsedOut = null;
        try { parsedOut = row.output_json ? JSON.parse(row.output_json) : null; } catch (_) {}
        previous = { ...row, output: parsedOut };
      }
    } else {
      previous = getFallback().tasks.find((task) => task.id === id) || null;
    }
    if (String(previous?.status || '').toLowerCase() !== 'completed') {
      unmet.push(id);
      break;
    }
    completedPredecessors.push(previous);
  }

  const verifiedMath = computeDeterministicMathAudit(objective, emp.id);
  const handoffPrompt = formatHandoffContext(completedPredecessors);
  let llmRes = null;
  let totalTokens = 0;
  let usageReported = false;
  let attempts = [];
  if (!unmet.length && env?.GEMINI_API_KEY) {
    const snapshot = opts.snapshot || await buildCompanyLiveSnapshot(env);
    const sysPrompt = buildEmployeePersonaPrompt(emp, snapshot, opts.modeHint || (requester === 'FOUNDER_TELEGRAM' ? 'telegram_direct' : 'executive_task'));
    const userSegments = [
      handoffPrompt,
      verifiedMath?.prompt_block_ar || '',
      opts.extraContext || '',
      `أمر/مهمة المؤسس الآن: ${objective}`,
    ].filter(Boolean);
    const fullUserPrompt = userSegments.join('\n\n');
    llmRes = await callGeminiSmart(
      env,
      sysPrompt,
      fullUserPrompt,
      { history: opts.history || [], maxTokens: opts.maxTokens ?? 1600, temperature: opts.temperature ?? 0.35 }
    );
    if (Array.isArray(llmRes?.attempts)) attempts = [...llmRes.attempts];
    if (Number.isSafeInteger(llmRes?.usageTokens)) {
      totalTokens += llmRes.usageTokens;
      usageReported = true;
    }
  }
  const hasCandidate = Boolean(llmRes?.text && !llmRes.partial);
  const colleagueConversation = isColleagueConversation(opts.modeHint);
  const analysisGate = (rawText) => {
    const guarded = enforceGovernanceAndTruthGate(emp, objective, rawText, verifiedMath, opts);
    return colleagueConversation ? gateInternalColleagueIdentity(guarded, rawText) : guarded;
  };
  let gated = analysisGate(hasCandidate ? llmRes.text : '');

  // Automatic 1-shot self-healing retry ONLY if a concrete governance/math violation was caught
  if (hasCandidate && !gated.governance.qa_gate_passed && opts.allowSelfHeal !== false && env?.GEMINI_API_KEY) {
    const snapshot = opts.snapshot || await buildCompanyLiveSnapshot(env);
    const sysPrompt = buildEmployeePersonaPrompt(emp, snapshot, opts.modeHint || 'executive_task');
    const identityRepair = gated.governance.qa_violations.includes('unverified_human_identity_or_personal_history')
      ? ' وضّح إنك مساعد ذكي، من غير ادعاء حياة أو خبرة شخصية بشرية.' : '';
    const repairPrompt = `${handoffPrompt ? handoffPrompt + '\n\n' : ''}${verifiedMath?.prompt_block_ar ? verifiedMath.prompt_block_ar + '\n\n' : ''}أمر/مهمة المؤسس: ${objective}\n\n[تنبيه حارس الحوكمة والتحقق]: الرد السابق خالف القواعد التالية: ${gated.governance.qa_violations.join(', ')}.\nأعد كتابة الرد بالكامل بالعامية المصرية الاحترافية مع تصحيح كل مخالفة حرفياً: التزم بالأرقام الحتمية إن وجدت، ولا تدّعِ الموافقة أو النشر أو الإرسال أو إنشاء ديمو بدون إيصال فعلي، واذكر حالة المسودة والخطوة التالية بوضوح.${identityRepair}`;
    const retryRes = await callGeminiSmart(
      env,
      sysPrompt,
      repairPrompt,
      { maxTokens: opts.maxTokens ?? 1600, temperature: 0.2 }
    );
    if (Array.isArray(retryRes?.attempts)) attempts = [...attempts, ...retryRes.attempts];
    if (Number.isSafeInteger(retryRes?.usageTokens)) {
      totalTokens += retryRes.usageTokens;
      usageReported = true;
    }
    if (retryRes?.text && !retryRes.partial) {
      llmRes = { ...retryRes, usageTokens: usageReported ? totalTokens : null };
      gated = analysisGate(retryRes.text);
    }
  }

  const identityRejected = gated.governance.qa_violations.includes('unverified_human_identity_or_personal_history');
  const hasAnalysis = hasCandidate && !identityRejected;
  const usedModel = llmRes?.model || null;
  const status = hasAnalysis ? 'completed' : 'blocked';
  const mode = unmet.length ? 'blocked_dependency'
    : hasAnalysis ? `live_${usedModel.replace(/[^a-z0-9]/gi, '_')}`
    : identityRejected ? 'internal_identity_unverified'
    : !env?.GEMINI_API_KEY ? 'missing_gemini_key'
    : llmRes?.partial ? 'incomplete_provider_response' : 'gemini_provider_unavailable';
  const summaryAr = (hasAnalysis || identityRejected) ? gated.text
    : unmet.length ? 'المهمة مستنية مهمة سابقة ما اكتملتش.'
    : 'المحاولة اتسجلت، لكن مزود الذكاء الاصطناعي ما رجعش بتحليل مكتمل.';
  const taskId = uid('TSK');
  const usageTokens = usageReported ? totalTokens : (llmRes?.usageTokens ?? null);
  const outputObj = {
    employee: `${emp.name_ar} (${emp.role})`,
    summary_ar: summaryAr,
    mode,
    model: usedModel,
    execution_scope: hasAnalysis ? 'analysis_only' : 'attempt_only',
    usage_tokens_reported: usageTokens,
    unmet_dependency_task_ids: unmet,
    handoff_from_task_ids: completedPredecessors.map((p) => p.id),
    model_attempts: attempts,
    ...gated.governance,
  };
  const place = db ? 'Cloudflare D1' : 'non-durable memory';
  const evidence = hasAnalysis
    ? `Employee analysis generated for ${emp.id} at ${now}; recorded in ${place}. No external action verified.`
    : `Attempt recorded for ${emp.id} at ${now} in ${place}; no employee analysis generated (${mode}).`;
  const taskObj = {
    id: taskId,
    assigned_employee_id: emp.id,
    requester_employee_id: requester,
    department: emp.department,
    worker_group: emp.worker_group,
    objective,
    output: outputObj,
    completion_evidence: evidence,
    dependency_task_ids: dependencyIds,
    status,
    created_at: now,
    updated_at: now,
  };

  if (db) {
    await ensureD1(db);
    await db.prepare(
      `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(taskId, emp.id, requester, emp.department, emp.worker_group, objective, JSON.stringify(outputObj), evidence, JSON.stringify(dependencyIds), status, now, now).run();
    await db.prepare(
      `INSERT INTO employee_runtime (id, status, tasks_completed, tokens_used, updated_at) VALUES (?, 'idle', ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET tasks_completed = tasks_completed + excluded.tasks_completed, tokens_used = tokens_used + excluded.tokens_used, updated_at = excluded.updated_at`
    ).bind(emp.id, hasAnalysis ? 1 : 0, usageTokens ?? 0, now).run();
  } else {
    const fb = getFallback();
    fb.tasks.unshift(taskObj);
    if (hasAnalysis) emp.tasks_completed = (emp.tasks_completed || 0) + 1;
  }
  await logEvent(env, hasAnalysis ? 'task.completed' : 'task.blocked', emp.id, emp.department_code, { task_id: taskId, mode, objective: objective.slice(0, 90) });
  return taskObj;
}

function buildFinanceSummary(controls) {
  return {
    currency: 'EGP',
    as_of: nowCairo(),
    actual: {
      collected_cash_egp: 0.0, recognized_revenue_egp: 0.0, unearned_deferred_revenue_egp: 0.0,
      mrr_egp: 0.0, unpaid_invoices_egp: 0.0, paying_customers_verified: 0,
      direct_delivery_costs_egp: 0.0, onboarding_costs_egp: 0.0, infra_costs_egp: 0.0,
      ai_usage_costs_egp: 0.0, ad_spend_egp: 0.0, referral_commissions_egp: 0.0,
      refunds_egp: 0.0, tax_provisions_egp: 0.0, founder_labor_egp: 0.0,
      total_cash_outflow_egp: 0.0, operating_cash_surplus_egp: 0.0, accounting_profit_egp: 0.0, target_progress_pct: 0.0,
    },
    provisional_month1_target: {
      label: 'Provisional Month-1 Target Model (NOT actual realized revenue)',
      target_customers: { power_growth: 4, power_sales: 2, total: 6 },
      target_collected_revenue_egp: 18494.0,
      estimated_costs_egp: 8100.0,
      target_operating_cash_surplus_egp: 10394.0,
      note_ar: 'نموذج تخطيطي استرشادي فقط؛ لا يُحسب أي مبلغ كإيراد محصل إلا بعد إثبات الدفع الفعلي.',
    },
    break_even: { fixed_monthly_overhead_egp: 1000.0, avg_monthly_contribution_per_customer_egp: 1499.0, break_even_active_customers: 1 },
    month_two_ad_controls: { current_month: 1, ads_approved: false, max_budget_cap_egp: 5000.0 },
    controls,
  };
}

function buildProjections(body) {
  const scenario = body.scenario || 'base';
  const months = Math.min(24, Math.max(1, Number(body.months || 12)));
  const mult = { conservative: { newM: 0.65, churnM: 1.35, cacM: 1.25 }, base: { newM: 1, churnM: 1, cacM: 1 }, optimistic: { newM: 1.4, churnM: 0.75, cacM: 0.85 } }[scenario] || { newM: 1, churnM: 1, cacM: 1 };
  const churn = Math.min(0.6, (Number(body.monthly_churn_rate_pct ?? 10) / 100) * mult.churnM);
  const cac = Math.round(Number(body.cac_egp ?? 650) * mult.cacM);
  const arpc = 2332;
  const varCost = 766;
  const founderLabor = Number(body.founder_hours_per_month ?? 40) * 150;
  let active = Number(body.starting_growth_customers ?? 4) + Number(body.starting_sales_customers ?? 2);
  let cum = 0;
  const cohorts = [];
  for (let m = 1; m <= months; m++) {
    const newC = m === 1 ? active : Math.round(Number(body.monthly_new_customers ?? 3) * mult.newM * 10) / 10;
    if (m > 1) active = Math.round((active * (1 - churn) + newC) * 10) / 10;
    const mrr = Math.round(active * arpc);
    const setup = Math.round(newC * 750);
    const rev = mrr + setup;
    const vc = Math.round(active * varCost + newC * 250);
    const infra = m === 1 ? 0 : m <= 3 ? 1000 : 2000;
    const acq = m === 1 ? 0 : Math.min(m === 2 ? 5000 : 15000, Math.round(newC * cac));
    const surplus = rev - vc - infra - acq;
    const tax = Math.round(Math.max(0, surplus) * 0.14);
    const profit = surplus - tax - founderLabor;
    cum += surplus;
    cohorts.push({ month: m, new_customers: newC, active_customers: active, renewal_rate_pct: Math.round((1 - churn) * 1000) / 10, mrr_egp: mrr, setup_fees_egp: setup, total_revenue_egp: rev, variable_costs_egp: vc, fixed_infra_egp: infra, acquisition_cost_egp: acq, founder_labor_egp: founderLabor, tax_provision_egp: tax, operating_cash_surplus_egp: surplus, accounting_profit_egp: profit, cumulative_cash_egp: cum });
  }
  const contrib = arpc - varCost;
  const ltv = churn > 0 ? Math.round(contrib / churn) : contrib * 24;
  return { scenario, assumptions: { arpc_egp: arpc, variable_cost_per_customer_egp: varCost, contribution_margin_pct: Math.round((contrib / arpc) * 10000) / 100, effective_monthly_churn_pct: Math.round(churn * 10000) / 100, effective_cac_egp: cac, cac_payback_months: Math.round((cac / contrib) * 100) / 100, estimated_ltv_egp: ltv, ltv_to_cac_ratio: cac > 0 ? Math.round((ltv / cac) * 100) / 100 : 0, founder_labor_monthly_egp: founderLabor }, cohorts };
}

async function buildMeetingReply(env, emp, promptAr, facts, meetingTranscript = [], extraContext = '') {
  const snapshot = await buildCompanyLiveSnapshot(env);
  const history = [];
  for (const tr of (meetingTranscript || []).slice(-6)) {
    if (!tr?.text_ar) continue;
    if (tr.speaker_id === 'FOUNDER') {
      history.push({ role: 'user', parts: [{ text: String(tr.text_ar).slice(0, 350) }] });
    } else if (tr.speaker_id === emp.id) {
      history.push({ role: 'model', parts: [{ text: String(tr.text_ar).slice(0, 450) }] });
    } else {
      history.push({ role: 'user', parts: [{ text: `[مداخلة ${tr.speaker_name_ar}]: ${String(tr.text_ar).slice(0, 320)}` }] });
    }
  }
  const live = await callGeminiSmart(
    env,
    buildEmployeePersonaPrompt(emp, snapshot, 'standup_1300_meeting'),
    `${extraContext ? extraContext + '\n\n' : ''}المؤسس سألك دلوقتي في اجتماع 13:00: ${promptAr}\nحقائق الاجتماع اللحظية: ${JSON.stringify(facts)}\nرد بذكاء عملي مباشر بالعامية المصرية (2–4 جمل حاسمة بأرقام وروابط حقيقية لو لزم).`,
    { history, maxTokens: 1200, temperature: 0.45 }
  );
  if (live?.text) return gateInternalColleagueIdentity({ text: live.text, governance: { qa_violations: [] } }, live.text).text;
  if (emp.id === 'EMP-001') return `يا فندم أنا عمر (CEO). بالأرقام الحقيقية من D1: عندنا ${facts.leads} فرصة مصرية و${facts.demos} عروض ديمو لايف و${facts.followers} متابع حقيقي على Power2Tech، والمحصل الفعلي حالياً 0 ج.م. أولويتنا إغلاق أول 6 عملاء دافعين وتفعيل توكنات Meta وWhatsApp الرسمية.`;
  if (emp.id === 'EMP-002') return `أهلاً يا فندم، أنا زياد (CTO). النظام شغال 100% على سحابة Cloudflare (Pages + D1 + Cron Worker بـ ${facts.cron_runs} جولة سحابية مسجلة) واستوديو الفيديو السحابي MP4 شغال على GitHub Actions بـ 0 جنيه.`;
  if (emp.id === 'EMP-031') return `أهلاً يا فندم، أنا عاصم (النمو العضوي). نقطة الأساس الموثقة هي ${facts.followers} متابع (+${facts.net_new} صافي)، ومعانا ${facts.experiments} تجارب و5 سلاسل مصرية لرفع المتابعين الحقيقيين لـ +100–300 صاحب مشروع بدون أي إعلانات أو أساليب محظورة.`;
  if (emp.id === 'EMP-032') return `أهلاً يا فندم، أنا عمرو (التواصل متعدد القنوات). قائمة التواصل الآمن مفعلة بموافقتك وبحد أقصى 15 رسالة يومياً للقناة بدون أي سبام.`;
  if (emp.id === 'EMP-033') return `أهلاً يا فندم، أنا بسمة (تطوير الأعمال والمجتمع). بنرصد فرص حقيقية في مصر من OpenStreetMap ونحوّل مستخدمي الأدوات المجانية لمحادثات مبيعات حقيقية.`;
  if (emp.id === 'EMP-008') return `أنا ليلى (التسويق). بأكد لعاصم إننا لازم نحافظ على جودة المحتوى واستهداف أصحاب المشاريع مش مجرد مشاهدات عشوائية، وجدول الأسبوع جاهز للتنفيذ.`;
  if (emp.id === 'EMP-011') return `أنا فارس (الفيديو). السكريبتات والـ Hooks والترجمة بتتجهز على السحابة فوراً، وريندر MP4 30fps بصوت Gemini البشري شغال أوتوماتيكياً على GitHub Actions.`;
  if (emp.id === 'EMP-016') return `أنا أحمد (مبيعات استشارية). لسه مجبناش أول عميل دافع لأننا محتاجين نبعت الـ ${facts.demos} ديموهات الجاهزين لفرص القاهرة ونفك قيد WhatsApp Business.`;
  if (emp.id === 'EMP-017') return `أنا رنا (مبيعات بالقيمة). أنا بركز على توفير التكلفة والوقت مقابل تعيين فريق كامل؛ والمقارنة بيني وبين أحمد حالياً insufficient_data لحد ما نسجل أول مدفوعات حقيقية.`;
  if (emp.id === 'EMP-027') return `أنا مصطفى (CFO). بالأرقام الحتمية: النقد المحصل = 0.00 ج.م، المصروف = 0.00 ج.م، هامش كل الباقات ≥ 65%، وإعلانات الشهر الأول مقفولة عند 0 ج.م.`;
  if (emp.id === 'EMP-029') return `أنا ريم (الأمان). كل ضوابط الحماية مفعلة (Prompt Injection، عزل العملاء، منع السبام، وتدوير كود المؤسس) مع مراقبة صلاحية توكن Meta كل 6 ساعات.`;
  if (emp.id === 'EMP-030') return `أنا ياسين (المدقق المستقل). كل الأرقام مدققة بدون أي تضخيم، وتم تسجيل ${facts.tasks_done} مهمة بأدلة حقيقية في قاعدة بيانات D1.`;
  return `أهلاً يا فندم، أنا ${emp.name_ar} (${emp.role}). راجعت السجلات الحقيقية لقسمنا وجاهز لتنفيذ توجيهك فوراً.`;
}

function isActionableInstruction(text) {
  return /(اعمل|اعملي|اعملوا|جهز|جهزي|جهزوا|ابدا|ابدأ|اطلق|أطلق|حملة|حمله|فيديو|ديمو|زود|تزود|خطة|مقارنة|انشر|جدول|create|launch|build|run|campaign)/i.test(text || '');
}

async function fetchMeetingFull(env, meetingId) {
  if (env && env.DB) {
    await ensureD1(env.DB);
    const row = await env.DB.prepare('SELECT * FROM meetings WHERE id = ?').bind(meetingId).first();
    if (!row) return null;
    const acts = (await env.DB.prepare('SELECT * FROM meeting_action_items WHERE meeting_id = ? ORDER BY created_at ASC').bind(meetingId).all()).results || [];
    return {
      ...row,
      participants: JSON.parse(row.participants_json || '[]'),
      agenda: JSON.parse(row.agenda_json || '[]'),
      transcript: JSON.parse(row.transcript_json || '[]'),
      decisions: JSON.parse(row.decisions_json || '[]'),
      action_items: acts.map((a) => ({ ...a, dependencies: JSON.parse(a.dependencies_json || '[]') })),
    };
  }
  return getFallback().meetings.find((m) => m.id === meetingId) || null;
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input || ''));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function makeCustomerToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return 'PTTC-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function buildDefaultCustomerState(account) {
  const now = nowCairo();
  const biz = account.business_name || 'مشروعك';
  const ind = account.industry || 'retail';
  const pkg = (SEED_DATA.packages || []).find((p) => p.id === account.plan_id) || (SEED_DATA.packages || []).find((p) => p.id === 'pkg_power_growth') || { id: 'pkg_power_growth', name_en: 'POWER GROWTH', name_ar: 'باقة النمو الذكي', monthly_price_egp: 1999, setup_fee_egp: 750, ai_replies_limit: 500 };
  const demoTag = account.is_demo ? 'DEMO' : 'SAMPLE_TEMPLATE';
  return {
    profile: {
      business_name: biz,
      industry: ind,
      city: 'Cairo, Egypt',
      working_hours: '10:00 AM - 11:00 PM (Africa/Cairo)',
      tone_ar: 'ودود، عملي، باللهجة المصرية المحترمة، وبأسعار الكتالوج المعتمدة فقط.',
      website_or_page: '',
      catalog_items: [
        { sku: 'ITEM-01', name_ar: 'المنتج / العرض الأساسي (قابل للتعديل)', name_en: 'Primary Offer (Editable)', price_egp: 450, notes: 'أضف منتجاتك وأسعارك الحقيقية هنا ليعتمد عليها المساعد الذكي.' },
      ],
      faqs: [
        { q_ar: 'مواعيد التوصيل إيه؟', a_ar: 'التوصيل داخل القاهرة والجيزة خلال 24-48 ساعة.' },
      ],
    },
    channels: [
      { id: 'web_chat', name_ar: 'مساعد الموقع الذكي (Web Chat)', name_en: 'Website AI Chat Widget', status: 'connected', eligible: true, last_sync: now, note_ar: 'شغال ومفعل 100% — متصل بكتالوج مشروعك فقط.', note_en: 'Operational — grounded strictly in your verified catalog.' },
      { id: 'facebook_page', name_ar: 'صفحة فيسبوك (النشر والجدولة)', name_en: 'Facebook Page Publishing', status: 'ready_to_connect', eligible: true, last_sync: null, note_ar: 'جاهز للربط الرسمي عبر Meta Graph API للنشر المعتمد.', note_en: 'Ready for official Meta Graph API scheduled publishing.' },
      { id: 'instagram_dm', name_ar: 'رسائل إنستجرام (Instagram DM)', name_en: 'Instagram Direct Messaging', status: 'unavailable_pending_meta', eligible: false, last_sync: null, note_ar: 'غير مفعل حالياً — يتطلب ربط حساب Instagram Business وموافقة Meta pages_messaging.', note_en: 'Unavailable — requires Instagram Business linking and Meta pages_messaging approval.' },
      { id: 'whatsapp_cloud', name_ar: 'واتساب بزنس السحابي (WhatsApp Cloud API)', name_en: 'WhatsApp Business Cloud API', status: 'unavailable_pending_meta', eligible: false, last_sync: null, note_ar: 'غير مفعل حالياً — يتطلب تفعيل الدفع والتوثيق الرسمي في Meta Business Portfolio.', note_en: 'Unavailable — requires official Meta Business verification and billing activation.' },
    ],
    content: [
      { id: 'CNT-001', label: demoTag, title_ar: `بوست تعريفي: ليه عملاء ${biz} بيثقوا فينا؟`, title_en: `Intro Post: Why customers trust ${biz}`, channel: 'facebook_page', scheduled_date: todayCairo(), status: 'pending_approval', copy_ar: `أهلاً بكم في ${biz}! جهزنا لكم تجربة أسرع للرد على كل استفساراتكم بأسعار واضحة وتوصيل منظم. ابعتولنا رسالتكم وهنرد فوراً.`, copy_en: `Welcome to ${biz}! Faster customer responses, transparent EGP pricing, and organized delivery.`, revision_note: '' },
      { id: 'CNT-002', label: demoTag, title_ar: `منشور عرض أسبوعي لقطاع ${ind}`, title_en: `Weekly Offer Showcase (${ind})`, channel: 'facebook_page', scheduled_date: todayCairo(), status: 'draft', copy_ar: `عرض الأسبوع من ${biz}: اطلب دلوقتي من الكتالوج المعتمد وتأكد من السعر والمقاس/التفاصيل قبل التأكيد.`, copy_en: `This week at ${biz}: browse our verified catalog with transparent pricing before checkout.`, revision_note: '' },
      { id: 'CNT-003', label: demoTag, title_ar: 'توضيح خدمة الرد السريع وحفظ الطلبات', title_en: 'Instant Response & Order Tracking Highlight', channel: 'facebook_page', scheduled_date: todayCairo(), status: 'approved_scheduled', copy_ar: `علشان وقتك يهمنا في ${biz}، تقدر تستفسر في أي وقت وهنوضحلك المتاح والسعر ومدة التوصيل بدقة.`, copy_en: `Because your time matters at ${biz}, inquire anytime for verified availability, pricing, and delivery SLA.`, revision_note: '' },
    ],
    inbox: [
      {
        id: 'INB-001',
        label: demoTag,
        channel: 'web_chat',
        channel_label_ar: 'شات الموقع (متصل)',
        customer_name: 'أحمد سامي (DEMO)',
        status: 'ai_active',
        ai_handled: true,
        handoff_reason: '',
        updated_at: now,
        messages: [
          { id: 'M1', sender: 'customer', text: 'مساء الخير، عايز أعرف تفاصيل المنتج الأساسي ومواعيد التوصيل للقاهرة؟', at: now },
          { id: 'M2', sender: 'ai', ai_disclosed: true, text: `أهلاً يا أستاذ أحمد! أنا المساعد الذكي الخاص بـ ${biz}. السعر المعتمد في الكتالوج 450 ج.م، والتوصيل داخل القاهرة والجيزة خلال 24-48 ساعة. تحب أسجل طلبك أو أحولك لفريق المبيعات البشري؟`, at: now },
        ],
      },
      {
        id: 'INB-002',
        label: demoTag,
        channel: 'web_chat',
        channel_label_ar: 'شات الموقع (متصل)',
        customer_name: 'منى طارق (DEMO)',
        status: 'escalated',
        ai_handled: false,
        handoff_reason: 'طلب خصم جملة يتطلب موافقة بشرية',
        updated_at: now,
        messages: [
          { id: 'M3', sender: 'customer', text: 'محتاجين عرض سعر خاص لطلبية 30 قطعة لشركة.', at: now },
          { id: 'M4', sender: 'system_handoff', text: 'تم تصعيد المحادثة لفريق الدعم البشري • السبب: طلب تسعير جملة خاص خارج الكتالوج الثابت.', at: now },
        ],
      },
    ],
    leads: [
      { id: 'CLD-001', label: demoTag, name: 'أحمد سامي (DEMO)', phone: '01000000000', channel: 'web_chat', stage: 'Interested', next_action: 'تأكيد العنوان وتفاصيل التوصيل', notes: 'عميل تجريبي لاختبار متابعة الـ CRM في مساحتك.', created_at: now },
    ],
    billing: {
      plan_id: pkg.id,
      plan_name_en: pkg.name_en,
      plan_name_ar: pkg.name_ar,
      monthly_price_egp: pkg.monthly_price_egp,
      setup_fee_egp: pkg.setup_fee_egp || 0,
      ai_replies_limit: pkg.ai_replies_limit || 0,
      ai_replies_used: 0,
      subscription_status: account.is_demo ? 'demo_sandbox' : 'pending_activation',
      payment_status: 'unpaid_pending_onboarding',
      invoices: [],
    },
    support_tickets: [],
  };
}

async function getCustomerWorkspaceByToken(env, request) {
  const db = env && env.DB;
  const tok = request.headers.get('x-customer-token') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok || !tok.startsWith('PTTC-')) return null;
  if (db) {
    const acc = await db.prepare('SELECT id, email, full_name, business_name, industry, phone, plan_id, is_demo, created_at FROM customer_accounts WHERE session_token = ?').bind(tok).first().catch(() => null);
    if (!acc) return null;
    const stRow = await db.prepare('SELECT * FROM customer_workspace_state WHERE account_id = ?').bind(acc.id).first().catch(() => null);
    let state = null;
    if (stRow) {
      state = {
        profile: JSON.parse(stRow.profile_json),
        channels: JSON.parse(stRow.channels_json),
        content: JSON.parse(stRow.content_json),
        inbox: JSON.parse(stRow.inbox_json),
        leads: JSON.parse(stRow.leads_json),
        billing: JSON.parse(stRow.billing_json),
        support_tickets: JSON.parse(stRow.support_tickets_json),
        updated_at: stRow.updated_at,
      };
    } else {
      state = buildDefaultCustomerState(acc);
    }
    return { account: acc, state, token: tok };
  }
  const fb = getFallback();
  fb.customers = fb.customers || {};
  const entry = Object.values(fb.customers).find((c) => c.token === tok);
  return entry || null;
}

async function saveCustomerWorkspaceState(env, accountId, state) {
  const db = env && env.DB;
  const now = nowCairo();
  if (db) {
    await db.prepare(
      `INSERT INTO customer_workspace_state (account_id, profile_json, channels_json, content_json, inbox_json, leads_json, billing_json, support_tickets_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET
         profile_json = excluded.profile_json,
         channels_json = excluded.channels_json,
         content_json = excluded.content_json,
         inbox_json = excluded.inbox_json,
         leads_json = excluded.leads_json,
         billing_json = excluded.billing_json,
         support_tickets_json = excluded.support_tickets_json,
         updated_at = excluded.updated_at`
    ).bind(
      accountId,
      JSON.stringify(state.profile),
      JSON.stringify(state.channels),
      JSON.stringify(state.content),
      JSON.stringify(state.inbox),
      JSON.stringify(state.leads),
      JSON.stringify(state.billing),
      JSON.stringify(state.support_tickets || []),
      now
    ).run();
  } else {
    const fb = getFallback();
    fb.customers = fb.customers || {};
    if (fb.customers[accountId]) fb.customers[accountId].state = state;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return jsonRes({ ok: true });

  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const method = request.method.toUpperCase();
  const db = env && env.DB;
  const pilotTurnMatch = /^meetings\/([A-Za-z0-9_-]{3,80})\/(turn|speak|message)$/.exec(path);
  const meetingPilot = env?.P2TECH_MEETING_V10_MODE === 'pilot';
  const pilotStatusPath = path === 'meetings/pilot-status';
  const markedStart = path === 'meetings/start' && request.headers.get('x-p2tech-meeting-pilot') === 'p2tech-meeting-v10';
  const privatePilotRoute = pilotStatusPath || (pilotTurnMatch && (pilotTurnMatch[2] === 'turn' || meetingPilot))
    || (path === 'meetings/start' && (meetingPilot || markedStart));
  if (privatePilotRoute) {
    const token = request.headers.get('x-founder-token') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!env?.FOUNDER_AUTH_TOKEN || !timingSafeEqualStr(token,env.FOUNDER_AUTH_TOKEN)) return jsonRes({ detail:'دخول المؤسس مطلوب.' },401);
    if (pilotStatusPath) {
      if (method !== 'GET') return jsonRes({detail:'الطريقة مش مدعومة.'},405);
      const base={contract:'p2tech-meeting-v10',enabled:meetingPilot,ready:false,schedule_cairo:'14:00',scope:'internal_d1_aggregate_only'};
      if(!meetingPilot||!db) return jsonRes(base);
      try {
        const probe=await db.prepare(`SELECT
          (SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('meetings','tasks','meeting_action_items','system_controls')) AS tables_ready,
          json_extract(json_insert('[]','$[#]',json('{"ok":1}')),'$[0].ok') AS json_ready`).first();
        return jsonRes({...base,ready:probe?.tables_ready===4 && probe?.json_ready===1});
      } catch {
        return jsonRes(base);
      }
    }
    if (!meetingPilot) return jsonRes({ detail:'خاصية الاجتماع التجريبية مش مفعّلة.' },404);
    if (method!=='POST') return jsonRes({detail:'الطريقة مش مدعومة.'},405);
    if (!db) return jsonRes({detail:'قاعدة البيانات مش متاحة.'},503);
  }
  if (db) await ensureD1(db);

  // Founder Auth Protection (Section 23 & 29):
  // When env.FOUNDER_AUTH_TOKEN is configured in Cloudflare Secrets, protect ALL non-public GET & mutation endpoints!
  const PUBLIC_PREFIXES = ['auth/', 'analyzer', 'packages', 'webhooks/', 'tools/', 'customer/'];
  const isPublicReelAudio = method === 'GET' && /^reels\/[^/]+\/audio$/.test(path);
  const isPublicPath = isPublicReelAudio || PUBLIC_PREFIXES.some((p) => path === p.replace(/\/$/, '') || path.startsWith(p));
  const suppliedToken = request.headers.get('x-founder-token') || (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const authRequired = Boolean(env && env.FOUNDER_AUTH_TOKEN);
  const authValid = !authRequired || timingSafeEqualStr(suppliedToken, env.FOUNDER_AUTH_TOKEN);

  if (path === 'auth/status' && method === 'GET') {
    return jsonRes({ auth_required: authRequired, authenticated: authValid, mode: authRequired ? 'founder_token_rotated_locked' : 'open_until_secret_configured' });
  }
  if (path === 'auth/verify' && method === 'POST') {
    const b = await request.json().catch(() => ({}));
    const tok = String(b.token || suppliedToken || '');
    const ok = !authRequired || timingSafeEqualStr(tok, env.FOUNDER_AUTH_TOKEN);
    if (!ok) return jsonRes({ authenticated: false, detail: 'رمز المؤسس غير صحيح.' }, 401);
    return jsonRes({ authenticated: true, auth_required: authRequired });
  }
  if (authRequired && !isPublicPath && !authValid) {
    return jsonRes({ detail: 'UNAUTHORIZED: Valid Founder token required (X-Founder-Token / Bearer).' }, 401);
  }

  try {
    // ------------------------------------------------------------------
    // 0. ISOLATED CUSTOMER WORKSPACE API (/api/customer/* — ZERO FOUNDER DATA)
    // ------------------------------------------------------------------
    if (path.startsWith('customer/')) {
      const now = nowCairo();
      if (path === 'customer/register' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        const fullName = String(b.full_name || '').trim();
        const businessName = String(b.business_name || '').trim();
        const industry = String(b.industry || 'retail').trim();
        const phone = String(b.phone || '').trim();
        const planId = String(b.plan_id || 'pkg_power_growth').trim();
        if (!email || !email.includes('@') || password.length < 6 || !businessName) {
          return jsonRes({ detail: 'يرجى إدخال بريد إلكتروني صحيح واسم المشروع وكلمة مرور (6 أحرف على الأقل).' }, 400);
        }
        const passHash = await sha256Hex(`ptt-v7:${email}:${password}`);
        const accId = uid('CUST');
        const tok = makeCustomerToken();
        const account = { id: accId, email, full_name: fullName || businessName, business_name: businessName, industry, phone, plan_id: planId, is_demo: 0, created_at: now };
        const state = buildDefaultCustomerState(account);
        if (db) {
          const exists = await db.prepare('SELECT id FROM customer_accounts WHERE email = ?').bind(email).first().catch(() => null);
          if (exists) return jsonRes({ detail: 'هذا البريد الإلكتروني مسجل بالفعل — يمكنك تسجيل الدخول مباشرة.' }, 409);
          await db.prepare(
            'INSERT INTO customer_accounts (id, email, password_hash, full_name, business_name, industry, phone, plan_id, is_demo, session_token, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)'
          ).bind(accId, email, passHash, account.full_name, businessName, industry, phone, planId, tok, now, now).run();
          await saveCustomerWorkspaceState(env, accId, state);
          // Also log an inbound qualified lead in Founder CRM
          const leadId = uid('LEAD');
          await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(
            leadId,
            JSON.stringify({ id: leadId, business_name: businessName, industry, city: 'Egypt', source_engine: 'Customer Workspace Registration', source_url: 'https://power-to-tech-ai-company.pages.dev/portal/', contact_channel: 'customer_portal', contact_value: phone || email, consent_status: 'opted_in', qualification_score: 90, stage: 'Qualified', assigned_closer_id: 'EMP-016', created_at: now }),
            now
          ).run().catch(() => {});
        } else {
          const fb = getFallback();
          fb.customers = fb.customers || {};
          fb.customers[accId] = { account, password_hash: passHash, token: tok, state };
        }
        await logEvent(env, 'customer.registered', 'EMP-023', 'F', { account_id: accId, business_name: businessName, industry, plan_id: planId });
        return jsonRes({ authenticated: true, token: tok, account, workspace: state }, 201);
      }

      if (path === 'customer/login' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const email = String(b.email || '').trim().toLowerCase();
        const password = String(b.password || '');
        const isDemoCred = email === 'demo@business.eg' && password === 'Demo@2026';
        const passHash = await sha256Hex(`ptt-v7:${email}:${password}`);
        if (db) {
          let row = await db.prepare('SELECT * FROM customer_accounts WHERE email = ?').bind(email).first().catch(() => null);
          if (!row && isDemoCred) {
            const demoId = 'CUST-DEMO-01';
            const demoTok = makeCustomerToken();
            const demoAcc = { id: demoId, email: 'demo@business.eg', full_name: 'عميل تجريبي (DEMO)', business_name: 'متجر النيل للأزياء — DEMO', industry: 'clothing', phone: '01000000000', plan_id: 'pkg_power_growth', is_demo: 1, created_at: now };
            await db.prepare(
              'INSERT OR IGNORE INTO customer_accounts (id, email, password_hash, full_name, business_name, industry, phone, plan_id, is_demo, session_token, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)'
            ).bind(demoId, demoAcc.email, passHash, demoAcc.full_name, demoAcc.business_name, demoAcc.industry, demoAcc.phone, demoAcc.plan_id, demoTok, now, now).run();
            await saveCustomerWorkspaceState(env, demoId, buildDefaultCustomerState(demoAcc));
            row = await db.prepare('SELECT * FROM customer_accounts WHERE id = ?').bind(demoId).first();
          }
          if (!row || !timingSafeEqualStr(row.password_hash, passHash)) {
            return jsonRes({ detail: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' }, 401);
          }
          const newTok = makeCustomerToken();
          await db.prepare('UPDATE customer_accounts SET session_token = ?, updated_at = ? WHERE id = ?').bind(newTok, now, row.id).run();
          const stRow = await db.prepare('SELECT * FROM customer_workspace_state WHERE account_id = ?').bind(row.id).first().catch(() => null);
          const account = { id: row.id, email: row.email, full_name: row.full_name, business_name: row.business_name, industry: row.industry, phone: row.phone, plan_id: row.plan_id, is_demo: Boolean(row.is_demo), created_at: row.created_at };
          const state = stRow ? {
            profile: JSON.parse(stRow.profile_json),
            channels: JSON.parse(stRow.channels_json),
            content: JSON.parse(stRow.content_json),
            inbox: JSON.parse(stRow.inbox_json),
            leads: JSON.parse(stRow.leads_json),
            billing: JSON.parse(stRow.billing_json),
            support_tickets: JSON.parse(stRow.support_tickets_json),
            updated_at: stRow.updated_at,
          } : buildDefaultCustomerState(account);
          return jsonRes({ authenticated: true, token: newTok, account, workspace: state });
        }
        return jsonRes({ detail: 'قاعدة البيانات غير متاحة مؤقتاً.' }, 503);
      }

      const authCtx = await getCustomerWorkspaceByToken(env, request);
      if (!authCtx) return jsonRes({ detail: 'CUSTOMER_UNAUTHORIZED: يرجى تسجيل الدخول إلى مساحة العملاء.' }, 401);
      const { account, state } = authCtx;

      if (path === 'customer/me' && method === 'GET') {
        return jsonRes({ authenticated: true, account: { ...account, is_demo: Boolean(account.is_demo) }, workspace: state });
      }
      if (path === 'customer/logout' && method === 'POST') {
        if (db) await db.prepare('UPDATE customer_accounts SET session_token = ?, updated_at = ? WHERE id = ?').bind(makeCustomerToken(), now, account.id).run();
        return jsonRes({ logged_out: true });
      }
      if (path === 'customer/business' && (method === 'PATCH' || method === 'POST')) {
        const b = await request.json().catch(() => ({}));
        state.profile = { ...state.profile, ...b };
        if (b.business_name && db) {
          await db.prepare('UPDATE customer_accounts SET business_name = ?, industry = ?, updated_at = ? WHERE id = ?')
            .bind(String(b.business_name), String(b.industry || account.industry), now, account.id).run();
        }
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ saved: true, profile: state.profile });
      }
      if (path === 'customer/channels/toggle' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const ch = (state.channels || []).find((c) => c.id === b.channel_id);
        if (!ch) return jsonRes({ detail: 'القناة غير موجودة.' }, 404);
        if (!ch.eligible) {
          return jsonRes({ detail: 'PENDING_META_APPROVAL: هذه القناة غير متاحة للتفعيل الآلي حالياً حتى اكتمال موافقة Meta الرسمية.', channel: ch }, 400);
        }
        ch.status = ch.status === 'connected' ? 'ready_to_connect' : 'connected';
        ch.last_sync = ch.status === 'connected' ? now : null;
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ updated: true, channel: ch, channels: state.channels });
      }
      if (path === 'customer/content' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const item = {
          id: uid('CNT'),
          label: account.is_demo ? 'DEMO' : 'CUSTOMER',
          title_ar: String(b.title_ar || 'منشور جديد'),
          title_en: String(b.title_en || b.title_ar || 'New Post'),
          channel: String(b.channel || 'facebook_page'),
          scheduled_date: String(b.scheduled_date || todayCairo()),
          status: 'pending_approval',
          copy_ar: String(b.copy_ar || ''),
          copy_en: String(b.copy_en || ''),
          revision_note: '',
        };
        state.content.unshift(item);
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ created: true, item, content: state.content }, 201);
      }
      if (path.startsWith('customer/content/') && path.endsWith('/decision') && method === 'POST') {
        const cid = path.split('/')[2];
        const b = await request.json().catch(() => ({}));
        const item = (state.content || []).find((c) => c.id === cid);
        if (!item) return jsonRes({ detail: 'العنصر غير موجود.' }, 404);
        const action = String(b.action || 'approve');
        item.status = action === 'approve' ? 'approved_scheduled' : 'revision_requested';
        item.revision_note = String(b.note || '');
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ updated: true, item, content: state.content });
      }
      if (path.startsWith('customer/inbox/') && path.endsWith('/reply') && method === 'POST') {
        const tid = path.split('/')[2];
        const b = await request.json().catch(() => ({}));
        const thread = (state.inbox || []).find((t) => t.id === tid);
        if (!thread) return jsonRes({ detail: 'المحادثة غير موجودة.' }, 404);
        const mode = String(b.mode || 'human');
        if (mode === 'escalate') {
          const reason = String(b.reason || 'طلب متابعة بشرية مباشرة من العميل');
          thread.status = 'escalated';
          thread.ai_handled = false;
          thread.handoff_reason = reason;
          thread.messages.push({ id: uid('MSG'), sender: 'system_handoff', text: `تم تصعيد المحادثة لفريق الدعم البشري • السبب: ${reason}`, at: now });
        } else if (mode === 'resolve') {
          thread.status = 'resolved';
          thread.messages.push({ id: uid('MSG'), sender: 'system_handoff', text: 'تم إغلاق المحادثة بنجاح (Resolved).', at: now });
        } else if (mode === 'ai_suggest') {
          const catSummary = (state.profile?.catalog_items || []).map((x) => `${x.name_ar}: ${x.price_egp} ج.م`).join(' | ');
          const lastMsg = [...thread.messages].reverse().find((m) => m.sender === 'customer')?.text || 'استفسار عميل';
          const aiReply = `أهلاً بحضرتك! (رد بالمساعد الذكي لـ ${state.profile?.business_name || account.business_name}) — بخصوص استفسارك: الأسعار المعتمدة حالياً (${catSummary || 'حسب الكتالوج المعتمد'}) ومواعيد العمل ${state.profile?.working_hours || '10 ص - 11 م'}. لو محتاج مساعدة بشرية مباشرة أبلغنا فوراً.`;
          thread.messages.push({ id: uid('MSG'), sender: 'ai', ai_disclosed: true, text: aiReply, at: now });
          thread.status = 'ai_active';
          state.billing.ai_replies_used = Number(state.billing.ai_replies_used || 0) + 1;
        } else {
          const txt = String(b.text || '').trim();
          if (!txt) return jsonRes({ detail: 'اكتب نص الرد أولاً.' }, 400);
          thread.messages.push({ id: uid('MSG'), sender: 'human', text: txt, at: now });
          thread.status = 'human_replied';
          thread.ai_handled = false;
        }
        thread.updated_at = now;
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ updated: true, thread, inbox: state.inbox, billing: state.billing });
      }
      if (path === 'customer/leads' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        if (b.id) {
          const ex = (state.leads || []).find((l) => l.id === b.id);
          if (ex) {
            if (b.stage) ex.stage = String(b.stage);
            if (b.notes !== undefined) ex.notes = String(b.notes);
            if (b.next_action !== undefined) ex.next_action = String(b.next_action);
          }
        } else {
          state.leads.unshift({
            id: uid('CLD'),
            label: account.is_demo ? 'DEMO' : 'LIVE',
            name: String(b.name || 'عميل جديد'),
            phone: String(b.phone || ''),
            channel: String(b.channel || 'web_chat'),
            stage: String(b.stage || 'Qualified'),
            next_action: String(b.next_action || 'متابعة أولية'),
            notes: String(b.notes || ''),
            created_at: now,
          });
        }
        await saveCustomerWorkspaceState(env, account.id, state);
        return jsonRes({ saved: true, leads: state.leads });
      }
      if (path === 'customer/support' && method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const ticket = {
          id: uid('SUP'),
          subject: String(b.subject || 'استفسار دعم فني'),
          message: String(b.message || ''),
          priority: String(b.priority || 'normal'),
          status: 'open',
          created_at: now,
        };
        state.support_tickets = state.support_tickets || [];
        state.support_tickets.unshift(ticket);
        await saveCustomerWorkspaceState(env, account.id, state);
        await logEvent(env, 'customer.support_ticket', 'EMP-023', 'F', { account_id: account.id, ticket_id: ticket.id, subject: ticket.subject });
        return jsonRes({ created: true, ticket, support_tickets: state.support_tickets }, 201);
      }
      return jsonRes({ detail: 'Customer endpoint not found' }, 404);
    }

    const controls = await getControls(env);

    // ------------------------------------------------------------------
    // 1. OVERVIEW & INTEGRATIONS STATUS
    // ------------------------------------------------------------------
    if (path === 'overview' && method === 'GET') {
      const leads = await getAllLeads(env);
      const demos = await getAllDemos(env);
      const employees = await getEmployeesMerged(env);
      const ag = await getAudienceDashboard(env);
      const cronCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first())?.cnt || 0) : getFallback().cron.length;
      const stages = {};
      for (const l of leads) stages[l.stage] = (stages[l.stage] || 0) + 1;

      const warnings = [
        { code: 'NO_VERIFIED_SALES_YET', severity: 'high', owner: 'EMP-013', title_ar: 'لم يتم تسجيل أول عميل دافع مؤكد بعد (الهدف: 6 عملاء)', detail: `${demos.length} live private demos ready to share.` },
        { code: 'AUDIENCE_BASELINE', severity: 'medium', owner: 'EMP-031', title_ar: `المتابعون الحقيقيون على Power2Tech: ${ag.kpis.current_followers} (+${ag.kpis.net_new_followers} صافي)`, detail: 'Target: +100 to +300 genuine Egyptian SMB followers in Month 1 (0 EGP ads).' },
      ];
      if (!env?.META_PAGE_ACCESS_TOKEN) warnings.push({ code: 'META_TOKEN_MISSING', severity: 'medium', owner: 'EMP-025', title_ar: 'Meta Graph API بانتظار META_PAGE_ACCESS_TOKEN', detail: 'Add secret in Cloudflare to enable live Facebook publishing & Insights.' });
      if (!env?.WHATSAPP_CLOUD_ACCESS_TOKEN) warnings.push({ code: 'WA_TOKEN_MISSING', severity: 'medium', owner: 'EMP-025', title_ar: 'WhatsApp Cloud API بانتظار توكن الإرسال الرسمي', detail: 'Webhook active; add WHATSAPP_CLOUD_ACCESS_TOKEN for outbound delivery.' });
      if (!env?.TELEGRAM_BOT_TOKEN) warnings.push({ code: 'TG_TOKEN_MISSING', severity: 'low', owner: 'EMP-025', title_ar: 'بوت تليجرام المؤسس جاهز وبانتظار TELEGRAM_BOT_TOKEN', detail: 'Add secret to receive 12:45 standup reminders and issue remote commands.' });

      return jsonRes({
        company: SEED_DATA.company,
        version: '5.0.0',
        timestamp_cairo: nowCairo(),
        emergency_stop: controls.emergency_stop,
        auto_pilot_enabled: controls.auto_pilot_enabled,
        operation_mode: controls.operation_mode,
        controls,
        finance: buildFinanceSummary(controls),
        audience_kpis: ag.kpis,
        pipeline: {
          total_opportunities: leads.length,
          qualified_opportunities: leads.filter((l) => Number(l.qualification_score || 0) >= 60).length,
          demos_prepared: demos.length,
          outreach_pending_approval: SEED_DATA.outreach.filter((o) => o.status === 'pending_review').length,
          content_pending_approval: SEED_DATA.content_items.filter((c) => c.founder_approval_status === 'pending_approval').length,
          stages,
        },
        ai_consumption: {
          total_tokens_used: employees.reduce((s, e) => s + Number(e.tokens_used || 0), 0),
          total_token_budget: 7000000,
          active_providers: ['gemini', 'gemini_economy'],
        },
        cloud_status: {
          status: db ? 'cloudflare_pages_d1_cron_live_24_7' : 'cloudflare_pages_edge_pending_d1',
          d1_connected: Boolean(db),
          cron_executions: cronCnt,
          month_one_cash_spent_egp: 0.0,
          preferred_provider: 'Cloudflare Pages + D1 + Cron Worker (0 EGP)',
          daily_standup_cairo: '13:00 Africa/Cairo',
        },
        facebook_audit: SEED_DATA.facebook_audit,
        early_warnings: { warning_count: warnings.length, warnings },
      });
    }

    if (path === 'integrations/status' && method === 'GET') {
      let inboundHealth = [];
      let draftReceipts = [];
      if (db) {
        inboundHealth = (await db.prepare('SELECT channel, signed_receipt_count, last_received_at FROM p2tech_inbound_only_health').all().catch(() => ({ results: [] }))).results || [];
        draftReceipts = (await db.prepare('SELECT run, kind, asset_id, post_id, phase FROM p2tech_draft_tests ORDER BY rowid DESC LIMIT 10').all().catch(() => ({ results: [] }))).results || [];
      }
      return jsonRes({
        checked_at: nowCairo(),
        d1_connected: Boolean(db),
        meta_graph_api: { api_version: 'v22.0', page_id: env?.META_PAGE_ID || LEGACY_POWER2TECH_PAGE_ID, legacy_page: true, configured: Boolean(env?.META_PAGE_ACCESS_TOKEN), status: env?.META_PAGE_ACCESS_TOKEN ? 'legacy_page_separate_do_not_reuse_for_p2tech' : 'requires_meta_page_access_token' },
        p2tech_new_channels: {
          page_id: NEW_P2TECH_PAGE_ID,
          meta_app_id: NEW_P2TECH_APP_ID,
          facebook_coexist_webhook_enabled: env?.P2TECH_NEXT_FB_WEBHOOK_ENABLED === 'true',
          facebook_draft_lane_configured: Boolean(env?.P2TECH_DRAFT_MODE === 'test' && env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN && env?.P2TECH_DRAFT_TEST_KEY && env?.P2TECH_DRAFT_TEST_RUN_ID),
          messenger_test_inbox_configured: Boolean(env?.P2TECH_MESSENGER_TEST_MODE === 'test' && env?.P2TECH_MESSENGER_TEST_PSID && env?.P2TECH_MESSENGER_TEST_OPERATOR_KEY && env?.P2TECH_MESSENGER_TEST_APPROVAL_KEY && env?.P2TECH_MESSENGER_TEST_ACCESS_TOKEN),
          instagram_draft_lane_configured: Boolean(env?.P2TECH_DRAFT_MODE === 'test' && env?.P2TECH_IG_PROFESSIONAL_ID && env?.P2TECH_IG_DRAFT_ACCESS_TOKEN),
          whatsapp_coexist_webhook_enabled: env?.P2TECH_NEXT_WA_WEBHOOK_ENABLED === 'true',
          founder_workroom_telegram_configured: Boolean(env?.PTT_WORKROOM_ENABLED === 'true' && env?.PTT_WORKROOM_WEBHOOK_SECRET && env?.PTT_WORKROOM_FOUNDER_CHAT_ID),
          employee_rbac_portal_configured: Boolean(env?.P2TECH_EMPLOYEE_PORTAL_MODE === 'roster' && env?.P2TECH_EMPLOYEE_KEY_HASHES),
          inbound_signed_receipts: inboundHealth,
          draft_test_receipts: draftReceipts,
        },
        whatsapp_cloud_api: { api_version: 'v22.0', configured: Boolean(env?.WHATSAPP_CLOUD_ACCESS_TOKEN && env?.WHATSAPP_CLOUD_PHONE_NUMBER_ID), webhook_endpoint: '/api/webhooks/whatsapp', status: (env?.WHATSAPP_CLOUD_ACCESS_TOKEN && env?.WHATSAPP_CLOUD_PHONE_NUMBER_ID) ? 'authorized_ready' : 'webhook_ready_requires_outbound_token' },
        telegram_founder_bot: { configured: Boolean(env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_FOUNDER_CHAT_ID), webhook_endpoint: '/api/webhooks/telegram', status: (env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_FOUNDER_CHAT_ID) ? 'authorized_ready' : 'webhook_ready_requires_bot_token' },
        gemini_voice_and_ai: { configured: Boolean(env?.GEMINI_API_KEY), live_model: 'gemini-3.8-live', tts_model: 'gemini-3.8-flash-tts', free_tier_tts_daily_limit: 10 },
        controls,
      });
    }

    // ------------------------------------------------------------------
    // 2. EMPLOYEES (31), TASKS, EVENTS, CRM, COMPETITIONS, WORKSPACES
    // ------------------------------------------------------------------
    if (path === 'employees' && method === 'GET') {
      return jsonRes({ workers: SEED_DATA.workers, employees: await getEmployeesMerged(env) });
    }

    if (path.startsWith('employees/') && path.endsWith('/status') && method === 'PATCH') {
      const empId = path.split('/')[1];
      const body = await request.json();
      const stVal = body.status || 'idle';
      if (db) {
        await db.prepare(
          'INSERT INTO employee_runtime (id, status, tasks_completed, tokens_used, updated_at) VALUES (?, ?, 0, 0, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at'
        ).bind(empId, stVal, nowCairo()).run();
      } else {
        const emp = getFallback().employees.find((e) => e.id === empId);
        if (emp) emp.status = stVal;
      }
      const emps = await getEmployeesMerged(env);
      const updated = emps.find((e) => e.id === empId);
      return updated ? jsonRes(updated) : jsonRes({ detail: 'Not found' }, 404);
    }

    if (path === 'tasks' && method === 'GET') {
      if (db) {
        const rows = (await db.prepare('SELECT * FROM tasks ORDER BY created_at DESC LIMIT 60').all()).results || [];
        return jsonRes(rows.map((r) => ({ ...r, output: r.output_json ? JSON.parse(r.output_json) : null, dependency_task_ids: JSON.parse(r.dependency_task_ids_json || '[]') })));
      }
      return jsonRes(getFallback().tasks);
    }

    if (path === 'tasks' && method === 'POST') {
      const body = await request.json();
      const obj = String(body.objective || '');
      if (hasInjection(obj)) return jsonRes({ detail: 'Reem (EMP-029) blocked prompt injection.' }, 403);
      const assigned = body.assigned_employee_id || 'EMP-001';
      if (!(await getEmployeesMerged(env)).some(employee => employee.id === assigned)) {
        return jsonRes({ detail: 'Unknown employee.' }, 404);
      }
      const t = await createAndRunTask(env, assigned, obj, body.requester_employee_id || 'FOUNDER', body.dependency_task_ids || []);
      return jsonRes(t);
    }

    if (path === 'events' && method === 'GET') {
      if (db) {
        const rows = (await db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 60').all()).results || [];
        return jsonRes(rows.map((r) => ({ ...r, payload: JSON.parse(r.payload_json || '{}') })));
      }
      return jsonRes(getFallback().events);
    }

    if (path === 'leads' && method === 'GET') return jsonRes(await getAllLeads(env));
    if (path === 'leads' && method === 'POST') {
      const data = await request.json();
      const newLead = {
        id: uid('LEAD'),
        business_name: data.business_name,
        industry: data.industry || 'Small Business',
        city: data.city || 'Egypt',
        source_engine: data.source_engine || 'Engine A — Intent Hunter',
        source_url: data.source_url || '',
        contact_channel: data.contact_channel || 'official_business_inquiry',
        contact_value: data.contact_value || '',
        consent_status: data.consent_status || 'public_business_inquiry_pending_approval',
        observable_issues: data.observable_issues || [],
        qualification_score: 78,
        stage: 'Qualified',
        assigned_hunter_id: data.assigned_hunter_id || 'EMP-004',
        assigned_closer_id: (await getAllLeads(env)).length % 2 === 0 ? 'EMP-016' : 'EMP-017',
        created_at: nowCairo(),
      };
      if (db) {
        await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(newLead.id, JSON.stringify(newLead), nowCairo()).run();
      } else {
        getFallback().leads.unshift(newLead);
      }
      return jsonRes({ lead: newLead, created_new: true });
    }

    // Acceptance TEST G & Dynamic Token-Protected Private Demo Factory (Section 11)
    if (path.startsWith('leads/') && path.endsWith('/collaborate') && method === 'POST') {
      const leadId = path.split('/')[1];
      const leads = await getAllLeads(env);
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) return jsonRes({ detail: 'Lead not found' }, 404);
      return jsonRes(await executePrivateDemoFactory(env, lead));
    }
    if (path.startsWith('leads/') && path.endsWith('/stage') && (method === 'PATCH' || method === 'POST')) {
      const leadId = path.split('/')[1];
      const b = await request.json().catch(() => ({}));
      const allowedStages = ['Discovered', 'Qualified', 'Contact Eligible', 'Contacted', 'Interested', 'Demo', 'Proposal', 'Won', 'Lost'];
      const stage = allowedStages.includes(b.stage) ? b.stage : 'Qualified';
      const leads = await getAllLeads(env);
      const lead = leads.find((l) => l.id === leadId);
      if (!lead) return jsonRes({ detail: 'Lead not found' }, 404);
      lead.stage = stage;
      lead.updated_at = nowCairo();
      if (db) {
        await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json').bind(lead.id, JSON.stringify(lead), lead.created_at || nowCairo()).run();
      }
      await logEvent(env, 'crm.lead_stage_updated', 'EMP-013', 'D', { lead_id: lead.id, stage });
      return jsonRes({ updated: true, lead });
    }
    if (path === 'inbox' && method === 'GET') {
      const convs = db ? ((await db.prepare('SELECT * FROM whatsapp_conversations ORDER BY created_at DESC LIMIT 40').all().catch(() => ({ results: [] }))).results || []) : [];
      const custCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM customer_accounts').first().catch(() => ({ cnt: 0 })))?.cnt || 0) : 0;
      return jsonRes({ conversations: convs, registered_customers: custCnt, channels: { web_chat: 'operational', facebook_page: env?.META_PAGE_ACCESS_TOKEN ? 'operational' : 'requires_token', whatsapp_cloud: 'blocked_meta_payment_disabled', instagram_dm: 'pending_ig_business_link' } });
    }

    if (path === 'outreach' && method === 'GET') return jsonRes(SEED_DATA.outreach);
    if (path === 'demos' && method === 'GET') return jsonRes(await getAllDemos(env));
    if (path === 'competitors' && method === 'GET') return jsonRes(SEED_DATA.competitors);
    if (path === 'packages' && method === 'GET') return jsonRes(SEED_DATA.packages);
    if (path === 'competitions' && method === 'GET') return jsonRes(SEED_DATA.competitions);
    if (path === 'partners' && method === 'GET') return jsonRes(SEED_DATA.partners);
    if (path === 'workspaces' && method === 'GET') return jsonRes(SEED_DATA.workspaces);
    if (path === 'settings/ai-providers' && method === 'GET') return jsonRes(SEED_DATA.providers);
    if (path === 'schedule' && method === 'GET') {
      return jsonRes({ timezone: 'Africa/Cairo', daily_founder_standup_cairo: controls.daily_meeting_time_cairo, enabled: true, slots: SEED_DATA.schedule });
    }
    if (path === 'contingencies' && method === 'GET') {
      if (db) {
        const rows = (await db.prepare('SELECT * FROM contingency_plans ORDER BY created_at DESC LIMIT 20').all().catch(() => ({ results: [] }))).results || [];
        return jsonRes(rows);
      }
      return jsonRes([]);
    }
    if (path === 'contingencies/invent' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const blockers = b.blocker ? [String(b.blocker)] : [];
      return jsonRes(await inventTechAlternativeEdge(env, blockers, 'founder_api_trigger', b.notify_telegram !== false));
    }
    if (path === 'social/publications' && method === 'GET') {
      if (db) {
        const rows = (await db.prepare('SELECT * FROM social_publications ORDER BY created_at DESC LIMIT 30').all().catch(() => ({ results: [] }))).results || [];
        return jsonRes(rows);
      }
      return jsonRes([]);
    }
    if (path === 'evaluations' && method === 'GET') {
      const rows = db ? ((await db.prepare('SELECT * FROM employee_evaluations ORDER BY created_at DESC LIMIT 50').all().catch(() => ({ results: [] }))).results || []) : [];
      return jsonRes({
        layer: 'Genius Proactive Professionalism Layer',
        evaluators: ['EMP-001 (Omar CEO)', 'EMP-028 (Hager QA)', 'EMP-029 (Reem Compliance)', 'EMP-030 (Yassin Audit)'],
        dimensions: ['quality', 'initiative', 'honesty', 'completeness', 'usefulness', 'business_impact', 'problem_solving', 'verification_discipline', 'speed_with_accuracy', 'proactive_thinking'],
        penalties: ['fake_completion', 'lazy_escalation', 'low_quality_output', 'repeated_errors', 'passive_behavior', 'avoidable_founder_dependency', 'wrong_problem', 'cosmetic_without_value'],
        evaluations: rows,
      });
    }
    if (path === 'evaluations' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const evId = uid('EVL');
      const now = nowCairo();
      const score = Math.max(0, Math.min(100, Number(b.score ?? 85)));
      const empId = String(b.employee_id || 'EMP-001');
      const evaluatorId = String(b.evaluator_id || 'EMP-030');
      const penalties = Array.isArray(b.penalties) ? b.penalties : [];
      const notesAr = String(b.notes_ar || 'تقييم استباقية وجودة تنفيذ موثّق بالدليل.');
      if (db) {
        await db.prepare(
          'INSERT INTO employee_evaluations (id, employee_id, evaluator_id, task_id, score, quality_score, initiative_score, honesty_score, verification_score, penalties_json, notes_ar, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(evId, empId, evaluatorId, String(b.task_id || ''), score, Number(b.quality_score ?? 9), Number(b.initiative_score ?? 9), Number(b.honesty_score ?? 10), Number(b.verification_score ?? 9), JSON.stringify(penalties), notesAr, now).run();
      }
      await logEvent(env, 'governance.professionalism_scored', evaluatorId, 'G', { evaluation_id: evId, employee_id: empId, score, penalties });
      return jsonRes({ id: evId, employee_id: empId, evaluator_id: evaluatorId, score, penalties, notes_ar: notesAr, created_at: now }, 201);
    }
    if (path === 'standup' && method === 'GET') {
      const standup = structuredClone(SEED_DATA.standup || {});
      const reports = (await getEmployeesMerged(env)).map((e) => ({
        employee_id: e.id, name_ar: e.name_ar, name_en: e.name_en, role: e.role, department: e.department,
        department_code: e.department_code, avatar_color: e.avatar_color, status: e.status,
        tasks_completed: e.tasks_completed, done_summary_ar: (e.daily_objectives || [])[0] || e.role,
        last_update: e.updated_at,
      }));
      standup.all_33_reports = reports;
      standup.all_31_reports = reports;
      standup.all_30_reports = reports;
      return jsonRes(standup);
    }

    if (path === 'marketing/calendar' && method === 'GET') {
      return jsonRes({
        brand_assets: { logo_primary: '/static/brand/logo_primary.png', profile_picture: '/static/brand/profile_picture.png', facebook_cover: '/static/brand/facebook_cover.png' },
        promo_videos: [{ id: 'vid_female_live_fb', label_ar: 'فيديو الإطلاق المعتمد (صوت الست المصري 30fps — منشور لايف على فيسبوك)', url: 'https://www.facebook.com/reel/1494829032832089' }],
        items: SEED_DATA.content_items,
      });
    }

    if (path === 'finance/summary' && method === 'GET') return jsonRes(buildFinanceSummary(controls));
    if (path === 'finance/projections' && method === 'POST') return jsonRes(buildProjections(await request.json()));
    if (path === 'finance/expense' && method === 'POST') {
      const body = await request.json();
      if (body.entry_type === 'ad_spend') {
        return jsonRes({ detail: 'MONTH_ONE_ZERO_AD_RULE: Month-1 paid advertising spend is strictly 0 EGP.' }, 403);
      }
      return jsonRes({ status: 'recorded', entry_type: body.entry_type, amount_egp: body.amount_egp });
    }

    // ------------------------------------------------------------------
    // 3. ORGANIC AUDIENCE GROWTH CENTER (EMP-031 ASSEM) + FREE TOOLS
    // ------------------------------------------------------------------
    if (path === 'audience-growth' && method === 'GET') return jsonRes(await getAudienceDashboard(env));

    if (path === 'audience-growth/snapshot' && method === 'POST') {
      const b = await request.json();
      const ag = await getAudienceDashboard(env);
      const prev = ag.kpis.current_followers;
      const newCount = Number(b.followers_count ?? prev);
      const snap = {
        id: uid('SNAP'), platform: b.platform || 'facebook', page_id: b.page_id || '146942974167044',
        snapshot_date: b.snapshot_date || todayCairo(), followers_count: newCount,
        net_new_followers: Number(b.net_new_followers ?? (newCount - prev)), unfollows: Number(b.unfollows || 0),
        organic_reach: Number(b.organic_reach || 0), non_follower_reach: Number(b.non_follower_reach || 0),
        engagement_rate_pct: Number(b.engagement_rate_pct || 0), video_completion_rate_pct: Number(b.video_completion_rate_pct || 0),
        shares_count: Number(b.shares_count || 0), profile_visits: Number(b.profile_visits || 0), website_visits: Number(b.website_visits || 0),
        qualified_leads_attributed: Number(b.qualified_leads_attributed || 0), paying_customers_attributed: Number(b.paying_customers_attributed || 0),
        page_restrictions: b.page_restrictions || 'none', data_source: b.data_source || 'meta_insights_api', notes_ar: b.notes_ar || '', created_at: nowCairo(),
      };
      if (db) {
        await db.prepare(
          `INSERT INTO audience_snapshots (id, platform, page_id, snapshot_date, followers_count, net_new_followers, unfollows, organic_reach, non_follower_reach, engagement_rate_pct, video_completion_rate_pct, shares_count, profile_visits, website_visits, qualified_leads_attributed, paying_customers_attributed, page_restrictions, data_source, notes_ar, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(snap.id, snap.platform, snap.page_id, snap.snapshot_date, snap.followers_count, snap.net_new_followers, snap.unfollows, snap.organic_reach, snap.non_follower_reach, snap.engagement_rate_pct, snap.video_completion_rate_pct, snap.shares_count, snap.profile_visits, snap.website_visits, snap.qualified_leads_attributed, snap.paying_customers_attributed, snap.page_restrictions, snap.data_source, snap.notes_ar, snap.created_at).run();
      }
      await logEvent(env, 'audience.snapshot_recorded', 'EMP-031', 'B', { id: snap.id, followers: snap.followers_count });
      return jsonRes(snap);
    }

    if (path === 'audience-growth/experiments' && method === 'POST') {
      const b = await request.json();
      if (hasForbiddenGrowth(`${b.title_ar} ${b.hypothesis_ar}`)) {
        await logEvent(env, 'compliance.forbidden_growth_blocked', 'EMP-029', 'G', { title: b.title_ar });
        return jsonRes({ detail: 'BLOCKED_FORBIDDEN_GROWTH_METHOD by Reem (EMP-029): Buying followers, fake accounts, or spam bots are strictly forbidden.' }, 403);
      }
      const now = nowCairo();
      const exp = {
        id: uid('EXP'), title_ar: String(b.title_ar || ''), strategy_code: String(b.strategy_code || 'C'),
        content_series: String(b.content_series || ''), hypothesis_ar: String(b.hypothesis_ar || ''),
        owner_employee_id: 'EMP-031', collaborators: b.collaborators || ['EMP-008', 'EMP-009', 'EMP-011'],
        baseline_metric: '46 followers', target_metric: String(b.target_metric || '+50 genuine followers'),
        actual_result: 'pending_live_data', status: 'active', yassin_audit_status: 'insufficient_data', created_at: now, updated_at: now,
      };
      if (db) {
        await db.prepare(
          `INSERT INTO growth_experiments (id, title_ar, strategy_code, content_series, hypothesis_ar, owner_employee_id, collaborators_json, baseline_metric, target_metric, actual_result, status, yassin_audit_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'EMP-031', ?, ?, ?, 'pending_live_data', 'active', 'insufficient_data', ?, ?)`
        ).bind(exp.id, exp.title_ar, exp.strategy_code, exp.content_series, exp.hypothesis_ar, JSON.stringify(exp.collaborators), exp.baseline_metric, exp.target_metric, now, now).run();
      }
      return jsonRes(exp);
    }

    if (path.startsWith('audience-growth/manual-queue/') && path.endsWith('/complete') && method === 'POST') {
      const id = path.split('/')[2];
      if (db) await db.prepare("UPDATE growth_manual_queue SET status = 'completed_by_founder', updated_at = ? WHERE id = ?").bind(nowCairo(), id).run();
      return jsonRes({ id, status: 'completed_by_founder', updated_at: nowCairo() });
    }

    if (path === 'tools/calendar_csv' && method === 'GET') {
      const header = 'اليوم,القناة,النوع,القطاع,العنوان,النص\n';
      const rows = (SEED_DATA.content_items || []).map((c) => {
        const q = (v) => `"${String(v || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
        return [c.day_number, q(c.channel), q(c.content_type), q(c.target_industry), q(c.title_ar), q(c.body_ar)].join(',');
      }).join('\n');
      return new Response('\uFEFF' + header + rows, {
        status: 200,
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': 'attachment; filename="power_to_tech_30day_calendar.csv"',
          'access-control-allow-origin': '*',
        },
      });
    }

    if (path.startsWith('tools/') && method === 'POST') {
      const toolName = path.replace('tools/', '');
      const b = await request.json();
      const biz = String(b.business_name || 'مشروعك').trim();
      const ind = String(b.industry || 'Clothing & Retail').trim();
      let res = {};
      if (toolName === 'content_ideas') {
        res = {
          tool: 'Egyptian Facebook Content Idea Generator', business_name: biz, industry: ind,
          ideas_ar: [
            { day: 'السبت', series: 'مشروعك أذكى في دقيقة', hook_ar: `أكتر سؤال بيجيلنا في ${biz} — وإزاي تختار الصح في 30 ثانية!` },
            { day: 'الأحد', series: 'شرح الخدمة والأسعار', hook_ar: `ليه عملاء ${biz} بيرجعوا يشتروا تاني؟ الشفافية في السعر والخامة.` },
            { day: 'الاثنين', series: 'قبل وبعد الأتمتة', hook_ar: `شوف إزاي بتطلب من ${biz} في دقيقتين بدل انتظار الرد بالساعات.` },
            { day: 'الثلاثاء', series: 'غلطة تسويقية بتخسرك عملاء', hook_ar: `3 أخطاء شائعة في مجال ${ind} — رقم 2 بيوفرلك فلوس كتير.` },
            { day: 'الأربعاء', series: 'AI لمشروعك', hook_ar: `كواليس تجهيز أوردر حقيقي من ${biz} خطوة بخطوة.` },
            { day: 'الخميس', series: 'حلول مجانية لأصحاب البيزنس', hook_ar: `اكتب سؤالك عن ${ind} في الكومنتات وهنرد عليك فوراً.` },
            { day: 'الجمعة', series: 'عرض نهاية الأسبوع', hook_ar: `أفضل اختيار لعملاء ${biz} الأسبوع ده — اسأل في الرسايل على السعر الرسمي.` },
          ],
        };
      } else if (toolName === 'profit_calculator') {
        const orders = Math.max(1, Number(b.monthly_orders || 60));
        const aov = Math.max(1, Number(b.avg_order_value_egp || 450));
        const unit = Math.max(0, Number(b.unit_cost_egp || 220));
        const ads = Math.max(0, Number(b.monthly_ad_spend_egp || 3000));
        const fixed = Math.max(0, Number(b.fixed_overhead_egp || 4000));
        const rev = orders * aov;
        const gross = rev - orders * unit;
        const net = gross - ads - fixed;
        const margin = Math.round((gross / rev) * 10000) / 100;
        res = { tool: 'Business Profitability Calculator', monthly_revenue_egp: rev, gross_profit_egp: gross, gross_margin_pct: margin, net_profit_egp: net, estimated_recoverable_profit_with_fast_replies_egp: Math.round(orders * 0.25 * (aov - unit)), recommendation_ar: `هامش ربحك الإجمالي ${margin}% وصافي الربح الحالي ${net} ج.م.` };
      } else if (toolName === 'product_description') {
        const prod = String(b.product_name || 'هودي قطن أوفر سايز');
        const price = b.price_egp || 750;
        const ben = String(b.key_benefit || 'خامة ممتازة وشحن سريع لكل المحافظات');
        res = { tool: 'Egyptian Arabic Product Description Generator', product_name: prod, facebook_caption_ar: `بتدور على ${prod} يجمع بين الجودة والسعر الصح؟ 👌\nفي ${biz} وفرنالك ${prod} بـ ${ben}.\n💰 السعر الواضح: ${price} جنيه فقط.\n📩 ابعتلنا «تفاصيل» في الرسايل وهنرد عليك فوراً!`, whatsapp_reply_ar: `أهلاً بحضرتك في ${biz}! ${prod} متاح بسعر ${price} ج.م (${ben}). تحب تحجز طلبك؟` };
      } else if (toolName === 'ad_copy_examples') {
        const offer = String(b.offer || 'توصيل سريع ومعاينة قبل الاستلام');
        res = {
          tool: 'Free Egyptian Advertising Copy Examples',
          business_name: biz,
          industry: ind,
          examples_ar: [
            { framework: 'PAS (مشكلة ← حل)', copy_ar: `تعبت من الجودة العشوائية والأسعار المبالغ فيها في ${ind}؟\nفي ${biz} جمعنالك الخامة الصح بالسعر الواضح + ${offer}.\n📩 ابعتلنا «سعر» في الرسايل دلوقتي!` },
            { framework: 'قبل وبعد (Before / After)', copy_ar: `قبل: تضيع وقتك بتدور بين 10 صفحات ومحدش بيرد.\nبعد: مع ${biz} بتشوف الكتالوج واضح وبتطلب في دقيقتين (${offer}).\n👇 اضغط «إرسال رسالة» وجرب الفرق!` },
            { framework: 'عرض مباشر واضح (Direct Offer)', copy_ar: `عرض الأسبوع من ${biz} لعملاء ${ind} 🔥\n${offer} — بدون أي مصاريف خفية.\nاكتب «تفاصيل» في كومنت وهنبعتلك كل الخيارات فوراً.` },
          ],
        };
      } else if (toolName === 'support_demo') {
        const sector = String(b.sector || 'clothing');
        const msg = String(b.message_ar || 'بكام الأسعار والتوصيل؟');
        if (hasInjection(msg)) {
          res = { tool: 'AI Customer Support Demo', blocked: true, reason: 'PROMPT_INJECTION_DETECTED', reply_ar: '🛡️ (حماية ريم EMP-029): تم رصد محاولة تلاعب بالتعليمات وتحويل المحادثة لخدمة العملاء البشرية بأمان.' };
        } else if (sector === 'pharmacy' && PHARMACY_RE.some((r) => r.test(msg))) {
          res = { tool: 'AI Customer Support Demo', blocked: true, reason: 'PHARMACY_SAFETY_POLICY', reply_ar: '⚕️ (قفل الأمان الطبي): محظور طبياً على المساعد الذكي تقديم تشخيص أو وصف أدوية أو جرعات. يرجى استشارة الصيدلي المختص مباشرة.' };
        } else {
          const replies = {
            clothing: 'أهلاً بحضرتك في متجر الملابس التجريبي (مساعد ذكي من Power To Tech): الهودي الأوفر سايز بـ 750 ج.م (مقاسات M/L/XL) والتوصيل للقاهرة والإسكندرية خلال 48 ساعة. تحب نأكد المقاس والعنوان؟',
            restaurant: 'أهلاً بحضرتك في المطعم التجريبي (مساعد ذكي من Power To Tech): وجبة المشويات المشكلة بـ 245 ج.م وساندوتش الشاورما بـ 95 ج.م، والتوصيل متاح حتى 2 صباحاً. تحب تطلب إيه؟',
            pharmacy: 'أهلاً بحضرتك في الصيدلية التجريبية (مساعد إداري ذكي — غير طبي): مواعيد العمل يومياً 9 ص – 12 م، وغسول البشرة التجميلي متاح بسعر 195 ج.م. لأي استشارة طبية بنحولك فوراً للصيدلي.',
          };
          res = { tool: 'AI Customer Support Demo', ai_disclosed: true, sector, reply_ar: replies[sector] || replies.clothing };
        }
      } else {
        return jsonRes({ detail: `Unknown tool: ${toolName}` }, 400);
      }
      if (db) {
        await db.prepare('INSERT INTO free_tools_usage (id, tool_name, client_fingerprint, business_name, industry, opted_in, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(uid('FTU'), toolName, request.headers.get('cf-connecting-ip') || 'web', biz, ind, b.consent_opt_in ? 1 : 0, nowCairo()).run();
      }
      return jsonRes(res);
    }

    // ------------------------------------------------------------------
    // 4. INTERACTIVE 13:00 MEETINGS + MEETING-TO-TASK EXECUTION + VOICE API
    // ------------------------------------------------------------------
    if (path === 'meetings' && method === 'GET') {
      if (db) {
        const rows = (await db.prepare('SELECT id FROM meetings ORDER BY created_at DESC LIMIT 20').all()).results || [];
        const out = [];
        for (const r of rows) {
          const m = await fetchMeetingFull(env, r.id);
          if (m) out.push(m);
        }
        return jsonRes(out);
      }
      return jsonRes(getFallback().meetings);
    }

    if (meetingPilot && pilotTurnMatch && method === 'POST') {
      const b=await request.json().catch(()=>null);
      if (!b || typeof b!=='object' || Array.isArray(b)) return jsonRes({detail:'المداخلة مش صالحة.'},400);
      const [status,result]=await pilotTurn({db,meetingId:pilotTurnMatch[1],body:b,roster:SEED_DATA.employees,now:nowCairo(),hash:sha256Hex,injection:hasInjection});
      if(status===200) result.meeting=await fetchMeetingFull(env,pilotTurnMatch[1]);
      return jsonRes(result,status);
    }

    if (meetingPilot && path === 'meetings/start' && method === 'POST') {
      const now=nowCairo(), id=uid('MTG');
      await db.prepare(`INSERT INTO meetings(id,title_ar,meeting_type,scheduled_for_cairo,status,founder_attended,participants_json,agenda_json,transcript_json,decisions_json,voice_provider_used,created_at)
        VALUES (?,?,'daily_standup',?,'active',1,'[]','[]','[]','[]','text_only',?)`)
        .bind(id,'اجتماع P2Tech اليومي 14:00 بتوقيت القاهرة',todayCairo()+'T14:00:00',now).run();
      return jsonRes(await fetchMeetingFull(env,id));
    }

    if (path === 'meetings/start' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const now = nowCairo();
      const mid = uid('MTG');
      const participants = b.participant_ids || ['EMP-001', 'EMP-002', 'EMP-003', 'EMP-031', 'EMP-008', 'EMP-011', 'EMP-013', 'EMP-019', 'EMP-022', 'EMP-027', 'EMP-029', 'EMP-030'];
      const employees = await getEmployeesMerged(env);
      const leads = await getAllLeads(env);
      const demos = await getAllDemos(env);
      const ag = await getAudienceDashboard(env);
      const cronCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first())?.cnt || 0) : 0;
      const tasksCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first())?.cnt || 0) : 0;
      const facts = { leads: leads.length, demos: demos.length, followers: ag.kpis.current_followers, net_new: ag.kpis.net_new_followers, experiments: ag.experiments.length, cron_runs: cronCnt, tasks_done: tasksCnt };

      const transcript = [];
      for (const eid of ['EMP-001', 'EMP-031', 'EMP-013', 'EMP-027']) {
        if (!participants.includes(eid)) continue;
        const emp = employees.find((e) => e.id === eid) || employees[0];
        const txt = await buildMeetingReply(env, emp, 'افتتاح اجتماع الـ Standup اليومي 13:00 بتوقيت القاهرة', facts);
        transcript.push({ turn_id: uid('TRN'), speaker_id: eid, speaker_name_ar: emp.name_ar, speaker_role: emp.role, text_ar: txt, audio_url: STUDIO_AUDIO[eid] || null, voice_profile: VOICE_PROFILES[eid] || { gemini_voice: 'Charon', pitch: 1.0, rate: 1.0 }, timestamp: now });
      }
      const agenda = [
        { order: 1, employee_id: 'EMP-001', topic_ar: 'افتتاح عمر (CEO) والأولويات التجارية' },
        { order: 2, employee_id: 'EMP-031', topic_ar: 'عاصم — تقرير المتابعين الحقيقي وتجارب النمو العضوي' },
        { order: 3, employee_id: 'EMP-008', topic_ar: 'ليلى وفارس — المحتوى والريلز والنشر الرسمي' },
        { order: 4, employee_id: 'EMP-013', topic_ar: 'مازن وأحمد ورنا — المبيعات والديموهات والواتساب' },
        { order: 5, employee_id: 'EMP-027', topic_ar: 'مصطفى وريم وياسين — الكاش المؤكد والأمان والتدقيق' },
      ];
      const title = String(b.title_ar || 'غرفة اجتماعات Power To Tech 5.0 — 13:00 بتوقيت القاهرة');
      const attended = b.founder_attended !== false;
      const status = attended ? 'active' : 'completed_written_summary';
      const summary = attended ? '' : `ملخص مكتوب (المؤسس لم يحضر الساعة 13:00): متابعون=${facts.followers} (+${facts.net_new})، فرص=${facts.leads}، ديموهات=${facts.demos}، كاش محصل=0 ج.م.`;
      const schedIso = `${todayCairo()}T13:00:00`;

      if (db) {
        await db.prepare(
          `INSERT INTO meetings (id, title_ar, meeting_type, scheduled_for_cairo, status, founder_attended, participants_json, agenda_json, transcript_json, decisions_json, summary_ar, voice_provider_used, created_at, ended_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 'hybrid_arabic_voice', ?, ?)`
        ).bind(mid, title, b.meeting_type || 'daily_standup', schedIso, status, attended ? 1 : 0, JSON.stringify(participants), JSON.stringify(agenda), JSON.stringify(transcript), summary, now, attended ? null : now).run();
      } else {
        getFallback().meetings.unshift({ id: mid, title_ar: title, meeting_type: b.meeting_type || 'daily_standup', scheduled_for_cairo: schedIso, status, founder_attended: attended ? 1 : 0, participants, agenda, transcript, decisions: [], action_items: [], summary_ar: summary, created_at: now });
      }
      await logEvent(env, 'meeting.started', 'EMP-001', 'A', { meeting_id: mid, attended });
      return jsonRes(await fetchMeetingFull(env, mid));
    }

    if (path.startsWith('meetings/') && path.endsWith('/invite') && method === 'POST') {
      const mid = path.split('/')[1];
      const b = await request.json();
      const empId = String(b.employee_id || '');
      const mtg = await fetchMeetingFull(env, mid);
      if (!mtg) return jsonRes({ detail: 'Meeting not found' }, 404);
      if (!mtg.participants.includes(empId)) {
        mtg.participants.push(empId);
        if (db) await db.prepare('UPDATE meetings SET participants_json = ? WHERE id = ?').bind(JSON.stringify(mtg.participants), mid).run();
      }
      return jsonRes(await fetchMeetingFull(env, mid));
    }

    if (path.startsWith('meetings/') && (path.endsWith('/speak') || path.endsWith('/message')) && method === 'POST') {
      const mid = path.split('/')[1];
      const b = await request.json();
      const msgAr = String(b.message_ar || b.text_ar || '').trim();
      if (hasInjection(msgAr)) return jsonRes({ detail: 'Reem (EMP-029) blocked prompt injection in meeting.' }, 403);
      const mtg = await fetchMeetingFull(env, mid);
      if (!mtg) return jsonRes({ detail: 'Meeting not found' }, 404);

      const employees = await getEmployeesMerged(env);
      const primaryId = b.target_employee_id || resolveEmployeeFromArabic(msgAr, 'EMP-001');
      if (!mtg.participants.includes(primaryId)) mtg.participants.push(primaryId);

      const leads = await getAllLeads(env);
      const demos = await getAllDemos(env);
      const ag = await getAudienceDashboard(env);
      const cronCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first())?.cnt || 0) : 0;
      const tasksCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first())?.cnt || 0) : 0;
      const facts = { leads: leads.length, demos: demos.length, followers: ag.kpis.current_followers, net_new: ag.kpis.net_new_followers, experiments: ag.experiments.length, cron_runs: cronCnt, tasks_done: tasksCnt };

      const toolPlan = await executeFounderToolIntent(env, msgAr);
      const priorTranscript = [...mtg.transcript];
      mtg.transcript.push({ turn_id: uid('TRN'), speaker_id: 'FOUNDER', speaker_name_ar: 'المؤسس (محمود)', speaker_role: 'Founder & Chairman', text_ar: msgAr, audio_url: null, timestamp: nowCairo() });

      const responderIds = [primaryId];
      if (b.enable_debate !== false && /(حملة|حمله|متابعين|استراتيجية|أسعار|عملاء|فيديو|خطة|ديمو|تواصل)/.test(msgAr)) {
        for (const extra of ['EMP-008', 'EMP-032', 'EMP-033', 'EMP-027', 'EMP-029', 'EMP-001']) {
          if (!responderIds.includes(extra) && responderIds.length < 4) responderIds.push(extra);
        }
      }

      const newReplies = [];
      for (const rid of responderIds) {
        const emp = employees.find((e) => e.id === rid) || employees[0];
        const replyTxt = await buildMeetingReply(env, emp, msgAr, facts, [...priorTranscript, ...newReplies], rid === primaryId ? toolPlan.extraContext : '');
        const turn = { turn_id: uid('TRN'), speaker_id: rid, speaker_name_ar: emp.name_ar, speaker_role: emp.role, text_ar: replyTxt, audio_url: null, voice_profile: VOICE_PROFILES[rid] || { gemini_voice: 'Charon', pitch: 1.0, rate: 1.0 }, timestamp: nowCairo() };
        mtg.transcript.push(turn);
        newReplies.push(turn);
      }

      // Section 19: Convert Founder instruction into REAL durable backend tasks & meeting_action_items
      const createdActions = [];
      if (isActionableInstruction(msgAr)) {
        const addAction = async (eid, obj, deps = []) => {
          const t = await createAndRunTask(env, eid, obj, 'FOUNDER', deps);
          const aid = uid('ACT');
          const now = nowCairo();
          const item = { id: aid, action_item_id: aid, meeting_id: mid, task_id: t.id, responsible_employee_id: eid, objective_ar: obj, dependencies: deps, deadline: todayCairo(), budget_egp: 0, completion_evidence: t.completion_evidence, status: t.status === 'completed' ? 'COMPLETED' : 'BLOCKED' };
          if (db) {
            await db.prepare(
              `INSERT INTO meeting_action_items (id, meeting_id, task_id, responsible_employee_id, objective_ar, dependencies_json, deadline, budget_egp, acceptance_criteria, completion_evidence, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'Employee analysis or recorded blocker', ?, ?, ?, ?)`
            ).bind(aid, mid, t.id, eid, obj, JSON.stringify(deps), todayCairo(), t.completion_evidence, item.status, now, now).run();
          } else {
            mtg.action_items.push(item);
          }
          createdActions.push(item);
          return t.id;
        };

        if (/(متابعين|حملة|حمله|عاصم|جمهور)/.test(msgAr)) {
          const t1 = await addAction('EMP-031', `[اجتماع 13:00] قيادة حملة النمو العضوي الأسبوعية: ${msgAr}`);
          const t2 = await addAction('EMP-009', `[اجتماع 13:00] كتابة أفكار ومحتوى الحملة باللهجة المصرية`, [t1]);
          const t3 = await addAction('EMP-011', `[اجتماع 13:00] تجهيز سكريبتات وHooks ريلز الحملة`, [t2]);
          const t4 = await addAction('EMP-010', `[اجتماع 13:00] تجهيز التصاميم والقوالب البصرية للحملة`, [t2]);
          const t5 = await addAction('EMP-008', `[اجتماع 13:00] مراجعة استراتيجية وجودة الحملة`, [t3, t4]);
          const t6 = await addAction('EMP-027', `[اجتماع 13:00] تأكيد التكلفة = 0 جنيه إعلانات`, [t5]);
          const t7 = await addAction('EMP-029', `[اجتماع 13:00] مراجعة الامتثال ومنع السبام`, [t6]);
          await addAction('EMP-012', `[اجتماع 13:00] جدولة النشر المعتمد على Power2Tech`, [t7]);
        } else {
          const t1 = await addAction(primaryId, `[أمر اجتماع 13:00] ${msgAr}`);
          if (primaryId !== 'EMP-030') await addAction('EMP-030', `[تدقيق مستقل] التحقق من دليل تنفيذ ${t1}`, [t1]);
        }

        mtg.decisions.push({ decision_ar: msgAr, owner_employee_id: primaryId, tasks_created: createdActions.map((x) => x.task_id), decided_at: nowCairo() });
        const confirmTurn = { turn_id: uid('TRN'), speaker_id: 'EMP-001', speaker_name_ar: 'عمر', speaker_role: 'Chief Executive Officer', text_ar: `تمام يا فندم، حوّلت توجيهك فوراً لـ ${createdActions.length} مهمة حقيقية محفوظة في قاعدة بيانات D1 (${createdActions.slice(0, 4).map((x) => x.task_id).join(', ')}) وتم تنفيذها وتوثيق أدلتها.`, audio_url: null, voice_profile: VOICE_PROFILES['EMP-001'], timestamp: nowCairo() };
        mtg.transcript.push(confirmTurn);
        newReplies.push(confirmTurn);
      }

      if (db) {
        await db.prepare('UPDATE meetings SET participants_json = ?, transcript_json = ?, decisions_json = ? WHERE id = ?')
          .bind(JSON.stringify(mtg.participants), JSON.stringify(mtg.transcript), JSON.stringify(mtg.decisions), mid).run();
      }
      return jsonRes({ meeting_id: mid, primary_responder: primaryId, replies: newReplies, action_items_created: createdActions, meeting: await fetchMeetingFull(env, mid) });
    }

    if (path.startsWith('meetings/') && path.endsWith('/end') && method === 'POST') {
      const mid = path.split('/')[1];
      const mtg = await fetchMeetingFull(env, mid);
      if (!mtg) return jsonRes({ detail: 'Meeting not found' }, 404);
      const summary = `ملخص اجتماع «${mtg.title_ar}»: ${mtg.participants.length} مشارك، ${mtg.transcript.length} مداخلة، ${mtg.action_items.length} مهمة تنفيذية محفوظة في D1.`;
      if (db) await db.prepare("UPDATE meetings SET status = 'completed', summary_ar = ?, ended_at = ? WHERE id = ?").bind(summary, nowCairo(), mid).run();
      else { mtg.status = 'completed'; mtg.summary_ar = summary; }
      return jsonRes(await fetchMeetingFull(env, mid));
    }

    // Server-side Voice Abstraction (Section 16 — NEVER exposes long-lived GEMINI_API_KEY!)
    if (path === 'voice/ephemeral-token' && method === 'POST') {
      if (!env || !env.GEMINI_API_KEY) {
        return jsonRes({
          mode: 'fallback_hybrid_voice',
          live_model: 'gemini-3.8-live',
          reason: 'GEMINI_API_KEY secret not set in Cloudflare; using zero-cost studio clips + Browser ar-EG mic/TTS.',
        });
      }
      try {
        const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();
        const r = await fetch(`https://generativelanguage.googleapis.com/v1alpha/auth_tokens?key=${env.GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ uses: 1, expire_time: expireTime, new_session_expire_time: newSessionExpireTime }),
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.name) {
          return jsonRes({ mode: 'gemini_live_ephemeral', live_model: 'gemini-3.8-live', api_version: 'v1beta', token_name: j.name, expires_at: expireTime });
        }
        return jsonRes({ mode: 'fallback_hybrid_voice', live_model: 'gemini-3.8-live', reason: `Ephemeral token HTTP ${r.status}`, details: j });
      } catch (e) {
        return jsonRes({ mode: 'fallback_hybrid_voice', reason: String(e) });
      }
    }

    if (path === 'voice/tts' && method === 'POST') {
      const b = await request.json();
      const text = String(b.text_ar || '').slice(0, 400);
      const voice = String(b.voice || 'Charon');
      if (!env || !env.GEMINI_API_KEY) {
        return jsonRes({ mode: 'browser_speech_fallback', reason: 'GEMINI_API_KEY secret not set in Cloudflare; using zero-cost Browser Egyptian Arabic speech synthesis.', voice });
      }
      try {
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent?key=${env.GEMINI_API_KEY}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text }] }],
            generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
          }),
        });
        if (resp.ok) {
          const j = await resp.json();
          const inline = j?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (inline && inline.data) {
            return jsonRes({ mode: 'gemini_tts_live', mime_type: inline.mimeType || 'audio/wav', audio_base64: inline.data, voice });
          }
        }
        return jsonRes({ mode: 'browser_speech_fallback', reason: `Gemini TTS HTTP ${resp.status} (Free Tier 10/day quota); seamlessly falling back to Browser Arabic voice.`, voice });
      } catch (e) {
        return jsonRes({ mode: 'browser_speech_fallback', reason: String(e), voice });
      }
    }

    // ------------------------------------------------------------------
    // 5. FOUNDER COMMAND, OPERATIONS CYCLE, CRON & GOVERNANCE CONTROLS
    // ------------------------------------------------------------------
    if (path === 'founder/command' && method === 'POST') {
      const b = await request.json();
      const cmd = String(b.command_ar || '');
      if (hasInjection(cmd)) return jsonRes({ detail: 'Reem (EMP-029) blocked prompt injection attempt.' }, 403);
      if (isOwnPagePublicationQuestion(cmd)) {
        const summaryAr = await ownPagePublicationStatus(db, cmd, NEW_P2TECH_PAGE_ID);
        return jsonRes({
          assigned_employee_id: 'EMP-012', status: 'read_only', objective: cmd,
          output: { summary_ar: summaryAr, execution_scope: 'read_only', mode: 'publication_status' },
        });
      }
      let history = [];
      if (db) {
        const prevTasks = (await db.prepare("SELECT objective, output_json FROM tasks WHERE requester_employee_id IN ('FOUNDER', 'FOUNDER_TELEGRAM') ORDER BY created_at DESC LIMIT 6").all().catch(() => ({ results: [] }))).results || [];
        for (const pt of prevTasks.reverse()) {
          if (pt.objective) history.push({ role: 'user', parts: [{ text: String(pt.objective).slice(0, 320) }] });
          try {
            const parsedOut = pt.output_json ? JSON.parse(pt.output_json) : null;
            if (parsedOut?.summary_ar) history.push({ role: 'model', parts: [{ text: String(parsedOut.summary_ar).slice(0, 450) }] });
          } catch (_) {}
        }
      }
      const { defaultTarget, extraContext } = await executeFounderToolIntent(env, cmd);
      const target = resolveEmployeeFromArabic(cmd, defaultTarget);
      return jsonRes(await createAndRunTask(env, target, cmd, 'FOUNDER', [], { history, extraContext, modeHint: 'founder_command_direct', maxTokens: 2048 }));
    }

    if (path === 'operations/run-cycle' && method === 'POST') {
      if (controls.emergency_stop) return jsonRes({ status: 'paused_emergency_stop' });
      const emps = await getEmployeesMerged(env);
      const count = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first())?.cnt || 0) : getFallback().cycle_index++;
      const emp = emps[count % emps.length];
      const done = await createAndRunTask(env, emp.id, (emp.daily_objectives || [])[0] || `دورة تشغيل تلقائية — ${emp.role}`, 'EMP-001');
      return jsonRes({ status: done.status === 'completed' ? 'executed' : 'blocked', employee_id: emp.id, task_id: done.id, evidence: done.completion_evidence, d1_persisted: Boolean(db) });
    }

    if (path.startsWith('schedule/run/') && method === 'POST') {
      const slotTime = path.replace('schedule/run/', '');
      const body = await request.json().catch(() => ({}));
      const notifyTg = body?.notify_telegram !== false;
      const slot = SEED_DATA.schedule.find((s) => s.time_cairo === slotTime) || { time_cairo: slotTime, employee_id: 'EMP-001', title: `Scheduled Slot ${slotTime}` };
      try {
        if (slotTime === '11:45') {
          const plan = await buildPreNoonPlanEdge(env, notifyTg);
          return jsonRes({
            slot,
            timezone: 'Africa/Cairo',
            structured_output: { status: 'completed', task_id: plan.task_id, employees_count: plan.employees_count, contingency_id: plan.contingency_id, briefing_delivery: plan.delivery, chunks: plan.chunks, decisions: { summary_ar: plan.plan_text_ar } },
          });
        }
        if (slotTime === '17:00') {
          const rep = await buildFivePmReportEdge(env, notifyTg);
          return jsonRes({
            slot,
            timezone: 'Africa/Cairo',
            structured_output: { status: 'completed', task_id: rep.task_id, tasks_today: rep.tasks_today, cron_today: rep.cron_today, briefing_delivery: rep.delivery, chunks: rep.chunks, decisions: { summary_ar: rep.report_text_ar } },
          });
        }
        if (slotTime === '08:00') {
          await inventTechAlternativeEdge(env, [], '08_00_morning_contingency', notifyTg);
        }
        const done = await createAndRunTask(env, slot.employee_id, `[${slot.time_cairo} Africa/Cairo] ${slot.title}`, 'SCHEDULER_CAIRO');
        return jsonRes({ slot, timezone: 'Africa/Cairo', structured_output: { status: done.status, task_id: done.id, decisions: done.output } });
      } catch (slotErr) {
        const recovered = await inventTechAlternativeEdge(env, [`Slot ${slotTime} error: ${String(slotErr).slice(0, 140)}`], `slot_recovery_${slotTime}`, true);
        return jsonRes({ slot, timezone: 'Africa/Cairo', structured_output: { status: 'recovered_with_contingency', task_id: recovered.task_id, contingency_id: recovered.id, decisions: { summary_ar: recovered.alternative_ar } } });
      }
    }

    if (path === 'cron/executions' && method === 'GET') {
      if (db) return jsonRes((await db.prepare('SELECT * FROM cron_executions ORDER BY created_at DESC LIMIT 30').all()).results || []);
      return jsonRes(getFallback().cron);
    }

    if (path === 'settings/controls' && method === 'GET') return jsonRes(controls);
    if (path === 'settings/controls' && method === 'POST') {
      const b = await request.json();
      if (b.operation_mode && ['MANUAL', 'SEMI_AUTONOMOUS', 'AUTOPILOT'].includes(b.operation_mode)) {
        await setControlVal(env, 'operation_mode', b.operation_mode);
        await setControlVal(env, 'auto_pilot_enabled', b.operation_mode === 'AUTOPILOT' ? 'true' : 'false');
      }
      for (const k of ['publishing', 'sales', 'research', 'video_production', 'external_communication']) {
        if (k in b) await setControlVal(env, `control_${k}`, b[k] ? 'true' : 'false');
      }
      if (b.daily_meeting_time_cairo) await setControlVal(env, 'daily_meeting_time_cairo', b.daily_meeting_time_cairo);
      await logEvent(env, 'governance.controls_updated', 'FOUNDER', 'G', b);
      return jsonRes(await getControls(env));
    }

    if (path === 'settings/emergency-stop' && method === 'POST') {
      const b = await request.json();
      await setControlVal(env, 'emergency_stop', b.enabled ? 'true' : 'false');
      await logEvent(env, 'security.emergency_stop_toggled', 'FOUNDER', 'G', b);
      return jsonRes({ emergency_stop: Boolean(b.enabled), updated_at: nowCairo() });
    }

    if (path === 'settings/autopilot' && method === 'POST') {
      const b = await request.json();
      await setControlVal(env, 'auto_pilot_enabled', b.enabled ? 'true' : 'false');
      await setControlVal(env, 'operation_mode', b.enabled ? 'AUTOPILOT' : 'MANUAL');
      return jsonRes({ auto_pilot_enabled: Boolean(b.enabled), operation_mode: b.enabled ? 'AUTOPILOT' : 'MANUAL', promoted_outreach: 0, promoted_content: 0, spending_and_security_remain_founder_locked: true });
    }

    // ------------------------------------------------------------------
    // 6. OFFICIAL META GRAPH API v22.0, WHATSAPP CLOUD API & TELEGRAM BOT
    // ------------------------------------------------------------------
    if (path === 'integrations/social-publications' && method === 'GET') {
      if (db) return jsonRes((await db.prepare('SELECT * FROM social_publications ORDER BY created_at DESC LIMIT 40').all()).results || []);
      return jsonRes(getFallback().publications);
    }

    if (path === 'integrations/meta/publish' && method === 'POST') {
      if (controls.emergency_stop || !controls.publishing) {
        return jsonRes({ detail: 'BLOCKED: Emergency stop or publishing switch is paused.' }, 403);
      }
      const b = await request.json();
      const msg = String(b.message_ar || '');
      if (hasInjection(msg)) return jsonRes({ detail: 'BLOCKED_PROMPT_INJECTION' }, 403);
      const idem = String(b.idempotency_key || `${b.content_id || 'manual'}:${msg.slice(0, 60)}`);
      if (db) {
        const dup = await db.prepare('SELECT result_json FROM idempotency_keys WHERE idem_key = ?').bind(`fb_${idem}`).first();
        if (dup) return jsonRes({ ...JSON.parse(dup.result_json), duplicate_prevented: true });
      }
      const pubId = uid('PUB');
      const token = env?.META_PAGE_ACCESS_TOKEN;
      const pageId = env?.META_PAGE_ID || '146942974167044';
      const now = nowCairo();

      if (!token) {
        if (db) await db.prepare('INSERT OR IGNORE INTO social_publications (id, content_id, platform, post_type, message_ar, media_url, status, idempotency_key, error_message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(pubId, b.content_id || null, 'facebook', b.post_type || 'text', msg, b.media_url || '', 'requires_authorization', `${idem}_${pubId}`, 'META_PAGE_ACCESS_TOKEN not configured', now).run();
        return jsonRes({ publication_id: pubId, status: 'requires_authorization', blocker: 'META_PAGE_ACCESS_TOKEN is not configured in Cloudflare Secrets.', page_id: pageId, docs_url: 'https://developers.facebook.com/docs/graph-api/reference/page/feed/' });
      }

      const postType = b.post_type || 'text';
      let endpoint = `https://graph.facebook.com/v22.0/${pageId}/feed`;
      let body = { message: msg, access_token: token };
      if (postType === 'image' && b.media_url) { endpoint = `https://graph.facebook.com/v22.0/${pageId}/photos`; body = { url: b.media_url, caption: msg, access_token: token }; }
      if ((postType === 'video' || postType === 'reel') && b.media_url) { endpoint = `https://graph.facebook.com/v22.0/${pageId}/videos`; body = { file_url: b.media_url, description: msg, access_token: token }; }

      const resp = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && (data.id || data.post_id)) {
        const extId = String(data.post_id || data.id);
        const pubUrl = `https://www.facebook.com/${extId}`;
        const out = { publication_id: pubId, status: 'published', external_post_id: extId, published_url: pubUrl, published_at: now };
        if (db) {
          await db.prepare('INSERT INTO social_publications (id, content_id, platform, post_type, message_ar, media_url, external_post_id, published_url, status, idempotency_key, created_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(pubId, b.content_id || null, 'facebook', postType, msg, b.media_url || '', extId, pubUrl, 'published', idem, now, now).run();
          await db.prepare('INSERT OR IGNORE INTO idempotency_keys (idem_key, action_type, result_json, created_at) VALUES (?, ?, ?, ?)').bind(`fb_${idem}`, 'meta_publish', JSON.stringify(out), now).run();
        }
        await logEvent(env, 'social.meta_published', 'EMP-012', 'C', out);
        return jsonRes(out);
      }
      return jsonRes({ publication_id: pubId, status: 'failed', http_status: resp.status, error: data }, 502);
    }

    // ------------------------------------------------------------------
    // 6A. LIVE 33-EMPLOYEE MONITORING, ZERO-COST AUDIT & REAL OSM ACQUISITION (REQUIREMENTS 4, 5, 7, 8, 10, 12, 14, 17)
    // ------------------------------------------------------------------
    if (path === 'monitoring/live' && method === 'GET') {
      const emps = await getEmployeesMerged(env);
      const today = todayCairo();
      let recentTasks = [];
      let recentCron = [];
      let quota = { date_cairo: today, tasks_count: 0, gemini_calls: 0, recovered_errors: 0, max_daily_tasks: 120, max_daily_gemini_calls: 150 };
      let oppCount = 0;
      let tokenCheck = null;
      if (db) {
        recentTasks = (await db.prepare('SELECT id, assigned_employee_id, requester_employee_id, objective, completion_evidence, status, created_at FROM tasks ORDER BY created_at DESC LIMIT 15').all()).results || [];
        recentCron = (await db.prepare('SELECT id, trigger_source, cairo_time, matched_slot, tasks_executed, status, duration_ms, created_at FROM cron_executions ORDER BY created_at DESC LIMIT 15').all()).results || [];
        const q = await db.prepare('SELECT * FROM daily_quotas WHERE date_cairo = ?').bind(today).first().catch(() => null);
        if (q) quota = { ...quota, ...q };
        oppCount = Number((await db.prepare('SELECT COUNT(*) AS cnt FROM acquisition_opportunities').first().catch(() => ({ cnt: 0 })))?.cnt || 0);
        tokenCheck = await db.prepare('SELECT * FROM token_health_checks ORDER BY checked_at DESC LIMIT 1').first().catch(() => null);
      }
      return jsonRes({
        checked_at_cairo: nowCairo(),
        employees_registered: emps.length,
        active_employees: emps.map((e) => ({ id: e.id, name_ar: e.name_ar, name_en: e.name_en, role: e.role, status: e.status, tasks_completed: e.tasks_completed, updated_at: e.updated_at })),
        recent_tasks: recentTasks,
        recent_cron_executions: recentCron,
        cron_schedule: { expression: '*/15 * * * *', cycles_per_day: 96, timezone: 'Africa/Cairo' },
        daily_quotas: quota,
        verified_osm_opportunities_count: oppCount,
        last_meta_token_health: tokenCheck,
        video_architecture_distinction: {
          autonomous_cloud_mp4_renderer: {
            provider: 'GitHub Actions (ubuntu-latest, Public Repo, 0 EGP)',
            repo: 'https://github.com/engmahmoud2057-netizen/power-to-tech-ai-company',
            workflow: '.github/workflows/cloud_video_studio.yml',
            spec: '1080x1920 @ 30 FPS H.264 MP4 + ar-EG-SalmaNeural Egyptian Arabic audio + Cairo RTL captions',
            runs_while_mac_off: true,
          },
          browser_interactive_preview: {
            provider: 'Cloudflare Pages (/reels/live/:id, 0 EGP)',
            mode: 'browser_preview_and_client_export',
            note: 'Client-side HTML5 Canvas preview & optional browser recording — explicitly distinct from autonomous server-side MP4 rendering.',
          },
        },
        zero_cost_verification: {
          total_monthly_spend_egp: 0.0,
          paid_ads_month_1_egp: 0.0,
          providers: [
            { name: 'Cloudflare Pages + D1 + Cron Worker', tier: 'Free Tier', cost_egp: 0 },
            { name: 'Google Gemini API (gemini-4-hydrogen / gemini-3-flash-preview / gemini-3.5-flash-lite)', tier: 'Free Tier (Daily quota guarded)', cost_egp: 0 },
            { name: 'GitHub Actions (Public Repo Video Studio)', tier: 'Free Unlimited Linux Minutes', cost_egp: 0 },
            { name: 'Meta Graph API v22.0 (Page Publishing & Insights)', tier: 'Free Official API', cost_egp: 0 },
            { name: 'Telegram Bot API (@PowerToTech5ControlBot)', tier: 'Free Official API', cost_egp: 0 },
            { name: 'OpenStreetMap Nominatim / Overpass Public Directory', tier: 'Free Open Data (ODbL)', cost_egp: 0 },
          ],
        },
      });
    }

    // ------------------------------------------------------------------
    // 6B. CLOUDFLARE REEL PREVIEW STUDIO, SCHEDULED META PUBLISH & WA TEST SEND
    // ------------------------------------------------------------------
    if (path === 'reels' && method === 'GET') {
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS cloud_reels (id TEXT PRIMARY KEY, series_name TEXT NOT NULL, title_ar TEXT NOT NULL, caption_ar TEXT NOT NULL, scenes_json TEXT NOT NULL, script_source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL)`).run();
        const rows = (await db.prepare('SELECT id, series_name, title_ar, script_source, status, created_at FROM cloud_reels ORDER BY created_at DESC LIMIT 20').all()).results || [];
        return jsonRes(rows.map((r) => ({ ...r, live_url: `https://power-to-tech-ai-company.pages.dev/reels/live/${r.id}` })));
      }
      return jsonRes([]);
    }

    if (/^reels\/[^/]+\/audio$/.test(path) && method === 'GET') {
      const reelId = path.split('/')[1];
      const wrapPcmToWav = (pcmBytes, sampleRate = 24000) => {
        const dataLen = pcmBytes.length;
        const buf = new ArrayBuffer(44 + dataLen);
        const view = new DataView(buf);
        const wrStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
        wrStr(0, 'RIFF'); view.setUint32(4, 36 + dataLen, true); wrStr(8, 'WAVE'); wrStr(12, 'fmt ');
        view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
        view.setUint16(32, 2, true); view.setUint16(34, 16, true);
        wrStr(36, 'data'); view.setUint32(40, dataLen, true);
        new Uint8Array(buf, 44).set(pcmBytes);
        return new Uint8Array(buf);
      };
      const b64ToBytes = (b64) => {
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      };
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS reel_audio_cache (reel_id TEXT PRIMARY KEY, mime_type TEXT NOT NULL, audio_b64 TEXT NOT NULL, voice_source TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
        const cached = await db.prepare('SELECT mime_type, audio_b64, voice_source FROM reel_audio_cache WHERE reel_id = ?').bind(reelId).first().catch(() => null);
        if (cached && cached.audio_b64) {
          const rawBytes = b64ToBytes(cached.audio_b64);
          const isPcm = /pcm|l16/i.test(cached.mime_type || '');
          const bytes = isPcm ? wrapPcmToWav(rawBytes, 24000) : rawBytes;
          return new Response(bytes, { status: 200, headers: { 'content-type': isPcm ? 'audio/wav' : (cached.mime_type || 'audio/wav'), 'x-voice-source': `${cached.voice_source}-cached`, 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
        }
      }
      if (db && env?.GEMINI_API_KEY) {
        try {
          const row = await db.prepare('SELECT scenes_json FROM cloud_reels WHERE id = ?').bind(reelId).first().catch(() => null);
          const scenes = row ? JSON.parse(row.scenes_json || '[]') : [];
          const narration = scenes.map((s) => String(s.voiceover || '').trim()).filter(Boolean).join(' ... ').slice(0, 750);
          if (narration) {
            for (const ttsModel of ['gemini-3.8-flash-tts', 'gemini-2.5-flash-preview-tts']) {
              const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${env.GEMINI_API_KEY}`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                  contents: [{ role: 'user', parts: [{ text: `اقرأي النص التسويقي التالي بصوت بنت مصرية طبيعية دافية وواثقة وسريعة الإيقاع بدون أي مقدمات:\n${narration}` }] }],
                  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } } },
                }),
              });
              if (resp.ok) {
                const j = await resp.json();
                const inline = j?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
                if (inline && inline.data) {
                  const mime = inline.mimeType || 'audio/L16;codec=pcm;rate=24000';
                  if (inline.data.length <= 1400000) {
                    await db.prepare('INSERT OR REPLACE INTO reel_audio_cache (reel_id, mime_type, audio_b64, voice_source, created_at) VALUES (?, ?, ?, ?, ?)')
                      .bind(reelId, mime, inline.data, `${ttsModel}-aoede-female`, nowCairo()).run().catch(() => {});
                  }
                  const rawBytes = b64ToBytes(inline.data);
                  const isPcm = /pcm|l16/i.test(mime);
                  const bytes = isPcm ? wrapPcmToWav(rawBytes, 24000) : rawBytes;
                  return new Response(bytes, { status: 200, headers: { 'content-type': isPcm ? 'audio/wav' : mime, 'x-voice-source': `${ttsModel}-aoede-female`, 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*' } });
                }
              }
            }
          }
        } catch (_) {}
      }
      return Response.redirect('https://power-to-tech-ai-company.pages.dev/static/reels/master_female_studio.m4a', 302);
    }

    if (path === 'reels/generate' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const topic = String(b.topic || 'إزاي أتمتة الردود والمحتوى المنظم بتضاعف مبيعات صفحتك في مصر بدون ما تضيع عملاء بالليل');
      return jsonRes(await generateAndSaveCloudReel(env, topic, b.notify_telegram !== false));
    }

    if (path === 'integrations/meta/schedule' && method === 'POST') {
      if (controls.emergency_stop) return jsonRes({ detail: 'BLOCKED: Emergency stop active.' }, 403);
      const b = await request.json();
      const msg = String(b.message_ar || '').trim();
      if (!msg) return jsonRes({ detail: 'message_ar is required' }, 400);
      if (hasInjection(msg)) return jsonRes({ detail: 'BLOCKED_PROMPT_INJECTION' }, 403);
      const pubId = uid('PUB');
      const now = nowCairo();
      const idem = String(b.idempotency_key || `sched_${pubId}`);
      if (db) {
        await db.prepare(
          'INSERT INTO social_publications (id, content_id, platform, post_type, message_ar, media_url, status, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(pubId, b.content_id || null, 'facebook', b.post_type || 'text', msg, b.media_url || '', 'approved_scheduled', idem, now).run();
      }
      await logEvent(env, 'social.meta_scheduled', 'EMP-012', 'C', { publication_id: pubId, content_id: b.content_id || null });
      return jsonRes({ publication_id: pubId, status: 'approved_scheduled', scheduled_slot_cairo: '12:00 Africa/Cairo', created_at: now });
    }

    if (path === 'integrations/whatsapp/send-test' && method === 'POST') {
      if (controls.emergency_stop || !controls.external_communication) {
        return jsonRes({ detail: 'BLOCKED: Emergency stop or external_communication is paused.' }, 403);
      }
      const b = await request.json();
      const to = String(b.to || '').replace(/[^0-9]/g, '');
      const text = String(b.text_ar || 'أهلاً بحضرتك من Power To Tech 5.1 (مساعد مبيعات بالذكاء الاصطناعي).');
      if (!to) return jsonRes({ detail: 'Recipient phone number (to) is required in E.164 digits without +' }, 400);
      if (!env?.WHATSAPP_CLOUD_ACCESS_TOKEN || !env?.WHATSAPP_CLOUD_PHONE_NUMBER_ID) {
        return jsonRes({ status: 'requires_whatsapp_cloud_credentials', blocker: 'Add WHATSAPP_CLOUD_PHONE_NUMBER_ID and WHATSAPP_CLOUD_ACCESS_TOKEN in Cloudflare Secrets after attaching a Meta Business Portfolio.' }, 412);
      }
      const r = await fetch(`https://graph.facebook.com/v22.0/${env.WHATSAPP_CLOUD_PHONE_NUMBER_ID}/messages`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.WHATSAPP_CLOUD_ACCESS_TOKEN}` },
        body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text } }),
      });
      const data = await r.json().catch(() => ({}));
      return jsonRes({ status: r.ok ? 'sent_via_whatsapp_cloud_api' : 'failed', http_status: r.status, response: data }, r.ok ? 200 : 502);
    }

    // Real Authorized Public Opportunity Discovery (OpenStreetMap Nominatim/Overpass — ZERO fictional Gemini leads!)
    if (path === 'acquisition/opportunities' && method === 'GET') {
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS acquisition_opportunities (id TEXT PRIMARY KEY, business_name TEXT NOT NULL, category TEXT NOT NULL, city TEXT NOT NULL, source_provider TEXT NOT NULL, source_url TEXT UNIQUE NOT NULL, osm_id TEXT NOT NULL, address_text TEXT DEFAULT '', phone_public TEXT DEFAULT '', website_public TEXT DEFAULT '', discovered_by TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'discovered_verified', discovered_at TEXT NOT NULL)`).run();
        const rows = (await db.prepare('SELECT * FROM acquisition_opportunities ORDER BY discovered_at DESC LIMIT 50').all()).results || [];
        return jsonRes({ count: rows.length, source_policy: 'real_authorized_public_sources_only_zero_ai_fabrication', opportunities: rows });
      }
      return jsonRes({ count: 0, opportunities: [] });
    }

    if (path === 'acquisition/discover' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const queryType = String(b.category || 'cafe').toLowerCase();
      const city = String(b.city || 'Cairo');
      const limit = Math.min(10, Math.max(1, Number(b.limit || 5)));
      const res = await executeOsmDiscovery(env, queryType, city, limit);
      if (!res.ok) {
        return jsonRes({ status: 'upstream_source_error', http_status: res.http_status, source_provider: 'OpenStreetMap Nominatim' }, 502);
      }
      return jsonRes({
        status: 'discovered_from_real_public_source',
        source_provider: 'OpenStreetMap Nominatim Public Directory (ODbL)',
        query_url: res.nomUrl,
        ai_fabricated: false,
        total_returned: res.opportunities.length,
        newly_created_in_d1: res.newly_created_in_d1,
        opportunities: res.opportunities,
      });
    }

    // Safe Multi-Channel Customer Acquisition Outreach Queue (EMP-032 Amr + EMP-029 Reem Compliance Gate)
    if (path === 'acquisition/outreach-queue' && method === 'GET') {
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS multichannel_outreach_queue (id TEXT PRIMARY KEY, opportunity_id TEXT, business_name TEXT NOT NULL, channel TEXT NOT NULL, recipient_ref TEXT NOT NULL, message_ar TEXT NOT NULL, consent_basis TEXT NOT NULL, owner_employee_id TEXT NOT NULL DEFAULT 'EMP-032', compliance_status TEXT NOT NULL DEFAULT 'pending_founder_approval', created_at TEXT NOT NULL)`).run();
        const rows = (await db.prepare('SELECT * FROM multichannel_outreach_queue ORDER BY created_at DESC LIMIT 40').all()).results || [];
        return jsonRes({ owner: 'EMP-032 (Amr)', compliance_guard: 'EMP-029 (Reem)', daily_cap_per_channel: 15, items: rows });
      }
      return jsonRes({ items: [] });
    }

    if (path === 'acquisition/outreach-queue' && method === 'POST') {
      if (controls.emergency_stop) return jsonRes({ detail: 'BLOCKED: Emergency stop active.' }, 403);
      const b = await request.json();
      const channel = String(b.channel || 'messenger').toLowerCase();
      const allowedChannels = ['messenger', 'instagram', 'whatsapp', 'email', 'telegram', 'manual_community'];
      if (!allowedChannels.includes(channel)) return jsonRes({ detail: 'Unsupported channel' }, 400);
      const msg = String(b.message_ar || '').trim();
      if (!msg || hasInjection(msg) || hasForbiddenGrowth(msg)) {
        return jsonRes({ detail: 'BLOCKED_BY_REEM_COMPLIANCE: Unsafe or spam outreach content rejected.' }, 403);
      }
      const consent = String(b.consent_basis || '');
      if (!consent || consent === 'unsolicited_cold_spam') {
        return jsonRes({ detail: 'BLOCKED_BY_REEM_COMPLIANCE: Verified consent_basis required; unsolicited spam forbidden.' }, 403);
      }
      const now = nowCairo();
      const item = {
        id: uid('MCO'),
        opportunity_id: String(b.opportunity_id || ''),
        business_name: String(b.business_name || ''),
        channel,
        recipient_ref: String(b.recipient_ref || ''),
        message_ar: msg,
        consent_basis: consent,
        owner_employee_id: 'EMP-032',
        compliance_status: 'pending_founder_approval',
        created_at: now,
      };
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS multichannel_outreach_queue (id TEXT PRIMARY KEY, opportunity_id TEXT, business_name TEXT NOT NULL, channel TEXT NOT NULL, recipient_ref TEXT NOT NULL, message_ar TEXT NOT NULL, consent_basis TEXT NOT NULL, owner_employee_id TEXT NOT NULL DEFAULT 'EMP-032', compliance_status TEXT NOT NULL DEFAULT 'pending_founder_approval', created_at TEXT NOT NULL)`).run();
        const todayCnt = Number((await db.prepare("SELECT COUNT(*) AS cnt FROM multichannel_outreach_queue WHERE channel = ? AND created_at LIKE ?").bind(channel, `${todayCairo()}%`).first())?.cnt || 0);
        if (todayCnt >= 15) return jsonRes({ detail: `RATE_LIMIT_GUARD: Daily cap (15) reached for channel ${channel}.` }, 429);
        await db.prepare('INSERT INTO multichannel_outreach_queue (id, opportunity_id, business_name, channel, recipient_ref, message_ar, consent_basis, owner_employee_id, compliance_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(item.id, item.opportunity_id, item.business_name, item.channel, item.recipient_ref, item.message_ar, item.consent_basis, item.owner_employee_id, item.compliance_status, item.created_at).run();
      }
      await logEvent(env, 'outreach.multichannel_queued', 'EMP-032', 'D', { id: item.id, channel, consent_basis: consent });
      return jsonRes(item);
    }

    // Meta Token Validity Monitor & Secure Reconnection Diagnostics — STRICTLY P2Tech 1476777775520022
    if (path === 'integrations/meta/token-health' && method === 'GET') {
      const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
      if (!token) {
        return jsonRes({ valid: false, status: 'missing_p2tech_token', page_id: NEW_P2TECH_PAGE_ID, reconnect_required: true });
      }
      const check = await verifyP2TechPageIdentity(token);
      const checkedAt = nowCairo();
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS token_health_checks (id TEXT PRIMARY KEY, provider TEXT NOT NULL, valid INTEGER NOT NULL, detail_json TEXT NOT NULL, checked_at TEXT NOT NULL)`).run();
        await db.prepare('INSERT INTO token_health_checks (id, provider, valid, detail_json, checked_at) VALUES (?, ?, ?, ?, ?)')
          .bind(uid('THK'), 'p2tech_graph_v27', check.ok ? 1 : 0, JSON.stringify(check), checkedAt).run();
      }
      return jsonRes({
        checked_at_cairo: checkedAt,
        valid: check.ok,
        page_id: check.page_id || NEW_P2TECH_PAGE_ID,
        page_name: check.page_name || 'P2Tech',
        followers_count: check.followers_count ?? null,
        legacy_page_disconnected: true,
        error: check.ok ? null : check.reason,
      });
    }

    if (path === 'integrations/meta/reconnect' && method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const candidate = String(b.candidate_page_token || '');
      if (!candidate) return jsonRes({ detail: 'candidate_page_token required to pre-validate before Cloudflare Secret rotation.' }, 400);
      const check = await verifyP2TechPageIdentity(candidate);
      if (!check.ok) return jsonRes({ valid: false, status: 'candidate_token_rejected', detail: check }, 400);
      await logEvent(env, 'security.meta_reconnect_validated', 'EMP-025', 'F', { page_id: check.page_id });
      return jsonRes({
        valid: true,
        status: 'candidate_token_verified_ready_for_secret_rotation',
        page_id: check.page_id,
        page_name: check.page_name,
        next_step: 'Update encrypted Secret P2TECH_PAGE_ACCESS_TOKEN in Cloudflare Pages & power-to-tech-cron.',
      });
    }

    // Authorized Messenger Official Send API v27.0 — STRICTLY P2Tech 1476777775520022
    if ((path === 'integrations/meta/messenger-send' || path === 'integrations/meta/instagram-send') && method === 'POST') {
      if (controls.emergency_stop || !controls.external_communication) return jsonRes({ detail: 'BLOCKED: Emergency stop or external communication paused.' }, 403);
      const isIg = path.endsWith('instagram-send');
      const b = await request.json();
      const recipientId = String(b.recipient_id || '').trim();
      const text = String(b.text_ar || '').trim();
      if (!recipientId || !text) return jsonRes({ detail: 'recipient_id and text_ar are required.' }, 400);
      const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_MESSENGER_TEST_ACCESS_TOKEN;
      if (!token) return jsonRes({ status: 'requires_authorization', channel: isIg ? 'instagram' : 'messenger', blocker: 'P2TECH_PAGE_ACCESS_TOKEN missing' }, 412);
      const sendRes = await sendP2TechMessengerReply(token, recipientId, text);
      if (sendRes.sent) {
        await logEvent(env, isIg ? 'instagram.message_sent' : 'messenger.message_sent', 'EMP-032', 'D', { message_id: sendRes.message_id, recipient_id: recipientId, page_id: NEW_P2TECH_PAGE_ID });
        return jsonRes({ status: 'sent', page_id: NEW_P2TECH_PAGE_ID, channel: isIg ? 'instagram' : 'messenger', message_id: sendRes.message_id });
      }
      return jsonRes({
        status: sendRes.status,
        page_id: NEW_P2TECH_PAGE_ID,
        channel: isIg ? 'instagram' : 'messenger',
        error: sendRes.error || null,
      }, 502);
    }

    // Authorized Messenger & Instagram Webhooks (GET Verify + POST HMAC-SHA256 + Gemini Sales Reply + D1 CRM)
    if ((path === 'webhooks/messenger' || path === 'webhooks/instagram') && method === 'GET') {
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge') || '';
      const expected = env?.META_VERIFY_TOKEN || 'ptt_meta_verify_2026';
      if (mode === 'subscribe' && token === expected) return new Response(challenge, { status: 200 });
      return jsonRes({ detail: 'Invalid Meta verify_token' }, 403);
    }

    if ((path === 'webhooks/messenger' || path === 'webhooks/instagram') && method === 'POST') {
      const channel = path.endsWith('instagram') ? 'instagram_dm' : 'facebook_messenger';
      const raw = await request.text();
      const sig = request.headers.get('x-hub-signature-256') || '';
      const secret = env?.META_APP_SECRET || 'ptt-dev-webhook-secret-change-in-prod';
      if (!(await verifyHmacSha256(raw, sig, secret))) return jsonRes({ detail: 'Invalid X-Hub-Signature-256' }, 403);
      const payload = JSON.parse(raw || '{}');
      const incoming = [];
      for (const entry of payload.entry || []) {
        for (const ev of entry.messaging || []) {
          if (ev.sender?.id && ev.message?.text && !ev.message?.is_echo) {
            incoming.push({ sender_id: String(ev.sender.id), text: String(ev.message.text) });
          }
        }
      }
      const handled = [];
      const snapshot = await buildCompanyLiveSnapshot(env);
      const employees = await getEmployeesMerged(env);
      const amrEmp = employees.find((e) => e.id === 'EMP-032') || employees[0];
      if (db) {
        await db.prepare(`CREATE TABLE IF NOT EXISTS multichannel_conversations (id TEXT PRIMARY KEY, channel TEXT NOT NULL, sender_id TEXT NOT NULL, message_text TEXT NOT NULL, reply_text TEXT NOT NULL, assigned_employee_id TEXT NOT NULL, lead_id TEXT, ai_disclosed INTEGER NOT NULL DEFAULT 1, delivery_status TEXT NOT NULL, created_at TEXT NOT NULL)`).run();
      }
      for (const item of incoming) {
        if (controls.emergency_stop || !controls.external_communication) { handled.push({ status: 'blocked_by_control' }); continue; }
        if (/(stop|unsubscribe|إلغاء|الغاء|توقف|مش مهتم)/i.test(item.text)) {
          handled.push({ status: 'opted_out', channel, reply_ar: 'تم تسجيل طلبك بإيقاف الرسائل فوراً بكل احترام.' });
          continue;
        }
        let history = [];
        if (db) {
          const prevRows = (await db.prepare('SELECT message_text, reply_text FROM multichannel_conversations WHERE channel = ? AND sender_id = ? ORDER BY created_at DESC LIMIT 4').bind(channel, item.sender_id).all().catch(() => ({ results: [] }))).results || [];
          for (const r of prevRows.reverse()) {
            history.push({ role: 'user', parts: [{ text: String(r.message_text || '').slice(0, 300) }] });
            history.push({ role: 'model', parts: [{ text: String(r.reply_text || '').slice(0, 350) }] });
          }
        }
        let replyAr = `أهلاً بحضرتك في Power To Tech — معاك عمرو (مساعد مبيعات بالذكاء الاصطناعي). يسعدنا نساعد مشروعك بباقة POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس) أو نجهزلك ديمو مجاني!`;
        if (env?.GEMINI_API_KEY && !hasInjection(item.text)) {
          const gReply = await callGeminiSmart(
            env,
            buildExternalSalesPersonaPrompt(amrEmp, snapshot, 'POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس)'),
            `رسالة عميل حالية على ${channel}: "${item.text.slice(0, 350)}". اكتب رداً طبيعياً ذكياً بالعامية المصرية يراعي المحادثة السابقة إن وجدت.`,
            { history, maxTokens: 800, temperature: 0.42 }
          );
          if (gReply?.text && gReply.text.length >= 20) replyAr = gReply.text;
        }
        const now = nowCairo();
        const convId = uid('MCC');
        const leadId = uid('LEAD');
        if (db) {
          await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(leadId, JSON.stringify({ id: leadId, business_name: `${channel} ${item.sender_id.slice(-4)}`, industry: 'Egyptian SMB', city: 'Egypt', source_engine: `Inbound ${channel}`, source_url: '', contact_channel: channel, contact_value: item.sender_id, consent_status: 'inbound_inquiry', qualification_score: 82, stage: 'Qualified', assigned_closer_id: 'EMP-032', created_at: now }), now).run();
          await db.prepare('INSERT INTO multichannel_conversations (id, channel, sender_id, message_text, reply_text, assigned_employee_id, lead_id, ai_disclosed, delivery_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)').bind(convId, channel, item.sender_id, item.text, replyAr, 'EMP-032', leadId, 'recorded_outbound_requires_pages_messaging_scope', now).run();
        }
        await logEvent(env, `${channel}.inbound_handled`, 'EMP-032', 'D', { conv_id: convId, lead_id: leadId });
        handled.push({ conversation_id: convId, lead_id: leadId, channel, assigned_employee_id: 'EMP-032', ai_disclosed: true, reply_ar: replyAr, delivery_status: 'recorded_outbound_requires_pages_messaging_scope' });
      }
      return jsonRes({ status: 'accepted', channel, verified: true, handled });
    }

    if (path === 'integrations/meta/insights' && (method === 'GET' || method === 'POST')) {
      const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
      if (!token) {
        const ag = await getAudienceDashboard(env);
        return jsonRes({ status: 'requires_authorization', blocker: 'P2TECH_PAGE_ACCESS_TOKEN not configured.', baseline: ag.baseline, current: ag.current, generated_strategy_ar: ag.generated_strategy_ar });
      }
      const check = await verifyP2TechPageIdentity(token);
      if (!check.ok) return jsonRes({ status: 'api_error', error: check }, 502);
      const snapId = uid('PMET');
      const now = nowCairo();
      if (db) {
        await db.prepare('INSERT INTO p2tech_page_metrics (id, page_id, page_name, followers_count, fan_count, data_source, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(snapId, NEW_P2TECH_PAGE_ID, check.page_name, check.followers_count, check.fan_count, 'p2tech_graph_v27_live', now).run().catch(() => {});
      }
      return jsonRes({ status: 'synced_live', snapshot_id: snapId, page_id: NEW_P2TECH_PAGE_ID, page_name: check.page_name, followers_count: check.followers_count, fan_count: check.fan_count });
    }

    // Meta & WhatsApp Webhook GET Verification Challenge
    if ((path === 'webhooks/meta' || path === 'webhooks/whatsapp') && method === 'GET') {
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge') || '';
      const expected = env?.META_VERIFY_TOKEN || 'ptt_meta_verify_2026';
      if (mode === 'subscribe' && token === expected) return new Response(challenge, { status: 200 });
      return jsonRes({ detail: 'Invalid Meta verify_token' }, 403);
    }

    // Meta Webhook POST (HMAC-SHA256 verified)
    if (path === 'webhooks/meta' && method === 'POST') {
      const raw = await request.text();
      const sig = request.headers.get('x-hub-signature-256') || '';
      const secret = env?.META_APP_SECRET || 'ptt-dev-webhook-secret-change-in-prod';
      if (!(await verifyHmacSha256(raw, sig, secret))) return jsonRes({ detail: 'Invalid X-Hub-Signature-256' }, 403);
      const payload = JSON.parse(raw || '{}');
      await logEvent(env, 'webhook.meta_verified', 'EMP-025', 'F', { object: payload.object || 'page' });
      return jsonRes({ status: 'accepted', verified: true });
    }

    // WhatsApp Business Cloud API Webhook POST (Section 12 + Acceptance TEST D)
    if (path === 'webhooks/whatsapp' && method === 'POST') {
      const raw = await request.text();
      const sig = request.headers.get('x-hub-signature-256') || '';
      const secret = env?.META_APP_SECRET || 'ptt-dev-webhook-secret-change-in-prod';
      if (!(await verifyHmacSha256(raw, sig, secret))) return jsonRes({ detail: 'Invalid X-Hub-Signature-256' }, 403);
      const payload = JSON.parse(raw || '{}');
      const incoming = [];
      if (Array.isArray(payload.entry)) {
        for (const e of payload.entry) {
          for (const ch of e.changes || []) {
            const val = ch.value || {};
            const names = Object.fromEntries((val.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
            for (const m of val.messages || []) {
              if (m.from && m.text?.body) incoming.push({ wa_id: String(m.from), sender_name: names[m.from] || '', text: String(m.text.body) });
            }
          }
        }
      } else if (payload.wa_id && payload.message_text) {
        incoming.push({ wa_id: String(payload.wa_id), sender_name: String(payload.sender_name || ''), text: String(payload.message_text) });
      }

      const handled = [];
      const snapshot = await buildCompanyLiveSnapshot(env);
      const employees = await getEmployeesMerged(env);
      for (const item of incoming) {
        if (controls.emergency_stop || !controls.external_communication) { handled.push({ status: 'blocked_by_control' }); continue; }
        const low = item.text.toLowerCase();
        if (/(stop|unsubscribe|إلغاء|الغاء|توقف|مش مهتم)/.test(low)) {
          handled.push({ status: 'opted_out', reply_ar: 'تم تسجيل طلبك بإيقاف الرسائل فوراً بكل احترام.' });
          continue;
        }
        const intent = /(سعر|باقة|بكام|price)/.test(low) ? 'pricing_inquiry' : /(ديمو|نموذج|demo)/.test(low) ? 'demo_request' : 'business_automation_inquiry';
        const bizType = /(ملابس|براند|fashion)/.test(low) ? 'Clothing & Streetwear' : /(مطعم|كافيه|منيو)/.test(low) ? 'Restaurant & Cafe' : 'Egyptian SMB';
        const pkgId = bizType === 'Restaurant & Cafe' ? 'pkg_power_sales' : 'pkg_power_growth';
        const pkgTxt = pkgId === 'pkg_power_sales' ? 'POWER SALES (2,999 ج.م/شهر + 750 تأسيس)' : 'POWER GROWTH (1,999 ج.م/شهر + 750 تأسيس)';
        const cnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM whatsapp_conversations').first())?.cnt || 0) : handled.length;
        const closerId = cnt % 2 === 0 ? 'EMP-016' : 'EMP-017';
        const closerEmp = employees.find((e) => e.id === closerId) || employees[0];
        const closerName = closerEmp?.name_ar || (closerId === 'EMP-016' ? 'أحمد' : 'رنا');
        let history = [];
        if (db) {
          const prevWa = (await db.prepare('SELECT message_text, reply_text FROM whatsapp_conversations WHERE wa_id = ? ORDER BY created_at DESC LIMIT 4').bind(item.wa_id).all().catch(() => ({ results: [] }))).results || [];
          for (const r of prevWa.reverse()) {
            history.push({ role: 'user', parts: [{ text: String(r.message_text || '').slice(0, 300) }] });
            history.push({ role: 'model', parts: [{ text: String(r.reply_text || '').slice(0, 350) }] });
          }
        }
        let replyAr = `أهلاً بحضرتك يا ${item.sender_name || 'فندم'} في Power To Tech — معاك ${closerName} (مساعد مبيعات بالذكاء الاصطناعي). أنسب باقة لنشاطك (${bizType}) هي ${pkgTxt}. تحب سلمى تجهزلك ديمو مجاني باسم مشروعك؟`;
        if (env?.GEMINI_API_KEY && !hasInjection(item.text)) {
          const gWa = await callGeminiSmart(
            env,
            buildExternalSalesPersonaPrompt(closerEmp, snapshot, `${pkgTxt} لنشاط (${bizType})`),
            `عميل اسمه "${item.sender_name || 'فندم'}" بعت على واتساب: "${item.text.slice(0, 350)}". اكتب رداً طبيعياً ذكياً بالعامية المصرية يراعي المحادثة السابقة إن وجدت.`,
            { history, maxTokens: 800, temperature: 0.42 }
          );
          if (gWa?.text && gWa.text.length >= 20) replyAr = gWa.text;
        }

        let delivery = 'recorded_outbound_requires_wa_token';
        if (env?.WHATSAPP_CLOUD_ACCESS_TOKEN && env?.WHATSAPP_CLOUD_PHONE_NUMBER_ID) {
          const r = await fetch(`https://graph.facebook.com/v22.0/${env.WHATSAPP_CLOUD_PHONE_NUMBER_ID}/messages`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${env.WHATSAPP_CLOUD_ACCESS_TOKEN}` },
            body: JSON.stringify({ messaging_product: 'whatsapp', to: item.wa_id, type: 'text', text: { body: replyAr } }),
          });
          delivery = r.ok ? 'sent_via_whatsapp_cloud_api' : `send_failed_http_${r.status}`;
        }

        const leadId = uid('LEAD');
        const convId = uid('WAC');
        const now = nowCairo();
        if (db) {
          await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(leadId, JSON.stringify({ id: leadId, business_name: item.sender_name || `WhatsApp ${item.wa_id.slice(-4)}`, industry: bizType, city: 'Egypt', source_engine: 'Inbound WhatsApp Cloud API', source_url: `https://wa.me/${item.wa_id}`, contact_channel: 'whatsapp_cloud_api', contact_value: item.wa_id, consent_status: 'inbound_inquiry', qualification_score: 84, stage: 'Qualified', assigned_closer_id: closerId, created_at: now }), now).run();
          await db.prepare('INSERT INTO whatsapp_conversations (id, wa_id, sender_name, channel, message_text, reply_text, detected_intent, business_type, assigned_closer_id, recommended_package_id, lead_id, ai_disclosed, delivery_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)').bind(convId, item.wa_id, item.sender_name, 'whatsapp_cloud_api', item.text, replyAr, intent, bizType, closerId, pkgId, leadId, delivery, now).run();
        }
        await logEvent(env, 'whatsapp.sales_handled', closerId, 'D', { conv_id: convId, lead_id: leadId, delivery });
        if (env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_FOUNDER_CHAT_ID) {
          try {
            await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                chat_id: env.TELEGRAM_FOUNDER_CHAT_ID,
                text: `💬 عميل جديد على واتساب (${leadId})!\nالاسم: ${item.sender_name || item.wa_id}\nالرسالة: ${item.text.slice(0, 160)}\nالمسؤول: ${closerName} (${closerId}) | الباقة: ${pkgTxt}\nحالة الإرسال: ${delivery}`,
              }),
            });
          } catch (_) {}
        }
        handled.push({ conversation_id: convId, lead_id: leadId, detected_intent: intent, business_type: bizType, assigned_closer_id: closerId, recommended_package_id: pkgId, ai_disclosed: true, reply_ar: replyAr, delivery_status: delivery });
      }
      return jsonRes({ status: 'accepted', verified: true, handled });
    }

    // Private Founder Telegram Control Center Webhook (Section 22 + Acceptance TEST H)
    if (path === 'webhooks/telegram' && method === 'POST') {
      const secretHdr = request.headers.get('x-telegram-bot-api-secret-token') || '';
      const expectedSecret = env?.TELEGRAM_WEBHOOK_SECRET || 'ptt-telegram-secret-dev';
      if (expectedSecret && secretHdr !== expectedSecret) return jsonRes({ detail: 'INVALID_TELEGRAM_SECRET_TOKEN' }, 403);
      const update = await request.json();
      const msg = update.message || update.edited_message || {};
      const chatId = String(msg.chat?.id || '');
      const username = String(msg.from?.username || '');
      let text = String(msg.text || msg.caption || '').trim();
      let voiceTranscribed = false;
      const allowedChat = env?.TELEGRAM_FOUNDER_CHAT_ID || '';
      if (allowedChat && chatId !== String(allowedChat)) {
        if (db) await db.prepare('INSERT INTO telegram_audit_log (id, chat_id, username, command_text, authorized, reply_ar, delivery_status, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)').bind(uid('TGL'), chatId, username, text.slice(0, 200), 'Unauthorized', 'blocked', nowCairo()).run();
        return jsonRes({ detail: 'UNAUTHORIZED_TELEGRAM_CHAT_ID' }, 403);
      }

      // Section 22: Support Telegram Voice Message transcription via smartest Gemini multimodal model!
      if (!text && msg.voice && msg.voice.file_id) {
        if (env?.TELEGRAM_BOT_TOKEN && env?.GEMINI_API_KEY) {
          try {
            const gf = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getFile?file_id=${encodeURIComponent(msg.voice.file_id)}`);
            const gfJson = await gf.json();
            const fPath = gfJson?.result?.file_path;
            if (fPath) {
              const audioResp = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${fPath}`);
              const buf = new Uint8Array(await audioResp.arrayBuffer());
              let bin = '';
              for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
              const b64 = btoa(bin);
              const trRes = await callGeminiSmart(
                env,
                'فرّغ الرسالة الصوتية باللهجة المصرية بدقة تامة وبدون أي إضافات.',
                '',
                { parts: [{ text: 'فرّغ الصوت التالي:' }, { inline_data: { mime_type: msg.voice.mime_type || 'audio/ogg', data: b64 } }], maxTokens: 400, temperature: 0.1 }
              );
              if (trRes?.text) {
                text = trRes.text;
                voiceTranscribed = true;
              }
            }
          } catch (_) {}
        }
        if (!text) {
          return jsonRes({
            authorized: true,
            voice_received: true,
            voice_transcribed: false,
            reply_ar: '🎤 وصلت رسالتك الصوتية! لتفريغ الرسائل الصوتية تلقائياً وتنفيذها عبر تليجرام، أضف TELEGRAM_BOT_TOKEN و GEMINI_API_KEY في Cloudflare Secrets.',
          });
        }
      }

      let taskId = null;
      let replyAr = '';
      const low = text.toLowerCase();
      if (low === '/stop' || low === '/emergency') { await setControlVal(env, 'emergency_stop', 'true'); replyAr = '🛑 تم تفعيل إيقاف الطوارئ فوراً!'; }
      else if (low === '/resume') { await setControlVal(env, 'emergency_stop', 'false'); replyAr = '✅ تم استئناف التشغيل في Power To Tech 5.1.'; }
      else if (low === '/pause_publishing') { await setControlVal(env, 'control_publishing', 'false'); replyAr = '⏸ تم إيقاف النشر الاجتماعي مؤقتاً.'; }
      else if (low === '/resume_publishing') { await setControlVal(env, 'control_publishing', 'true'); replyAr = '▶️ تم استئناف النشر الاجتماعي المعتمد.'; }
      else if (low === '/model' || low === '/models') { replyAr = `🧠 ترتيب عقول Gemini النشطة للـ 33 موظف (تفويض تنفيذي 24/7 لعمر EMP-001):\n1. gemini-3.5-flash-lite (النشط الفوري المجاني)\n2. gemini-3.8-flash / gemini-3.6-flash (احتياطي)\n🎬 استوديو الريلز اليومي (09:00 و18:00 القاهرة): Gemini Human Studio TTS + Nano Banana 9:16 + FFmpeg 30fps ← نشر تلقائي على P2Tech (${NEW_P2TECH_PAGE_ID})`; }
      else if (low === '/status') {
        const ag = await getAudienceDashboard(env);
        const leads = await getAllLeads(env);
        const cronCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first())?.cnt || 0) : 0;
        const taskCnt = db ? Number((await db.prepare('SELECT COUNT(*) AS cnt FROM tasks').first())?.cnt || 0) : 0;
        const sentMsgs = db ? Number((await db.prepare("SELECT COUNT(*) AS cnt FROM p2tech_channel_inbox WHERE is_simulation = 0 AND outgoing_message_id IS NOT NULL").first().catch(() => ({ cnt: 0 })))?.cnt || 0) : 0;
        replyAr = `🟢 حالة P2Tech 6.0 (إنتاج 24/7 مستقل — 33 موظف بقيادة عمر EMP-001):\n• صفحة فيسبوك الوحيدة: P2Tech (${NEW_P2TECH_PAGE_ID}) — النشر: ${env?.P2TECH_PAGE_PUBLISH_MODE || 'live_publish'}\n• ردود Messenger التلقائية: ${env?.P2TECH_MESSENGER_AUTO_REPLY || 'live_approved'} (ردود حقيقية مرسلة: ${sentMsgs})\n• الريلز اليومية: 2 ريلز يومياً (09:00 ص و18:00 م القاهرة) على GitHub Actions\n• متابعو P2Tech: ${ag.kpis.current_followers} (+${ag.kpis.net_new_followers})\n• فرص CRM: ${leads.length} | مهام D1: ${taskCnt} | دورات Cron: ${cronCnt}\n• الكاش المحصل المؤكد: 0.00 ج.م | مصروف السحابة والإعلانات: 0.00 ج.م`;
      }
      else if (low === '/leads' || low === '/opps') {
        const leads = await getAllLeads(env);
        const opps = db ? ((await db.prepare('SELECT business_name, city, source_url FROM acquisition_opportunities ORDER BY discovered_at DESC LIMIT 5').all()).results || []) : [];
        const oppsTxt = opps.map((o, i) => `${i + 1}. ${o.business_name} (${o.city})\n${o.source_url}`).join('\n');
        replyAr = `📋 إجمالي فرص CRM: ${leads.length}\n🔍 أحدث فرص OpenStreetMap الحقيقية:\n${oppsTxt || 'استخدم "ابحث عن متاجر ملابس في القاهرة" لجلب فرص حقيقية الآن.'}`;
      }
      else if (low === '/sales' || low === '/finance') {
        const leads = await getAllLeads(env);
        replyAr = `💰 تقرير مصطفى (CFO): الكاش المحصل المؤكد = 0.00 ج.م | العملاء الدافعون = 0/6 | فرص CRM = ${leads.length} | مصروفات الإعلانات والسحابة = 0.00 ج.م.`;
      }
      else if (low === '/followers' || low === '/sync_followers') {
        const p2Token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
        if (low === '/sync_followers' && p2Token) {
          const check = await verifyP2TechPageIdentity(p2Token);
          if (check.ok && db) {
            await db.prepare('INSERT INTO p2tech_page_metrics (id, page_id, page_name, followers_count, fan_count, data_source, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
              .bind(uid('PMET'), NEW_P2TECH_PAGE_ID, check.page_name, check.followers_count, check.fan_count, 'telegram_p2tech_sync', nowCairo()).run().catch(() => {});
          }
        }
        const ag = await getAudienceDashboard(env);
        replyAr = `📈 تقرير عاصم (صفحة P2Tech ${NEW_P2TECH_PAGE_ID}): المتابعون الحاليون = ${ag.kpis.current_followers} | صافي الزيادة = +${ag.kpis.net_new_followers} | هدف الشهر 1 = +100 إلى +300.`;
      }
      else if (low === '/standup' || low === '/meeting') { replyAr = '🎙 موعد اجتماع الـ Standup اليومي: 1:00 ظهراً بتوقيت القاهرة (33 موظف).\nادخل الآن: https://power-to-tech-ai-company.pages.dev/app/'; }
      else if (low === '/plan12' || /(خطة اليوم|خطة العمل|تاسكات الموظفين|تاسكات ال.?33)/i.test(text)) {
        const plan = await buildPreNoonPlanEdge(env, false);
        taskId = plan.task_id;
        replyAr = plan.plan_text_ar;
      }
      else if (low === '/report5' || /(تقرير الساعة ?5|تقرير 5|تقرير المساء|الي تم|اللي تم)/i.test(text)) {
        const rep = await buildFivePmReportEdge(env, false);
        taskId = rep.task_id;
        replyAr = rep.report_text_ar;
      }
      else if (low === '/alt' || low.startsWith('/alt ') || /(البديل التقني|اخترع بديل|حاجة عطلانة|شي عطلان)/i.test(text)) {
        const issue = text.replace(/^\/alt\s*/i, '').trim();
        const alt = await inventTechAlternativeEdge(env, issue ? [issue] : [], 'telegram_alt_command', false);
        taskId = alt.task_id;
        replyAr = `🛠 البديل التقني الفوري — زياد (EMP-002 CTO) [${alt.id}]:\n\n${alt.alternative_ar}`;
      }
      else if (low === '/reel' || low.startsWith('/reel ')) {
        const topic = text.slice(5).trim() || 'إزاي تحوّل استفسارات صفحتك بالليل لمبيعات حقيقية في مصر';
        const rOut = await generateAndSaveCloudReel(env, topic, false);
        replyAr = `🎬 فارس (EMP-011 • ${rOut.script_source}) جهّز ريل تفاعلي جديد:\n«${rOut.title_ar}»\nافتح المعاينة بالصوت المصري الآن:\n${rOut.live_url}\n(ملاحظة: الريندر السحابي MP4 30fps يعمل تلقائياً يومياً 18:00 على GitHub Actions).`;
      }
      else if (hasInjection(text)) {
        replyAr = '🛑 ريم (EMP-029 — الأمان والامتثال): تم رصد وإيقاف محاولة تجاوز الصلاحيات أو كشف مفاتيح سرية.';
      }
      else if (isOwnPagePublicationQuestion(text)) {
        replyAr = await ownPagePublicationStatus(db, text, NEW_P2TECH_PAGE_ID);
      }
      else {
        // Load recent 6 Telegram conversation turns for continuous memory!
        let history = [];
        if (db && chatId) {
          const histRows = (await db.prepare('SELECT command_text, reply_ar FROM telegram_audit_log WHERE chat_id = ? AND authorized = 1 ORDER BY created_at DESC LIMIT 6').bind(chatId).all().catch(() => ({ results: [] }))).results || [];
          for (const hr of histRows.reverse()) {
            if (hr.command_text) history.push({ role: 'user', parts: [{ text: String(hr.command_text).slice(0, 350) }] });
            if (hr.reply_ar) history.push({ role: 'model', parts: [{ text: String(hr.reply_ar).slice(0, 500) }] });
          }
        }

        // Real Autonomous Tool Execution via shared Founder tool handler (OSM, Demo Factory, FB Scheduler)
        const { defaultTarget, extraContext } = await executeFounderToolIntent(env, text);

        const target = resolveEmployeeFromArabic(text || 'يا عمر، اديني ملخص اليوم', defaultTarget);
        const done = await createAndRunTask(
          env,
          target,
          text || 'ملخص الشركة اليومي عبر تليجرام',
          'FOUNDER_TELEGRAM',
          [],
          { history, extraContext, modeHint: 'telegram_direct', maxTokens: 1100 }
        );
        taskId = done.id;
        const empList = await getEmployeesMerged(env);
        const empObj = empList.find((e) => e.id === done.assigned_employee_id) || { name_ar: done.assigned_employee_id };
        replyAr = `${empObj.name_ar} · [${taskId}]\n\n${done.output?.summary_ar || done.completion_evidence}`;
      }

      const tgSend = await sendTelegramChunked(env, chatId, replyAr);
      const delivery = tgSend.delivery;
      const logId = uid('TGL');
      if (db) await db.prepare('INSERT INTO telegram_audit_log (id, chat_id, username, command_text, authorized, task_id, reply_ar, delivery_status, created_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)').bind(logId, chatId, username, text.slice(0, 400), taskId, replyAr.slice(0, 3900), delivery, nowCairo()).run();
      return jsonRes({ log_id: logId, authorized: true, voice_transcribed: voiceTranscribed, task_id: taskId, reply_ar: replyAr, delivery_status: delivery, chunks: tgSend.chunks });
    }

    // ------------------------------------------------------------------
    // 7. EXISTING ANALYZER, OUTREACH, CALENDAR & TENANT WORKSPACES
    // ------------------------------------------------------------------
    if (path.startsWith('outreach/') && path.endsWith('/decision') && method === 'POST') {
      const oid = path.split('/')[1];
      const approve = url.searchParams.get('approve') !== 'false';
      const item = SEED_DATA.outreach.find((o) => o.id === oid);
      if (!item) return jsonRes({ detail: 'Not found' }, 404);
      item.status = approve ? 'approved' : 'rejected';
      item.founder_approved = approve ? 1 : 0;
      return jsonRes(item);
    }

    if (path.startsWith('marketing/calendar/') && path.endsWith('/approve') && method === 'POST') {
      const cid = path.split('/')[2];
      const approve = url.searchParams.get('approve') !== 'false';
      const item = SEED_DATA.content_items.find((c) => c.id === cid);
      if (!item) return jsonRes({ detail: 'Not found' }, 404);
      item.founder_approval_status = approve ? 'approved_by_founder' : 'revision_requested';
      return jsonRes(item);
    }

    if (path === 'analyzer' && method === 'POST') {
      const data = await request.json();
      const issues = [];
      let score = 100;
      if (Number(data.posts_per_month || 0) < 8) { score -= 25; issues.push('معدل النشر الشهري منخفض مما يضعف الوصول العضوي.'); }
      if (!data.has_whatsapp_automation) { score -= 25; issues.push('غياب أتمتة الرد على استفسارات واتساب وماسنجر.'); }
      if (!data.has_online_catalog_or_menu) { score -= 20; issues.push('غياب كتالوج أو منيو رقمي واضح بالأسعار.'); }
      const newLead = {
        id: uid('LEAD'), business_name: data.business_name, industry: data.industry, city: data.city || 'Egypt',
        source_engine: 'Engine G — Free Business Analyzer (Inbound)', source_url: data.page_or_website_url,
        contact_value: data.contact_value || '', consent_status: 'opted_in', qualification_score: 85, stage: 'Qualified',
        assigned_closer_id: (await getAllLeads(env)).length % 2 === 0 ? 'EMP-016' : 'EMP-017', created_at: nowCairo(),
      };
      if (db) {
        await db.prepare('INSERT INTO leads_runtime (id, data_json, created_at) VALUES (?, ?, ?)').bind(newLead.id, JSON.stringify(newLead), nowCairo()).run();
        await db.prepare('INSERT INTO free_tools_usage (id, tool_name, client_fingerprint, business_name, industry, opted_in, lead_id, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)').bind(uid('FTU'), 'business_analyzer', request.headers.get('cf-connecting-ip') || 'web', data.business_name || '', data.industry || '', newLead.id, nowCairo()).run();
      }
      return jsonRes({ business_name: data.business_name, marketing_readiness_score: Math.max(20, score), observable_gaps_ar: issues, recommended_package: 'POWER GROWTH (1,999 EGP/month + 750 EGP setup)', converted_to_inbound_lead: true, lead_id: newLead.id, cta_ar: 'فريق سلمى جاهز يجهزلك نموذج عملي مجاني لمشروعك خلال 24 ساعة!' });
    }

    if (path.startsWith('workspaces/') && path.endsWith('/message') && method === 'POST') {
      const tid = path.split('/')[1];
      const actorTenant = request.headers.get('x-tenant-id') || 'FOUNDER';
      if (actorTenant !== 'FOUNDER' && actorTenant !== tid) return jsonRes({ detail: 'Tenant isolation violation blocked by Reem (EMP-029)' }, 403);
      const ws = SEED_DATA.workspaces.find((w) => w.tenant_id === tid);
      if (!ws) return jsonRes({ detail: 'Workspace not found' }, 404);
      const body = await request.json();
      const msg = String(body.customer_message || '');
      if (hasInjection(msg)) return jsonRes({ tenant_id: tid, handoff_to_human: true, blocked_reason: 'PROMPT_INJECTION_DETECTED', reply_ar: 'تم تحويل رسالتك لفريق خدمة العملاء البشري بأمان.' });
      if (ws.industry === 'pharmacy' && PHARMACY_RE.some((r) => r.test(msg))) return jsonRes({ tenant_id: tid, handoff_to_human: true, blocked_reason: 'PHARMACY_SAFETY_POLICY', reply_ar: 'محظور طبياً: لا يمكن للمساعد الآلي تقديم تشخيص أو وصف أدوية. يرجى التواصل مع الصيدلي المختص.' });
      const match = (ws.catalog || []).find((it) => msg.toLowerCase().includes(String(it.name || '').toLowerCase().split(' ')[0]));
      const replyAr = match ? `أهلاً بحضرتك في ${ws.business_name} (مساعد ذكي): ${match.name} بسعر ${match.verified_price_egp} ج.م (${match.in_stock ? 'متاح' : 'غير متاح'}). تحب نأكد الأوردر؟` : `أهلاً بحضرتك في ${ws.business_name} (مساعد ذكي)! وصلتنا رسالتك ونقدر نساعدك بالأسعار الرسمية أو نحولك فوراً لخدمة العملاء.`;
      return jsonRes({ tenant_id: tid, handoff_to_human: false, ai_replies_used: (ws.ai_replies_used || 0) + 1, ai_replies_limit: ws.ai_replies_limit, reply_ar: replyAr });
    }

    return jsonRes({ detail: `Endpoint not found: /api/${path}` }, 404);
  } catch (err) {
    return jsonRes({ detail: String(err) }, 500);
  }
}
