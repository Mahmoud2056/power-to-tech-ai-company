import { requestVideoRender, VIDEO_RUNNER_REPO, VIDEO_RUNNER_WORKFLOW } from '../../_video-runner.js';

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
async function founderAuthorized(request, secret) {
  const supplied = request.headers.get('x-founder-token') || '';
  if (!secret || !supplied || supplied.length > 512) return false;
  const encode = v => new TextEncoder().encode(v);
  const [a, b] = await Promise.all([supplied, secret].map(async v => new Uint8Array(await crypto.subtle.digest('SHA-256', encode(v)))));
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
}

export async function onRequest({ request, env }) {
  // A separate run ID permits a new explicit test without erasing earlier receipts
  // or changing the Facebook and Messenger test scope.
  const run = env?.P2TECH_RENDER_TEST_RUN_ID || env?.P2TECH_DRAFT_TEST_RUN_ID;
  if (env?.P2TECH_DRAFT_MODE !== 'test' || !/^[a-zA-Z0-9_-]{8,64}$/.test(run || '') || !env.DB) return json(404, {});
  if (!await founderAuthorized(request, env.FOUNDER_AUTH_TOKEN)) return json(401, {});
  if (!['GET', 'POST'].includes(request.method)) return json(405, {});
  if (request.method === 'GET' && new URL(request.url).searchParams.get('diagnose') === 'github') {
    if (!env.GITHUB_WORKFLOW_TOKEN) return json(503, { status:'github_render_token_not_configured' });
    // Only return a fixed category: never expose any portion of a secret or exception.
    if (typeof env.GITHUB_WORKFLOW_TOKEN !== 'string' || !/^[\x21-\x7e]+$/.test(env.GITHUB_WORKFLOW_TOKEN)) {
      return json(200, { status:'github_token_invalid_format', dispatch_attempted:false });
    }
    try {
      const response = await fetch(`https://api.github.com/repos/${VIDEO_RUNNER_REPO}/actions/workflows/${VIDEO_RUNNER_WORKFLOW}`, {
        method:'GET', redirect:'manual', signal:AbortSignal.timeout(10000),
        headers:{ Authorization:`Bearer ${env.GITHUB_WORKFLOW_TOKEN}`, Accept:'application/vnd.github+json', 'User-Agent':'P2Tech-Studio' },
      });
      return json(200, { status:'github_response', github_http_status:response.status, dispatch_attempted:false });
    } catch (error) {
      const status = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'github_timeout'
        : /redirect/i.test(String(error?.message || '')) ? 'github_redirect_error'
        : error?.name === 'TypeError' ? 'github_type_error' : 'github_network_error';
      return json(200, { status, dispatch_attempted:false });
    }
  }
  try {
    const db = env.DB;
    await db.prepare('CREATE TABLE IF NOT EXISTS p2tech_render_test_receipts (run TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)').run();
    const old = await db.prepare('SELECT status, updated_at FROM p2tech_render_test_receipts WHERE run=?').bind(run).first();
    if (old) return json(200, { run, status: old.status, updated_at: old.updated_at, replay: true, completion_verified: false });
    if (request.method === 'GET') return json(404, { run, status: 'not_started' });
    if (!env.GITHUB_WORKFLOW_TOKEN) return json(503, { run, status: 'github_render_token_not_configured' });
    const now = new Date().toISOString();
    const claim = await db.prepare(`INSERT OR IGNORE INTO p2tech_render_test_receipts (run,status,updated_at)
      SELECT ?, 'requesting', ? WHERE EXISTS (SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')`).bind(run, now).run();
    if (claim.meta.changes !== 1) return json(409, { run, status: 'already_claimed_or_emergency_stop' });
    const status = await requestVideoRender(env);
    await db.prepare('UPDATE p2tech_render_test_receipts SET status=?, updated_at=? WHERE run=?').bind(status, new Date().toISOString(), run).run();
    return json(status === 'render_requested' ? 202 : 502, { run, status, completion_verified: false, automatic_retry: false });
  } catch {
    return json(503, { run, status: 'check_receipt_before_retry', automatic_retry: false });
  }
}
