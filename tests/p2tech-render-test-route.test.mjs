import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { onRequest } from '../functions/api/ops/render-test.js';
globalThis.crypto ||= webcrypto;

function fixtureDb({ stopped = false } = {}) {
  let receipt = null;
  return { prepare(sql) { return {
    run: async () => ({}),
    bind(...args) { return {
      first: async () => receipt,
      run: async () => {
        if (sql.includes('INSERT OR IGNORE')) {
          if (receipt || stopped) return { meta: { changes: 0 } };
          receipt = { status: 'requesting', updated_at: args[1] }; return { meta: { changes: 1 } };
        }
        if (sql.startsWith('UPDATE')) receipt = { status: args[0], updated_at: args[1] };
        return { meta: { changes: 1 } };
      },
    }; },
  }; } };
}
const cfg = db => ({ DB: db, FOUNDER_AUTH_TOKEN: 'founder', P2TECH_DRAFT_MODE: 'test',
  P2TECH_DRAFT_TEST_RUN_ID: 'fixture_run', GITHUB_WORKFLOW_TOKEN: 'github-fixture' });
function call(env, token, method = 'POST') {
  return onRequest({ request: new Request('https://example.invalid/api/ops/render-test', { method, headers: { 'x-founder-token': token } }), env });
}
test('only authorized founder in test mode can dispatch and repeated requests never dispatch again', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => { calls++; return new Response(null, { status: 204 }); });
  const env = cfg(fixtureDb());
  assert.equal((await call(env, 'wrong')).status, 401);
  assert.equal((await call({ ...env, P2TECH_DRAFT_MODE:'live' }, 'founder')).status, 404);
  assert.equal((await call(env, 'founder')).status, 202);
  const repeated = await call(env, 'founder');
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).replay, true);
  assert.equal(calls, 1);
});
test('emergency stop and missing token prevent dispatch', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected dispatch'));
  assert.equal((await call(cfg(fixtureDb({ stopped: true })), 'founder')).status, 409);
  assert.equal((await call({ ...cfg(fixtureDb()), GITHUB_WORKFLOW_TOKEN: '' }, 'founder')).status, 503);
});
test('separate render test run is explicit and preserves the draft scope', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null,{status:204}));
  const env={...cfg(fixtureDb()),P2TECH_RENDER_TEST_RUN_ID:'render_test_20261208'};
  const data=await (await call(env,'founder')).json();
  assert.equal(data.run,'render_test_20261208');
  assert.equal(env.P2TECH_DRAFT_TEST_RUN_ID,'fixture_run');
});
test('founder-only GitHub diagnostic uses a single read-only request and never returns credentials', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls++;
    assert.equal(init.method, 'GET');
    assert.equal(init.redirect, 'manual');
    assert.match(url, /^https:\/\/api\.github\.com\/repos\/engmahmoud2057-netizen\/power-to-tech-ai-company\/actions\/workflows\/cloud_video_studio\.yml$/);
    return new Response(null,{status:403});
  });
  const env=cfg(fixtureDb());
  const req=token=>new Request('https://example.invalid/api/ops/render-test?diagnose=github',{headers:{'x-founder-token':token}});
  assert.equal((await onRequest({request:req('wrong'),env})).status,401);
  assert.equal(calls,0);
  const data=await (await onRequest({request:req('founder'),env})).json();
  assert.deepEqual(data,{status:'github_response',github_http_status:403,dispatch_attempted:false});
  assert.equal(JSON.stringify(data).includes(env.GITHUB_WORKFLOW_TOKEN),false);
  assert.equal(calls,1);
});
test('diagnostic categorizes malformed credentials without a request or exposing them', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected network request'));
  const env={...cfg(fixtureDb()),GITHUB_WORKFLOW_TOKEN:'fixture\nsecret'};
  const request=new Request('https://example.invalid/api/ops/render-test?diagnose=github',{headers:{'x-founder-token':'founder'}});
  const data=await (await onRequest({request,env})).json();
  assert.deepEqual(data,{status:'github_token_invalid_format',dispatch_attempted:false});
  assert.equal(JSON.stringify(data).includes('fixture'),false);
});
test('diagnostic returns a fixed error category and never an exception message', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('secret fixture detail'); });
  const request=new Request('https://example.invalid/api/ops/render-test?diagnose=github',{headers:{'x-founder-token':'founder'}});
  const data=await (await onRequest({request,env:cfg(fixtureDb())})).json();
  assert.deepEqual(data,{status:'github_type_error',dispatch_attempted:false});
});
