import {matchFounderToken} from '../../_workforce-v10.js';
import {ownedPreview,probePreviewWorkersFree} from '../../_workforce-v10-preview-policy.js';
const out=(status,payload)=>Response.json(payload,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
const secretRe=/^[A-Za-z0-9_-]{43,128}$/;

export function createPreviewDiagnostic({fetchImpl=globalThis.fetch,clock=Date.now}={}){
 return async ({request,env})=>{
  const u=new URL(request.url);
  // Deliberately fail closed outside an explicitly pinned owned Pages Preview hostname.
  if(env?.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE!=='probe_only'||!ownedPreview.test(env.P2TECH_WORKFORCE_PREVIEW_ORIGIN||'')||u.origin!==env.P2TECH_WORKFORCE_PREVIEW_ORIGIN)
   return out(404,{state:'preview_diagnostic_disabled'});
  const op=env.P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_KEY;
  const supplied=/^Bearer ([A-Za-z0-9_-]{43,128})$/.exec(request.headers.get('authorization')||'')?.[1];
  const disallowed=[env.FOUNDER_AUTH_TOKEN,env.P2TECH_WORKFORCE_V10_RUNNER_KEY,env.P2TECH_WORKFORCE_V10_QA_KEY,env.P2TECH_WORKFORCE_V10_COMPLIANCE_KEY,env.P2TECH_WORKFORCE_BILLING_READ_TOKEN];
  if(!secretRe.test(op||'')||disallowed.includes(op)||!await matchFounderToken(supplied,op))return out(401,{state:'preview_diagnostic_auth_required'});
  if(request.method!=='GET')return out(405,{state:'preview_diagnostic_get_only'});
  if(u.search||request.body!==null)return out(400,{state:'preview_diagnostic_no_inputs'});
  const native_ai_binding_present=typeof env.AI?.run==='function';
  const d1_binding_present=typeof env.DB?.prepare==='function';
  const base={contract:'workforce_v10_preview_diagnostic',native_ai_binding_present,d1_binding_present,
      native_binding_account_verified_in_runtime:false,free_quota_headroom_verified:false,headroom_state:'not_measured',model_calls:false,external_actions:false,scheduler_enabled_by_diagnostic:false};
  if(!native_ai_binding_present||!d1_binding_present)return out(200,{...base,state:'preview_bindings_missing'});
  const {reason,recognized,verified,http_status,pagination_checks}=await probePreviewWorkersFree({
    accountId:env.P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID,billingReadToken:env.P2TECH_WORKFORCE_BILLING_READ_TOKEN,
    expectedPlanId:env.P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID||null,fetchImpl,clock
  });
  return out(200,{...base,provider_hard_free_limit_verified:verified,subscription:{reason,verified,...(http_status?{http_status}:{}),...(recognized?{recognized_plan:recognized}:{}),...(pagination_checks?{pagination_checks}:{})},
    state:verified?'blocked_authoritative_native_binding_evidence':'blocked_subscription_not_verified'});
 };
}
export const onRequest=createPreviewDiagnostic();
