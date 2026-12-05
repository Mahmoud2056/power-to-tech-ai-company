import { digestHex } from './_customer-auth.js';

const MAX_INQUIRY_AGE_MS = 24 * 60 * 60 * 1000;
const APPROVAL_WINDOW_MS = 10 * 60 * 1000;
const PROVIDER_ID = /^\d{5,30}$/;
const PUBLISH_OPERATIONS = new Set(['facebook_publish', 'facebook_reel_publish', 'instagram_publish']);
const REPLY_OPERATIONS = new Set(['messenger_reply', 'whatsapp_reply']);
function controlFor(operation){
  if (REPLY_OPERATIONS.has(operation)) return 'control_external_communication';
  if (PUBLISH_OPERATIONS.has(operation)) return 'control_publishing';
  return null;
}
function validApproval(action, now){
  const {operation,assetId,subjectId,payload,reply}=action??{};
  return Boolean(controlFor(operation) && typeof assetId==='string' && PROVIDER_ID.test(assetId) &&
    typeof subjectId==='string' && subjectId.length>0 && subjectId.length<=200 &&
    typeof payload==='string' && payload.length>0 && payload.length<=40000 &&
    Number.isSafeInteger(now) && now>0 && (!REPLY_OPERATIONS.has(operation) ||
    (typeof reply?.recipientId==='string' && PROVIDER_ID.test(reply.recipientId) &&
     typeof reply.inboundId==='string' && reply.inboundId.length>0 && reply.inboundId.length<=200)));
}

export async function recordSignedInquiry(db, event, now = Date.now()) {
  const { channel, assetId, recipientId, inboundId, inboundMs, optedOut } = event;
  if (!['messenger', 'whatsapp'].includes(channel) || !PROVIDER_ID.test(assetId) ||
      !PROVIDER_ID.test(recipientId) || !inboundId || !Number.isSafeInteger(inboundMs) ||
      inboundMs <= now - MAX_INQUIRY_AGE_MS || inboundMs > now + 60000) return false;
  await db.prepare(`INSERT INTO channel_inquiry_consent (channel, asset_id, recipient_id, inbound_id, inbound_ms, opted_out)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(channel, asset_id, recipient_id) DO UPDATE SET
    inbound_id=CASE WHEN excluded.inbound_ms > channel_inquiry_consent.inbound_ms THEN excluded.inbound_id ELSE channel_inquiry_consent.inbound_id END,
    inbound_ms=MAX(channel_inquiry_consent.inbound_ms, excluded.inbound_ms),
    opted_out=MAX(channel_inquiry_consent.opted_out, excluded.opted_out)
    WHERE excluded.inbound_ms > channel_inquiry_consent.inbound_ms OR excluded.opted_out = 1`)
    .bind(channel, assetId, recipientId, inboundId, inboundMs, optedOut ? 1 : 0).run();
  return true;
}

export async function canReplyToSignedInquiry(db, { channel, assetId, recipientId, inboundId }, now = Date.now()) {
  const row = await db.prepare(`SELECT inbound_id, inbound_ms, opted_out FROM channel_inquiry_consent
    WHERE channel=? AND asset_id=? AND recipient_id=?`).bind(channel, assetId, recipientId).first();
  return Boolean(row && row.inbound_id === inboundId && row.opted_out === 0 &&
    row.inbound_ms > now - MAX_INQUIRY_AGE_MS && row.inbound_ms <= now + 60000);
}

export async function outboundControlsAllow(db, operation) {
  const key = controlFor(operation);
  if (!key) return false;
  const result = await db.prepare("SELECT key, value FROM system_controls WHERE key IN ('emergency_stop', ?)")
    .bind(key).all();
  const controls = Object.fromEntries(result.results.map(row => [row.key, row.value]));
  return controls.emergency_stop === 'false' && controls[key] === 'true';
}

function approvedPayload(action){
  if (!REPLY_OPERATIONS.has(action.operation)) return action.payload;
  return JSON.stringify([action.payload,action.reply.recipientId,action.reply.inboundId]);
}

export async function recordFounderApproval(db, action, now = Date.now()) {
  if (!validApproval(action, now)) return null;
  const {operation,assetId,subjectId}=action;
  const digest = await digestHex(approvedPayload(action));
  const saved = await db.prepare(`INSERT INTO outbound_action_approvals
    (id, operation, asset_id, subject_id, payload_digest, approved_by, expires_at)
    VALUES (?, ?, ?, ?, ?, 'FOUNDER', ?)
    ON CONFLICT(operation, asset_id, subject_id) DO UPDATE SET
    payload_digest=excluded.payload_digest, expires_at=excluded.expires_at
    WHERE outbound_action_approvals.claimed_at IS NULL RETURNING id`)
    .bind(crypto.randomUUID(), operation, assetId, subjectId, digest, now + APPROVAL_WINDOW_MS).first();
  return saved?.id || null;
}

export async function claimFounderApproval(db, action, now = Date.now()) {
  if (!validApproval(action, now)) return false;
  const {operation,assetId,subjectId,reply}=action;
  const needsConsent = REPLY_OPERATIONS.has(operation);
  const channel = needsConsent ? operation.slice(0,-'_reply'.length) : '';
  const digest = await digestHex(approvedPayload(action));
  // Evaluate both switches at claim time in the same database statement.
  const claim = await db.prepare(`UPDATE outbound_action_approvals SET claimed_at=?
    WHERE operation=? AND asset_id=? AND subject_id=? AND payload_digest=?
      AND approved_by='FOUNDER' AND claimed_at IS NULL AND expires_at>?
      AND EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')
      AND EXISTS(SELECT 1 FROM system_controls WHERE key=? AND value='true')
      AND (?=0 OR EXISTS(SELECT 1 FROM channel_inquiry_consent
        WHERE channel=? AND asset_id=? AND recipient_id=? AND inbound_id=? AND opted_out=0
        AND inbound_ms>? AND inbound_ms<=?))
    RETURNING id`).bind(now, operation, assetId, subjectId, digest, now, controlFor(operation),
      Number(needsConsent), channel, assetId, reply?.recipientId??'', reply?.inboundId??'',
      now-MAX_INQUIRY_AGE_MS, now+60000).first();
  return Boolean(claim);
}
