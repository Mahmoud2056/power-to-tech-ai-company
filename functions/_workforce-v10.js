import {SEED_DATA} from './_data.js';
const ROLE_IDS={author:'EMP-009',qa:'EMP-028',compliance:'EMP-029'};
const topics=[
 {key:'late_replies',caption:'العميل سألك بكام بعد مواعيد الشغل؟ حضّر رد قصير فيه السعر وامتى تقدر ترد عليه بوضوح.',revision:'قبل ما تقفل الشغل، جهّز إجابة لأكتر سؤال بيتكرر عندك. اكتب السعر وموعد الرد من غير وعود مش مضمونة.'},
 {key:'vague_pricing',caption:'لو بتبيع خدمة، وضّح للعميل السعر وإيه اللي داخل فيه قبل ما تطلب منه يقرر. التفاصيل الواضحة بتسهّل المقارنة.',revision:'في عرضك الجاي اكتب ثلاث حاجات بوضوح: السعر، اللي العميل هيستلمه، وموعد التسليم.'},
];
const encode=new TextEncoder();
export async function digest(text){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode.encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
}
// Existing Pages ops token contract, constant-time compare over fixed hash bytes.
export async function matchFounderToken(given,expected){
 if(typeof given!=='string'||!given||given.length>512||typeof expected!=='string'||!expected) return false;
 const [a,b]=await Promise.all([digest(given),digest(expected)]);
 let d=0;for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i);
 return d===0;
}
const ddl=[
 `CREATE TABLE IF NOT EXISTS p2v10_objectives(id TEXT PRIMARY KEY, slot TEXT NOT NULL UNIQUE, cairo_day TEXT NOT NULL, due INTEGER NOT NULL, topic TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending', lease TEXT, lease_until INTEGER, attempts INTEGER NOT NULL DEFAULT 0, revision INTEGER NOT NULL DEFAULT 0, draft TEXT, digest TEXT, updated INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS p2v10_reviews(task TEXT NOT NULL, digest TEXT NOT NULL, reviewer TEXT NOT NULL, origin TEXT NOT NULL, verdict TEXT NOT NULL, feedback TEXT NOT NULL, receipt TEXT NOT NULL UNIQUE, created INTEGER NOT NULL, PRIMARY KEY(task,digest,reviewer))`,
 `CREATE TABLE IF NOT EXISTS p2v10_deliverables(task TEXT PRIMARY KEY, digest TEXT NOT NULL, kind TEXT NOT NULL, recorded INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS p2v10_review_budget(id TEXT PRIMARY KEY, request_id TEXT NOT NULL UNIQUE, project_id TEXT NOT NULL, utc_day TEXT NOT NULL, role TEXT NOT NULL, digest TEXT NOT NULL, tokens INTEGER NOT NULL, policy_evidence TEXT NOT NULL, created INTEGER NOT NULL, UNIQUE(project_id,role,digest))`,
 `CREATE INDEX IF NOT EXISTS p2v10_budget_day ON p2v10_review_budget(project_id,utc_day)`,
 `CREATE INDEX IF NOT EXISTS p2v10_queue ON p2v10_objectives(state,due,lease_until)`
];
const guard=`EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')`;
const employee=key=>SEED_DATA.employees.find(e=>e.id===ROLE_IDS[key]);
const validId=x=>typeof x==='string'&&/^WV10-[a-f0-9]{24}$/.test(x);
export function cairoSlot(ms){
 if(!Number.isSafeInteger(ms)||ms<0) throw Error('invalid clock');
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));
 const {year,month,day,hour}=Object.fromEntries(parts.map(({type,value})=>[type,value]));
 const cairo_day=year+'-'+month+'-'+day;
 return {cairo_day,slot:cairo_day+'/'+(Number(hour)<12?'am':'pm')};
}
export function workforce({db,clock=Date.now}){
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const exists=async()=>Number((await q("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('system_controls','p2v10_objectives','p2v10_reviews','p2v10_deliverables')").first())?.n)===4;
 const running=async()=>Boolean((await q("SELECT 1 AS n FROM system_controls WHERE key='emergency_stop' AND value='false'").first())?.n);
 async function readiness(){
  if(!await exists()) return {ready:false,state:'schema_or_governance_missing'};
  if(!await running()) return {ready:false,state:'blocked_emergency_stop'};
  return {ready:true,state:'ready',roster:Object.keys(ROLE_IDS).map(k=>{const a=employee(k);return {purpose:k,id:a.id,name_ar:a.name_ar,role:a.role};})};
 }
 async function init(){
  const control=await q("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='system_controls'").first();
  if(Number(control?.n)!==1||!await running()) return {state:'blocked_governance'};
  await db.batch(ddl.map(s=>q(s)));
  return readiness();
 }
 async function tick(){
  if(!await exists()||!await running()) return {state:'blocked_governance'};
  const now=clock(),{slot,cairo_day}=cairoSlot(now),id='WV10-'+(await digest(slot)).slice(0,24),lease=crypto.randomUUID();
  await db.batch([
   q(`UPDATE p2v10_objectives SET state='blocked_retry_budget',lease=NULL,updated=? WHERE state='executing' AND attempts>=3 AND lease_until<=? AND `+guard,now,now),
   q(`INSERT INTO p2v10_objectives(id,slot,cairo_day,due,topic,updated)
      SELECT ?,?,?,?,CASE WHEN (SELECT topic FROM p2v10_objectives ORDER BY due DESC,id DESC LIMIT 1)=? THEN ? ELSE ? END,?
      WHERE ${guard} AND NOT EXISTS(SELECT 1 FROM p2v10_objectives WHERE state IN ('pending','executing','waiting_review','changes_requested'))
      AND (SELECT COUNT(*) FROM p2v10_objectives WHERE cairo_day=?)<2 ON CONFLICT(slot) DO NOTHING`,id,slot,cairo_day,now,topics[0].key,topics[1].key,topics[0].key,now,cairo_day)
  ]);
  const row=await q(`UPDATE p2v10_objectives SET state='executing',lease=?,lease_until=?,attempts=attempts+1,updated=?
      WHERE id=(SELECT id FROM p2v10_objectives WHERE due<=? AND attempts<3 AND (state='pending' OR (state='executing' AND lease_until<=?)) ORDER BY due,id LIMIT 1)
      AND ${guard} RETURNING id,topic`,lease,now+30_000,now,now,now).first();
  if(!row)return {state:'idle_or_waiting',slot};
  const topic=topics.find(x=>x.key===row.topic);
  if(!topic)return {state:'blocked_unknown_topic'};
  const draft=JSON.stringify({type:'organic_post_draft',caption:topic.caption,channel:'facebook_owned_page',paid:false,revision:0});
  const sha=await digest(draft),time=clock();
  const r=await q(`UPDATE p2v10_objectives SET state='waiting_review',draft=?,digest=?,lease=NULL,updated=? WHERE id=? AND lease=? AND lease_until>? AND state='executing' AND ${guard}`,draft,sha,time,row.id,lease,time).run();
  return {state:r.meta.changes===1?'waiting_review':'lease_or_policy_changed',id:row.id,slot};
 }
 async function inspect(id){
  if(!validId(id)||!await exists()) return null;
  const row=await q('SELECT id,slot,state,topic,revision,draft,digest,updated FROM p2v10_objectives WHERE id=?',id).first();
  if(!row) return null;
  const reviews=(await q('SELECT reviewer,digest,origin,verdict,feedback,receipt,created FROM p2v10_reviews WHERE task=? ORDER BY created,reviewer LIMIT 4',id).all()).results;
  const candidate=await q('SELECT task,digest,kind,recorded FROM p2v10_deliverables WHERE task=?',id).first();
  return {...row,author:ROLE_IDS.author,reviews,candidate:candidate||null};
 }
 async function review({id,digest:sha,role,verdict,feedback,origin,attestation}){
  if(!validId(id)||!(/^[a-f0-9]{64}$/).test(sha||'')||!['qa','compliance'].includes(role)||!['accept','reject'].includes(verdict)
  ||typeof feedback!=='string'||feedback.trim().length<4||feedback.trim().length>360||/[\u0000-\u001f\u202a-\u202e]|https?:\/\/|\d{6}|token|password|secret|توكن|باسورد/iu.test(feedback)
  ||!['authenticated_human','approved_model'].includes(origin)||typeof attestation!=='string'||!/^[a-zA-Z0-9_-]{16,140}$/.test(attestation))
    return {state:'invalid_review'};
  const roleId=employee(role).id;
  if(!await exists()||!await running())return {state:'blocked_governance'};
  const row=await inspect(id);
  if(!row||row.digest!==sha||await digest(row.draft||'')!==sha) return {state:'stale_or_invalid_digest'};
  const now=clock(),receipt='VR-'+(await digest(JSON.stringify([id,sha,roleId,origin,attestation]))).slice(0,32);
  const prior=row.reviews.find(x=>x.digest===sha&&x.reviewer===roleId);
  if(prior) return prior.receipt===receipt&&prior.verdict===verdict&&prior.feedback===feedback.trim()?{state:'review_recorded',receipt,replay:true}:{state:'review_exists'};
  if(row.state!=='waiting_review') return {state:'not_reviewable'};
  await db.batch([
   q(`INSERT OR IGNORE INTO p2v10_reviews(task,digest,reviewer,origin,verdict,feedback,receipt,created)
      SELECT id,digest,?,?,?,?,?,? FROM p2v10_objectives WHERE id=? AND digest=? AND state='waiting_review' AND ${guard}`,
      roleId,origin,verdict,feedback.trim(),receipt,now,id,sha),
   q(`UPDATE p2v10_objectives SET state='changes_requested',updated=? WHERE id=? AND digest=? AND state='waiting_review' AND ${guard}
      AND EXISTS(SELECT 1 FROM p2v10_reviews WHERE task=? AND digest=? AND verdict='reject')`,now,id,sha,id,sha)
  ]);
  const persisted=await q('SELECT receipt,verdict,feedback FROM p2v10_reviews WHERE task=? AND digest=? AND reviewer=?',id,sha,roleId).first();
  return persisted?.receipt===receipt&&persisted.verdict===verdict&&persisted.feedback===feedback.trim()?{state:verdict==='reject'?'changes_requested':'review_recorded',receipt}:{state:'review_not_recorded'};
 }
 async function revise(id){
  if(!validId(id)||!await exists()||!await running())return {state:'blocked_governance'};
  const row=await inspect(id);
  if(!row||row.state!=='changes_requested'||await digest(row.draft||'')!==row.digest) return {state:'not_revisable'};
  if(row.revision!==0){
   await q(`UPDATE p2v10_objectives SET state='blocked_revision_budget',updated=? WHERE id=? AND digest=? AND state='changes_requested' AND ${guard}`,clock(),id,row.digest).run();
   return {state:'blocked_revision_budget'};
  }
  const f=topics.find(x=>x.key===row.topic);
  if(!f)return {state:'not_revisable'};
  const revised=JSON.stringify({...JSON.parse(row.draft),caption:f.revision,revision:1});
  const next=await digest(revised);
  const res=await q(`UPDATE p2v10_objectives SET draft=?,digest=?,revision=1,state='waiting_review',updated=? WHERE id=? AND digest=? AND state='changes_requested' AND revision=0 AND ${guard}`,revised,next,clock(),id,row.digest).run();
  return {state:res.meta.changes===1?'waiting_review':'state_changed',digest:next};
 }
 async function dispatch(id){
  if(!validId(id)||!await exists()||!await running())return {state:'blocked_governance'};
  const row=await inspect(id);
  if(!row||!row.draft||await digest(row.draft)!==row.digest) return {state:'blocked_invalid_artifact'};
  const now=clock();
  await db.batch([
   q(`INSERT OR IGNORE INTO p2v10_deliverables(task,digest,kind,recorded)
      SELECT w.id,w.digest,'organic_internal_release_candidate',? FROM p2v10_objectives w WHERE w.id=? AND w.digest=? AND w.state='waiting_review' AND ${guard}
      AND (SELECT COUNT(*) FROM p2v10_reviews r WHERE r.task=w.id AND r.digest=w.digest AND r.reviewer IN (?,?) AND r.verdict='accept' AND r.origin IN ('authenticated_human','approved_model'))=2
      AND NOT EXISTS(SELECT 1 FROM p2v10_reviews r WHERE r.task=w.id AND r.digest=w.digest AND r.verdict='reject')`,now,id,row.digest,ROLE_IDS.qa,ROLE_IDS.compliance),
   q(`UPDATE p2v10_objectives SET state='verified_internal_candidate',updated=? WHERE id=? AND state='waiting_review' AND digest=? AND ${guard}
      AND EXISTS(SELECT 1 FROM p2v10_deliverables d WHERE d.task=p2v10_objectives.id AND d.digest=p2v10_objectives.digest)`,now,id,row.digest)
  ]);
  const durable=await q('SELECT task,digest,kind,recorded FROM p2v10_deliverables WHERE task=? AND digest=?',id,row.digest).first();
  return durable?{state:'verified_internal_candidate',receipt:durable,text_ar:'المسودة اتراجعت واتحفظت داخليًا. ما اتنشرتش ومفيش رسائل اتبعتت.'}:{state:'waiting_independent_reviews'};
 }
 return {init,readiness,tick,inspect,review,revise,dispatch};
}

// Transactional pilot allowance. verifyPolicy is intentionally not sourced from env/HTTP;
// the future trusted operator must attest current project's key ownership and free quotas.
export function reviewerBudget({db,verifyPolicy,clock=Date.now}){
 return async request=>{
  const r=request||{};
  if(typeof verifyPolicy!=='function'||!ROLE_IDS[r.role]||!['qa','compliance'].includes(r.role)||ROLE_IDS[r.role]!==r.employee||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(r.projectId||'')||!/^[a-f0-9]{64}$/.test(r.digest||'')||
    !/^[a-zA-Z0-9_-]{16,120}$/.test(r.requestId||'')||r.model!=='gemini-3.5-flash-lite'||
    r.maxInputTokens!==4096||r.maxOutputTokens!==320)return {allowed:false};
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  if(!await q("SELECT 1 AS n FROM system_controls WHERE key='emergency_stop' AND value='false'").first()) return {allowed:false};
  const proof=await verifyPolicy(Object.freeze({projectId:r.projectId,model:r.model}));
  const now=clock(), stamp=Date.parse(proof?.attestedAt||'');
  if(proof?.verified!==true||proof?.keyProjectMatch!==true||proof?.billing!=='free_only'||proof?.projectId!==r.projectId||proof?.model!==r.model||
     !Number.isFinite(stamp)||new Date(stamp).toISOString()!==proof.attestedAt||stamp>now||now-stamp>86_400_000||
     !/^[a-zA-Z0-9_-]{6,120}$/.test(proof.policyEvidenceId||'')||
     !Number.isSafeInteger(proof.maxRequestsPerUtcDay)||proof.maxRequestsPerUtcDay<1||
     !Number.isSafeInteger(proof.maxTokensPerUtcDay)||proof.maxTokensPerUtcDay<4416) return {allowed:false};
  const id='R-'+crypto.randomUUID(), day=new Date(now).toISOString().slice(0,10);
  const maxRequests=Math.min(4,proof.maxRequestsPerUtcDay),maxTokens=Math.min(17664,proof.maxTokensPerUtcDay);
  const res=await q(`INSERT OR IGNORE INTO p2v10_review_budget(id,request_id,project_id,utc_day,role,digest,tokens,policy_evidence,created)
   SELECT ?,?,?,?,?,?,?,?,? WHERE ${guard}
   AND (SELECT COUNT(*) FROM p2v10_review_budget WHERE project_id=? AND utc_day=?)<?
   AND (SELECT COALESCE(SUM(tokens),0) FROM p2v10_review_budget WHERE project_id=? AND utc_day=?)+?<=?`,
   id,r.requestId,r.projectId,day,r.role,r.digest,4416,proof.policyEvidenceId,now,
   r.projectId,day,maxRequests,r.projectId,day,4416,maxTokens).run();
  if(res.meta.changes!==1) return {allowed:false};
  return {allowed:true,reservationId:id,billing:'free_only',projectId:r.projectId,attestedAt:proof.attestedAt,policyEvidenceId:proof.policyEvidenceId};
 };
}

// There is no HTTP/scheduler route for this optional integration. The operator must
// supply an authoritative verifyPolicy and the separately reviewed provider factory.
export async function runApprovedReviewer({runtime,env,db,id,role,verifyPolicy,createReviewers}){
 if(!['qa','compliance'].includes(role)||typeof verifyPolicy!=='function'||typeof createReviewers!=='function') return {state:'reviewer_unprovisioned'};
 try {
  const ready=await runtime.readiness();
  if(!ready.ready)return {state:'blocked_governance'};
  const w=await runtime.inspect(id);
  if(!w||w.state!=='waiting_review'||await digest(w.draft||'')!==w.digest) return {state:'not_reviewable'};
  if(w.reviews.some(x=>x.digest===w.digest&&x.reviewer===ROLE_IDS[role])) return {state:'review_exists'};
  const reserveBudget=reviewerBudget({db,verifyPolicy});
  const a=createReviewers(env,{reserveBudget})[role];
  if(a?.origin!=='approved_model'||a?.employee!==ROLE_IDS[role]) return {state:'reviewer_unprovisioned'};
  const {verdict,feedback,receipt}=await a.review({draft:JSON.parse(w.draft),digest:w.digest});
  // Adapter output is validated again at the trusted boundary. Only digest-safe
  // provider provenance is stored, never the actual API key or provider response.
  if(receipt?.schema!=='workforce_v10_model_review_v1'||receipt.role!==role||receipt.employee!==ROLE_IDS[role]||
     receipt.digest!==w.digest||!['gemini-3.5-flash-lite','gemini-3.5-flash-lite-001'].includes(receipt.model)||
     !/^[a-f0-9]{64}$/.test(receipt.result_hash||'')||!/^[a-f0-9]{64}$/.test(receipt.provider_response_id||'')) return {state:'reviewer_receipt_invalid'};
  return runtime.review({id,digest:w.digest,role,verdict,feedback,origin:'approved_model',attestation:receipt.result_hash});
 }catch{return {state:'reviewer_blocked_or_unavailable'};}
}
