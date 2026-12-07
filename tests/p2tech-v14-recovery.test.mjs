import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { onRequest } from '../functions/api/[[path]].js';
import { readFinancialReceipts, recordVerifiedReceipt, validateReceipt } from '../functions/_financial-receipts.js';

globalThis.crypto ||= webcrypto;
const founder = 'fixture-founder';
function api(path, env, options = {}) {
  return onRequest({ env, request: new Request(`https://fixture.invalid/api/${path}`, options) });
}

test('a missing founder secret locks private operations and reports locked auth', async () => {
  const env = { DB: { prepare: () => assert.fail('private operation accessed storage') } };
  for (const path of ['finance/summary', 'tasks', 'overview']) assert.equal((await api(path, env)).status, 401);
  const status = await (await api('auth/status', env)).json();
  assert.equal(status.mode, 'founder_secret_missing_locked');
  assert.equal(status.authenticated, false);
});

test('marketing calendar does not attribute the historic Page reel to P2Tech', async () => {
  const response = await api('marketing/calendar', { FOUNDER_AUTH_TOKEN: founder }, {
    headers: { 'x-founder-token': founder },
  });
  assert.equal(response.status, 200);
  const calendar = await response.json();
  assert.deepEqual(calendar.promo_videos, []);
});

test('nonidentity QA failure cannot close a task as completed', async t => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'تم النشر بالفعل.' }] } }] }));
  const response = await api('tasks', { FOUNDER_AUTH_TOKEN: founder, GEMINI_API_KEY: 'fixture' }, {
    method: 'POST',
    headers: { 'x-founder-token': founder, 'content-type': 'application/json' },
    body: JSON.stringify({ assigned_employee_id: 'EMP-012', objective: 'اكتب مسودة للمراجعة فقط واتركها غير منشورة.' }),
  });
  const result = await response.json();
  assert.equal(result.status, 'blocked');
  assert.equal(result.output.mode, 'qa_rejected');
  assert.equal(result.output.qa_gate_passed, false);
  assert.equal(result.output.execution_scope, 'attempt_only');
});

test('financial receipt totals are deterministic and distinguish absence from recorded cash', async () => {
  const response = await api('finance/summary', { FOUNDER_AUTH_TOKEN: founder }, { headers: { 'x-founder-token': founder } });
  const summary = await response.json();
  assert.equal(summary.ledger_status, 'UNAVAILABLE');
  assert.equal(summary.actual.collected_cash_egp, null);

  const receipt = { case_id: 'CASE-1', source_ref: 'statement/receipt-1', kind: 'payment', amount_piastre: 100000, occurred_on: '2026-12-04' };
  assert.ok(validateReceipt(receipt, '2026-12-05'));
  assert.equal(validateReceipt({ ...receipt, amount_piastre: 1.5 }, '2026-12-05'), false);
  assert.equal(validateReceipt({ ...receipt, occurred_on: '2026-11-31' }, '2026-12-05'), false);
  const db = { prepare: () => ({ bind: () => ({
    first: async () => ({ receipts: 3, paid_cases: 1, collected: 100000, refunds: 20000, direct: 10000, operating: 0 }),
  }) }) };
  const recovered = await readFinancialReceipts(db, '2026-12');
  assert.equal(recovered.recorded_totals.operating_cash_surplus_egp, 700);
  assert.equal(recovered.status, 'RECORDED_UNRECONCILED');
  const duplicate = { prepare: () => ({ bind: () => ({
    first: async () => receipt,
    run: async () => ({ meta: { changes: 0 } }),
  }) }) };
  assert.equal(await recordVerifiedReceipt(duplicate, receipt, '2026-12-05'), 'already_recorded');
  assert.equal(await recordVerifiedReceipt(duplicate, { ...receipt, amount_piastre: 200000 }, '2026-12-05'), 'conflicting_source_reference');
});
