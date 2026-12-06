import { claimFounderApproval } from '../../_channel-authorization.js';
// Scoped, replay-safe Meta Reels bridge for P2Tech's new Page only.
import { P2TECH_PAGE_ID, META_GRAPH_V27, ensureChannelTables, verifyP2TechPageIdentity } from '../../_p2tech-channels.js';

const MAX_REEL_BYTES = 25 * 1024 * 1024;
const enc = new TextEncoder();
const idPattern = /^\d{6,30}$/;
const keyPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{7,95}$/;
const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const digest = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const sha = async bytes => Array.from(await digest(bytes), n => n.toString(16).padStart(2, '0')).join('');

async function matchBearer(request, expected) {
  const supplied = request.headers.get('authorization') || '';
  if (!expected || supplied.length > 512) return false;
  const [a, b] = await Promise.all([supplied, 'Bearer ' + expected].map(v => digest(enc.encode(v))));
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function graph(path, token, fields = null) {
  const resp = await fetch(META_GRAPH_V27 + path, {
    method: fields ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token },
    ...(fields ? { body: new URLSearchParams(fields) } : {}),
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) throw new Error('Graph request not confirmed');
  return data;
}

function cairoIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}:${m.second}`;
}

function decodeB64Utf8(value) {
  try { return new TextDecoder().decode(Uint8Array.from(atob(value), c => c.charCodeAt(0))); }
  catch { return ''; }
}

function matchFacebookPermalink(raw, id) {
  if (typeof raw !== 'string' || !(raw.startsWith('/') || raw.startsWith('https://'))) return false;
  try {
    const url = new URL(raw, 'https://www.facebook.com');
    if (!['https://www.facebook.com', 'https://facebook.com'].includes(url.origin) || url.username || url.password) return false;
    const path = url.pathname.replace(/\/+$/, '');
    return path === '/reel/' + id ||
      (path === '/watch' && url.searchParams.get('v') === id) ||
      (path === '/video.php' && url.searchParams.get('v') === id) ||
      (path.endsWith('/videos/' + id));
  } catch { return false; }
}

function verifyReadback(data, id, state) {
  if (String(data?.id || '') !== id || String(data?.from?.id || '') !== P2TECH_PAGE_ID) return false;
  const phase = data?.status?.publishing_phase;
  if (data?.status?.video_status !== 'ready' || !['complete', 'completed'].includes(phase?.status)) return false;
  if (state === 'DRAFT') return phase?.publish_status === 'draft';
  return phase?.publish_status === 'published' && matchFacebookPermalink(data.permalink_url, id);
}

const claimSchema =
  'CREATE TABLE IF NOT EXISTS p2tech_reel_bridge_receipts (' +
  'request_key TEXT PRIMARY KEY, media_sha TEXT NOT NULL, payload_sha TEXT NOT NULL, video_state TEXT NOT NULL, ' +
  'slot TEXT NOT NULL, title TEXT NOT NULL, caption TEXT NOT NULL, meeting_id TEXT, phase TEXT NOT NULL, video_id TEXT, post_id TEXT, ' +
  'verified_status TEXT, verified_url TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(video_state, media_sha))';
const readByKey = 'SELECT * FROM p2tech_reel_bridge_receipts WHERE request_key = ?';
const time = () => new Date().toISOString();
function pending(row, replay = false) {
  return json(202, { status: row.video_state === 'DRAFT' ? 'draft_pending_verification' : 'publish_pending_verification',
    page_id: P2TECH_PAGE_ID, slot: row.slot, meeting_id: row.meeting_id ?? null, video_id: row.video_id ?? null, video_state: row.video_state,
    phase: row.phase, replay, automatic_resend: false });
}

function verified(row, replay = false) {
  return json(replay ? 200 : 201, { status: row.verified_status,
    page_id: P2TECH_PAGE_ID, slot: row.slot, meeting_id: row.meeting_id ?? null, video_id: row.video_id, post_id: row.post_id ?? null,
    video_state: row.video_state, reel_url: row.verified_url ?? null,
    evidence: 'meta_authenticated_readback', replay, automatic_resend: false });
}

async function reconcile(db, token, row, replay) {
  if (row.verified_status) return verified(row, replay);
  if (!['finishing', 'awaiting_readback'].includes(row.phase) || !idPattern.test(row.video_id || '')) return pending(row, replay);
  try {
    const data = await graph('/' + row.video_id + '?fields=id,from,status,permalink_url', token);
    if (!verifyReadback(data, row.video_id, row.video_state)) return pending(row, replay);
    const live = row.video_state === 'PUBLISHED';
    const status = live ? 'published_live_verified' : 'draft_verified';
    const url = live ? 'https://www.facebook.com/reel/' + row.video_id : null;
    const now = time();
    await db.batch([
      db.prepare('UPDATE p2tech_reel_bridge_receipts SET verified_status=?, verified_url=?, phase=?, updated_at=? WHERE request_key=? AND video_id=? AND verified_status IS NULL')
        .bind(status, url, 'verified', now, row.request_key, row.video_id),
      db.prepare(
        'INSERT OR IGNORE INTO p2tech_content_queue (' +
        'id,idempotency_key,page_id,content_kind,topic_ar,caption_ar,cta_url,author_employee_id,reviewer_employee_id,qa_status,approval_status,publish_status,' +
        'meta_asset_id,meta_post_url,model_used,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
      ).bind('P2R-' + row.video_id, 'p2tech_reel_' + row.video_id, P2TECH_PAGE_ID, 'reel', row.title, row.caption,
        'https://power-to-tech-ai-company.pages.dev/contact/', '', '', 'not_attested_by_bridge',
        'not_attested_by_bridge', live ? status : 'meta_draft_verified_unpublished', row.video_id, url, 'cloud_video_studio_v8_pexels', cairoIso(), cairoIso()),
    ]);
    return verified({ ...row, verified_status: status, verified_url: url }, replay);
  } catch {
    return pending(row, replay);
  }
}

async function recordPhase(db, row, phase, changes = {}) {
  const next = { ...row, ...changes, phase };
  const write = await db.prepare('UPDATE p2tech_reel_bridge_receipts SET phase=?, video_id=?, post_id=?, updated_at=? WHERE request_key=? AND verified_status IS NULL')
    .bind(phase, next.video_id ?? null, next.post_id ?? null, time(), row.request_key).run();
  if (write.meta?.changes !== 1) throw new Error('Receipt transition not acknowledged');
  return next;
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json(405, { detail: 'Method not allowed' });
  const state = (request.headers.get('x-reel-state') || 'DRAFT').toUpperCase();
  if (state !== 'DRAFT' && state !== 'PUBLISHED') return json(400, { status: 'invalid_reel_state' });
  const live = state === 'PUBLISHED';
  const db = env?.DB;
  const key = live ? env?.P2TECH_REEL_PUBLISH_KEY : env?.P2TECH_DRAFT_TEST_KEY;
  const token = live ? env?.P2TECH_PAGE_ACCESS_TOKEN : env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  if (!key || !token || !db || (live && key === env?.P2TECH_DRAFT_TEST_KEY)) {
    return json(404, { status: 'reel_lane_not_configured' });
  }
  if (!await matchBearer(request, key)) return json(401, { status: 'unauthorized' });
  if (live && env?.P2TECH_PAGE_PUBLISH_MODE !== 'live_publish') return json(403, { status: 'live_publish_disabled' });

  const size = Number(request.headers.get('content-length') || 0);
  if (request.headers.get('content-type') !== 'video/mp4' || !Number.isSafeInteger(size) || size < 10000 || size > MAX_REEL_BYTES) {
    return json(400, { detail: 'Valid video/mp4 body required (10KB..25MB)' });
  }

  let claimed = null;
  try {
    const controls = await db.prepare("SELECT value FROM system_controls WHERE key = 'emergency_stop'").first();
    if (String(controls?.value).toLowerCase() === 'true') return json(403, { status: 'emergency_stop_active' });
    const suppliedKey = request.headers.get('x-reel-idempotency-key');
    if (suppliedKey && !keyPattern.test(suppliedKey)) return json(400, { status: 'invalid_idempotency_key' });

    const file = await request.arrayBuffer();
    if (file.byteLength !== size) return json(400, { detail: 'Content-Length mismatch' });
    const mediaSha = await sha(file);
    const caption = (decodeB64Utf8(request.headers.get('x-reel-description-b64') || '') ||
      'P2Tech https://power-to-tech-ai-company.pages.dev/contact/ #P2Tech').slice(0, 2000);
    const title = (decodeB64Utf8(request.headers.get('x-reel-title-b64') || '') || 'P2Tech Reel').slice(0, 140);
    const slot = (request.headers.get('x-reel-slot') || 'auto').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'auto';
    const meetingId = (request.headers.get('x-meeting-id') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || null;
    const payloadSha = await sha(enc.encode(JSON.stringify([mediaSha, caption, title, slot, meetingId])));
    const requestKey = state + ':' + (suppliedKey || ('sha256-' + mediaSha));
    const page = await verifyP2TechPageIdentity(token);
    if (!page.ok || page.page_id !== P2TECH_PAGE_ID) return json(409, { status: 'wrong_page_rejected' });

    // No Meta write occurs until the emergency check, lane identity, and durable atomic claim succeed.
    await ensureChannelTables(db);
    await db.prepare(claimSchema).run();
    const now = time();
    const claim = await db.prepare(
      'INSERT OR IGNORE INTO p2tech_reel_bridge_receipts (request_key,media_sha,payload_sha,video_state,slot,title,caption,meeting_id,phase,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
    ).bind(requestKey, mediaSha, payloadSha, state, slot, title, caption, meetingId, 'claimed', now, now).run();
    if (claim.meta?.changes !== 1) {
      const sameKey = await db.prepare(readByKey).bind(requestKey).first();
      if (sameKey && sameKey.payload_sha !== payloadSha) return json(409, { status: 'idempotency_payload_conflict', automatic_resend: false });
      const existing = sameKey || await db.prepare('SELECT * FROM p2tech_reel_bridge_receipts WHERE video_state=? AND media_sha=?').bind(state, mediaSha).first();
      if (!existing) return json(503, { status: 'reel_receipt_unavailable', automatic_resend: false });
      return reconcile(db, token, existing, true);
    }
    claimed = { request_key: requestKey, slot, title, caption, meeting_id: meetingId, video_state: state, phase: 'claimed', created_at: now };

    if (live) {
      const authorized = await claimFounderApproval(db, { operation: 'facebook_reel', assetId: P2TECH_PAGE_ID,
        subjectId: requestKey, payload: JSON.stringify([mediaSha, caption, title, slot, meetingId]) });
      if (!authorized) {
        await db.prepare("DELETE FROM p2tech_reel_bridge_receipts WHERE request_key=? AND phase='claimed'").bind(requestKey).run();
        return json(403, { status: 'scoped_founder_approval_required', automatic_resend: false });
      }
    }
    const started = await graph('/' + P2TECH_PAGE_ID + '/video_reels', token, { upload_phase: 'start' });
    const id = String(started.video_id || '');
    const uploadUrl = new URL(started.upload_url);
    if (!idPattern.test(id) || uploadUrl.origin !== 'https://rupload.facebook.com' || uploadUrl.username || uploadUrl.password) {
      throw new Error('Upload session not confirmed');
    }
    claimed = await recordPhase(db, claimed, 'uploading', { video_id: id });
    const up = await fetch(uploadUrl.toString(), {
      method: 'POST',
      headers: { Authorization: 'OAuth ' + token, 'Content-Type': 'application/octet-stream', offset: '0', file_size: String(size) },
      body: file, redirect: 'manual', signal: AbortSignal.timeout(60000),
    });
    const upJson = await up.json().catch(() => ({}));
    if (!up.ok || upJson.success !== true) throw new Error('Upload not confirmed');

    // After this point any response can be ambiguous. Retry only reads the original video ID.
    claimed = await recordPhase(db, claimed, 'finishing');
    const finished = await graph('/' + P2TECH_PAGE_ID + '/video_reels', token, {
      upload_phase: 'finish', video_id: id, video_state: state, description: caption,
    });
    if (finished.success !== true && !finished.post_id) return reconcile(db, token, claimed, false);
    const candidate = String(finished.post_id || '');
    const postId = /^(?:\d{6,30}_)?\d{6,30}$/.test(candidate) ? candidate : null;
    claimed = await recordPhase(db, claimed, 'awaiting_readback', { post_id: postId });
    return reconcile(db, token, claimed, false);
  } catch {
    if (claimed && ['finishing', 'awaiting_readback'].includes(claimed.phase)) return reconcile(db, token, claimed, false);
    if (claimed) return pending(claimed);
    return json(503, { status: 'reel_preflight_unavailable', automatic_resend: false });
  }
}
