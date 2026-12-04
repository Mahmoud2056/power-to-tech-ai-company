import {digest} from './_workforce-v10.js';
import {combineWorkersFreePolicy} from './_workforce-v10-subscription-policy.js';
import {createCfScheduleReviewFactory} from './_workforce-v10-scheduled.js';

const planModel='@cf/google/gemma-4-26b-a4b-it';
const office='https://api.cloudflare.com/client/v4/accounts/';
const accountRe=/^[a-f0-9]{32}$/;
const tokenRe=/^[A-Za-z0-9_-]{25,160}$/;
const planIdRe=/^(?:free|workers[-_a-z0-9]{0,55})$/i;
const knownStates=new Set(['Trial','Provisioned','Paid','AwaitingPayment','Cancelled','Failed','Expired']);
const terminal=new Set(['Cancelled','Failed','Expired']);
const MAX=65_536;
const FREE_PROVIDER_DAILY_NEURONS=10_000;
const MAX_BINDING_PROOF_AGE=10*60*1000;
export const ownedPreview=/^https:\/\/[a-z0-9-]{1,63}\.power-to-tech-ai-company\.pages\.dev$/;
const failed=(reason,status)=>({verified:false,reason,...(Number.isInteger(status)&&status>=100&&status<=599&&(status<200||status>=300)?{http_status:status}:{})});
async function read(response){
 const reader=response.body?.getReader();if(!reader)return null;
 let body='',size=0;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){
   const part=await reader.read();if(part.done)break;
   size+=part.value.byteLength;
   if(size>MAX){await reader.cancel();return null;}
   body+=decoder.decode(part.value,{stream:true});
  }
  return JSON.parse(body+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}

// Exactly one pinned Billing Read account request. No fallback URL, auth, or pagination.
export async function probePreviewWorkersFree({accountId,billingReadToken,expectedPlanId,fetchImpl=globalThis.fetch,clock=Date.now}={}){
 if(!accountRe.test(accountId||''))return failed('pinned_account_missing_or_invalid');
 if(!tokenRe.test(billingReadToken||''))return failed('billing_read_token_missing_or_invalid');
 if(expectedPlanId!=null&&!planIdRe.test(expectedPlanId))return failed('configured_plan_id_invalid');
 let response;
 try{
  response=await fetchImpl.call(globalThis,office+accountId+'/subscriptions?page=1&per_page=50',{
    method:'GET',headers:{authorization:'Bearer '+billingReadToken,accept:'application/json'},
    redirect:'manual',signal:AbortSignal.timeout(4_500)
  });
 }catch(error){return failed(error?.name==='AbortError'||error?.name==='TimeoutError'?'provider_timeout':'provider_unreachable');}
 // Never follow and never expose redirect targets or provider headers.
 if((response?.status>=300&&response?.status<400)||response?.redirected)return failed('provider_redirect_blocked',response?.status);
 if(response?.status===401||response?.status===403)return failed('provider_billing_read_denied',response?.status);
 if(response?.status===429)return failed('provider_rate_limited',response?.status);
 if(response?.status>=500)return failed('provider_service_error',response?.status);
 if(!response?.ok)return failed('provider_response_unavailable',response?.status);
 const envelope=await read(response);
 if(envelope?.success!==true||!Array.isArray(envelope.errors)||envelope.errors.length||!Array.isArray(envelope.result))return failed('provider_response_unrecognized');
 const rows=envelope.result, page=envelope.result_info;
 if(!page||page.page!==1||page.count!==rows.length||page.total_count!==rows.length||!Number.isSafeInteger(page.per_page)||
    page.per_page<rows.length||page.per_page>50||rows.length>50||
    (page.total_pages!=null&&page.total_pages!==1)||page.next_cursor||page.cursor||response.headers.get('link')?.includes('rel="next"'))
   return {...failed('subscription_list_completeness_unverified'),pagination_checks:{
     has_info:!!page, on_first_page:page?.page===1, count_matches:page?.count===rows.length,
     total_matches:page?.total_count===rows.length, size_in_bounds:Number.isSafeInteger(page?.per_page)&&page.per_page>=rows.length&&page.per_page<=50,
     total_pages_valid:page?.total_pages==null||page.total_pages===1, next_present:!!(page?.next_cursor||page?.cursor||response.headers.get('link')?.includes('rel=\"next\"'))
   }};
 if(rows.some(x=>!x?.rate_plan||typeof x.rate_plan.public_name!=='string'||typeof x.rate_plan.id!=='string'||!knownStates.has(x.state)))
   return failed('subscription_rows_unrecognized');
 const workerRows=rows.filter(x=>/worker/i.test(x.rate_plan.public_name+' '+x.rate_plan.id+' '+(x.rate_plan.scope||''))).filter(x=>!terminal.has(x.state));
 if(workerRows.length!==1)return failed('workers_subscription_missing_or_ambiguous');
 const sub=workerRows[0],plan=sub.rate_plan;
 if(plan.public_name!=='Workers Free'||!planIdRe.test(plan.id))return failed('workers_free_name_or_id_unrecognized');
 if(sub.state!=='Provisioned'||sub.price!==0||sub.currency!=='USD'||plan.scope!=='account'||
    plan.externally_managed!==false||plan.is_contract!==false||!accountRe.test(sub.id||''))
   return failed('workers_free_active_zero_price_not_verified');
 // Only provider-recognized enumerated, non-customer-specific fields may leave this helper.
 const recognized={id:plan.id,name:'Workers Free',state:'Provisioned',scope:'account',zero_price_usd:true};
 if(expectedPlanId==null)return {verified:false,reason:'workers_free_observed_pin_required',recognized};
 if(expectedPlanId!==plan.id)return {verified:false,reason:'workers_free_observed_pin_mismatch',recognized};
 const attestedAt=new Date(clock()).toISOString();
 const proof={verified:true,billing:'workers_free_only',accountId,model:planModel,attestedAt,
   policyEvidenceId:'CFPREVIEW-'+(await digest(JSON.stringify([accountId,sub.id,plan.id,attestedAt]))).slice(0,32)};
 return {verified:true,reason:'workers_free_plan_verified',recognized,proof};
}

/**
 * Preview-only optional host composition. Caller must verify exact native binding
 * ownership and current UTC-day measured headroom using a trusted internal source.
 * No environment-only quota assertion, gateway fallback, or control by HTTP body.
 */
export function buildPreviewReviewerFactory({createReviewers,inspectDeploymentQuota,verifyNativeBinding,allowedOrigin,fetchImpl=globalThis.fetch,clock=Date.now}={}){
 if(!ownedPreview.test(allowedOrigin||'')||typeof createReviewers!=='function'||(typeof inspectDeploymentQuota!=='function'&&typeof verifyNativeBinding!=='function'))return null;
 return (env,deps)=>{
  if(deps?.requestOrigin!==allowedOrigin||env?.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE!=='probe_only'||env.P2TECH_WORKFORCE_PREVIEW_ORIGIN!==allowedOrigin||
    typeof env.AI?.run!=='function'||!planIdRe.test(env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID||''))return {};
  const verifySubscription=async r=>{
   if(r.accountId!==env.P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID||r.model!==planModel)return null;
   const probe=await probePreviewWorkersFree({accountId:r.accountId,billingReadToken:env.P2TECH_WORKFORCE_BILLING_READ_TOKEN,
     expectedPlanId:env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID,fetchImpl,clock});
   return probe.proof||null;
  };
  const measured=typeof inspectDeploymentQuota==='function'?combineWorkersFreePolicy({verifySubscription,inspectDeploymentQuota:async r=>{
    const facts=await inspectDeploymentQuota(Object.freeze({...r,previewOrigin:allowedOrigin}));
    if(facts?.previewOrigin!==allowedOrigin)return null;
    return facts;
  },clock}):null;
  const bounded=typeof verifyNativeBinding==='function'?combinePreviewHardFreePolicy({verifySubscription,verifyNativeBinding,allowedOrigin,clock}):null;
  // A measured-quota lane never falls back if it says usage is exhausted.
  const verifyPolicy=measured||bounded;
  return createCfScheduleReviewFactory({createReviewers,verifyPolicy})(env,deps);
 };
}

// Cloudflare's documented Workers Free limit rejects additional usage rather than
// billing it. This branch does not infer or fabricate how much quota is left.
// https://developers.cloudflare.com/workers-ai/platform/pricing/
export function combinePreviewHardFreePolicy({verifySubscription,verifyNativeBinding,allowedOrigin,clock=Date.now}={}){
 if(typeof verifySubscription!=='function'||typeof verifyNativeBinding!=='function'||!ownedPreview.test(allowedOrigin||''))return null;
 return async requested=>{
  const [plan,binding]=await Promise.all([verifySubscription(requested),verifyNativeBinding(Object.freeze({...requested,previewOrigin:allowedOrigin}))]);
  const now=clock(),pdate=Date.parse(plan?.attestedAt||''),bdate=Date.parse(binding?.observedAt||'');
  if(plan?.verified!==true||plan?.billing!=='workers_free_only'||plan.accountId!==requested?.accountId||plan.model!==requested?.model||
    binding?.verified!==true||binding?.scope!=='preview'||binding.previewOrigin!==allowedOrigin||binding.accountId!==requested?.accountId||binding.model!==requested?.model||
    binding.native!==true||binding.bindingName!=='AI'||binding.gateway!==false||!/^[-a-zA-Z0-9_]{8,110}$/.test(binding.evidenceId||'')||
    [pdate,bdate].some(t=>!Number.isFinite(t)||t>now||now-t>MAX_BINDING_PROOF_AGE))return null;
  const quotaDay=new Date(now).toISOString().slice(0,10);
  return Object.freeze({...plan,bindingVerified:true,quotaDay,quotaEnforcement:'provider_hard_free_limit',
    providerDailyLimitNeurons:FREE_PROVIDER_DAILY_NEURONS,headroomMeasured:false,
    attestedAt:new Date(Math.min(pdate,bdate)).toISOString(),
    policyEvidenceId:'PREVIEW-HARD-'+(await digest(JSON.stringify([plan.policyEvidenceId,binding.evidenceId,quotaDay]))).slice(0,32)});
 };
}
