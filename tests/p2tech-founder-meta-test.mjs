import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { onRequest } from '../functions/api/ops/meta/[kind].js';
import { onRequest as messengerTest } from '../functions/api/ops/messenger-test.js';
import { draftCapturedTestMessage } from '../functions/_p2tech-messenger-test.js';
globalThis.crypto ||= webcrypto;

const db = { prepare: () => ({ run: async () => ({}), bind: () => ({ first: async () => null }) }) };
const env = { P2TECH_DRAFT_MODE: 'test', P2TECH_DRAFT_TEST_RUN_ID: 'fixture_run', DB: db,
  P2TECH_DRAFT_PAGE_ACCESS_TOKEN: 'fixture-page', P2TECH_DRAFT_TEST_KEY: 'fixture-test', FOUNDER_AUTH_TOKEN: 'fixture-founder' };
async function request(headers = {}, extra = {}) {
  return onRequest({ request: new Request('https://example.invalid/api/ops/meta/post', { headers }), env: { ...env, ...extra }, params: { kind: 'post' } });
}
test('founder and test key can inspect only an enabled test lane', async () => {
  assert.equal((await request()).status, 401);
  assert.equal((await request({ 'x-founder-token': 'wrong' })).status, 401);
  assert.equal((await request({ 'x-founder-token': 'fixture-founder' })).status, 404);
  assert.equal((await request({ authorization: 'Bearer fixture-test' })).status, 404);
  assert.equal((await request({ 'x-founder-token': 'fixture-founder' }, { P2TECH_DRAFT_MODE: 'live' })).status, 404);
  assert.equal((await request({ 'x-founder-token': 'fixture-founder' }, { FOUNDER_AUTH_TOKEN: '' })).status, 401);
});

test('founder can inspect test Messenger inbox but cannot send or draft using that read access', async () => {
  const db = { prepare: () => ({ run: async () => ({}), all: async () => ({ results: [] }), bind: () => ({ run: async () => ({}) }) }) };
  const cfg = { DB: db, FOUNDER_AUTH_TOKEN: 'founder', P2TECH_MESSENGER_TEST_MODE: 'test', P2TECH_MESSENGER_TEST_PSID: '123456' };
  const call = (method, token, body) => messengerTest({ request: new Request('https://example.invalid/api/ops/messenger-test', {
    method, headers: { 'x-founder-token': token, 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}),
  }), env: cfg });
  assert.equal((await call('GET', 'wrong')).status, 401);
  assert.equal((await call('GET', 'founder')).status, 200);
  assert.equal((await call('POST', 'founder', { mid:'m_fixture', action:'erase' })).status, 403);
  assert.equal((await call('POST', 'founder', { mid:'m_fixture', action:'ai_draft' })).status, 403);
  assert.equal((await call('POST', 'founder', { mid:'m_fixture', action:'approve_and_send', approved_reply:'test' })).status, 503);
});

test('test employee drafts without a model call and never sends during triage', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('draft contacted a provider'));
  const db = { prepare: sql => ({ run: async () => ({}), bind: () => ({
    first: async () => sql.includes('SELECT question') ? { question: 'ممكن ديمو للمقاسات؟' } : null,
    run: async () => ({ meta: { changes: 1 } }),
  }) }) };
  const env = { DB: db, FOUNDER_AUTH_TOKEN: 'founder', P2TECH_MESSENGER_TEST_MODE: 'test',
    P2TECH_MESSENGER_TEST_PSID: '123456', P2TECH_MESSENGER_TEST_OPERATOR_KEY: 'operator' };
  const response = await messengerTest({ request: new Request('https://example.invalid', { method:'POST',
    headers: { 'x-founder-token':'founder', 'content-type':'application/json' }, body: JSON.stringify({ mid:'m_fixture', action:'founder_test_draft' }) }), env });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.assigned_employee_id, 'EMP-024');
  assert.equal(result.sent, false);
  assert.equal(result.model, 'deterministic_test_template');
  assert.ok(result.reply);
});

test('captured test triage writes only its test inbox and uses no provider', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('test triage contacted a provider'));
  const queries = [];
  const db = { prepare: sql => { queries.push(sql); return { bind: () => ({
    first: async () => ({ question: 'ديمو للمقاسات؟' }), run: async () => ({ meta: { changes: 1 } }),
  }) }; } };
  const ok = await draftCapturedTestMessage({ DB: db, P2TECH_MESSENGER_TEST_MODE: 'test', P2TECH_MESSENGER_TEST_PSID: '123456' }, 'm_fixture');
  assert.equal(ok, true);
  assert.equal(queries.length, 2);
  assert.ok(queries.every(sql => sql.includes('p2tech_messenger_test')));
});

test('test reply requires exact approval and cannot send twice', async t => {
  let state = 'draft'; let calls = 0;
  const db = { prepare: sql => ({ run: async () => ({}), bind: (...args) => ({
    first: async () => sql.includes('SELECT reply') && state === 'draft' ? { reply: 'رد اختبار' } : null,
    run: async () => {
      if (sql.includes("SET state = 'sending'")) {
        if (state !== 'draft' || args[1] !== 'رد اختبار') return { meta: { changes: 0 } };
        state = 'sending';
      } else if (sql.includes("SET state = 'accepted_by_meta'")) state = 'accepted_by_meta';
      return { meta: { changes: 1 } };
    },
  }) }) };
  t.mock.method(globalThis, 'fetch', async url => {
    calls++;
    return String(url).includes('/me?') ? Response.json({ id: '1476777775520022' }) : Response.json({ recipient_id:'123456', message_id:'receipt' });
  });
  const env = { DB:db, FOUNDER_AUTH_TOKEN:'founder', P2TECH_MESSENGER_TEST_MODE:'test', P2TECH_MESSENGER_TEST_PSID:'123456',
    P2TECH_MESSENGER_TEST_OPERATOR_KEY:'operator', P2TECH_MESSENGER_TEST_APPROVAL_KEY:'approver', P2TECH_MESSENGER_TEST_ACCESS_TOKEN:'page' };
  const send = reply => messengerTest({ request: new Request('https://example.invalid', { method:'POST', headers: {
    'x-founder-token':'founder', 'content-type':'application/json' }, body: JSON.stringify({ mid:'m_fixture', action:'approve_and_send', approved_reply:reply }) }), env });
  assert.equal((await send('changed')).status, 409);
  assert.equal(calls, 0);
  assert.equal((await send('رد اختبار')).status, 200);
  assert.equal(calls, 2);
  assert.equal((await send('رد اختبار')).status, 409);
  assert.equal(calls, 2);
});
