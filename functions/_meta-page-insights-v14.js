// Server-only, read-only provider adapter. No credential acquisition or persistent write.
export const INSIGHTS_PAGE_ID='1476777775520022';
const BASE='https://graph.facebook.com/v27.0';
const METRICS=Object.freeze({
 media_views:'page_media_view',unique_media_viewers:'page_total_media_view_unique',
 post_engagements:'page_post_engagements',cta_clicks:'page_total_actions',
});
const day=/^\d{4}-\d{2}-\d{2}$/;
const tokenShape=/^[A-Za-z0-9_-]{30,512}$/;
function toSecond(s){
 if(typeof s!=='string'||!day.test(s))return NaN;
 const t=Date.parse(s+'T00:00:00.000Z');
 return Number.isFinite(t)&&new Date(t).toISOString().startsWith(s)?t/1000:NaN;
}
function graphError(status,e){
 const code=Number.isSafeInteger(e?.code)&&e.code>=0&&e.code<=99999?e.code:null;
 const reason=code===190?'credential_rejected':[10,200,299].includes(code)||[401,403].includes(status)?'permission_unverified':code===100?'metric_unavailable':status===429?'rate_limited':'provider_read_failed';
 return {state:'unavailable',reason,code};
}
async function readJSON(response){
 const reader=response.body?.getReader();
 if(!reader)return null;
 const decoder=new TextDecoder('utf-8',{fatal:true});let text='',n=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;
    if(n>65536){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
  return JSON.parse(text+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
export async function readP2TechPageInsights({pageId,token,since,until,transport=globalThis.fetch,clock=Date.now}={}){
 const window={from_utc:since??null,to_utc:until??null,bucket_timezone:'provider_reported',period:'day'};
 const envelope=(state,reason,metrics={})=>({state,reason,page_id:INSIGHTS_PAGE_ID,source:'meta_graph_v27',window,metrics,
  fallback_source:'meta_business_suite_export',external_write:false});
 const start=toSecond(since),end=toSecond(until),now=clock()/1000;
 if(pageId!==INSIGHTS_PAGE_ID)return envelope('blocked','page_scope_mismatch');
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>7*86400||end>now)return envelope('blocked','invalid_closed_window');
 if(!tokenShape.test(token||''))return envelope('blocked','page_credential_unavailable');
 async function get(path,query){
  const url=new URL(BASE+path);url.search=new URLSearchParams(query);
  try{
   const res=await transport.call(globalThis,url.toString(),{method:'GET',redirect:'manual',headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(4500)});
   if(!res||(res.status>=300&&res.status<400)||res.redirected)return {reason:'redirect_or_response_rejected'};
   const json=await readJSON(res);
   if(!res.ok||json?.error)return graphError(res.status,json?.error);
   return json?{data:json}:{reason:'provider_response_invalid'};
  }catch{return {reason:'provider_read_failed'};}
 }
 const identity=await get('/me',{fields:'id'});
 if(identity.data?.id!==INSIGHTS_PAGE_ID)return envelope('blocked',identity.reason||'page_credential_identity_mismatch');
 // Metrics are isolated requests: a deprecated metric cannot suppress valid series.
 const series=await Promise.all(Object.entries(METRICS).map(async ([name,metric])=>{
  const r=await get('/'+INSIGHTS_PAGE_ID+'/insights',{metric,period:'day',since:String(start),until:String(end)});
  const unavailable=(reason,code=null)=>[name,{state:'unavailable',reason,code,samples:null}];
  if(!r.data)return unavailable(r.reason??'provider_read_failed',r.code??null);
  if(r.data.paging?.next)return unavailable('incomplete_provider_series');
  const match=Array.isArray(r.data.data)?r.data.data.filter(v=>v.name===metric&&v.period==='day'):[];
  if(match.length!==1||!Array.isArray(match[0].values)||!match[0].values.length||match[0].values.length>8)
    return unavailable('no_confirmed_samples');
  const samples=match[0].values.map(v=>{
   const timestamp=typeof v?.end_time==='string'?Date.parse(v.end_time):NaN;
   const n=v?.value;
   return Number.isFinite(timestamp)&&timestamp/1000>start&&timestamp/1000<=end&&Number.isSafeInteger(n)&&n>=0
      ?{end_time_utc:new Date(timestamp).toISOString(),value:n}:null;
  });
  if(samples.some(v=>!v)||new Set(samples.map(x=>x.end_time_utc)).size!==samples.length)return unavailable('provider_samples_unverified');
  return [name,{state:'observed',samples:samples.sort((a,b)=>a.end_time_utc.localeCompare(b.end_time_utc))}];
 }));
 const metrics=Object.fromEntries(series);
 const n=Object.values(metrics).filter(x=>x.state==='observed').length;
 return envelope(n===series.length?'observed':n?'partial':'unavailable',n===series.length?null:'one_or_more_metrics_unavailable',metrics);
}
