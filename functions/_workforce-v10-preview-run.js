import {digest} from './_workforce-v10.js';
export const PREVIEW_BRANCH='dot-workforce-scheduler-preview';
export const PREVIEW_DB='p2tech-meeting-preview-db';
export const PREVIEW_MODEL='@cf/google/gemma-4-26b-a4b-it';
export const immutablePreview=/^https:\/\/[a-f0-9]{8,32}\.power-to-tech-ai-company\.pages\.dev$/;
const sha40=/^[a-f0-9]{40}$/;
const acct=/^[a-f0-9]{32}$/;
const opaque=/^[A-Za-z0-9_-]{24,96}$/;
const numeric=/^[1-9][0-9]{5,29}$/;
const b64=/^[a-zA-Z0-9_-]+$/;
const utf8=new TextDecoder('utf-8',{fatal:true});
const utf8e=new TextEncoder();
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),x=>x.charCodeAt(0));
const utc=s=>{const t=typeof s==='string'?Date.parse(s):NaN;return Number.isFinite(t)&&new Date(t).toISOString()===s?t:NaN;};
const slotTime=/^(?:(?:20|21|22):[0-5][0-9]|23:00)$/;
export function approvedNight(epoch,at){
 if(!slotTime.test(at||''))return null;
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  .formatToParts(new Date(epoch)).map(x=>[x.type,x.value]));
 const [h,m]=at.split(':').map(Number),start=60*h+m,n=60*Number(p.hour)+Number(p.minute);
 if(n<start||n>=start+60)return null;
 const day=p.year+'-'+p.month+'-'+p.day;
 return {slot:day+'/pm',label:day+' '+at+' Africa/Cairo',day};
}
function exactly(obj,required,optional){
 return obj&&typeof obj==='object'&&!Array.isArray(obj)&&required.every(k=>Object.hasOwn(obj,k))&&Object.keys(obj).every(k=>required.includes(k)||optional.includes(k));
}

export async function checkPreviewApproval({signed,publicKey,env,origin,clock=Date.now}){
 const generic={state:'preview_approval_invalid'};
 if(typeof signed!=='string'||signed.length>3500||typeof publicKey!=='string'||publicKey.length!==43||!b64.test(publicKey))return generic;
 const [encoded,sig,...rest]=signed.split('.');
 if(rest.length||!encoded||!sig||sig.length!==86||!b64.test(encoded)||!b64.test(sig))return generic;
 let a;
 try{
  const key=await crypto.subtle.importKey('raw',decode(publicKey),{name:'Ed25519'},false,['verify']);
  if(!await crypto.subtle.verify('Ed25519',key,decode(sig),utf8e.encode(encoded)))return generic;
  a=JSON.parse(utf8.decode(decode(encoded)));
 }catch{return generic;}
 const fields=['schema','origin','branch','commit_sha','account_id','db_name','db_marker','ai_binding','gateway','nonce','not_before_utc','expires_at_utc','observed_at_utc'];
 if(!exactly(a,fields,['plan'])||a.schema!=='p2tech-workforce-preview-run-v1'||a.origin!==origin||!immutablePreview.test(origin)||
  a.branch!==PREVIEW_BRANCH||a.db_name!==PREVIEW_DB||a.ai_binding!=='AI'||a.gateway!==false||!sha40.test(a.commit_sha)||!acct.test(a.account_id)||
  a.account_id!==env?.P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID||!opaque.test(a.db_marker)||!opaque.test(a.nonce))return generic;
 if(env.CF_PAGES_BRANCH!=null&&env.CF_PAGES_BRANCH!==PREVIEW_BRANCH)return generic;
 if(env.CF_PAGES_COMMIT_SHA!=null&&env.CF_PAGES_COMMIT_SHA!==a.commit_sha)return generic;
 if(env.CF_PAGES_URL!=null&&env.CF_PAGES_URL!==origin)return generic;
 const now=clock(),from=utc(a.not_before_utc),until=utc(a.expires_at_utc),seen=utc(a.observed_at_utc);
 if(![from,until,seen].every(Number.isFinite)||from>=until||until-from>600_000||now<from||now>=until||
  seen>now||now-seen>600_000)return {state:'preview_approval_stale'};
 if(a.plan!=null){
   const wanted=utc(a.plan.scheduled_at_utc);
   if(!exactly(a.plan,['owned_page_id','platform_draft_id','scheduled_at_utc'],[])||!numeric.test(a.plan.owned_page_id)||!numeric.test(a.plan.platform_draft_id)||
      !Number.isFinite(wanted)||wanted<=now||wanted>now+7*86_400_000||!approvedNight(wanted,env.P2TECH_WORKFORCE_PREVIEW_NIGHT_TIME))return {state:'preview_optional_plan_invalid'};
 }
 const proofHash=await digest(encoded);
 return {state:'preview_approval_verified',claims:a,proofHash};
}

export async function matchPreviewBinding({db,claims,origin,clock=Date.now}){
 const now=clock();
 if(!claims||now>=utc(claims.expires_at_utc)||now-utc(claims.observed_at_utc)>600_000)return null;
 try {
  const result=await db.prepare(`SELECT marker,preview_origin,commit_sha,branch,account_id,db_name,owned_page_id FROM p2v10_preview_binding
       WHERE marker=? AND preview_origin=? AND commit_sha=? AND branch=? AND account_id=? AND db_name=?`)
   .bind(claims.db_marker,origin,claims.commit_sha,PREVIEW_BRANCH,claims.account_id,PREVIEW_DB).first();
  if(!result||claims.plan&&claims.plan.owned_page_id!==result.owned_page_id)return null;
  return {verified:true,scope:'preview',previewOrigin:origin,accountId:claims.account_id,model:PREVIEW_MODEL,
    native:true,bindingName:'AI',gateway:false,observedAt:claims.observed_at_utc,
    evidenceId:'PREVIEW-BIND-'+(await digest(JSON.stringify([result.marker,origin,result.commit_sha,claims.observed_at_utc]))).slice(0,32)};
 }catch{return null;}
}
