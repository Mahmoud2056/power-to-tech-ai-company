const PAGE = '1476777775520022';
const GRAPH = 'https://graph.facebook.com/v27.0';
const MAX_REEL_BYTES = 20 * 1024 * 1024;
const PUBLIC_INSTAGRAM_FIXTURE = 'https://power-to-tech-ai-company.pages.dev/static/broll/scene_03_ecommerce_studio.jpg';

function json(status, body) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', value));
}

async function authorized(request, configured) {
  const encoder = new TextEncoder();
  const supplied = request.headers.get('authorization') || '';
  if (supplied.length > 512) return false;
  const [a, b] = await Promise.all([
    digest(encoder.encode(supplied)), digest(encoder.encode('Bearer ' + configured)),
  ]);
  return a.reduce((difference, byte, index) => difference | (byte ^ b[index]), 0) === 0;
}

async function founderAuthorized(request, configured) {
  if (!configured) return false;
  const supplied = request.headers.get('x-founder-token') || '';
  if (!supplied || supplied.length > 512) return false;
  const [a, b] = await Promise.all([digest(new TextEncoder().encode(supplied)), digest(new TextEncoder().encode(configured))]);
  return a.reduce((difference, byte, index) => difference | (byte ^ b[index]), 0) === 0;
}

async function graph(path, token, fields) {
  const options = {
    headers: { Authorization: 'Bearer ' + token },
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  };
  if (fields) {
    options.method = 'POST';
    options.body = new URLSearchParams(fields);
  }
  const response = await fetch(GRAPH + path, options);
  const body = await response.json();
  if (!response.ok || body.error) throw Error('Graph request failed');
  return body;
}

function matchesId(value, pattern) {
  return typeof value === 'string' && pattern.test(value);
}

async function verify(kind, id, token) {
  if (kind === 'instagram') {
    const result = await graph('/' + id + '?fields=id,status_code', token);
    return result.id === id && result.status_code === 'FINISHED';
  }
  if (kind === 'post') {
    const result = await graph('/' + id + '?fields=id,is_published', token);
    return result.id === id && result.is_published === false;
  }
  const result = await graph('/' + id + '?fields=id,status', token);
  const proc = result.status?.processing_phase?.status;
  return result.id === id && result.status?.publishing_phase?.publish_status === 'draft' &&
    (proc === 'complete' || proc === 'completed');
}

export async function onRequest({ request, env, params }) {
  const kind = params.kind;
  const run = env.P2TECH_DRAFT_TEST_RUN_ID;
  const instagramId = kind === 'instagram' ? env.P2TECH_IG_PROFESSIONAL_ID : null;
  const token = kind === 'instagram' ? env.P2TECH_IG_DRAFT_ACCESS_TOKEN : env.P2TECH_DRAFT_PAGE_ACCESS_TOKEN;
  const key = env.P2TECH_DRAFT_TEST_KEY;
  if (env.P2TECH_DRAFT_MODE !== 'test' || !/^[a-zA-Z0-9_-]{8,64}$/.test(run || '') ||
      !env.DB || !token || !key || !['post', 'reel', 'instagram'].includes(kind) ||
      (kind === 'instagram' && !/^\d{5,30}$/.test(instagramId || ''))) return json(404, {});
  if (!await authorized(request, key) && !await founderAuthorized(request, env.FOUNDER_AUTH_TOKEN)) return json(401, {});
  if (!['GET', 'POST'].includes(request.method)) return json(405, {});
  const db = env.DB;
  let id;
  let postId;
  let phase = 'store';
  try {
    await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_draft_tests (
      run TEXT NOT NULL, kind TEXT NOT NULL, asset_id TEXT, post_id TEXT, phase TEXT NOT NULL,
      PRIMARY KEY (run, kind)
    )`).run();
    const update = (state) => db.prepare(
      'UPDATE p2tech_draft_tests SET asset_id = ?, post_id = ?, phase = ? WHERE run = ? AND kind = ?'
    ).bind(id || null, postId || null, state, run, kind).run();
    const previous = await db.prepare(
      'SELECT asset_id, post_id, phase FROM p2tech_draft_tests WHERE run = ? AND kind = ?'
    ).bind(run, kind).first();
    if (previous || request.method === 'GET') {
      if (!previous) return json(404, { run, kind, state: 'not_started' });
      id = previous.asset_id;
      postId = previous.post_id;
      if (!id) return json(409, { run, kind, state: 'reconcile_before_retry' });
      phase = 'verify';
      const verified = await verify(kind, id, token);
      return json(verified ? 200 : 202, { run, kind, id, post_id: postId, verified, last_saved_phase: previous.phase });
    }

    let file;
    if (kind === 'reel') {
      const size = Number(request.headers.get('content-length'));
      if (request.headers.get('content-type') !== 'video/mp4' || !Number.isInteger(size) ||
          size < 12 || size > MAX_REEL_BYTES || !/^[a-f0-9]{64}$/.test(env.P2TECH_DRAFT_TEST_REEL_SHA256 || '')) {
        return json(400, { state: 'approved_mp4_required' });
      }
      file = await request.arrayBuffer();
      const checksum = Array.from(await digest(file), (byte) => byte.toString(16).padStart(2, '0')).join('');
      if (file.byteLength !== size || checksum !== env.P2TECH_DRAFT_TEST_REEL_SHA256) {
        return json(400, { state: 'approved_mp4_required' });
      }
    }

    phase = 'check_page';
    const fields = instagramId ? 'id,instagram_business_account{id}' : 'id';
    const account = await graph('/me?fields=' + encodeURIComponent(fields), token);
    if (account.id !== PAGE || (instagramId && account.instagram_business_account?.id !== instagramId)) {
      return json(409, { state: 'wrong_linked_asset' });
    }
    phase = 'reserve';
    const reservation = await db.prepare(
      "INSERT OR IGNORE INTO p2tech_draft_tests (run, kind, phase) VALUES (?, ?, 'reserved')"
    ).bind(run, kind).run();
    if (reservation.meta.changes !== 1) return json(409, { run, kind, state: 'already_reserved' });

    const label = 'P2Tech Cloudflare test ' + run;
    if (instagramId) {
      phase = 'create_instagram_container';
      const result = await graph('/' + instagramId + '/media', token, {
        image_url: PUBLIC_INSTAGRAM_FIXTURE, caption: label,
      });
      if (!matchesId(result.id, /^\d+$/)) throw Error('Missing container ID');
      id = result.id;
      await update('instagram_container_created');
    } else if (kind === 'post') {
      phase = 'create_post';
      const result = await graph('/' + PAGE + '/feed', token, { message: label, published: 'false' });
      if (!matchesId(result.id, /^1476777775520022_\d+$/)) throw Error('Missing post ID');
      id = result.id;
      await update('post_created');
    } else {
      phase = 'start_reel';
      const result = await graph('/' + PAGE + '/video_reels', token, { upload_phase: 'start' });
      if (!matchesId(result.video_id, /^\d+$/)) throw Error('Missing video ID');
      id = result.video_id;
      await update('reel_started');
      const upload = new URL(result.upload_url);
      const allowedPaths = ['/video-upload/' + id, '/video-upload/v27.0/' + id];
      if (upload.origin !== 'https://rupload.facebook.com' || upload.username || upload.password ||
          upload.search || upload.hash || !allowedPaths.includes(upload.pathname)) throw Error('Invalid upload URL');
      phase = 'upload_reel';
      const response = await fetch(upload, {
        method: 'POST',
        headers: {
          Authorization: 'OAuth ' + token, 'Content-Type': 'application/octet-stream',
          offset: '0', file_size: String(file.byteLength),
        },
        body: file, redirect: 'manual', signal: AbortSignal.timeout(60000),
      });
      if (!response.ok || (await response.json()).success !== true) throw Error('Upload failed');
      await update('reel_uploaded');
      phase = 'finish_reel';
      const finished = await graph('/' + PAGE + '/video_reels', token, {
        upload_phase: 'finish', video_id: id, video_state: 'DRAFT', description: label,
        is_ai_generated: 'true',
      });
      if (finished.success !== true) throw Error('Finish failed');
      if (matchesId(finished.post_id, /^(1476777775520022_)?\d+$/)) postId = finished.post_id;
      await update('reel_finished_as_draft');
    }
    phase = 'verify';
    const verified = await verify(kind, id, token);
    return json(verified ? 201 : 202, { run, kind, id, post_id: postId, verified });
  } catch {
    return json(502, { run, kind, id, post_id: postId, phase, state: 'check_receipt_before_retry' });
  }
}
