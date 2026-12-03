import { SEED_DATA } from '../../_data.js';

// No generic dispatcher, shell, mail, posting, API clients, or paid model is invoked here.
const ROSTER = new Map(SEED_DATA.employees.map(({ id, name_ar, role }) => [
  id, { id, name: name_ar, role },
]));
const MESSAGE_BYTES = 32768;
const encoder = new TextEncoder();
const NO_CACHE = { 'Cache-Control': 'no-store' };
const METHOD = 'sendMessage'; // Telegram's reply to the same authenticated founder, never an arbitrary recipient.

function configured(env) {
  if (!env?.DB || env.PTT_WORKROOM_ENABLED !== 'true') return false;
  const { PTT_WORKROOM_WEBHOOK_SECRET: secret, PTT_WORKROOM_FOUNDER_CHAT_ID: chat,
    PTT_WORKROOM_FOUNDER_USER_ID: founder, PTT_WORKROOM_BOT_USERNAME: bot } = env;
  return /^[a-z0-9_-]{32,256}$/i.test(secret || '') && /^[1-9]\d{4,15}$/.test(chat || '') && Number.isSafeInteger(Number(chat)) && chat === founder &&
    /^[a-z0-9_]{5,32}$/i.test(bot || '') && /bot$/i.test(bot);
}

async function secretMatches(known, supplied) {
  if (typeof supplied !== 'string' || supplied.length < 32 || supplied.length > 256) return false;
  const [a, b] = await Promise.all([known, supplied].map(async s =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s)))));
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

async function readUpdate(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MESSAGE_BYTES) return null;
  const read = request.body?.getReader();
  if (!read) return null;
  let size = 0;
  const pieces = [];
  try {
    for (;;) {
      const segment = await read.read();
      if (segment.done) break;
      size += segment.value.length;
      if (size > MESSAGE_BYTES) {
        await read.cancel();
        return null;
      }
      pieces.push(segment.value);
    }
  } finally {
    read.releaseLock();
  }
  const data = new Uint8Array(size);
  let cursor = 0;
  for (const item of pieces) {
    data.set(item,cursor);
    cursor += item.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8',{ fatal:true }).decode(data));
  } catch {
    return null;
  }
}

function privateFounder(update, env) {
  const msg = update?.message;
  return Number.isSafeInteger(update?.update_id) && update.update_id >= 0 &&
    msg?.chat?.type === 'private' && msg?.from?.is_bot === false &&
    String(msg.chat.id) === env.PTT_WORKROOM_FOUNDER_CHAT_ID &&
    String(msg.from.id) === env.PTT_WORKROOM_FOUNDER_USER_ID &&
    !msg.sender_chat && !msg.forward_origin && typeof msg.text === 'string';
}

function employee(ref) {
  if (typeof ref !== 'string') return null;
  if (ROSTER.has(ref.toUpperCase())) return ROSTER.get(ref.toUpperCase());
  if (ref.startsWith('@')) {
    const name = ref.slice(1);
    const matches = [...ROSTER.values()].filter(x => x.name === name);
    if (matches.length === 1) return matches[0];
  }
  return null;
}

function getCommand(text, expectedBot) {
  if (text.length > 600) return null;
  const m = text.trim().match(/^\/([a-z]+)(?:@([a-z0-9_]+))?(?:\s+([\s\S]+))?$/i);
  if (!m || (m[2] && m[2].toLowerCase() !== expectedBot.toLowerCase())) return null;
  return { name: m[1].toLowerCase(), argument: (m[3] || '').trim() };
}

function privateObjective(raw) {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length < 4 || clean.length > 150 ||
      !/^[\p{L}\p{M}\p{N} .،,:!?؟()_-]+$/u.test(clean) ||
      /\p{N}{5,}|[\p{L}\p{N}]{26,}/u.test(clean) ||
      /(?:http|www|token|password|passwd|secret|api[_ -]?key|كلمة السر|باسورد|توكن|رمز دخول)/i.test(clean)) return null;
  return clean;
}

async function ticketId(keyValue, updateId) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(keyValue), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC',key,encoder.encode('workroom:' + updateId));
  return 'WR-' + [...new Uint8Array(signature).slice(0, 12)]
    .map(v => v.toString(16).padStart(2,'0')).join('').toUpperCase();
}

async function ensureTickets(db) {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS p2tech_founder_workroom (id TEXT PRIMARY KEY, employee_id TEXT NOT NULL, kind TEXT NOT NULL, state TEXT NOT NULL, objective TEXT, evidence_json TEXT, created_at TEXT NOT NULL)'
  ).run();
}

async function saveTicket(db, row) {
  const outcome = await db.prepare(
    'INSERT INTO p2tech_founder_workroom (id, employee_id, kind, state, objective, evidence_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING'
  ).bind(row.id,row.employee,row.kind,row.state,row.objective,row.evidence,new Date().toISOString()).run();
  return outcome.meta?.changes === 1;
}

async function readonlyReport(db, target) {
  const metrics = await db.prepare(
    "SELECT COUNT(*) AS total, SUM(CASE WHEN LOWER(status) = 'completed' THEN 1 ELSE 0 END) AS completed, SUM(CASE WHEN LOWER(status) = 'blocked' THEN 1 ELSE 0 END) AS blocked, MAX(updated_at) AS last_update FROM tasks WHERE assigned_employee_id = ?"
  ).bind(target.id).first();
  if (!metrics) throw Error('no report evidence');
  const report = {
    source: 'd1.tasks aggregate',
    total: Number(metrics.total ?? 0),
    completed: Number(metrics.completed ?? 0),
    blocked: Number(metrics.blocked ?? 0),
    last_update: typeof metrics.last_update === 'string' ? metrics.last_update.slice(0,35) : null,
  };
  if (target.id === 'EMP-026' || target.id === 'EMP-002') {
    const last = await db.prepare(
      'SELECT created_at, status FROM cron_executions ORDER BY created_at DESC, rowid DESC LIMIT 1'
    ).first().catch(() => null);
    report.cron_status = typeof last?.status === 'string' ? last.status.replace(/[^a-z_]/gi,'').slice(0,40) : null;
    report.cron_time = typeof last?.created_at === 'string' ? last.created_at.slice(0,35) : null;
  }
  return report;
}

function renderReport(id, target, data) {
  const recent = data.last_update ? ' | آخر تحديث: ' + data.last_update : '';
  const cron = data.cron_status ? '\nآخر سجل للـCron: ' + data.cron_status + ' ' + (data.cron_time || '') : '';
  return target.name + ' (' + target.role + ') | ' + id +
    '\nD1: ' + data.total + ' سجل، ' + data.completed + ' بعلامة مكتمل، ' + data.blocked + ' متعطّل' + recent + '.' + cron +
    '\nتمت قراءة السجلات فقط. حالة السجل مش إثبات لتسليم مهمة قديمة.';
}

function makeOrganicReelBrief() {
  return {
    type: 'organic_reel_brief', template_version: 'ptt_reel_brief_v1',
    format: '9:16 · 18 ثانية', title: 'ابدأ بتنظيم رسايل العملاء',
    beats: [
      { time: '00–04', screen: 'رسايل متفرّقة في أماكن كتير', narration: 'رسايل العملاء متوزعة؟' },
      { time: '04–12', screen: '٣ حالات: جديد، متابعة، تم الرد', narration: 'ابدأ بتقسيمها لجديد، محتاج متابعة، وتم الرد.' },
      { time: '12–18', screen: 'شوف أدوات P2Tech المجانية', narration: 'جرّب أدوات P2Tech المجانية لتنظيم شغلك.' },
    ],
    cta_path: '/free-tools/', source: 'P2Tech public free-tools route plus original draft copy',
    media_rendered: false, published: false,
  };
}

function renderReelBrief(id, target, draft) {
  return target.name + ' (' + target.role + ') | ' + id + '\nبريف أصلي محفوظ: ' +
    draft.title + ' · ' + draft.format + '\n' +
    draft.beats.map(beat => beat.time + 'ث | ' + beat.screen + ' | صوت: «' + beat.narration + '»').join('\n') +
    '\nالرابط المقترح: ' + draft.cta_path + '\nده بريف مكتوب، مش فيديو مرندر أو منشور.';
}

const HELP = 'غرفة عمل P2Tech الخاصة | موظفين افتراضيين\n/staff أو /staff EMP-026\n/run EMP-026 summary: تقرير فعلي من سجلات البيانات\n/run EMP-011 brief: بريف ريل داخلي مكتوب\n/assign EMP-015 وصف داخلي مختصر: تسجيل تكليف للمراجعة\n/status WR-… | /meeting\nمفيش أوامر إرسال أو نشر أو مصاريف هنا.';

async function action(env, cmd, updateId) {
  if (!cmd || cmd.name === 'help' || cmd.name === 'start') return HELP;
  const db = env.DB;
  if (cmd.name === 'meeting' && !cmd.argument) {
    return 'اجتماع المؤسس الخاص: الساعة ٢:٠٠ ظهرًا بتوقيت القاهرة في التقويم. التذكير على تليجرام مسار منفصل وغير مؤكد هنا.';
  }
  if (cmd.name === 'staff') {
    if (!cmd.argument) {
      return 'فريق P2Tech الافتراضي (٣٣ دور):\n' + [...ROSTER.values()]
        .map(x => x.id + ' ' + x.name + ' — ' + x.role).join('\n');
    }
    const target = employee(cmd.argument);
    return target ? target.id + ' | ' + target.name + ' — ' + target.role : 'مش لاقي الموظف. جرب /staff.';
  }
  if (cmd.name === 'status' && /^WR-[A-F0-9]{24}$/i.test(cmd.argument)) {
    await ensureTickets(db);
    const row = await db.prepare(
      'SELECT employee_id, kind, state, evidence_json FROM p2tech_founder_workroom WHERE id = ?'
    ).bind(cmd.argument.toUpperCase()).first();
    if (!row) return 'التكليف مش موجود.';
    const target = ROSTER.get(row.employee_id);
    if (row.state === 'report_recorded' && target) return renderReport(cmd.argument.toUpperCase(),target,JSON.parse(row.evidence_json));
    if (row.state === 'artifact_recorded' && row.kind === 'organic_reel_brief' && target) {
      return renderReelBrief(cmd.argument.toUpperCase(),target,JSON.parse(row.evidence_json));
    }
    return (target?.name || 'الفريق') + ' | التكليف متسجّل ومستنّي المراجعة. مفيش تنفيذ حصل لسه.';
  }
  if (cmd.name !== 'run' && cmd.name !== 'assign') return HELP;
  const parsed = cmd.argument.match(/^(\S+)\s+([\s\S]+)$/);
  const target = parsed && employee(parsed[1]);
  if (!target) return 'حدّد الموظف بالـID أو اسمه مع @. جرب /staff.';
  const mode = parsed[2].trim();
  const objective = cmd.name === 'assign' ? privateObjective(mode) : null;
  if (cmd.name === 'assign' && !objective) {
    return 'اكتب وصف داخلي مختصر من ٤ لـ١٥٠ حرف، من غير روابط أو بيانات اتصال أو أسرار.';
  }
  const makeBrief = cmd.name === 'run' && target.id === 'EMP-011' && /^(brief|بريف)$/i.test(mode);
  if (cmd.name === 'run' && !makeBrief && !/^(summary|ملخص)$/i.test(mode)) {
    return 'الأمر المسموح هنا تقرير داخلي: /run ' + target.id + ' summary';
  }
  const emergency = await db.prepare('SELECT value FROM system_controls WHERE key = ?').bind('emergency_stop').first();
  if (emergency?.value === 'true') return 'إيقاف الطوارئ شغّال. ما بدأناش شغل جديد.';
  const id = await ticketId(env.PTT_WORKROOM_WEBHOOK_SECRET, updateId);
  await ensureTickets(db);
  if (cmd.name === 'assign') {
    const saved = await saveTicket(db,{id,employee:target.id,kind:'internal_assignment',state:'pending_review',objective,evidence:null});
    if (!saved) return null;
    return 'اتسجّل تكليف ل' + target.name + ' (' + target.role + ') | ' + id + '\nالحالة: مستني المراجعة. مفيش تنفيذ أو إرسال تم.';
  }
  if (makeBrief) {
    const draft = makeOrganicReelBrief();
    const stored = await saveTicket(db,{id,employee:target.id,kind:draft.type,state:'artifact_recorded',
      objective:null,evidence:JSON.stringify(draft)});
    if (!stored) return null;
    return renderReelBrief(id,target,draft);
  }
  const data = await readonlyReport(db,target);
  const saved = await saveTicket(db,{id,employee:target.id,kind:'readonly_summary',state:'report_recorded',objective:null,evidence:JSON.stringify(data)});
  if (!saved) return null;
  return renderReport(id,target,data);
}

export async function onRequest({ request, env }) {
  if (!configured(env)) return new Response('Not available.',{status:404,headers:NO_CACHE});
  if (request.method !== 'POST') return new Response('Method not allowed.',{status:405,headers:NO_CACHE});
  if (!await secretMatches(env.PTT_WORKROOM_WEBHOOK_SECRET,request.headers.get('X-Telegram-Bot-Api-Secret-Token'))) {
    return new Response('Verification rejected.',{status:403,headers:NO_CACHE});
  }
  const update = await readUpdate(request);
  if (!privateFounder(update,env)) return new Response('OK',{status:200,headers:NO_CACHE});
  const cmd = getCommand(update.message.text,env.PTT_WORKROOM_BOT_USERNAME);
  try {
    const reply = await action(env,cmd,update.update_id);
    if (!reply) return new Response('OK',{status:200,headers:NO_CACHE});
    // Reply via Telegram's standard webhook response. This does not prove client delivery.
    return Response.json({method:METHOD,chat_id:Number(env.PTT_WORKROOM_FOUNDER_CHAT_ID),text:reply.slice(0,4000),
      link_preview_options:{is_disabled:true}},{headers:NO_CACHE});
  } catch {
    return Response.json({method:METHOD,chat_id:Number(env.PTT_WORKROOM_FOUNDER_CHAT_ID),
      text:'مش قادر أوثّق النتيجة دلوقتي. ما أقدرش أؤكد إن التكليف اتسجّل أو التقرير اتعمل.'},{headers:NO_CACHE});
  }
}
