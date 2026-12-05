import {authenticateEmployeeBearer} from './_employee-capability-v14.js';
import {INSIGHTS_PAGE_ID,readP2TechPageInsights} from './_meta-page-insights-v14.js';
const roles=new Set(['EMP-001','EMP-003','EMP-006','EMP-008','EMP-012','EMP-025','EMP-031']);
const pinned=/^https:\/\/[a-f0-9]{8,32}\.power-to-tech-ai-company\.pages\.dev$/;
const out=(status,b)=>Response.json(b,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'}});
export function insightsPreview({read=readP2TechPageInsights}={}){
 return async ({request,env})=>{
  const u=new URL(request.url);
  if(env?.P2TECH_INSIGHTS_V14_MODE!=='page_read_preview'||!pinned.test(u.origin)||
     env.P2TECH_INSIGHTS_V14_ORIGIN!==u.origin)return out(404,{state:'preview_insights_disabled'});
  if(request.method!=='GET')return out(405,{state:'read_only'});
  const given=request.headers.get('authorization')||'';
  if((env.FOUNDER_AUTH_TOKEN&&given==='Bearer '+env.FOUNDER_AUTH_TOKEN)||
     (env.P2TECH_META_INSIGHTS_V14_PAGE_TOKEN&&given==='Bearer '+env.P2TECH_META_INSIGHTS_V14_PAGE_TOKEN))return out(401,{state:'unauthorized'});
  let employee;
  try{employee=await authenticateEmployeeBearer(given,env.P2TECH_INSIGHTS_V14_KEY_HASHES);}catch{}
  if(!employee)return out(401,{state:'unauthorized'});
  if(!roles.has(employee))return out(403,{state:'role_not_allowed'});
  const keys=[...u.searchParams.keys()];
  if(keys.length!==2||!keys.includes('since')||!keys.includes('until'))return out(400,{state:'invalid_window'});
  if(!env.P2TECH_META_INSIGHTS_V14_PAGE_TOKEN)return out(503,{state:'page_credential_unavailable'});
  try{
   const report=await read({pageId:INSIGHTS_PAGE_ID,token:env.P2TECH_META_INSIGHTS_V14_PAGE_TOKEN,
      since:u.searchParams.get('since'),until:u.searchParams.get('until')});
   return out(report.state==='blocked'?409:200,report);
  }catch{return out(503,{state:'insights_read_unavailable'});}
 };
}
export const readInsightsFromPreview=insightsPreview();
