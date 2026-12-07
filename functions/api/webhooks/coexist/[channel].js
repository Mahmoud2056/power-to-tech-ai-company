// Candidate coexistence lane. Pinned strictly to verified P2Tech assets.
// Messenger API Settings identifies this Page by its Graph asset ID, not its public profile URL.
import { PAGE_ID, captureTestMessages, draftCapturedTestMessage, testEnabled } from '../../../_p2tech-messenger-test.js';
import { processInboundChannelMessage } from '../../../_p2tech-channels.js';
const MAX_BYTES = 256 * 1024;
const textEncoder = new TextEncoder();

function configFor(channel, env) {
  if (channel === 'facebook' && env.P2TECH_NEXT_FB_WEBHOOK_ENABLED === 'true') {
    return {
      appSecret: env.P2TECH_NEXT_FB_APP_SECRET,
      verifyToken: env.P2TECH_NEXT_FB_VERIFY_TOKEN,
      object: 'page',
      asset: PAGE_ID,
    };
  }
  if (channel === 'whatsapp' && env.P2TECH_NEXT_WA_WEBHOOK_ENABLED === 'true') {
    const asset = env.P2TECH_NEXT_WABA_ID, phone = env.P2TECH_NEXT_WA_PHONE_ID;
    if (!/^\d{5,30}$/.test(asset || '') || !/^\d{5,30}$/.test(phone || '')) return null;
    return {
      appSecret: env.P2TECH_NEXT_WA_APP_SECRET || env.P2TECH_NEXT_FB_APP_SECRET,
      verifyToken: env.P2TECH_NEXT_WA_VERIFY_TOKEN,
      object: 'whatsapp_business_account',
      asset,
      phone,
    };
  }
  return null;
}

function respond(code, body) {
  return new Response(body, {
    status: code, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function equalSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const values = await Promise.all(
    [a,b].map(v => crypto.subtle.digest('SHA-256', textEncoder.encode(v)).then(x => new Uint8Array(x)))
  );
  let difference = 0;
  for (let i = 0; i < 32; i++) difference |= values[0][i] ^ values[1][i];
  return difference === 0;
}

async function limitedBody(request) {
  const header = request.headers.get('content-length');
  if (header && Number(header) > MAX_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function signatureMatches(keyValue, raw, signature) {
  if (!/^sha256=[0-9a-f]{64}$/i.test(signature || '')) return false;
  const key = await crypto.subtle.importKey(
    'raw', textEncoder.encode(keyValue), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
  );
  const hex = signature.slice(7);
  const bytes = Uint8Array.from(hex.match(/../g).map(x => parseInt(x, 16)));
  return crypto.subtle.verify('HMAC', key, bytes, raw);
}

function expectedAsset(payload, config) {
  if (payload?.object !== config.object || !Array.isArray(payload.entry) || !payload.entry.length) return false;
  return payload.entry.every(entry => {
    if (String(entry?.id ?? '') !== config.asset) return false;
    if (!config.phone) return true;
    return Array.isArray(entry.changes) && entry.changes.length > 0 && entry.changes.every(change =>
      change?.field === 'messages' && String(change?.value?.metadata?.phone_number_id ?? '') === config.phone
    );
  });
}

async function storeReceipt(db, channel) {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS p2tech_inbound_only_health (channel TEXT PRIMARY KEY, signed_receipt_count INTEGER NOT NULL, last_received_at TEXT NOT NULL)'
  ).run();
  await db.prepare(
    'INSERT INTO p2tech_inbound_only_health (channel, signed_receipt_count, last_received_at) VALUES (?, 1, ?) ON CONFLICT(channel) DO UPDATE SET signed_receipt_count = signed_receipt_count + 1, last_received_at = excluded.last_received_at'
  ).bind(channel, new Date().toISOString()).run();
}

export async function onRequest({ request, env, params, waitUntil }) {
  const channel = params?.channel;
  const config = configFor(channel, env || {});
  if (!config?.appSecret || !config?.verifyToken || !env?.DB) return respond(404, 'Not available.');
  if (request.method === 'GET') {
    const query = new URL(request.url).searchParams;
    const challenge = query.get('hub.challenge') || '';
    const verification = query.get('hub.verify_token');
    if (query.get('hub.mode') !== 'subscribe' || !/^\d{1,100}$/.test(challenge) ||
        !verification || verification.length > 256 || !await equalSecret(verification, config.verifyToken)) {
      return respond(403, 'Verification rejected.');
    }
    return respond(200, challenge);
  }
  if (request.method !== 'POST') return respond(405, 'Method not allowed.');
  const signature = request.headers.get('X-Hub-Signature-256');
  if (!/^sha256=[0-9a-f]{64}$/i.test(signature || '')) return respond(403, 'Signature rejected.');
  const raw = await limitedBody(request);
  if (raw === null) return respond(413, 'Payload too large.');
  if (!await signatureMatches(config.appSecret, raw, signature)) return respond(403, 'Signature rejected.');
  let payload;
  try {
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    return respond(400, 'Invalid JSON.');
  }
  if (!expectedAsset(payload, config)) return respond(403, 'Asset does not match this lane.');
  // Persist signed provider receipt count immediately so Meta always receives fast HTTP 200.
  try {
    await storeReceipt(env.DB, channel);
    if (channel === 'facebook') await captureTestMessages(payload, env);
  } catch {
    return respond(503, 'Receipt store unavailable.');
  }

  // Trigger P2Tech AI employee triage & drafting asynchronously (auto-sends ONLY when live_approved is explicitly enabled).
  const scheduleWork = typeof waitUntil === 'function' ? (p) => waitUntil(p) : (p) => p;
  if (channel === 'facebook' && (env.P2TECH_MESSENGER_AI_ENABLED === 'true' || env.P2TECH_MESSENGER_TEST_MODE === 'test' || env.P2TECH_MESSENGER_AUTO_REPLY === 'live_approved')) {
    const events = payload.entry.flatMap((entry) => Array.isArray(entry.messaging) ? entry.messaging : []);
    for (const ev of events) {
      const msg = ev?.message;
      const text = msg?.text;
      if (!ev?.sender?.id || ev?.recipient?.id !== PAGE_ID || msg?.is_echo || typeof text !== 'string' || !text.trim()) continue;
      if (testEnabled(env) && ev.sender.id === env.P2TECH_MESSENGER_TEST_PSID && text.startsWith('P2TECH-TEST ')) {
        scheduleWork(draftCapturedTestMessage(env, msg.mid).catch(() => {}));
        continue;
      }
      if (env.P2TECH_MESSENGER_TEST_MODE === 'test' && env.P2TECH_MESSENGER_AI_ENABLED !== 'true' && env.P2TECH_MESSENGER_AUTO_REPLY !== 'live_approved') continue;
      if (env.P2TECH_MESSENGER_AUTO_REPLY !== 'live_approved' && env.P2TECH_MESSENGER_TEST_PSID && ev.sender.id !== env.P2TECH_MESSENGER_TEST_PSID) {
        continue;
      }
      const cleanText = text.startsWith('P2TECH-TEST ') ? text.slice(12) : text;
      scheduleWork(processInboundChannelMessage(env, {
        channel: 'messenger',
        externalMid: msg.mid || `fb_${ev.sender.id}_${ev.timestamp || Date.now()}`,
        pageOrPhoneId: PAGE_ID,
        senderId: String(ev.sender.id),
        messageText: cleanText,
        signedInboundTimestamp: Number(ev.timestamp),
      }).catch(() => {}));
    }
  } else if (channel === 'whatsapp' && env.P2TECH_SCOPE_WHATSAPP_ENABLED === 'true' && (env.P2TECH_WA_AI_ENABLED === 'true' || env.P2TECH_WA_AUTO_REPLY === 'live_approved')) {
    for (const entry of payload.entry || []) {
      for (const ch of entry.changes || []) {
        const val = ch?.value || {};
        const names = Object.fromEntries((val.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
        for (const m of val.messages || []) {
          if (!m?.from || !m?.text?.body) continue;
          scheduleWork(processInboundChannelMessage(env, {
            channel: 'whatsapp',
            externalMid: m.id || `wa_${m.from}_${m.timestamp || Date.now()}`,
            pageOrPhoneId: String(val?.metadata?.phone_number_id || config.phone || ''),
            senderId: String(m.from),
            senderName: names[m.from] || '',
            messageText: String(m.text.body),
            signedInboundTimestamp: Number(m.timestamp) * 1000,
          }).catch(() => {}));
        }
      }
    }
  }
  return respond(200, 'Accepted.');
}
