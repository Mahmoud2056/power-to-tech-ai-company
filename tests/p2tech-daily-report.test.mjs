import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cairoBounds, onRequest } from '../functions/api/ops/daily-report.js';
const url='https://example.org/api/ops/daily-report';
const key='fixture-founder-secret';
const ask=(env,headers={},method='GET')=>onRequest({request:new Request(url,{method,headers}),env});
test('Cairo day uses UTC boundaries including the DST change',()=>{
  assert.deepEqual(cairoBounds(Date.parse('2026-12-03T23:30:00Z')),{
    day:'2026-12-04',start:'2026-12-03T22:00:00.000Z',end:'2026-12-04T22:00:00.000Z'
  });
  const summer=cairoBounds(Date.parse('2026-07-08T12:00:00Z'));
  assert.equal(summer.start,'2026-07-07T21:00:00.000Z');
  assert.equal(summer.end,'2026-07-08T21:00:00.000Z');
});
test('report never opens up when secret is missing, wrong or method is not GET',async()=>{
  const DB={prepare(){assert.fail('unauthenticated database access');}};
  assert.equal((await ask({DB})).status,503);
  assert.equal((await ask({DB,FOUNDER_AUTH_TOKEN:key})).status,401);
  assert.equal((await ask({DB,FOUNDER_AUTH_TOKEN:key},{'x-founder-token':'wrong'})).status,401);
  assert.equal((await ask({DB,FOUNDER_AUTH_TOKEN:key},{'x-founder-token':key},'POST')).status,405);
});
test('report reads only scoped counts and does not claim any outbound sends',async t=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('Report must not communicate externally'));
  const seen=[];
  const DB={prepare(sql){seen.push(sql);return {bind(...bounds){assert.ok(bounds.every(x=>typeof x==='string'));return {async first(){return sql.includes('leads_runtime')?{received_today:3,awaiting_followup:1}:{n:2};}};}};}};
  const response=await ask({DB,FOUNDER_AUTH_TOKEN:key},{'x-founder-token':key});
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  const r=await response.json();
  assert.deepEqual([r.website_requests_today,r.internal_drafts_today,r.followup_due,r.external_sends_tracked],[3,2,1,false]);
  assert.equal(seen.length,2);
  assert.ok(seen.every(x=>x.startsWith('SELECT')&&!/contact_value|email|phone/.test(x)));
  assert.match(seen[0],/Website Contact/);assert.match(seen[0],/consent_scope/);assert.match(seen[0],/is_test/);assert.match(seen[1],/draft_only/);
});
test('data failure is unavailable, not a fabricated zero',async()=>{
  const DB={prepare(){throw Error('not initialized');}};
  const r=await ask({DB,FOUNDER_AUTH_TOKEN:key},{'x-founder-token':key});
  assert.equal(r.status,503);
  assert.deepEqual(await r.json(),{detail:'Report data unavailable'});
});
