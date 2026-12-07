import assert from 'node:assert/strict';
import { createHmac, webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { onRequest } from '../functions/api/webhooks/coexist/[channel].js';

globalThis.crypto ||= webcrypto;
const syntheticSecret = 'fake-meta-app-credential';
const syntheticVerify = 'fake-meta-verify-credential';
const fakeWa = '123456789012345', fakePhone = '123456789099999';
const pageId = '1476777775520022', publicProfileId = '61597328244287', previousPage = '999999999999999';
const web = 'https://unit-test.invalid/api/webhooks/coexist/';
function envFor(options = {}) {
  const writes = [];
  const env = {
    DB: { writes, prepare(sql) { return {
      bind(...params) { writes.push(params); return this; },
      async run() { if (options.failDB) throw Error('synthetic storage error'); },
    }; } },
    P2TECH_NEXT_FB_WEBHOOK_ENABLED: 'true',
    P2TECH_NEXT_FB_APP_SECRET: syntheticSecret,
    P2TECH_NEXT_FB_VERIFY_TOKEN: syntheticVerify,
    P2TECH_NEXT_WA_WEBHOOK_ENABLED: 'true',
    P2TECH_NEXT_WA_APP_SECRET: syntheticSecret,
    P2TECH_NEXT_WA_VERIFY_TOKEN: syntheticVerify,
    P2TECH_NEXT_WABA_ID: fakeWa,
    P2TECH_NEXT_WA_PHONE_ID: fakePhone,
    ...options,
  };
  return env;
}
const invoke = (request, env, channel) => onRequest({ request, env, params: { channel } });
function sign(channel, raw, secret = syntheticSecret) {
  return new Request(web + channel, { method: 'POST', body: raw, headers: {
    'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex'),
  } });
}
const page = (id = pageId) => JSON.stringify({
  object: 'page', entry: [{ id, changes: [{ field: 'feed', value: { message: 'SYNTHETIC_PERSONAL_TEXT' } }] }],
});
const wa = (id = fakeWa, phone = fakePhone) => JSON.stringify({
  object: 'whatsapp_business_account', entry: [{ id, changes: [{
    field: 'messages', value: { metadata: { phone_number_id: phone }, messages: [{ from: '+202000000001', text: { body: 'SYNTHETIC_PERSONAL_TEXT' } }] },
  }] }],
});

test('disabled by default and fail-closed when required configuration is missing', async () => {
  assert.equal((await invoke(new Request(web+'facebook'), {}, 'facebook')).status, 404);
  assert.equal((await invoke(new Request(web+'facebook'), envFor({ P2TECH_NEXT_FB_APP_SECRET: null }), 'facebook')).status, 404);
  assert.equal((await invoke(new Request(web+'whatsapp'), envFor({ P2TECH_NEXT_WA_PHONE_ID: '' }), 'whatsapp')).status, 404);
  assert.equal((await invoke(new Request(web+'unknown'), envFor(), 'unknown')).status, 404);
});

test('verification echoes challenge only for the matching private verification secret', async () => {
  const env = envFor();
  const challenge = web + 'facebook?hub.mode=subscribe&hub.verify_token=';
  assert.equal((await invoke(new Request(challenge + 'wrong&hub.challenge=12345'), env, 'facebook')).status, 403);
  assert.equal((await invoke(new Request(challenge + syntheticVerify + '&hub.challenge=invalid'), env, 'facebook')).status, 403);
  const response = await invoke(new Request(challenge + syntheticVerify + '&hub.challenge=112233'),env,'facebook');
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '112233');
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(env.DB.writes, []);
});

test('Facebook receipts are signed and scoped to the new Page, never the legacy Page', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('no network allowed'));
  const env=envFor();
  assert.equal((await invoke(sign('facebook',page(),'wrong'),env,'facebook')).status,403);
  assert.equal((await invoke(sign('facebook',page(previousPage)),env,'facebook')).status,403);
  assert.equal((await invoke(sign('facebook',page(publicProfileId)),env,'facebook')).status,403);
  assert.equal((await invoke(sign('facebook',page()),env,'facebook')).status,200);
  assert.equal(env.DB.writes.length,1);
  assert.equal(env.DB.writes[0][0],'facebook');
  assert.doesNotMatch(JSON.stringify(env.DB.writes),/SYNTHETIC_PERSONAL|fake-meta|1476777775520022|61597328244287/);
});

test('signed tester message produces only a test draft without model or CRM writes', async t => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('test message must not call external provider'));
  const sqls = []; let received = false; let drafted = false;
  const db = { prepare(sql) { sqls.push(sql); return { run: async () => ({}), bind() { return {
    first: async () => received ? { question: 'ديمو للمقاسات؟' } : null,
    run: async () => {
      if (sql.includes('INSERT OR IGNORE INTO p2tech_messenger_test')) received = true;
      if (sql.includes("SET category = ?, reply = ?, state = 'draft'")) drafted = true;
      return { meta: { changes: 1 } };
    },
  }; } }; } };
  const env = envFor({ DB: db, P2TECH_MESSENGER_TEST_MODE:'test', P2TECH_MESSENGER_TEST_PSID:'123456' });
  const payload = JSON.stringify({ object:'page', entry:[{ id:pageId, messaging:[{
    sender:{id:'123456'}, recipient:{id:pageId}, timestamp:Date.now(), message:{mid:'m_fixture', text:'P2TECH-TEST ديمو للمقاسات؟'}
  }] }] });
  const pending = [];
  const response = await onRequest({ request:sign('facebook',payload), env, params:{ channel:'facebook' }, waitUntil:p => pending.push(p) });
  await Promise.all(pending);
  assert.equal(response.status, 200);
  assert.equal(received, true);
  assert.equal(drafted, true);
  assert.equal(sqls.some(sql => /leads_runtime|p2tech_channel_inbox/i.test(sql)), false);
});

test('WhatsApp requires the exact new account and phone IDs without recording either', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('no network allowed'));
  const env=envFor();
  assert.equal((await invoke(sign('whatsapp',wa('555555555')),env,'whatsapp')).status,403);
  assert.equal((await invoke(sign('whatsapp',wa(fakeWa,'555555555')),env,'whatsapp')).status,403);
  assert.equal((await invoke(sign('whatsapp',page()),env,'whatsapp')).status,403);
  assert.equal((await invoke(sign('whatsapp',wa()),env,'whatsapp')).status,200);
  assert.equal(env.DB.writes[0][0],'whatsapp');
  assert.doesNotMatch(JSON.stringify(env.DB.writes),/SYNTHETIC_PERSONAL|123456789|202000000001/);
});

test('bad JSON, unsupported methods, oversized requests, unavailable store are not accepted', async () => {
  const env=envFor();
  assert.equal((await invoke(sign('facebook','{'),env,'facebook')).status,400);
  assert.equal((await invoke(new Request(web+'facebook',{method:'DELETE'}),env,'facebook')).status,405);
  assert.equal((await invoke(sign('facebook','x'.repeat(256*1024+1)),env,'facebook')).status,413);
  assert.equal((await invoke(sign('facebook',page()),envFor({failDB:true}),'facebook')).status,503);
});
