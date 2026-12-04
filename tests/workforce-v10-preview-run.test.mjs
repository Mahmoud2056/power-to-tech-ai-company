import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {workforce} from '../functions/_workforce-v10.js';
import {scheduledWorkforce} from '../functions/_workforce-v10-scheduled.js';
import {previewRunHandler} from '../functions/api/ops/workforce-v10-preview-run.js';
import {approvedNight,PREVIEW_MODEL} from '../functions/_workforce-v10-preview-run.js';
import {WORKFORCE_V10_CF_REVIEW_MODE} from '../functions/_workforce-v10-reviewers-cf.js';

const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
const immutable='https://5c5c5c5c.power-to-tech-ai-company.pages.dev';
const account='a'.repeat(32),commit='b'.repeat(40),page='123456789012345',asset='234567890123456',marker='synthetic-only-private-db-marker-1234';
const secret='fixture_preview_run_only_abcdefghijklmnopqrstuvwxyz01234';
const billing='fixture_billing_read_token_only_never_real_0987';
const now=Date.parse('2026-12-04T20:10:00.000Z'),iso=t=>new Date(t).toISOString(),clock=()=>now;
const checks={qa:{clear_purpose:true,natural_egyptian_arabic:true,supported_claims:true},compliance:{no_private_data:true,no_deception:true,owned_page_only:true}};
const planId='workers_free_fixture';
const goodPlan={id:'c'.repeat(32),currency:'USD',price:0,state:'Provisioned',rate_plan:{id:planId,public_name:'Workers Free',scope:'account',externally_managed:false,is_contract:false}};
const provider=x=>Response.json({success:true,errors:[],result:[x],result_info:{page:1,count:1,total_count:1,per_page:50}});
const b64=b=>Buffer.from(b).toString('base64url');

test('checks Cairo night, daylight saving and disallows day or rollover windows',()=>{
 assert.equal(approvedNight(now,'22:00').slot,'2026-12-04/pm');
 assert.equal(approvedNight(Date.parse('2026-07-04T19:10:00Z'),'22:00').slot,'2026-07-04/pm');
 assert.equal(approvedNight(now,'10:00'),null);
 assert.equal(approvedNight(now,'23:25'),null);
});

test('native adapter via actual D1: deny, signed one-shot, independent reviews, internal draft verification and tracked-only plan',async t=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'synthetic-preview-once'},d1Persist:false});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await db.exec("CREATE TABLE system_controls(key TEXT PRIMARY KEY,value TEXT NOT NULL); INSERT INTO system_controls VALUES ('emergency_stop','false');");
 for(const sql of readFileSync(new URL('../docs/ops/workforce-v10-preview-run.sql',import.meta.url),'utf8').replace(/^--.*$/gm,'').split(';').filter(x=>x.trim()))await db.prepare(sql).run();
 // Test DB only, no real Page, billing token, or hosted AI requests.
 const wf=workforce({db,clock});
 assert.equal((await wf.init()).ready,true);
 assert.equal((await scheduledWorkforce({db,clock,windows:'00:00,22:00'}).setup()).state,'installed');
 const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const pub=b64(await crypto.subtle.exportKey('raw',keys.publicKey));
 const claim={schema:'p2tech-workforce-preview-run-v1',origin:immutable,branch:'dot-workforce-scheduler-preview',commit_sha:commit,account_id:account,
  db_name:'p2tech-meeting-preview-db',db_marker:marker,ai_binding:'AI',gateway:false,nonce:'synthetic-nonce-for-one-shot-0001',
  not_before_utc:iso(now-120_000),expires_at_utc:iso(now+300_000),observed_at_utc:iso(now-180_000),
  plan:{owned_page_id:page,platform_draft_id:asset,scheduled_at_utc:'2026-12-05T20:30:00.000Z'}};
 async function sign(fields){
  const a=b64(JSON.stringify(fields)),sig=b64(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(a)));
  return a+'.'+sig;
 }
 const signed=await sign(claim);
 const calls=[];
 let billingCalls=0, paid=true;
 const env={DB:db,AI:{async run(model,payload){
   assert.equal(model,PREVIEW_MODEL);
   assert.equal(payload.tool_choice,'none');assert.equal(payload.store,false);
   assert.equal(payload.messages.length,2);assert.equal(payload.gateway,undefined);
   const {role,digest}=JSON.parse(payload.messages[1].content);
   calls.push({role,digest});
   return {model,id:'fixture-provider-'+role,usage:{prompt_tokens:90,completion_tokens:40,total_tokens:130},
    choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({role,digest,verdict:'accept',checks:checks[role],feedback:'المسودة واضحة وآمنة للاستخدام الداخلي.'})}}]};
 }},
 P2TECH_WORKFORCE_PREVIEW_RUN_MODE:'nightly_one_shot',P2TECH_WORKFORCE_PREVIEW_ORIGIN:'https://dot-workforce-scheduler-preview.power-to-tech-ai-company.pages.dev',P2TECH_WORKFORCE_PREVIEW_RUN_KEY:secret,
 P2TECH_WORKFORCE_PREVIEW_ATTEST_PUBLIC_KEY:pub,P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME:'22:00',
 P2TECH_WORKFORCE_V10_MODE:'draft_pilot',P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE:'probe_only',P2TECH_WORKFORCE_V10_CF_REVIEW_MODE:WORKFORCE_V10_CF_REVIEW_MODE,
 P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID:account,P2TECH_WORKFORCE_BILLING_READ_TOKEN:billing,P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID:planId,
 CF_PAGES_COMMIT_SHA:commit,CF_PAGES_BRANCH:'dot-workforce-scheduler-preview',CF_PAGES_URL:immutable};
 const fetchImpl=async (url,o)=>{
   billingCalls++;
   assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+account+'/subscriptions?page=1&per_page=50');
   assert.equal(o.method,'GET');assert.equal(o.headers.authorization,'Bearer '+billing);assert.equal(o.redirect,'manual');
   return provider(paid?{...goodPlan,price:8,state:'Paid'}:goodPlan);
 };
 const on=previewRunHandler({clock,fetchImpl});
 const go=(s=signed,e=env,host=immutable,key=secret)=>on({env:e,request:new Request(host+'/api/ops/workforce-v10-preview-run',
   {method:'POST',headers:{Authorization:'Bearer '+key,'X-P2Tech-Preview-Attestation':s}})});
 assert.equal((await go(signed,env,'https://power-to-tech-ai-company.pages.dev')).status,404);
 assert.equal((await go(signed,env,'https://dot-workforce-scheduler-preview.power-to-tech-ai-company.pages.dev')).status,404);
 assert.equal((await go(signed,env,immutable,'unauthorized')).status,401);
 assert.equal((await go(signed.slice(0,-2)+'az')).status,403);
 assert.equal((await go(await sign({...claim,commit_sha:'f'.repeat(40)}))).status,403);
 assert.equal((await go(await sign({...claim,gateway:true}))).status,403);
 assert.equal((await go(await sign({...claim,observed_at_utc:iso(now-600_001)}))).status,403);
 assert.equal((await (await go()).json()).state,'approved_preview_d1_ai_mapping_not_verified');
 assert.equal(billingCalls,0);
 await db.prepare('INSERT INTO p2v10_preview_binding VALUES(?,?,?,?,?,?,?)').bind(marker,immutable,commit,claim.branch,account,claim.db_name,page).run();
 assert.equal((await (await go()).json()).state,'authoritative_workers_free_plan_unverified');
 assert.equal(billingCalls,1);assert.equal(calls.length,0);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM p2v10_preview_run_once').first()).n,0);
 paid=false;
 const race=await Promise.all([go(),go(),go()]);
 const responses=await Promise.all(race.map(x=>x.json()));
 const result=responses.find(x=>x.state==='verified_native_internal_candidate');
 assert.ok(result,JSON.stringify(responses));
 assert.equal(result.published,false);assert.equal(result.external_actions,false);
 assert.equal(result.native_reviews_validated,2);
 assert.deepEqual(result.measured_review_tokens,{input:180,output:80});
 assert.deepEqual(new Set(calls.map(x=>x.role)),new Set(['qa','compliance']));
 assert.equal(calls.length,2);assert.equal(calls[0].digest,calls[1].digest);
 assert.equal(result.internal_receipt.kind,'organic_internal_release_candidate');
 assert.equal(result.internal_plan.provider_draft_verified,false);assert.equal(result.internal_plan.scheduled_on_provider,false);
 const plan=await db.prepare('SELECT platform_draft_id,owned_page_id,scheduled_at_utc FROM p2v10_preview_plans').first();
 assert.deepEqual(plan,{platform_draft_id:asset,owned_page_id:page,scheduled_at_utc:claim.plan.scheduled_at_utc});
 const bill=await db.prepare('SELECT SUM(neurons) n FROM p2v10_schedule_ai_budget').first();assert.equal(bill.n,128);
 const seen=billingCalls;
 const replay=await (await go()).json();
 assert.equal(replay.replay,true);assert.deepEqual(replay.internal_receipt,result.internal_receipt);
 assert.equal(billingCalls,seen);assert.equal(calls.length,2);
 assert.equal((await (await go(await sign({...claim,nonce:'separate-synthetic-nonce-denied-01'}))).json()).state,'night_has_already_been_claimed');
 for(const privateValue of [account,marker,secret,billing,asset,'fixture-provider-qa',signed])assert.ok(!JSON.stringify(result).includes(privateValue));
});
