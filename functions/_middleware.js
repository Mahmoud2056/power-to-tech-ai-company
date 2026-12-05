import {readInsightsFromPreview} from './_insights-preview-gate-v14.js';
// Staging-only fence. The deployment is not an application environment.
const reply=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function onRequest({request,env}){
 const url=new URL(request.url);
 if(!/^https:\/\/[a-z0-9-]{1,63}\.power-to-tech-ai-company\.pages\.dev$/.test(url.origin))
   return reply(404,{state:'preview_host_required'});
 if(!['GET','HEAD'].includes(request.method))return reply(405,{state:'preview_read_only'});
 if(url.pathname==='/api/v14-preview-status')
   return reply(200,{version:'v14-acceptance-preview-1',mode:'static_acceptance_only',production_data_bound:false,customer_actions:false});
 if(url.pathname==='/api/ops/meta-insights-v14')return readInsightsFromPreview({request,env});
 if(/^\/(?:api|health|reels)(?:\/|$)/i.test(url.pathname))return reply(404,{state:'preview_api_disabled'});
 // Only forward to the static asset binding, not next(): no other Pages function can execute.
 if(typeof env?.ASSETS?.fetch!=='function')return reply(503,{state:'assets_unavailable'});
 const response=await env.ASSETS.fetch(request);
 const headers=new Headers(response.headers);
 headers.set('X-Robots-Tag','noindex, nofollow');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
