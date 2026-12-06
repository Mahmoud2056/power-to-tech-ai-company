import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateResult, verifyMeterReadiness } from '../scripts/verify_33_employees_live.mjs';

test('live workforce verification refuses an unmetered or unreachable provider', async () => {
  const endpoint = 'https://power-to-tech-ai-company.pages.dev';
  for (const response of [
    Response.json({ meter_enabled: false, coverage: 'metered_requests_only' }),
    Response.json({ meter_enabled: true, coverage: 'unknown' }),
    new Response(null, { status: 503 }),
  ]) {
    await assert.rejects(verifyMeterReadiness(endpoint, 'fixture', async () => response), /blocked/);
  }
  await verifyMeterReadiness(endpoint, 'fixture', async () => Response.json({
    meter_enabled: true, coverage: 'metered_requests_only',
  }));
});

test('founder credential never goes to an unapproved target', async () => {
  let called = false;
  await assert.rejects(verifyMeterReadiness('https://power-to-tech-ai-company.pages.dev.evil.example', 'fixture', async () => {
    called = true;
  }), /authorized/);
  assert.equal(called, false);
});

test('a role cannot pass a handoff without the verified predecessor task ID', () => {
  const spec = { employee: 'EMP-012', name: 'test', objective: 'test', dependsOn: 'EMP-009', requiredSignals: ['مسودة'] };
  const res = { httpStatus: 200, elapsedMs: 1, data: { id: 'next', status: 'completed', output: {
    mode: 'live_test', summary_ar: 'مسودة '.repeat(20), qa_gate_passed: true, qa_violations: [],
    approval_status: 'pending_founder_approval', published: false, handoff_from_task_ids: ['prior'],
  } } };
  assert.equal(evaluateResult(spec, res, null).passed, false);
  assert.equal(evaluateResult(spec, res, 'wrong').passed, false);
  assert.equal(evaluateResult(spec, res, 'prior').passed, true);
});
