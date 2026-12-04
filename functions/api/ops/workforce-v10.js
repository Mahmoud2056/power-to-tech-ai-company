import {workforce,matchFounderToken} from '../../_workforce-v10.js';
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const allowedRoles=['qa','compliance'];
export async function onRequest({env,request}){
 const founder=request.headers.get('x-founder-token')||(request.headers.get('authorization')||'').replace(/^Bearer\s+/i,'');
 if(!await matchFounderToken(founder,env?.FOUNDER_AUTH_TOKEN)) return reply(401,{state:'founder_auth_required'});
 const method=request.method;
 if(!['GET','POST'].includes(method))return reply(405,{state:'method_not_allowed'});
 const enabled=env?.P2TECH_WORKFORCE_V10_MODE==='draft_pilot';
 const qaKey=env?.P2TECH_WORKFORCE_V10_QA_KEY, complianceKey=env?.P2TECH_WORKFORCE_V10_COMPLIANCE_KEY;
 const validKey=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{32,128}$/.test(k);
 const independent=Boolean(validKey(qaKey)&&validKey(complianceKey)&&qaKey!==complianceKey&&qaKey!==env.FOUNDER_AUTH_TOKEN&&complianceKey!==env.FOUNDER_AUTH_TOKEN);
 const contract={contract:'p2tech-workforce-v10-d1',enabled,ready:false,scope:'internal_draft_only',reviewers_configured:independent,models_enabled:false,external_tools_enabled:false};
 if(!enabled)return reply(method==='GET'?200:404,{...contract,state:'disabled'});
 if(!env.DB)return reply(503,{...contract,state:'db_unavailable'});
 const rt=workforce({db:env.DB});
 try{
  if(method==='GET'){
   const id=new URL(request.url).searchParams.get('id');
   const r=await rt.readiness();
   if(!id)return reply(200,{...contract,...r});
   const work=await rt.inspect(id);
   return work?reply(200,{...contract,...r,work}):reply(404,{...contract,...r,state:'objective_not_found'});
  }
  if(Number(request.headers.get('content-length')||0)>4096)return reply(413,{state:'body_too_large'});
  const reader=request.body?.getReader();
  if(!reader)return reply(400,{state:'bad_request'});
  const dec=new TextDecoder('utf-8',{fatal:true});let raw='',bytes=0;
  for(;;){
   const item=await reader.read();if(item.done)break;
   bytes+=item.value.byteLength;
   if(bytes>4096){await reader.cancel();return reply(413,{state:'body_too_large'});}
   raw+=dec.decode(item.value,{stream:true});
  }raw+=dec.decode();
  let body;try{body=JSON.parse(raw);}catch{return reply(400,{state:'bad_request'});}
  if(!body||typeof body!=='object'||Array.isArray(body))return reply(400,{state:'bad_request'});
  let result;
  switch(body.action){
   case 'init': result=await rt.init();break;
   case 'tick': result=await rt.tick();break;
   case 'revise': result=await rt.revise(body.id);break;
   case 'dispatch_internal': result=await rt.dispatch(body.id);break;
   case 'submit_review': {
    if(!independent||!allowedRoles.includes(body.role)||!await matchFounderToken(request.headers.get('x-workforce-review-key'),body.role==='qa'?qaKey:complianceKey))return reply(403,{state:'independent_reviewer_auth_required'});
    // No externally supplied identity/origin/model can acquire reviewer authority.
    result=await rt.review({id:body.id,digest:body.digest,role:body.role,verdict:body.verdict,feedback:body.feedback,attestation:body.attestation_id,origin:'authenticated_human'});
    break;
   }
   default: return reply(400,{state:'unsupported_action'});
  }
  return reply(200,result);
 }catch{return reply(503,{...contract,state:'workforce_unavailable'});}
}
