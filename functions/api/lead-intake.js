import { websiteReferral } from '../_referral-provenance.js';

const sectors = new Map(Object.entries({
  supermarkets: 'سوبر ماركت', pharmacies: 'صيدلية', restaurants: 'مطعم أو كافيه',
  clothing: 'ملابس وأزياء', ecommerce: 'متجر إلكتروني', services: 'خدمات محلية', agency: 'وكالة تسويق',
}));
const plans = new Map(Object.entries({
  pkg_power_start:'POWER START', pkg_power_growth:'POWER GROWTH', pkg_power_sales:'POWER SALES',
  pkg_power_autopilot:'POWER AUTOPILOT', express:'EXPRESS',
}));

function reply(status, body) {
  return Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
}

async function boundedJson(request) {
  const limit = 4096;
  if (!request.body || Number(request.headers.get('content-length')) > limit) return null;
  const reader = request.body.getReader();
  let n=0, text='';
  const decoder=new TextDecoder('utf-8',{fatal:true});
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      n+=value.byteLength;
      if(n>limit){await reader.cancel(); return null;}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch { return null; } finally { reader.releaseLock(); }
}

function label(value,max) {
  if(typeof value!=='string') return '';
  const clean=value.trim().normalize('NFC');
  return clean.length<=max && /^[\p{L}\p{M}\p{N} ._()\-]+$/u.test(clean) ? clean : '';
}

export async function onRequest({request,env}) {
  if(request.method!=='POST') return reply(405,{code:'METHOD'});
  const origin=request.headers.get('Origin');
  if(origin!==new URL(request.url).origin) return reply(403,{code:'ORIGIN'});
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||'')) return reply(415,{code:'MEDIA_TYPE'});
  const b=await boundedJson(request);
  if(!b || b.consent!==true) return reply(400,{code:'CONSENT'});
  const submission=String(b.submission_id||'');
  const business=label(b.business_name,100);
  const city=label(b.city,60);
  const industry=sectors.get(b.industry);
  const plan=plans.get(b.plan_id);
  const contact=typeof b.contact_value==='string' ? b.contact_value.trim() : '';
  const digits=contact.replace(/[ ()-]/g,'');
  const email=/^[\w.+-]{1,90}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(contact);
  const phone=/^\+?\d{7,15}$/.test(digits);
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(submission) ||
     !business||!industry||!plan||contact.length>150||(!email&&!phone)) return reply(400,{code:'FIELDS'});
  if(!env?.DB) return reply(503,{code:'UNAVAILABLE'});
  const id='WEB-'+submission.toLowerCase();
  const now=new Date().toISOString();
  const attribution = Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content']
    .filter(name=>typeof b[name]==='string' && /^[a-z0-9_.-]{1,80}$/i.test(b[name]))
    .map(name=>[name,b[name]]));
  const referral=await websiteReferral(env.DB,b.referral_code,now);
  if (referral) attribution.referral_code=referral;
  const lead={id,business_name:business,industry,city,contact_value:email?contact:digits,stage:'New',source_engine:'Website Contact',consent_status:'opted_in',consent_scope:'this_inquiry_only',consent_recorded_at:now,attribution,assigned_closer_id:'EMP-016',created_at:now};
  const triage={
    summary_ar:'تم استلام طلب من الموقع بموافقة صريحة للتواصل بخصوصه فقط. الطلب جديد وغير مؤهل بعد.',
    mode:'deterministic_web_intake',execution_scope:'internal_triage',tokens_used:0,
  };
  const draft={
    summary_ar:`مسودة داخلية فقط. الاهتمام المبدئي: ${plan} لقطاع ${industry}. أهلًا، وصلنا طلبك لـP2Tech. عشان نقترح عليك المناسب، إيه أهم نتيجة عايز تحققها أول شهر، وإيه القناة اللي بيجيلك منها أغلب الاستفسارات دلوقتي؟`,
    mode:'deterministic_sales_draft',execution_scope:'draft_only',tokens_used:0,customer_reply_sent:false,
  };
  try {
    const db=env.DB;
    // The same schema is shared by the existing founder CRM. A batch commits the lead and both artifacts together.
    await db.prepare('CREATE TABLE IF NOT EXISTS leads_runtime (id TEXT PRIMARY KEY, data_json TEXT NOT NULL, created_at TEXT NOT NULL)').run();
    await db.prepare("CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, assigned_employee_id TEXT NOT NULL, requester_employee_id TEXT NOT NULL, department TEXT NOT NULL, worker_group TEXT NOT NULL, objective TEXT NOT NULL, output_json TEXT, completion_evidence TEXT DEFAULT '', dependency_task_ids_json TEXT DEFAULT '[]', status TEXT NOT NULL DEFAULT 'QUEUED', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    const task=(suffix,actor,objective,output,deps)=>db.prepare('INSERT OR IGNORE INTO tasks (id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,completion_evidence,dependency_task_ids_json,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM leads_runtime WHERE id = ?)').bind(
      id+suffix,actor,'WEBSITE','Sales','Inbound',objective+' '+id,JSON.stringify(output),'Durable internal artifact; no message sent.',JSON.stringify(deps),'completed',now,now,id);
    const startOfDay=now.slice(0,10)+'T00:00:00.000Z';
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO leads_runtime (id,data_json,created_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM leads_runtime WHERE id LIKE 'WEB-%' AND created_at >= ?) < 200").bind(id,JSON.stringify(lead),now,startOfDay),
      task('-A','EMP-007','استلام وفرز مبدئي للطلب',triage,[]),
      task('-B','EMP-015','تجهيز مسودة متابعة داخلية',draft,[id+'-A']),
    ]);
    const saved=await db.prepare('SELECT id FROM leads_runtime WHERE id = ?').bind(id).first();
    if(!saved) return reply(429,{code:'LIMIT'});
    return reply(200,{accepted:true,reference:id});
  } catch { return reply(503,{code:'UNAVAILABLE'}); }
}
