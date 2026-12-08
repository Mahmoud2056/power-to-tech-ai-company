import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { VIDEO_RUNNER_REPO, requestVideoRender } from '../functions/_video-runner.js';
import { onRequest } from '../functions/health.js';

test('dispatch requests only a render on the canonical repository', async () => {
  let calls = 0;
  const status = await requestVideoRender({ GITHUB_WORKFLOW_TOKEN: 'fixture' }, async (url, request) => {
    calls++;
    assert.equal(url, 'https://api.github.com/repos/engmahmoud2057-netizen/power-to-tech-ai-company/actions/workflows/cloud_video_studio.yml/dispatches');
    assert.equal(request.method, 'POST');
    assert.equal(request.redirect, 'manual');
    assert.deepEqual(JSON.parse(request.body), { ref: 'main' });
    return new Response(null, { status: 204 });
  });
  assert.equal(calls, 1);
  assert.equal(status, 'render_requested');
});

test('missing token, rejected dispatch and uncertain delivery stay distinct', async () => {
  assert.equal(await requestVideoRender({}, () => assert.fail('network request')), 'github_render_token_not_configured');
  const env = { GITHUB_WORKFLOW_TOKEN: 'fixture' };
  assert.equal(await requestVideoRender(env, () => new Response(null, { status: 403 })), 'github_dispatch_http_403');
  assert.equal(await requestVideoRender(env, () => new Response(null, { status: 302, headers: { location: 'https://example.invalid/' } })), 'github_dispatch_http_302');
  assert.equal(await requestVideoRender(env, () => { throw new Error('timeout'); }), 'render_request_unconfirmed');
});

test('health and render job agree on the execution repo and external delivery is disabled', async () => {
  const health = await (await onRequest({ env: {} })).json();
  assert.match(health.autonomous_cloud_video, new RegExp(VIDEO_RUNNER_REPO));
  assert.equal(health.video_runner_mode, 'render_for_review');
  const workflow = await readFile(new URL('../.github/workflows/cloud_video_studio.yml', import.meta.url), 'utf8');
  assert.ok(workflow.includes(`github.repository == '${VIDEO_RUNNER_REPO}'`));
  assert.match(workflow, /PUBLISH_TO_FACEBOOK: 'false'/);
  assert.match(workflow, /SEND_TO_TELEGRAM: 'false'/);
  assert.doesNotMatch(workflow, /secrets\.|workflow_dispatch:\s*inputs:/);
});
