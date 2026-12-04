import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewDiagnostic} from '../functions/api/ops/workforce-v10-preview-diagnostic.js';
import {buildPreviewReviewerFactory,combinePreviewHardFreePolicy} from '../functions/_workforce-v10-preview-policy.js';

const origin='https://fixture-preview.power-to-tech-ai-company.pages.dev';
const acct='a'.repeat(32),sub='b'.repeat(32);
const op='fixture_preview_diagnostic_only_abcdefghijklmn123456';
const billing='fixture_billing_read_token_only_never_real_98';
const clock=()=>Date.parse('2026-12-04T07:00:00Z');
const env={P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE:'probe_only',P2TECH_WORKFORCE_PREVIEW_ORIGIN:origin,
 P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_KEY:op,P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID:acct,P2TECH_WORKFORCE_BILLING_READ_TOKEN:billing,
 AI:{run(){assert.fail('AI MUST NOT be called by diagnostic');}},DB:{prepare(){assert.fail('D1 MUST NOT be queried by diagnostic');}}};
const plan={id:'workers_free_fixture',public_name:'Workers Free',scope:'account',externally_managed:false,is_contract:false};
const row={id:sub,currency:'USD',price:0,state:'Provisioned',rate_plan:plan,contact:'private-test@example.invalid'};
const body=(rows=[row])=>({success:true,errors:[],result:rows,result_info:{page:1,count:rows.length,total_count:rows.length,per_page:50}});
const req=(host=origin,method='GET',key=op,query='')=>new Request(host+'/api/ops/workforce-v10-preview-diagnostic'+query,{method,headers:key?{Authorization:'Bearer '+key}:{}});
function fixture(response){
 let calls=0;
 const route=createPreviewDiagnostic({clock,fetchImpl:async(url,o)=>{
   calls++;
   assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+acct+'/subscriptions?page=1&per_page=50');
   assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');
   assert.equal(o.headers.authorization,'Bearer '+billing);
   assert.deepEqual(Object.keys(o.headers).sort(),['accept','authorization']);
   return typeof response==='function'?response():Response.json(response);
 }});
 return {route,calls:()=>calls};
}
test('disabled, production and wrong-host, distinct key, methods and no inputs fail before provider',async()=>{
 const f=fixture(body());
 assert.equal((await f.route({request:req(),env:{...env,P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE:'off'}})).status,404);
 assert.equal((await f.route({request:req('https://power-to-tech-ai-company.pages.dev'),env})).status,404);
 assert.equal((await f.route({request:req('https://other.power-to-tech-ai-company.pages.dev'),env})).status,404);
 assert.equal((await f.route({request:req(origin,'GET',null),env})).status,401);
 assert.equal((await f.route({request:req(),env:{...env,P2TECH_WORKFORCE_V10_RUNNER_KEY:op}})).status,401);
 assert.equal((await f.route({request:req(origin,'POST'),env})).status,405);
 assert.equal((await f.route({request:req(origin,'GET',op,'?account=wrong'),env})).status,400);
 assert.equal((await (await f.route({request:req(),env:{...env,AI:null}})).json()).state,'preview_bindings_missing');
 assert.equal(f.calls(),0);
});
test('one GET discovers/pins only recognized metadata, then still no AI/account ownership/headroom claim',async()=>{
 const f=fixture(body());
 const result=await f.route({request:req(),env});
 assert.equal(f.calls(),1);assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'private, no-store');
 const x=await result.json();
 assert.deepEqual(x.subscription,{verified:false,reason:'workers_free_observed_pin_required',recognized_plan:{
  id:'workers_free_fixture',name:'Workers Free',scope:'account',state:'Provisioned',zero_price_usd:true}});
 for(const secret of [acct,sub,op,billing,'private-test@example.invalid'])assert.ok(!JSON.stringify(x).includes(secret));
 assert.equal(x.native_ai_binding_present,true);assert.equal(x.model_calls,false);
 const pinned=await (await f.route({request:req(),env:{...env,P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID:'workers_free_fixture'}})).json();
 assert.equal(pinned.subscription.verified,true);
 assert.equal(pinned.native_binding_account_verified_in_runtime,false);
 assert.equal(pinned.free_quota_headroom_verified,false);
 assert.equal(pinned.provider_hard_free_limit_verified,true);
 assert.equal(pinned.headroom_state,'not_measured');
 assert.equal(pinned.state,'blocked_authoritative_native_binding_evidence');
 assert.equal((await (await f.route({request:req(),env:{...env,P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID:'workers_wrong'}})).json()).subscription.reason,'workers_free_observed_pin_mismatch');
});
test('provider denies, missing metadata, paid conflicting and unsafe metadata fail closed',async()=>{
 for(const [fixtureBody,want] of [
  [()=>new Response('{}',{status:403}),'provider_billing_read_denied'],
  [()=>new Response(null,{status:302,headers:{location:'https://private-location.example.invalid'}}),'provider_redirect_blocked'],
  [()=>new Response(null,{status:503}),'provider_service_error'],
  [{...body(),result_info:undefined},'subscription_list_completeness_unverified'],
  [body([row,{...row,rate_plan:{...plan,public_name:'Workers AI Paid'},price:6,state:'Paid'}]),'workers_subscription_missing_or_ambiguous'],
  [body([{...row,price:4}]),'workers_free_active_zero_price_not_verified'],
  [body([{...row,rate_plan:{...plan,id:'private@example.invalid'}}]),'workers_free_name_or_id_unrecognized'],
 ]){
  const f=fixture(fixtureBody);
  const x=await(await f.route({request:req(),env})).json();
  assert.equal(x.subscription.reason,want);assert.equal(x.subscription.recognized_plan,undefined);assert.equal(x.model_calls,false);
  assert.equal(f.calls(),1);assert.ok(!JSON.stringify(x).includes('private-location'));
  if(want==='provider_billing_read_denied')assert.equal(x.subscription.http_status,403);
  if(want==='provider_redirect_blocked')assert.equal(x.subscription.http_status,302);
  if(want==='provider_service_error')assert.equal(x.subscription.http_status,503);
 }
});
test('server composition cannot be activated via environment or missing request origin',async()=>{
 assert.equal(buildPreviewReviewerFactory({allowedOrigin:origin}),null);
 const factory=buildPreviewReviewerFactory({allowedOrigin:origin,createReviewers(){assert.fail('must not instantiate adapter');},inspectDeploymentQuota(){assert.fail('must not inspect if untrusted');}});
 assert.deepEqual(factory(env,{requestOrigin:'https://wrong.example'}),{});
 assert.deepEqual(factory(env,{requestOrigin:origin}),{}); // no stated official pin
});

test('documented provider hard cap never pretends to measure usage and requires independent native binding evidence',async()=>{
 const plan={accountId:acct,model:'@cf/google/gemma-4-26b-a4b-it',verified:true,billing:'workers_free_only',attestedAt:new Date(clock()).toISOString(),policyEvidenceId:'synthetic_plan_evidence'};
 const request={accountId:plan.accountId,model:plan.model};
 const binding={verified:true,scope:'preview',previewOrigin:origin,accountId:acct,model:plan.model,native:true,bindingName:'AI',gateway:false,
  observedAt:new Date(clock()-300_000).toISOString(),evidenceId:'synthetic_binding_evidence'};
 const trial=b=>combinePreviewHardFreePolicy({verifySubscription:async()=>plan,verifyNativeBinding:async()=>b,allowedOrigin:origin,clock})(request);
 const p=await trial(binding);
 assert.equal(p.providerDailyLimitNeurons,10000);
 assert.equal(p.quotaEnforcement,'provider_hard_free_limit');
 assert.equal(p.headroomMeasured,false);
 assert.equal(p.remainingNeurons,undefined);
 assert.equal(await trial({...binding,gateway:true}),null);
 assert.equal(await trial({...binding,previewOrigin:'https://other.power-to-tech-ai-company.pages.dev'}),null);
 assert.equal(await trial({...binding,observedAt:new Date(clock()-600_001).toISOString()}),null);
 assert.equal(combinePreviewHardFreePolicy({verifySubscription:async()=>plan,allowedOrigin:origin,clock}),null);
});
