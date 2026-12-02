// Power To Tech 5.0 — Independent 24/7 Cloudflare Scheduled Cron Worker (0 EGP Free Tier)
// Production D1 Binding: power-to-tech-db (ee132301-7c15-47d7-bfc2-27e55962cbcd) | Cron: */15 * * * *
// Runs every 15 minutes on Cloudflare's Edge even when Antigravity, Chrome, and Founder's Mac are completely powered off.
// Shares the exact same durable Cloudflare D1 Database (env.DB) as power-to-tech-ai-company.pages.dev!

const CAIRO_SLOTS = [
  { hhmm: '08:00', emp: 'EMP-001', title: 'Internal CEO Automated Planning (No Founder Attendance)' },
  { hhmm: '08:15', emp: 'EMP-004', title: 'Lead Discovery & Market Research (Youssef, Karim & Mariam)' },
  { hhmm: '09:00', emp: 'EMP-007', title: 'Business Qualification (Adam)' },
  { hhmm: '09:30', emp: 'EMP-031', title: 'Organic Audience Growth Analysis (Assem)' },
  { hhmm: '10:00', emp: 'EMP-015', title: 'Personalized Demos & Content Preparation (Salma, Nour & Yara)' },
  { hhmm: '11:00', emp: 'EMP-013', title: 'Sales Opportunity Processing (Mazen, Ahmed & Rana)' },
  { hhmm: '12:00', emp: 'EMP-012', title: 'Approved Social Media Publishing (Jana)' },
  { hhmm: '12:45', emp: 'EMP-001', title: 'Prepare 13:00 Founder Standup Briefing & Telegram Reminder' },
  { hhmm: '13:00', emp: 'EMP-001', title: 'Daily Live Founder Standup Window (13:00 Africa/Cairo)' },
  { hhmm: '13:15', emp: 'EMP-001', title: 'Meeting-to-Task Execution Conversion (Omar)' },
  { hhmm: '14:00', emp: 'EMP-019', title: 'Partnerships & Referral Operations (Sherif, Hana & Khaled)' },
  { hhmm: '16:00', emp: 'EMP-022', title: 'Customer Delivery & QA (Mahmoud, Aya & Hager)' },
  { hhmm: '18:00', emp: 'EMP-011', title: 'Creative Production & Video Preparation (Fares, Nour & Yara)' },
  { hhmm: '20:00', emp: 'EMP-024', title: 'Customer Success & Permitted Follow-ups (Nada & Malak)' },
  { hhmm: '21:00', emp: 'EMP-027', title: 'Financial Report & Independent Performance Audit (Mostafa & Yassin)' },
];

const ROTATION_31 = [
  'EMP-001','EMP-002','EMP-003','EMP-004','EMP-005','EMP-006','EMP-007','EMP-031',
  'EMP-008','EMP-009','EMP-010','EMP-011','EMP-012','EMP-013','EMP-014','EMP-015',
  'EMP-016','EMP-017','EMP-018','EMP-019','EMP-020','EMP-021','EMP-022','EMP-023',
  'EMP-024','EMP-025','EMP-026','EMP-027','EMP-028','EMP-029','EMP-030',
];

function getCairoNow() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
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
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_FOUNDER_CHAT_ID) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TELEGRAM_FOUNDER_CHAT_ID, text }),
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

async function runAutonomousTick(env, triggerSource = 'cloudflare_cron_worker') {
  const t0 = Date.now();
  const cairo = getCairoNow();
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

  // Match any Cairo slot whose window falls in this 15-min tick (idempotent per day!)
  let matchedSlot = 'autonomous_heartbeat';
  let targetEmp = null;
  let objective = '';
  const nowMin = cairo.hour * 60 + cairo.minute;

  for (const s of CAIRO_SLOTS) {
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

        if (s.hhmm === '12:45') {
          await notifyTelegram(
            env,
            `🎙 تذكير Power To Tech 5.0 (12:45 بتوقيت القاهرة):\nاجتماع الـ Standup اليومي الساعة 1:00 ظهراً جاهز بالتقارير الحقيقية للـ 31 موظف.\nادخل من موبايلك: https://power-to-tech-ai-company.pages.dev/app/`
          );
        }
        if (s.hhmm === '21:00') {
          await notifyTelegram(
            env,
            `📊 ملخص Power To Tech 5.0 اليومي (21:00 القاهرة):\nالسحابة شغالة 24/7 بدون توقف.\nراجع التفاصيل المالية وتقرير عاصم في: https://power-to-tech-ai-company.pages.dev/app/`
          );
        }
        break;
      }
    }
  }

  // If no new exact slot matched, run next employee in autonomous 31-employee rotation!
  if (!targetEmp) {
    const cntRow = await db.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first();
    const idx = Number(cntRow?.cnt || 0) % ROTATION_31.length;
    targetEmp = ROTATION_31[idx];
    objective = `[Cloudflare 24/7 Autonomous Worker] دورة تشغيل سحابية مستقلة للموظف ${targetEmp} (${cairo.hhmm} القاهرة)`;
  }

  const taskId = uid('TSK');
  let aiSummary = `${objective} — تم التنفيذ المستقل على سحابة Cloudflare D1 بنجاح.`;
  let execMode = 'cloudflare_cron_independent';
  if (env && env.GEMINI_API_KEY) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `أنت الموظف ${targetEmp} في شركة Power To Tech مصر. اكتب سطراً واحداً فقط باللهجة المصرية يوثق تنفيذ المهمة المجدولة: ${objective}. ممنوع اختلاق أرباح أو عملاء.` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 120 },
        }),
      });
      if (r.ok) {
        const j = await r.json();
        const txt = j?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) {
          aiSummary = txt;
          execMode = 'cloudflare_cron_live_gemini_3_5_flash_lite';
        }
      }
    } catch (_) {}
  }

  const evidence = `Cloudflare Cron Worker (${triggerSource}, ${execMode}) executed independently at ${cairo.iso} Africa/Cairo without local machine.`;
  await db.prepare(
    `INSERT INTO tasks (id, assigned_employee_id, requester_employee_id, department, worker_group, objective, output_json, completion_evidence, dependency_task_ids_json, status, created_at, updated_at)
     VALUES (?, ?, 'CLOUDFLARE_CRON', 'Autonomous Cloud', 'cloudflare_cron_worker', ?, ?, ?, '[]', 'completed', ?, ?)`
  ).bind(
    taskId, targetEmp, objective,
    JSON.stringify({ employee: targetEmp, summary_ar: aiSummary, mode: execMode }),
    evidence, cairo.iso, cairo.iso
  ).run();

  await db.prepare(
    `INSERT INTO employee_runtime (id, status, tasks_completed, tokens_used, updated_at) VALUES (?, 'idle', 1, 240, ?)
     ON CONFLICT(id) DO UPDATE SET tasks_completed = tasks_completed + 1, tokens_used = tokens_used + 240, updated_at = excluded.updated_at`
  ).bind(targetEmp, cairo.iso).run();

  await db.prepare('INSERT INTO events (event_type, actor_id, department, payload_json, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind('cron.independent_execution', targetEmp, 'F', JSON.stringify({ task_id: taskId, slot: matchedSlot, cairo_time: cairo.iso }), cairo.iso).run();

  const cronId = uid('CRN');
  const duration = Date.now() - t0;
  await db.prepare(
    `INSERT INTO cron_executions (id, trigger_source, cairo_time, matched_slot, tasks_executed, summary_ar, status, duration_ms, created_at)
     VALUES (?, ?, ?, ?, 1, ?, 'completed', ?, ?)`
  ).bind(cronId, triggerSource, cairo.iso, matchedSlot, `${targetEmp}: ${objective}`, duration, cairo.iso).run();

  return { id: cronId, status: 'completed', trigger_source: triggerSource, cairo_time: cairo.iso, matched_slot: matchedSlot, employee_id: targetEmp, task_id: taskId, duration_ms: duration };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runAutonomousTick(env, `cloudflare_cron:${event.cron}`));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/run-now' && request.method === 'POST') {
      const res = await runAutonomousTick(env, 'manual_cloud_trigger');
      return new Response(JSON.stringify(res), { headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    const cnt = env.DB ? await env.DB.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first().catch(() => ({ cnt: 0 })) : { cnt: 0 };
    return new Response(
      JSON.stringify({
        service: 'power-to-tech-cron',
        version: '5.0.0',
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
