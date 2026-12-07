import { digestHex } from './_customer-auth.js';

const MAX_INQUIRY_AGE_MS = 24 * 60 * 60 * 1000;
const APPROVAL_WINDOW_MS = 10 * 60 * 1000;
const PROVIDER_ID = /^\d{5,30}$/;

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
  const key = operation.endsWith('_reply') ? 'control_external_communication' : 'control_publishing';
  const result = await db.prepare("SELECT key, value FROM system_controls WHERE key IN ('emergency_stop', ?)")
    .bind(key).all();
  const controls = Object.fromEntries(result.results.map(row => [row.key, row.value]));
  return controls.emergency_stop === 'false' && controls[key] === 'true';
}

export async function recordFounderApproval(db, { operation, assetId, subjectId, payload }, now = Date.now()) {
  const digest = await digestHex(payload);
  const saved = await db.prepare(`INSERT INTO outbound_action_approvals
    (id, operation, asset_id, subject_id, payload_digest, approved_by, expires_at)
    VALUES (?, ?, ?, ?, ?, 'FOUNDER', ?)
    ON CONFLICT(operation, asset_id, subject_id) DO UPDATE SET
    payload_digest=excluded.payload_digest, expires_at=excluded.expires_at
    WHERE outbound_action_approvals.claimed_at IS NULL RETURNING id`)
    .bind(crypto.randomUUID(), operation, assetId, subjectId, digest, now + APPROVAL_WINDOW_MS).first();
  return saved?.id || null;
}

export async function claimFounderApproval(db, { operation, assetId, subjectId, payload }, now = Date.now()) {
  if (!await outboundControlsAllow(db, operation)) return false;
  const digest = await digestHex(payload);
  const claim = await db.prepare(`UPDATE outbound_action_approvals SET claimed_at=?
    WHERE operation=? AND asset_id=? AND subject_id=? AND payload_digest=?
      AND approved_by='FOUNDER' AND claimed_at IS NULL AND expires_at>?
    RETURNING id`).bind(now, operation, assetId, subjectId, digest, now).first();
  return Boolean(claim);
}
