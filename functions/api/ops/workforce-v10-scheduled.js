import {matchFounderToken} from '../../_workforce-v10.js';
import {scheduledWorkforce,eligibleSchedule} from '../../_workforce-v10-scheduled.js';
const json=(status,x)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
export function scheduleHandler({clock=Date.now,getReviewers=null}={}){
 return async ({env,request})=>{
  const secret=env?.P2TECH_WORKFORCE_V10_RUNNER_KEY;
  const bearer=/^Bearer ([A-Za-z0-9_-]{43,128})$/.exec(request.headers.get('authorization')||'')?.[1];
  if(typeof secret!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(secret)||
    secret===env.FOUNDER_AUTH_TOKEN||secret===env.P2TECH_WORKFORCE_V10_QA_KEY||secret===env.P2TECH_WORKFORCE_V10_COMPLIANCE_KEY||
    !await matchFounderToken(bearer,secret))return json(401,{state:'scheduled_runner_auth_required'});
  const method=request.method;
  if(!['GET','POST'].includes(method))return json(405,{state:'method_not_allowed'});
  const enabled=env.P2TECH_WORKFORCE_V10_SCHEDULE_MODE==='internal_draft_only'&&env.P2TECH_WORKFORCE_V10_MODE==='draft_pilot';
  if(!enabled)return json(method==='GET'?200:404,{enabled:false,state:'disabled',external_tools:false});
  if(!env.DB)return json(503,{enabled:true,state:'missing_d1'});
  if(new URL(request.url).search||request.headers.get('content-type')||Number(request.headers.get('content-length')||0)>0)
    return json(400,{state:'no_request_arguments_allowed'});
  // Some Workers adapters represent a bodyless POST as an empty stream.
  if(request.body){
    const reader=request.body.getReader();
    const first=await reader.read();
    if(!first.done){await reader.cancel();return json(400,{state:'no_request_arguments_allowed'});}
  }
  const windows=env.P2TECH_WORKFORCE_V10_SCHEDULE_WINDOWS;
  const runner=scheduledWorkforce({db:env.DB,windows,clock,getReviewers:getReviewers?deps=>getReviewers(env,deps):null});
  try{
    return json(200,{enabled:true,...(method==='GET'?await runner.readiness():await runner.run()),external_tools:false});
  }catch{return json(503,{enabled:true,state:'schedule_unavailable',window:eligibleSchedule(clock(),windows).state,external_tools:false});}
 };
}
// The deployed wrapper intentionally has no adapter bound. Future wiring must inject
// an independently verified policy and factory, never infer from env/AI binding alone.
export const onRequest=scheduleHandler();
