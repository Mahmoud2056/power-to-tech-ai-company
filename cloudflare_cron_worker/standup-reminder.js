// Founder-only reminder. Never log the recipient, bot credential, response body, or Meet URL.
export const MEETING_TIME_CAIRO = '14:00';
const GRACE_MINUTES = 15;
const MAX_LOCAL_RETRY_SECONDS = 5;
const TELEGRAM_TIMEOUT_MS = 4000;

export function meetReminderEnabled(env) {
  return env?.STANDUP_MEET_ENABLED === 'true';
}

export function cairoDateTime(instant) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  const now = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return { date: now.year + '-' + now.month + '-' + now.day, hour: +now.hour, minute: +now.minute };
}

function privateMeetConfiguration(env) {
  if (env.STANDUP_TELEGRAM_RECIPIENT_VERIFIED !== 'true') return null;
  if (!env.TELEGRAM_BOT_TOKEN || !/^[1-9][0-9]+$/.test(env.TELEGRAM_FOUNDER_CHAT_ID ?? '')) return null;
  try {
    const url = new URL(env.STANDUP_MEET_URL);
    if (url.origin !== 'https://meet.google.com' || url.username || url.password || url.search || url.hash) return null;
    if (!/^\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(url.pathname)) return null;
    return { url: url.href, chatId: env.TELEGRAM_FOUNDER_CHAT_ID };
  } catch {
    return null;
  }
}

async function requestTelegram(env, method, body, request) {
  try {
    const response = await request('https://api.telegram.org/bot' + env.TELEGRAM_BOT_TOKEN + '/' + method, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
    });
    const json = await response.json().catch(() => null);
    return { status: response.status, json };
  } catch {
    return { status: 0, json: null };
  }
}

async function lockTable(db) {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS founder_meet_reminders (date_cairo TEXT PRIMARY KEY, status TEXT NOT NULL, reason TEXT NOT NULL, updated_at TEXT NOT NULL)'
  ).run();
}

async function insertStatus(db, day, status, reason, now) {
  return db.prepare(
    'INSERT INTO founder_meet_reminders (date_cairo, status, reason, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(date_cairo) DO NOTHING'
  ).bind(day, status, reason, now.toISOString()).run();
}

async function setStatus(db, day, status, reason, now) {
  const written = await db.prepare(
    'UPDATE founder_meet_reminders SET status = ?, reason = ?, updated_at = ? WHERE date_cairo = ? AND status = ?'
  ).bind(status, reason, now().toISOString(), day, 'claimed').run();
  return written.meta?.changes === 1 ? { status, reason } : { status: 'state_not_confirmed', reason };
}

async function sendFounderMeet(env, config, request) {
  return requestTelegram(env, 'sendMessage', {
    chat_id: config.chatId,
    text: 'اجتماع P2Tech اليومي الساعة ٢:٠٠ ظهرًا بتوقيت القاهرة.\nالانضمام: ' + config.url,
    link_preview_options: { is_disabled: true },
  }, request);
}

export async function deliverFounderMeetReminder(env, {
  now = () => new Date(), request = fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
} = {}) {
  if (!meetReminderEnabled(env)) return { status: 'disabled' };
  const config = privateMeetConfiguration(env);
  const db = env.DB;
  if (!db || !config) return { status: 'blocked_configuration' };
  const current = now();
  const cairo = cairoDateTime(current);
  if (cairo.hour !== 14) return { status: 'outside_window' };

  // Fail closed if we cannot confirm control state; emergency stop wins over reminders.
  let emergency, external;
  try {
    [emergency, external] = await Promise.all(['emergency_stop', 'control_external_communication'].map(
      key => db.prepare('SELECT value FROM system_controls WHERE key = ?').bind(key).first()
    ));
  } catch {
    return { status: 'blocked_controls' };
  }
  if (emergency?.value === 'true') return { status: 'paused_emergency_stop' };
  if (external?.value === 'false') return { status: 'paused_external_control' };

  await lockTable(db);
  if (cairo.minute >= GRACE_MINUTES) {
    const missed = await insertStatus(db, cairo.date, 'missed', 'delivery_window_expired', current);
    if (missed.meta?.changes === 1) return { status: 'missed' };
    const staleClaim = await db.prepare(
      'UPDATE founder_meet_reminders SET status = ?, reason = ?, updated_at = ? WHERE date_cairo = ? AND status = ? AND updated_at < ?'
    ).bind('delivery_unknown', 'claim_expired_do_not_retry', current.toISOString(), cairo.date,
      'claimed', new Date(current.valueOf() - 30000).toISOString()).run();
    return { status: staleClaim.meta?.changes === 1 ? 'delivery_unknown' : 'already_recorded' };
  }
  const claim = await insertStatus(db, cairo.date, 'claimed', 'pending', current);
  if (claim.meta?.changes !== 1) return { status: 'already_recorded' };

  const verification = await requestTelegram(env, 'getChat', { chat_id: config.chatId }, request);
  if (verification.json?.ok !== true || verification.json.result?.type !== 'private' ||
      String(verification.json.result?.id ?? '') !== config.chatId) {
    return setStatus(db, cairo.date, 'blocked_recipient', 'private_recipient_not_verified', now);
  }

  const sendTime = cairoDateTime(now());
  if (sendTime.date !== cairo.date || sendTime.hour !== 14 || sendTime.minute >= GRACE_MINUTES) {
    return setStatus(db, cairo.date, 'missed', 'delivery_window_expired', now);
  }
  let delivery = await sendFounderMeet(env, config, request);
  // Only an explicit Telegram rejection can be retried. No retry after an ambiguous dispatch.
  const retrySeconds = delivery.json?.parameters?.retry_after;
  if (delivery.status === 429 && delivery.json?.ok === false && Number.isInteger(retrySeconds) &&
      retrySeconds >= 1 && retrySeconds <= MAX_LOCAL_RETRY_SECONDS &&
      now().valueOf() + retrySeconds * 1000 - current.valueOf() < (GRACE_MINUTES - cairo.minute - 1) * 60000) {
    await sleep(retrySeconds * 1000);
    const retryTime = cairoDateTime(now());
    if (retryTime.date === cairo.date && retryTime.hour === 14 && retryTime.minute < GRACE_MINUTES) {
      delivery = await sendFounderMeet(env, config, request);
    }
  }

  if (delivery.json?.ok === true && delivery.json.result?.message_id != null) {
    return setStatus(db, cairo.date, 'delivered', 'telegram_acknowledged', now);
  }
  if (delivery.status >= 400 && delivery.status < 500 && delivery.json?.ok === false) {
    return setStatus(db, cairo.date, 'not_delivered', 'telegram_rejected', now);
  }
  return setStatus(db, cairo.date, 'delivery_unknown', 'dispatch_not_confirmed_do_not_retry', now);
}
