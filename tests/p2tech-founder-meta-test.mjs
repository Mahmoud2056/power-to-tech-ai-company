import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { onRequest } from '../functions/api/ops/meta/[kind].js';
import { onRequest as messengerTest } from '../functions/api/ops/messenger-test.js';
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
  const call = (method, token) => messengerTest({ request: new Request('https://example.invalid/api/ops/messenger-test', {
    method, headers: { 'x-founder-token': token },
  }), env: cfg });
  assert.equal((await call('GET', 'wrong')).status, 401);
  assert.equal((await call('GET', 'founder')).status, 200);
  assert.equal((await call('POST', 'founder')).status, 401);
});
