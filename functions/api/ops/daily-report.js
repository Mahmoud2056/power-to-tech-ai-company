import {decideOrganicGrowth} from '../../_workforce-v10-growth.js';
const cairoFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
function localDay(ms) {
  const parts=Object.fromEntries(cairoFormatter.formatToParts(ms).map(x=>[x.type,x.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
function midnightUtc(day){
  const pivot=Date.parse(day+'T00:00:00.000Z');
  let min=pivot-36*3600000,max=pivot+36*3600000;
  while(max-min>1){const mid=min+Math.floor((max-min)/2);if(localDay(mid)>=day)max=mid;else min=mid;}
  return max;
}
export function cairoBounds(now){
  const day=localDay(now);
  const next=new Date(Date.parse(day+'T00:00:00.000Z')+86400000).toISOString().slice(0,10);
  return {day,start:new Date(midnightUtc(day)).toISOString(),end:new Date(midnightUtc(next)).toISOString()};
}
const enc=new TextEncoder();
async function matchSecret(provided,expected) {
  if(!provided||!expected||String(provided).length>512) return false;
  const [p,e]=await Promise.all([provided,expected].map(x=>crypto.subtle.digest('SHA-256',enc.encode(x)).then(a=>new Uint8Array(a))));
  let z=0;for(let i=0;i<32;i++)z|=p[i]^e[i];return z===0;
}
function respond(status,data){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});}
export async function onRequest({request,env}) {
  if(request.method!=='GET')return respond(405,{detail:'Method not allowed'});
  if(!env?.FOUNDER_AUTH_TOKEN || !env?.DB) return respond(503,{detail:'Private report unavailable'});
  if(!await matchSecret(request.headers.get('x-founder-token'),env.FOUNDER_AUTH_TOKEN))return respond(401,{detail:'Founder authentication required'});
  try {
    const now=Date.now();
    const {day,start,end}=cairoBounds(now);
    const nowIso=new Date(now).toISOString();
    const cut=new Date(now-86400000).toISOString();
    const db=env.DB;
    const [leads,drafts]=await Promise.all([
      db.prepare("SELECT COALESCE(SUM(CASE WHEN created_at >= ? AND created_at < ? THEN 1 ELSE 0 END),0) AS received_today, COALESCE(SUM(CASE WHEN created_at <= ? AND json_extract(data_json,'$.stage') = 'New' THEN 1 ELSE 0 END),0) AS awaiting_followup FROM leads_runtime WHERE id LIKE 'WEB-%' AND json_extract(data_json,'$.source_engine') = 'Website Contact' AND json_extract(data_json,'$.consent_status') = 'opted_in' AND json_extract(data_json,'$.consent_scope') = 'this_inquiry_only' AND json_extract(data_json,'$.consent_recorded_at') IS NOT NULL AND COALESCE(json_extract(data_json,'$.is_test'),0)=0").bind(start,end,cut).first(),
      db.prepare("SELECT COUNT(*) AS n FROM tasks WHERE id LIKE 'WEB-%-B' AND requester_employee_id='WEBSITE' AND status='completed' AND created_at >= ? AND created_at < ? AND json_extract(output_json,'$.execution_scope')='draft_only'").bind(start,end).first(),
    ]);
    const output={day,captured_at:nowIso,website_requests_today:Number(leads?.received_today||0),followup_due:Number(leads?.awaiting_followup||0),internal_drafts_today:Number(drafts?.n||0),followup_age_hours:24,external_sends_tracked:false};
    if(env.P2TECH_WORKFORCE_GROWTH_REPORT_MODE==='verified_website_only'){
      // A website inquiry, draft, and aged follow-up are not a qualified lead,
      // held demo, external publication, marketing consent, or payment.
      const rollup=decideOrganicGrowth({today:{verified:true,counts:{openInbound:leads?.awaiting_followup}}});
      output.growth={...rollup,source_scope:'eligible_website_inquiries_only',action_executed:false};
    }
    return respond(200,output);
  } catch { return respond(503,{detail:'Report data unavailable'}); }
}
