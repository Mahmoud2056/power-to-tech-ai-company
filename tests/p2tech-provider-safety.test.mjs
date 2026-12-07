import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchGemini } from '../functions/_gemini-meter.js';

test('unconfigured provider meter fails closed without a network request', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unmetered request must not leave the worker'));
  const response = await fetchGemini({ GEMINI_API_KEY: 'fixture' }, 'gemini-3.8-flash', { body:'{}' });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'PROVIDER_METER_REQUIRED');
});
