import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { test } from 'node:test';
import worker from './worker.js';
import { onRequest as publicHealth } from '../functions/health.js';
import { onRequest as pagesApi } from '../functions/api/[[path]].js';

globalThis.crypto ||= webcrypto;
// Non-slot 03:17 in Cairo. Never sends to a real API.
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : ['2026-12-03T01:17:00Z'])); }
  static now() { return new RealDate('2026-12-03T01:17:00Z').valueOf(); }
};
function memoryDB(options = {}) {
  const writes = [];
  return {
    writes,
    async batch(statements) { return Promise.all(statements.map(stmt => stmt.run())); },
    prepare(sql) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() {
          if (sql.includes('WHERE key') && sql.includes('emergency_stop')) {
            return options.emergency ? { value: 'true' } : null;
          }
          if (sql.includes('SELECT 1 AS ok')) return { ok: 1 };
          if (sql.includes('FROM cron_executions ORDER BY')) {
            return { created_at: '2026-12-03T03:00:00', status: 'blocked_model', tasks_executed: 0 };
          }
          if (sql.includes('COUNT(*)')) return { cnt: 11 };
          if (sql.includes('FROM daily_quotas')) return options.quota ?? null;
          return null;
        },
        async all() { return { results: [] }; },
        async run() { writes.push({ sql, args }); return { meta: { changes: 1 } }; },
      };
    },
  };
}
async function tick(env) {
  let work;
  await worker.scheduled({ cron: '*/15 * * * *' }, env, { waitUntil(p) { work = p; } });
  return work;
}
function row(db, needle) {
  const r = db.writes.find(x => x.sql.includes(needle));
  assert.ok(r, 'expected D1 write: ' + needle);
  return r.args;
}
function mockProvider(t, response) {
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.match(String(url), /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.ok(!String(url).includes('?key='));
    assert.equal(opts?.headers?.['x-goog-api-key'], 'synthetic-provider-key');
    return Response.json(response);
  });
}

test('scheduled Worker: missing Gemini logs blocked and counts no success or tokens', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('no network expected'));
  const DB = memoryDB();
  const res = await tick({ DB });
  assert.equal(res.status, 'blocked_model');
  const task = row(DB, 'INSERT INTO tasks');
  assert.equal(task[5], 'blocked');
  assert.equal(JSON.parse(task[3]).execution_scope, 'attempt_only');
  assert.deepEqual(row(DB, 'INSERT INTO employee_runtime').slice(1,3), [0, 0]);
  assert.equal(row(DB, 'INSERT INTO cron_executions')[4], 0);
});

test('scheduled Worker: generated analysis uses reported tokens, not fake side effects', async (t) => {
  mockProvider(t, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'تحليل داخلي للتجربة فقط.' }] } }], usageMetadata: { totalTokenCount: 19 } });
  const DB = memoryDB();
  const res = await tick({ DB, GEMINI_API_KEY: 'synthetic-provider-key' });
  assert.equal(res.status, 'analysis_ready');
  const task = row(DB, 'INSERT INTO tasks');
  assert.equal(task[5], 'analysis_ready');
  assert.equal(JSON.parse(task[3]).execution_scope, 'analysis_only');
  assert.match(task[4], /no external action is verified/);
  assert.deepEqual(row(DB, 'INSERT INTO employee_runtime').slice(1,3), [0, 19]);
  assert.equal(row(DB, 'INSERT INTO cron_executions')[4], 0);
  const outcome = JSON.parse(row(DB, 'INSERT INTO events')[3]);
  assert.equal(outcome.cron_id, res.id);
  assert.equal(outcome.task_id, res.task_id);
  assert.equal(outcome.analysis_generated, true);
  assert.equal(outcome.externally_verified, false);
  assert.equal(outcome.provider_receipt_id, null);
});

test('scheduled Worker: partial model output never counts as completed', async (t) => {
  mockProvider(t, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'نص غير مكتمل. '.repeat(45) }] } }], usageMetadata: { totalTokenCount: 7 } });
  const DB = memoryDB();
  const res = await tick({ DB, GEMINI_API_KEY: 'synthetic-provider-key' });
  assert.equal(res.status, 'blocked_model');
  assert.equal(row(DB, 'INSERT INTO tasks')[5], 'blocked');
  assert.equal(JSON.parse(row(DB, 'INSERT INTO tasks')[3]).usage_tokens_reported, 21);
  assert.deepEqual(row(DB, 'INSERT INTO employee_runtime').slice(1,3), [0, 21]);
});

test('scheduled Worker: emergency and task cap exit before running employee', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('no network expected'));
  for (const [DB, expected] of [[memoryDB({ emergency: true }), 'paused_emergency_stop'], [memoryDB({ quota: { tasks_count: 120 } }), 'skipped_daily_task_cap']]) {
    assert.equal((await tick({ DB })).status, expected);
    assert.equal(DB.writes.some(x => /INSERT INTO tasks/.test(x.sql)), false);
  }
});

test('manual Worker trigger rejects missing/unmatched authorization without DB access', async () => {
  const env = { CRON_TRIGGER_TOKEN: 'synthetic-cron-token', get DB() { assert.fail('no DB access expected'); } };
  for (const headers of [{}, { authorization: 'Bearer incorrect' }]) {
    const response = await worker.fetch(new Request('https://test.invalid/run-now', { method: 'POST', headers }), env);
    assert.equal(response.status, 401);
  }
  const response = await worker.fetch(new Request('https://test.invalid/run-now', { method: 'POST', headers: { authorization: 'Bearer synthetic-cron-token' } }), { CRON_TRIGGER_TOKEN: 'synthetic-cron-token', DB: memoryDB({ emergency: true }) });
  assert.equal((await response.json()).status, 'paused_emergency_stop');
});

test('public health distinguishes a blocked recent tick and prevents cached status', async () => {
  const response = await publicHealth({ env: { DB: memoryDB() } });
  const info = await response.json();
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(info.d1_connected, true);
  assert.deepEqual(info.latest_cron_execution, { timestamp_cairo: '2026-12-03T03:00:00', status: 'blocked_model', tasks_executed: 0 });
  assert.equal((await (await publicHealth({ env: {} })).json()).latest_cron_execution, null);
});

function taskReq(body, env, auth = true) {
  return pagesApi({ request: new Request('https://test.invalid/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { 'x-founder-token': 'synthetic-founder-token' } : {}) },
    body: JSON.stringify(body),
  }), env: { FOUNDER_AUTH_TOKEN: 'synthetic-founder-token', ...env }, params: { path: ['tasks'] } });
}

test('Pages employee API: protected route and explicit no-model/dependency blockers', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('no network expected'));
  assert.equal((await taskReq({}, {}, false)).status, 401);
  const body = await (await taskReq({ objective: 'أعد تحليلاً داخلياً فقط' }, {})).json();
  assert.equal(body.status, 'blocked');
  assert.equal(body.output.mode, 'missing_gemini_key');
  const dep = await (await taskReq({ objective: 'اعتمد على التحليل السابق', dependency_task_ids: [body.id] }, { GEMINI_API_KEY: 'synthetic-provider-key' })).json();
  assert.equal(dep.status, 'blocked');
  assert.equal(dep.output.mode, 'blocked_dependency');
  assert.deepEqual(dep.output.unmet_dependency_task_ids, [body.id]);
});

test('Pages employee API: authenticated analysis reports model usage only', async (t) => {
  mockProvider(t, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'تحليل داخلي للتجربة فقط.' }] } }], usageMetadata: { totalTokenCount: 23 } });
  const response = await taskReq({ objective: 'أعد تحليلاً داخلياً فقط' }, { GEMINI_API_KEY: 'synthetic-provider-key' });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'completed');
  assert.equal(body.output.usage_tokens_reported, 23);
  assert.equal(body.output.execution_scope, 'analysis_only');
  assert.match(body.completion_evidence, /non-durable memory/);
});
