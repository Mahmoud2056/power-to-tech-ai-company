const ASSET = '/assets/p2tech-telegram-voice-check.mp3';
const COMMAND = /^\/v14check(?:@[a-z0-9_]{5,32})?$/i;
const PRIVATE_ID = /^[1-9][0-9]{4,15}$/;
const BOT_TOKEN = /^\d+:[A-Za-z0-9_-]+$/;
const unconfirmed = status => ({status,id:null});

export function telegramTransportCredentialValid(env) {
  return typeof env?.TELEGRAM_BOT_TOKEN === 'string' && BOT_TOKEN.test(env.TELEGRAM_BOT_TOKEN.trim());
}
const RECEIPT = 'telegram_transport_checks';
const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'Africa/Cairo',dateStyle:'short'});
const MAX_CHECKS_PER_DAY = 3;

export function isTelegramTransportCheck(message) {
  return typeof message?.text === 'string' && COMMAND.test(message.text.trim());
}

export function telegramTransportReady(env) {
  return Boolean(env?.DB && typeof env.TELEGRAM_WEBHOOK_SECRET === 'string' && env.TELEGRAM_WEBHOOK_SECRET &&
    PRIVATE_ID.test(env.TELEGRAM_FOUNDER_CHAT_ID || '') && telegramTransportCredentialValid(env));
}

export async function telegramTransportStatus(db) {
  try {
    const row = await db?.prepare(`SELECT text_status,voice_status FROM ${RECEIPT} ORDER BY started_at DESC, update_id DESC LIMIT 1`).first();
    return row ? {text:row.text_status,voice:row.voice_status} : null;
  } catch {
    return null;
  }
}

async function send(env, operation, body, chat, request) {
  try {
    const token = env.TELEGRAM_BOT_TOKEN.trim();
    const response = await request(`https://api.telegram.org/bot${token}/${operation}`, {
      method:'POST',redirect:'manual',body,
      ...(operation === 'sendMessage' ? { headers:{'content-type':'application/json'} } : {}),
      signal:AbortSignal.timeout(7000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return unconfirmed('telegram_http_' + response.status);
    if (payload === null) return unconfirmed('telegram_non_json_response');
    if (payload.ok !== true) return unconfirmed(payload.ok === false ? 'rejected_by_telegram' : 'telegram_receipt_missing');
    const message = payload.result;
    if (!Number.isSafeInteger(message?.message_id) || message.message_id <= 0) {
      return unconfirmed('telegram_receipt_missing');
    }
    if (String(message.chat?.id) !== chat) return unconfirmed('telegram_receipt_chat_mismatch');
    if (operation === 'sendMessage' ? !message.text : !message.voice?.file_id) {
      return unconfirmed('telegram_receipt_media_mismatch');
    }
    return {status:'accepted_by_telegram', id:message.message_id};
  } catch (error) {
    return unconfirmed(['AbortError','TimeoutError'].includes(error?.name) ? 'telegram_request_timed_out' : 'telegram_connection_failed');
  }
}

async function voiceBody(env, origin, chat, request) {
  try {
    const url = new URL(ASSET,origin);
    const response = env.ASSETS ? await env.ASSETS.fetch(new Request(url))
      : await request(url,{redirect:'error',signal:AbortSignal.timeout(3000)});
    if (!response.ok || !/^audio\/(mpeg|mp3)\b/i.test(response.headers.get('content-type') || '')) return null;
    const data = await response.arrayBuffer();
    if (!data.byteLength || data.byteLength > 64000) return null;
    const form = new FormData();
    form.set('chat_id',chat);
    form.set('caption','P2Tech V14 · عينة اختبار الصوت بالمصري');
    form.set('voice',new Blob([data],{type:'audio/mpeg'}),'p2tech-voice-check.mp3');
    return form;
  } catch {
    return null;
  }
}

export async function runTelegramTransportCheck(env, update, origin, request = fetch, now = Date.now()) {
  const chat = env?.TELEGRAM_FOUNDER_CHAT_ID;
  const msg = update?.message;
  const stamp = new Date(now).toISOString();
  if (!telegramTransportReady(env) || !isTelegramTransportCheck(msg) || !Number.isSafeInteger(update.update_id) || update.update_id < 0 ||
    msg.chat?.type !== 'private' || String(msg.chat?.id) !== chat || String(msg.from?.id) !== chat ||
    msg.from?.is_bot !== false || msg.forward_origin || msg.sender_chat ||
    !Number.isSafeInteger(msg.date) || Math.abs(now - msg.date * 1000) > 600000) {
    return {status:'blocked'};
  }

  const db = env.DB;
  await db.prepare(`CREATE TABLE IF NOT EXISTS ${RECEIPT} (
    update_id INTEGER PRIMARY KEY, date_cairo TEXT NOT NULL, started_at TEXT NOT NULL,
    text_status TEXT NOT NULL, voice_status TEXT NOT NULL, text_message_id INTEGER, voice_message_id INTEGER
  )`).run();
  const day = date.format(now);
  const claim = await db.prepare(`INSERT INTO ${RECEIPT} (update_id,date_cairo,started_at,text_status,voice_status)
    SELECT ?,?,?,'claimed','claimed'
    WHERE EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')
      AND NOT EXISTS(SELECT 1 FROM system_controls WHERE key='control_external_communication' AND value='false')
      AND (SELECT COUNT(*) FROM ${RECEIPT} WHERE date_cairo=?) < ?
    ON CONFLICT(update_id) DO NOTHING RETURNING update_id`)
    .bind(update.update_id,day,stamp,day,MAX_CHECKS_PER_DAY).first();
  if (!claim) return {status:'blocked_or_already_recorded'};

  const [text,voice] = await Promise.all([
    send(env,'sendMessage',JSON.stringify({chat_id:chat,
      text:'P2Tech V14 · اختبار الرسالة النصية من بوت المؤسس.'}),chat,request),
    (async () => {
      const media = await voiceBody(env,origin,chat,request);
      return media ? send(env,'sendVoice',media,chat,request) : unconfirmed('voice_asset_unavailable');
    })(),
  ]);
  await db.prepare(`UPDATE ${RECEIPT} SET text_status=?, text_message_id=? WHERE update_id=?`)
    .bind(text.status,text.id,update.update_id).run();
  await db.prepare(`UPDATE ${RECEIPT} SET voice_status=?, voice_message_id=? WHERE update_id=?`)
    .bind(voice.status,voice.id,update.update_id).run();
  return {status:'recorded',text:text.status,voice:voice.status};
}
