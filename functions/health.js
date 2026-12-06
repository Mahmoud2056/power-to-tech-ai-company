import { telegramTransportCredentialValid, telegramTransportReady, telegramTransportStatus } from './_telegram-transport-check.js';
import { VIDEO_RUNNER_REPO, VIDEO_RUNNER_WORKFLOW, VIDEO_RUNNER_SCHEDULE_UTC } from './_video-runner.js';

// Power To Tech 5.0 — Cloudflare Pages /health Edge Function (DST-aware Africa/Cairo + D1 status)
function nowCairoIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}`;
}

export async function onRequest(context) {
  const { env } = context;
  let d1Connected = false;
  let cronExecutions = 0;
  let durableTasks = 0;
  let emergencyStop = false;
  let lastCron = null;

  if (env && env.DB) {
    try {
      await env.DB.prepare('SELECT 1 AS ok').first();
      d1Connected = true;
      const c = await env.DB.prepare("SELECT value FROM system_controls WHERE key = 'emergency_stop'").first().catch(() => null);
      if (c && c.value === 'true') emergencyStop = true;
      const cr = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM cron_executions').first().catch(() => null);
      if (cr) cronExecutions = Number(cr.cnt || 0);
      lastCron = await env.DB.prepare(
        'SELECT created_at, status, tasks_executed FROM cron_executions ORDER BY created_at DESC, rowid DESC LIMIT 1'
      ).first().catch(() => null);
      const tr = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM tasks').first().catch(() => null);
      if (tr) durableTasks = Number(tr.cnt || 0);
    } catch (_) {}
  }

  return new Response(
    JSON.stringify({
      status: 'ok',
      version: '6.0.0',
      company: 'P2Tech (by Power To Tech)',
      active_facebook_page_id: '1476777775520022',
      active_meta_app_id: '1872749660528296',
      autonomous_ceo_mode: true,
      deployment: 'Cloudflare Pages + D1 + Scheduled Cron Worker + GitHub Actions review renders',
      timestamp_cairo: nowCairoIso(),
      timezone: 'Africa/Cairo',
      employees_registered: 33,
      lightweight_workers: 7,
      daily_founder_standup_cairo: '13:00',
      video_render_schedule_utc: VIDEO_RUNNER_SCHEDULE_UTC,
      d1_connected: d1Connected,
      durable_tasks_count: durableTasks,
      cron_executions_count: cronExecutions,
      latest_cron_execution: lastCron ? {
        timestamp_cairo: lastCron.created_at,
        status: lastCron.status,
        tasks_executed: Number(lastCron.tasks_executed || 0),
      } : null,
      gemini_configured: Boolean(env && env.GEMINI_API_KEY),
      meta_configured: Boolean(env && (env.P2TECH_PAGE_ACCESS_TOKEN || env.P2TECH_DRAFT_PAGE_ACCESS_TOKEN)),
      messenger_auto_reply_live: env?.P2TECH_MESSENGER_AUTO_REPLY === 'live_approved',
      facebook_publish_mode: env?.P2TECH_PAGE_PUBLISH_MODE || 'draft_only',
      whatsapp_configured: Boolean(env && env.P2TECH_WA_ACCESS_TOKEN && env.P2TECH_NEXT_WA_PHONE_ID),
      telegram_configured: Boolean(env && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_FOUNDER_CHAT_ID),
      telegram_transport_credential_format_valid: telegramTransportCredentialValid(env),
      telegram_transport_check_ready: telegramTransportReady(env),
      telegram_transport_check: await telegramTransportStatus(env?.DB),
      founder_auth_locked: Boolean(env && env.FOUNDER_AUTH_TOKEN),
      autonomous_cloud_video: `github_actions:${VIDEO_RUNNER_REPO}/${VIDEO_RUNNER_WORKFLOW}`,
      video_runner_mode: 'render_for_review',
      video_dispatch_token_configured: Boolean(env?.GITHUB_WORKFLOW_TOKEN),
      emergency_stop: emergencyStop,
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      },
    }
  );
}
