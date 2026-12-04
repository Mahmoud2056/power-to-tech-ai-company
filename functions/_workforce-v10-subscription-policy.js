import {digest} from './_workforce-v10.js';
const root='https://api.cloudflare.com/client/v4/accounts/';
const MODELS=new Set(['@cf/google/gemma-4-26b-a4b-it']);
const accountRe=/^[a-f0-9]{32}$/;
const planRe=/^[a-zA-Z0-9_-]{2,80}$/;
const keyRe=/^[a-zA-Z0-9_-]{25,160}$/;
const maxBytes=65_536;
const MAX_PROOF_AGE_MS=10*60*1000;
const terminal=new Set(['Cancelled','Expired','Failed']);
const fail=()=>null;
async function readBounded(response){
 const reader=response.body?.getReader();
 if(!reader)return null;
 let text='',bytes=0;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  for(;;){
   const part=await reader.read();
   if(part.done)break;
   bytes+=part.value.byteLength;
   if(bytes>maxBytes){await reader.cancel();return null;}
   text+=decoder.decode(part.value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}

// Dedicated scoped Billing Read credential only. Do not pass a multi-account/admin credential.
// Returned proof records eligibility, not remaining usage or actual AI binding.
export function createWorkersFreeSubscriptionVerifier({accountId,expectedPlanId,billingReadToken,clock=Date.now,fetchImpl=globalThis.fetch}={}){
 return async request=>{
  if(!accountRe.test(accountId||'')||!planRe.test(expectedPlanId||'')||!keyRe.test(billingReadToken||'')||
     request?.accountId!==accountId||!MODELS.has(request?.model)||typeof fetchImpl!=='function')return fail();
  let response;
  try{
   response=await fetchImpl(root+accountId+'/subscriptions?page=1&per_page=100',{
    method:'GET',headers:{Authorization:'Bearer '+billingReadToken,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(4500)
   });
  }catch{return fail();}
  if(!response?.ok||response.redirected||response.headers.get('link')?.includes('rel="next"'))return fail();
  const body=await readBounded(response);
  const list=body?.result, info=body?.result_info;
  if(body?.success!==true||!Array.isArray(body.errors)||body.errors.length||!Array.isArray(list)||list.length<1||list.length>100||
     !info||info.page!==1||info.count!==list.length||info.total_count!==list.length||!Number.isSafeInteger(info.per_page)||
     info.per_page<list.length||info.per_page>100||(info.total_pages!=null&&info.total_pages!==1)||info.cursor||info.next_cursor)return fail();
  if(list.some(x=>!x?.rate_plan||typeof x.rate_plan.public_name!=='string'||typeof x.rate_plan.id!=='string'||typeof x.state!=='string'))return fail();
  const workerRows=list.filter(x=>/worker/i.test(x.rate_plan.public_name+' '+x.rate_plan.id+' '+(x.rate_plan.scope||'')))
    .filter(x=>!terminal.has(x.state));
  if(workerRows.length!==1)return fail();
  const sub=workerRows[0],p=sub.rate_plan;
  if(p.id!==expectedPlanId||p.public_name!=='Workers Free'||p.scope!=='account'||p.externally_managed!==false||p.is_contract!==false||
    sub.state!=='Provisioned'||sub.price!==0||sub.currency!=='USD'||!accountRe.test(sub.id||''))return fail();
  const stamp=new Date(clock()).toISOString();
  const evidence='CFPLAN-'+(await digest(JSON.stringify([accountId,request.model,p.id,sub.id,sub.state,sub.price,stamp]))).slice(0,32);
  return Object.freeze({verified:true,billing:'workers_free_only',accountId,model:request.model,attestedAt:stamp,policyEvidenceId:evidence});
 };
}

// Code-only wiring. Usage callback must confirm deployment's native AI binding owner,
// establish measured UTC-day headroom and be independently authenticated/authoritative.
export function combineWorkersFreePolicy({verifySubscription,inspectDeploymentQuota,clock=Date.now}={}){
 if(typeof verifySubscription!=='function'||typeof inspectDeploymentQuota!=='function')return null;
 return async request=>{
  const [plan,usage]=await Promise.all([verifySubscription(request),inspectDeploymentQuota(request)]);
  const now=clock(),when=Date.parse(usage?.observedAt||''),pwhen=Date.parse(plan?.attestedAt||''),quotaDay=new Date(now).toISOString().slice(0,10);
  if(plan?.verified!==true||plan?.billing!=='workers_free_only'||plan.accountId!==request?.accountId||plan.model!==request?.model||
     !Number.isFinite(pwhen)||pwhen>now||now-pwhen>MAX_PROOF_AGE_MS||
     usage?.verified!==true||usage?.bindingVerified!==true||usage?.accountId!==request?.accountId||usage?.model!==request?.model||
     usage?.quotaDay!==quotaDay||!Number.isSafeInteger(usage?.remainingNeurons)||usage.remainingNeurons<64||usage.remainingNeurons>10_000||
     !Number.isFinite(when)||when>now||now-when>MAX_PROOF_AGE_MS||!/^[a-zA-Z0-9_-]{6,120}$/.test(usage?.evidenceId||''))return fail();
  const policyEvidenceId='CFPOLICY-'+(await digest(JSON.stringify([plan.policyEvidenceId,usage.evidenceId,quotaDay]))).slice(0,32);
  return Object.freeze({...plan,bindingVerified:true,quotaDay,remainingNeurons:usage.remainingNeurons,policyEvidenceId,
    attestedAt:new Date(Math.min(when,pwhen)).toISOString()});
 };
}
