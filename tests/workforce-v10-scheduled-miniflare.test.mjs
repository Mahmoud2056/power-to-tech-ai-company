import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {workforce,digest} from '../functions/_workforce-v10.js';
import {eligibleSchedule,scheduledWorkforce,createScheduledCfBudget} from '../functions/_workforce-v10-scheduled.js';
import {scheduleHandler,onRequest} from '../functions/api/ops/workforce-v10-scheduled.js';
const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
const token='fixture_scheduler_only_abcdefghijklmn0123456789';
const founder='fixture_founder_distinct_from_schedule_key_only';
const cfg='10:00,18:00',am=Date.parse('2026-12-04T08:17:00Z'),pm=Date.parse('2026-12-04T16:17:00Z');
const account='a'.repeat(32), model='@cf/google/gemma-4-26b-a4b-it';
const makeRequest=(method='GET',secret=token,tail='')=>new Request('https://unit-testing.invalid/api/ops/workforce-v10-scheduled'+tail,{method,headers:secret?{Authorization:'Bearer '+secret}:{}});
test('Cairo half-day windows are strict and use seasonal time',()=>{
 assert.equal(eligibleSchedule(am,cfg).slot,'2026-12-04/am');
 assert.equal(eligibleSchedule(pm,cfg).slot,'2026-12-04/pm');
 assert.equal(eligibleSchedule(Date.parse('2026-07-04T07:17:00Z'),cfg).slot,'2026-07-04/am');
 assert.equal(eligibleSchedule(am,'11:55,18:00').state,'invalid_cairo_windows');
 assert.equal(eligibleSchedule(am,'09:00,18:00').state,'outside_cairo_window');
});
test('dedicated auth, real D1 lease, blind atomic approvals, revised digest, scoped CF counts and readback',async t=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'synthetic-scheduled'},d1Persist:false});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await db.exec("CREATE TABLE system_controls(key TEXT PRIMARY KEY,value TEXT NOT NULL); INSERT INTO system_controls VALUES ('emergency_stop','false');");
 let time=am;const clock=()=>time;
 const env={DB:db,FOUNDER_AUTH_TOKEN:founder,P2TECH_WORKFORCE_V10_RUNNER_KEY:token,
  P2TECH_WORKFORCE_V10_MODE:'draft_pilot',P2TECH_WORKFORCE_V10_SCHEDULE_MODE:'internal_draft_only',P2TECH_WORKFORCE_V10_SCHEDULE_WINDOWS:cfg};
 const bare=(e=env,r=makeRequest())=>onRequest({env:e,request:r});
 assert.equal((await bare(env,makeRequest('POST',founder))).status,401);
 assert.equal((await bare({...env,FOUNDER_AUTH_TOKEN:token})).status,401);
 assert.equal((await bare({...env,P2TECH_WORKFORCE_V10_SCHEDULE_MODE:'off'},makeRequest('POST'))).status,404);
 assert.equal((await bare(env,makeRequest('POST',token,'?pretend=now'))).status,400);
 assert.equal((await bare(env,makeRequest('POST',null))).status,401);
 const core=workforce({db,clock});
 assert.equal((await core.init()).ready,true);
 assert.equal((await scheduledWorkforce({db,clock,windows:cfg}).setup()).state,'installed');
 const calls=[];
 const getReviewers=(_,deps)=>{
  const proof={verified:true,bindingVerified:true,billing:'workers_free_only',accountId:account,model,attestedAt:new Date(time).toISOString(),quotaDay:'2026-12-04',
     policyEvidenceId:'local_fixture_only',remainingNeurons:256};
  const allowedPolicy={...proof,quotaEnforcement:'provider_hard_free_limit',providerDailyLimitNeurons:10_000,headroomMeasured:false};
  delete allowedPolicy.remainingNeurons;
  const measuredReserve=createScheduledCfBudget({...deps,verifyPolicy:async()=>proof});
  const providerCapReserve=createScheduledCfBudget({...deps,verifyPolicy:async()=>allowedPolicy});
  const invalidCapReserve=createScheduledCfBudget({...deps,verifyPolicy:async()=>({...allowedPolicy,providerDailyLimitNeurons:10_001})});
  return Object.fromEntries(Object.entries({qa:'EMP-028',compliance:'EMP-029'}).map(([role,employee])=>[role,{employee,origin:'approved_model',review:async input=>{
   assert.deepEqual(Object.keys(input).sort(),['digest','draft']); // Blind: no other review feedback/context.
   assert.equal(await digest(JSON.stringify(input.draft)),input.digest);
   const args={role,employee,digest:input.digest,model,maxInputTokens:4096,maxOutputTokens:320,maxNeurons:64,accountId:account,requestId:crypto.randomUUID()};
   assert.deepEqual(await invalidCapReserve(args),{allowed:false});
   const bill=await (input.draft.revision===0?measuredReserve:providerCapReserve)(args);
   assert.equal(bill.allowed,true);assert.equal(bill.reservedNeurons,64);
   calls.push([role,input.digest,input.draft.revision]);
   return {verdict:role==='compliance'&&input.draft.revision===0?'reject':'accept',feedback:'مراجعة داخلية تجريبية للمسودة.',
     receipt:{schema:'workforce_v10_workers_ai_review_v1',role,employee,digest:input.digest,result_hash:await digest(role+input.digest)}};
  }}]));
 };
 const on=scheduleHandler({clock,getReviewers});
 const call=m=>on({env,request:makeRequest(m)});
 const xs=await Promise.all([call('POST'),call('POST'),call('POST')]);
 const data=await Promise.all(xs.map(x=>x.json()));
 const completed=data.find(x=>x.state==='dispatched_internal');
 assert.ok(completed,JSON.stringify(data));assert.equal(completed.receipt.kind,'organic_internal_release_candidate');
 assert.equal(calls.length,4);assert.equal(new Set(calls.filter(x=>x[2]===0).map(x=>x[1])).size,1);
 assert.notEqual(calls.find(x=>x[2]===1)[1],calls.find(x=>x[2]===0)[1]);
 const w=await core.inspect(completed.id);
 assert.equal(w.revision,1);assert.equal(w.reviews.length,4);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM p2v10_deliverables').first()).n,1);
 assert.equal((await db.prepare('SELECT SUM(neurons) n FROM p2v10_schedule_ai_budget').first()).n,256);
 const replay=await (await call('POST')).json();
 assert.equal(replay.replay,true);assert.deepEqual(replay.receipt,completed.receipt);assert.equal(calls.length,4);
 time=pm;
 const noBinding=scheduleHandler({clock});
 const pending=await (await noBinding({env,request:makeRequest('POST')})).json();
 assert.equal(pending.state,'reviewer_unavailable',JSON.stringify(pending));
 assert.equal((await core.inspect(pending.id)).candidate,null);
 const denied=await createScheduledCfBudget({db,clock,verifyPolicy:async()=>null})({role:'qa',employee:'EMP-028',accountId:account,model,maxInputTokens:4096,maxOutputTokens:320,maxNeurons:64,requestId:crypto.randomUUID(),digest:(await core.inspect(pending.id)).digest});
 assert.deepEqual(denied,{allowed:false});
 await db.exec("UPDATE system_controls SET value='true' WHERE key='emergency_stop';");
 const stop=await (await call('POST')).json();assert.equal(stop.state,'blocked_setup');assert.equal(calls.length,4);
});
