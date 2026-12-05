import {readTaskCompletionPage} from '../../_task-completion-v14.js';
const immutable = /^https:\/\/[a-f0-9]{8,32}\.power-to-tech-ai-company\.pages\.dev$/;
const safeId = /^[a-zA-Z0-9_.:-]{1,128}$/;
const enc = new TextEncoder();
const headers = {'Cache-Control':'private, no-store','Vary':'X-Founder-Token','X-Content-Type-Options':'nosniff'};
const json = (status,payload)=>Response.json(payload,{status,headers});
async function matches(s,t){
 if(typeof t!=='string'||t.length<24||t.length>512||typeof s!=='string'||s.length>512)return false;
 const [a,b]=await Promise.all([s,t].map(x=>crypto.subtle.digest('SHA-256',enc.encode(x)).then(v=>new Uint8Array(v))));
 return a.reduce((d,v,i)=>d|(v^b[i]),0)===0;
}
export async function onRequest({request,env}){
 const u=new URL(request.url);
 if(env.P2TECH_TASK_EVIDENCE_V14_MODE!=='preview_readonly'||!immutable.test(u.origin)||
  env.CF_PAGES_URL!==u.origin||!/^p2tech-v14-[a-z0-9-]{2,70}$/.test(env.CF_PAGES_BRANCH??''))return json(404,{state:'disabled'});
 if(request.method!=='GET')return json(405,{state:'method_not_allowed'});
 if(!await matches(request.headers.get('x-founder-token'),env.FOUNDER_AUTH_TOKEN))return json(401,{state:'unauthorized'});
 const keys=[...u.searchParams.keys()];
 const limit=u.searchParams.get('limit'),after=u.searchParams.get('after');
 if(keys.some(k=>!['limit','after'].includes(k))||new Set(keys).size!==keys.length||
  (limit!==null&&!/^(?:[1-9][0-9]?|100)$/.test(limit))||(after!==null&&!safeId.test(after)))
  return json(400,{state:'invalid_query'});
 try{
  const page=await readTaskCompletionPage(env.DB,{afterId:after,limit:limit===null?50:Number(limit)});
  return json(200,{state:'preview_historical_projection',typed_provider_receipts_bound:false,history_modified:false,...page});
 }catch{return json(503,{state:'unavailable'});}
}
