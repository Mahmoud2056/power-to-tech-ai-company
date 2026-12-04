import {matchFounderToken,digest} from '../../_workforce-v10.js';
import {scheduledWorkforce} from '../../_workforce-v10-scheduled.js';
import {probePreviewWorkersFree,buildPreviewReviewerFactory} from '../../_workforce-v10-preview-policy.js';
import {createWorkforceV10CfReviewers,WORKFORCE_V10_CF_REVIEW_MODE} from '../../_workforce-v10-reviewers-cf.js';
import {approvedNight,checkPreviewApproval,matchPreviewBinding,immutablePreview,PREVIEW_MODEL} from '../../_workforce-v10-preview-run.js';
const keyPattern=/^[A-Za-z0-9_-]{43,128}$/;
const noSide={external_actions:false,published:false,customer_sends:false,account_usage_headroom_measured:false};
const out=(status,body)=>Response.json({...body,...noSide},{status,headers:{'Cache-Control':'private, no-store',Vary:'Authorization','X-Content-Type-Options':'nosniff'}});
const guard="EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')";

export function previewRunHandler({clock=Date.now,fetchImpl=globalThis.fetch}={}){
 return async ({env,request})=>{
  const url=new URL(request.url),origin=url.origin;
  if(env?.P2TECH_WORKFORCE_PREVIEW_RUN_MODE!=='nightly_one_shot'||!immutablePreview.test(origin))return out(404,{state:'preview_one_shot_disabled'});
  const key=env.P2TECH_WORKFORCE_PREVIEW_RUN_KEY;
  const used=[env.FOUNDER_AUTH_TOKEN,env.P2TECH_WORKFORCE_V10_RUNNER_KEY,env.P2TECH_WORKFORCE_V10_COMPLIANCE_KEY,env.P2TECH_WORKFORCE_V10_QA_KEY,env.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_KEY,env.P2TECH_WORKFORCE_BILLING_READ_TOKEN,env.P2TECH_WORKFORCE_PREVIEW_ATTEST_PUBLIC_KEY];
  const given=/^Bearer ([A-Za-z0-9_-]{43,128})$/.exec(request.headers.get('authorization')||'')?.[1];
  if(!keyPattern.test(key||'')||used.includes(key)||!await matchFounderToken(given,key))return out(401,{state:'preview_one_shot_auth_required'});
  if(request.method!=='POST')return out(405,{state:'preview_one_shot_post_only'});
  if(url.search||request.headers.has('content-type')||Number(request.headers.get('content-length')||0)>0)return out(400,{state:'preview_one_shot_no_inputs'});
  if(request.body){
   const r=request.body.getReader(),x=await r.read();
   if(!x.done){await r.cancel();return out(400,{state:'preview_one_shot_no_inputs'});}
  }
  const now=clock(),night=approvedNight(now,env.P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME);
  if(!night)return out(200,{state:'outside_approved_cairo_night'});
  if(!env.DB||typeof env.AI?.run!=='function'||env.P2TECH_WORKFORCE_V10_MODE!=='draft_pilot'||
    env.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE!=='probe_only'||env.P2TECH_WORKFORCE_V10_CF_REVIEW_MODE!==WORKFORCE_V10_CF_REVIEW_MODE)
    return out(409,{state:'preview_bindings_or_modes_not_ready'});
  const verified=await checkPreviewApproval({signed:request.headers.get('x-p2tech-preview-attestation'),
    publicKey:env.P2TECH_WORKFORCE_PREVIEW_ATTEST_PUBLIC_KEY,env,origin,clock});
  if(!verified.claims)return out(403,{state:verified.state});
  const {claims,proofHash}=verified,db=env.DB;
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  const verifyBinding=async r=>{
   if(r?.accountId!==claims.account_id||r?.model!==PREVIEW_MODEL||r?.previewOrigin!==origin||approvedNight(clock(),env.P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME)?.slot!==night.slot)return null;
   return matchPreviewBinding({db,claims,origin,clock});
  };
  const bindingInput={accountId:claims.account_id,model:PREVIEW_MODEL,previewOrigin:origin};
  if(!await verifyBinding(bindingInput))return out(409,{state:'approved_preview_d1_ai_mapping_not_verified'});
  let claimed=false;
  try{
   const old=await q('SELECT attestation_hash,state,result FROM p2v10_preview_run_once WHERE slot=?',night.slot).first();
   if(old){
    if(old.attestation_hash!==proofHash)return out(409,{state:'night_has_already_been_claimed'});
    if(old.result)return out(200,{...JSON.parse(old.result),replay:true});
    return out(409,{state:'night_already_claimed_outcome_unknown_no_automatic_retry'});
   }
   // Abort on unsupported provider envelope before consuming the one-shot claim.
   if(!env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID)return out(409,{state:'approved_workers_free_plan_pin_missing'});
   const plan=await probePreviewWorkersFree({accountId:claims.account_id,billingReadToken:env.P2TECH_WORKFORCE_BILLING_READ_TOKEN,
      expectedPlanId:env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID,fetchImpl,clock});
   if(!plan.verified)return out(409,{state:'authoritative_workers_free_plan_unverified',reason:plan.reason});
   const measured=[],reviewBlocks=[];
   const createReviewers=(e,options)=>{
    const reviewers=createWorkforceV10CfReviewers(e,options);
    return Object.fromEntries(Object.entries(reviewers).map(([role,a])=>[role,{...a,review:async work=>{
     let r;
     try {r=await a.review(work);} catch(error){
      const safe=typeof error?.code==='string'&&/^review_[a-z0-9_]{4,60}$/.test(error.code)?error.code:'review_unverified_error';
      reviewBlocks.push({role,reason:safe});
      throw error;
     }
     if(r?.receipt?.schema==='workforce_v10_workers_ai_review_v1')
      measured.push({role,digest:r.receipt.digest,usage:r.receipt.usage});
     return r;
    }}]));
   };
   const factory=buildPreviewReviewerFactory({createReviewers,verifyNativeBinding:verifyBinding,allowedOrigin:origin,fetchImpl,clock});
   // The existing diagnostic pin can remain the moving Preview alias. This route
   // uses only the immutable origin proved by the detached signature and D1 marker.
   const reviewEnv={
    AI:env.AI,P2TECH_WORKFORCE_PREVIEW_ORIGIN:origin,P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE:env.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE,
    P2TECH_WORKFORCE_V10_CF_REVIEW_MODE:env.P2TECH_WORKFORCE_V10_CF_REVIEW_MODE,P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID:env.P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID,
    P2TECH_WORKFORCE_BILLING_READ_TOKEN:env.P2TECH_WORKFORCE_BILLING_READ_TOKEN,P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID:env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID
   };
   const runner=scheduledWorkforce({db,clock,windows:'00:00,'+env.P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME,
      getReviewers:deps=>factory(reviewEnv,{...deps,requestOrigin:origin})});
   if(!(await runner.readiness()).ready)return out(409,{state:'preview_draft_or_schedule_schema_not_ready'});
   if(!await verifyBinding(bindingInput))return out(409,{state:'approved_preview_binding_or_night_changed'});
   const nonceHash=await digest(claims.nonce);
   const reservation=await q(`INSERT OR IGNORE INTO p2v10_preview_run_once(slot,nonce_hash,attestation_hash,state,created)
      SELECT ?,?,?,'running',? WHERE ${guard}`,night.slot,nonceHash,proofHash,clock()).run();
   if(reservation.meta.changes!==1)return out(409,{state:'night_or_approval_already_claimed_or_paused'});
   claimed=true;
   const r=await runner.run();
   const final=r?.receipt?.kind==='organic_internal_release_candidate'?r.receipt:null;
   const paired=final&&new Set(measured.filter(a=>a.digest===final.digest).map(a=>a.role)).size===2;
   const usage=measured.reduce((s,a)=>{s.input+=a.usage?.input||0;s.output+=a.usage?.output||0;return s;},{input:0,output:0});
   const result={state:paired?'verified_native_internal_candidate':final?'existing_internal_candidate_not_a_native_run':'native_run_no_verified_candidate',
    reason:r?.state||'unknown_runner_result',cairo_window:night.label,native_reviews_validated:measured.length,measured_review_tokens:usage,
    provider_hard_free_limit_verified:true,account_usage_headroom_measured:false,review_blocks:reviewBlocks,internal_receipt:paired?final:null};
   const writes=[];
   if(paired&&claims.plan){
    const planNight=approvedNight(Date.parse(claims.plan.scheduled_at_utc),env.P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME);
    const planned={tracked_only:true,provider_draft_verified:false,scheduled_on_provider:false,cairo_slot:planNight.label,scheduled_at_utc:claims.plan.scheduled_at_utc};
    writes.push(q(`INSERT INTO p2v10_preview_plans(slot,task,digest,owned_page_id,platform_draft_id,scheduled_at_utc,cairo_slot,created) VALUES(?,?,?,?,?,?,?,?)`,
      night.slot,final.task,final.digest,claims.plan.owned_page_id,claims.plan.platform_draft_id,claims.plan.scheduled_at_utc,planNight.label,clock()));
    result.internal_plan=planned;
   }
   writes.push(q("UPDATE p2v10_preview_run_once SET state=?,result=? WHERE slot=? AND attestation_hash=? AND state='running'",result.state,JSON.stringify(result),night.slot,proofHash));
   const saved=await db.batch(writes);
   if(saved.at(-1).meta.changes!==1)return out(503,{state:'preview_run_receipt_unconfirmed_no_retry'});
   return out(200,result);
  }catch{
   return out(503,{state:claimed?'preview_run_outcome_unknown_no_retry':'preview_run_preflight_failed'});
  }
 };
}
export const onRequest=previewRunHandler();
