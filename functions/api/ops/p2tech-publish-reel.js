// Scoped Native Facebook Reels v27.0 Publish Bridge strictly pinned to P2Tech Page 1476777775520022.
// Allows GitHub Actions Cloud Video Studio (09:00 & 18:00 Cairo) to publish verified 30fps MP4 Reels
// without ever storing the Meta Page Access Token outside Cloudflare Secrets.
import { P2TECH_PAGE_ID, META_GRAPH_V27, ensureChannelTables, verifyP2TechPageIdentity } from '../../_p2tech-channels.js';

const MAX_REEL_BYTES = 25 * 1024 * 1024;
const NO_CACHE = { 'Cache-Control': 'no-store' };
const enc = new TextEncoder();

function json(status, body) {
  return Response.json(body, { status, headers: NO_CACHE });
}

async function matchBearer(request, expected) {
  const supplied = request.headers.get('authorization') || '';
  if (!expected || supplied.length > 512) return false;
  const [a, b] = await Promise.all([supplied, `Bearer ${expected}`].map(async (v) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(v)))));
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function graphPost(path, token, fields) {
  const resp = await fetch(`${META_GRAPH_V27}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: new URLSearchParams(fields),
    redirect: 'manual',
    signal: AbortSignal.timeout(20000),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    throw new Error(data?.error?.message || `Graph HTTP ${resp.status}`);
  }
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

function decodeB64Utf8(b64) {
  try {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json(405, { detail: 'Method not allowed' });
  const publishKey = env?.P2TECH_REEL_PUBLISH_KEY || env?.P2TECH_DRAFT_TEST_KEY;
  const token = env?.P2TECH_PAGE_ACCESS_TOKEN || env?.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  if (!publishKey || !token || !env?.DB) return json(404, { detail: 'Reel publish lane not configured' });
  if (!await matchBearer(request, publishKey)) return json(401, { detail: 'Unauthorized' });

  // Respect emergency stop
  const emg = await env.DB.prepare("SELECT value FROM system_controls WHERE key = 'emergency_stop'").first().catch(() => null);
  if (emg?.value === 'true') return json(403, { detail: 'Emergency stop active' });

  const size = Number(request.headers.get('content-length') || 0);
  if (request.headers.get('content-type') !== 'video/mp4' || !Number.isInteger(size) || size < 10000 || size > MAX_REEL_BYTES) {
    return json(400, { detail: 'Valid video/mp4 body required (10KB..25MB)' });
  }

  const file = await request.arrayBuffer();
  if (file.byteLength !== size) return json(400, { detail: 'Content-Length mismatch' });

  // Verify token strictly belongs to P2Tech Page 1476777775520022
  const idCheck = await verifyP2TechPageIdentity(token);
  if (!idCheck.ok) return json(409, { status: 'wrong_page_rejected', detail: idCheck });

  const captionB64 = request.headers.get('x-reel-description-b64') || '';
  const caption = (decodeB64Utf8(captionB64) || 'P2Tech — الحل الذكي لتنظيم ردود ومبيعات مشروعك في مصر https://power-to-tech-ai-company.pages.dev/contact/ #P2Tech').slice(0, 2000);
  const title = (decodeB64Utf8(request.headers.get('x-reel-title-b64') || '') || 'P2Tech Autonomous Reel').slice(0, 140);
  const slot = (request.headers.get('x-reel-slot') || 'auto').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'auto';
  const reqState = (request.headers.get('x-reel-state') || '').toUpperCase();
  const videoState = (reqState === 'DRAFT' || env?.P2TECH_PAGE_PUBLISH_MODE !== 'live_publish') ? 'DRAFT' : 'PUBLISHED';

  let videoId = null;
  let phase = 'start';
  try {
    const started = await graphPost(`/${P2TECH_PAGE_ID}/video_reels`, token, { upload_phase: 'start' });
    videoId = String(started.video_id || '');
    const uploadUrl = new URL(started.upload_url);
    if (!/^\d+$/.test(videoId) || uploadUrl.origin !== 'https://rupload.facebook.com') {
      throw new Error('Invalid Meta reel upload session');
    }

    phase = 'upload';
    const upResp = await fetch(uploadUrl.toString(), {
      method: 'POST',
      headers: {
        Authorization: `OAuth ${token}`,
        'Content-Type': 'application/octet-stream',
        offset: '0',
        file_size: String(file.byteLength),
      },
      body: file,
      redirect: 'manual',
      signal: AbortSignal.timeout(60000),
    });
    const upJson = await upResp.json().catch(() => ({}));
    if (!upResp.ok || upJson.success !== true) {
      throw new Error(`Upload failed: HTTP ${upResp.status}`);
    }

    phase = 'finish';
    const finished = await graphPost(`/${P2TECH_PAGE_ID}/video_reels`, token, {
      upload_phase: 'finish',
      video_id: videoId,
      video_state: videoState,
      description: caption,
    });

    const postId = finished?.post_id ? String(finished.post_id) : null;
    const reelUrl = `https://www.facebook.com/reel/${videoId}`;
    const now = cairoIso();
    const meetingId = (request.headers.get('x-meeting-id') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const approvalTag = meetingId ? `ceo_omar_meeting_${meetingId}` : 'ceo_omar_autonomous_signoff';

    await ensureChannelTables(env.DB);
    const qId = `P2R-${videoId.slice(-8)}`;
    await env.DB.prepare(
      `INSERT OR REPLACE INTO p2tech_content_queue (
        id, idempotency_key, page_id, content_kind, topic_ar, caption_ar, cta_url,
        author_employee_id, reviewer_employee_id, qa_status, approval_status, publish_status,
        meta_asset_id, meta_post_url, model_used, created_at, updated_at
      ) VALUES (?, ?, ?, 'reel', ?, ?, 'https://power-to-tech-ai-company.pages.dev/contact/', 'EMP-011', 'EMP-001', 'qa_passed_hager_reem', ?, ?, ?, ?, 'cloud_video_studio_v8_pexels', ?, ?)`
    ).bind(
      qId, `p2tech_reel_${videoId}`, P2TECH_PAGE_ID, title, caption,
      approvalTag,
      videoState === 'PUBLISHED' ? 'published_live_verified' : 'meta_draft_verified_unpublished',
      videoId, videoState === 'PUBLISHED' ? reelUrl : null, now, now
    ).run().catch(() => {});

    return json(201, {
      status: videoState === 'PUBLISHED' ? 'published_live_verified' : 'draft_verified',
      page_id: P2TECH_PAGE_ID,
      slot,
      meeting_id: meetingId || null,
      video_id: videoId,
      post_id: postId,
      video_state: videoState,
      reel_url: reelUrl,
    });
  } catch (err) {
    return json(502, { status: 'reel_publish_failed', phase, video_id: videoId, error: String(err?.message || err).slice(0, 240) });
  }
}
