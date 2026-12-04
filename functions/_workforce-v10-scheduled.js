import {cairoSlot,digest,workforce} from './_workforce-v10.js';

const ROLES={qa:'EMP-028',compliance:'EMP-029'};
const guards="EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')";
const boundedSafe=/^[A-Za-z0-9_-]{6,128}$/;
const sha=/^[a-f0-9]{64}$/;
const LEASE_MS=65_000;
const TABLES=[
 "CREATE TABLE IF NOT EXISTS p2v10_schedule_runs(slot TEXT PRIMARY KEY,objective TEXT,managed INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL,owner TEXT,lease_until INTEGER NOT NULL DEFAULT 0,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL,receipt TEXT)",
 "CREATE TABLE IF NOT EXISTS p2v10_schedule_ai_budget(id TEXT PRIMARY KEY,request_id TEXT NOT NULL UNIQUE,account_id TEXT NOT NULL,utc_day TEXT NOT NULL,role TEXT NOT NULL,digest TEXT NOT NULL,neurons INTEGER NOT NULL,tokens INTEGER NOT NULL,policy_evidence TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(account_id,role,digest))",
 "CREATE INDEX IF NOT EXISTS p2v10_schedule_ai_day ON p2v10_schedule_ai_budget(account_id,utc_day)"
];
const safeFeedback=s=>typeof s==='string'&&s.trim().length>=4&&s.trim().length<=260&&!/https?:|www\.|@|[\p{N}\p{C}]|password|token|secret|باسورد|توكن/iu.test(s);
export function eligibleSchedule(ms,config){
 const list=typeof config==='string'?config.split(','):[];
 if(list.length!==2||list.some(x=>!/^(?:[01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(x)))return {state:'invalid_cairo_windows'};
 const minutes=list.map(x=>{const [h,m]=x.split(':').map(Number);return h*60+m;});
 // A distinct AM and PM slot; windows cannot cross the half-day/day boundaries.
 if(minutes[0]>660||minutes[1]<720||minutes[1]>1380)return {state:'invalid_cairo_windows'};
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));
 const x=Object.fromEntries(parts.map(x=>[x.type,x.value])),now=Number(x.hour)*60+Number(x.minute);
 if(!minutes.some(m=>now>=m&&now<m+60))return {state:'outside_cairo_window'};
 return {state:'eligible',...cairoSlot(ms)};
}

export function scheduledWorkforce({db,clock=Date.now,windows,getReviewers=null}){
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const core=workforce({db,clock});
 const hasSchema=async()=>Number((await q("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('p2v10_schedule_runs','p2v10_schedule_ai_budget')").first())?.n)===2;
 async function setup(){
  if(!(await core.readiness()).ready)return {state:'blocked_draft_lane_not_ready'};
  await db.batch(TABLES.map(x=>q(x)));
  return {state:'installed'};
 }
 async function readiness(){
  const eligible=eligibleSchedule(clock(),windows);
  const ready=(await core.readiness()).ready;
  const schema=await hasSchema();
  return {state:ready&&schema?'initialized':'blocked_setup',ready:!!(ready&&schema&&eligible.state!=='invalid_cairo_windows'),
   eligible:eligible.state,review_adapter_bound:typeof getReviewers==='function',scope:'internal_draft_only',external_tools:false};
 }
 async function run(){
  const now=clock(),eligible=eligibleSchedule(now,windows);
  if(eligible.state!=='eligible')return eligible;
  if(!(await core.readiness()).ready||!await hasSchema())return {state:'blocked_setup'};
  const {slot}=eligible,owner=crypto.randomUUID();
  // A lease is per Cairo window, independent of the external scheduler delivery retry.
  await q(`INSERT OR IGNORE INTO p2v10_schedule_runs(slot,state,updated) SELECT ?,'pending',? WHERE ${guards}`,slot,now).run();
  const claim=await q(`UPDATE p2v10_schedule_runs SET owner=?,lease_until=?,attempts=attempts+1,state='running',updated=?
    WHERE slot=? AND lease_until<=? AND next_attempt<=? AND attempts<3
    AND state IN ('pending','running','reviewer_unavailable','waiting_reviews','policy_changed') AND ${guards}
    RETURNING objective`,owner,now+LEASE_MS,now,slot,now,now).first();
  if(!claim){
   const previous=await q('SELECT state,objective,attempts,receipt FROM p2v10_schedule_runs WHERE slot=?',slot).first();
   if(previous?.state==='dispatched_internal')return {state:previous.state,id:previous.objective,receipt:JSON.parse(previous.receipt),replay:true};
   return {state:previous?.attempts>=3?'blocked_run_budget':previous?.state==='running'?'leased_or_in_progress':previous?.state||'blocked_policy'};
  }
  let objective=claim.objective;
  async function finish(state,receipt=null){
   const updated=clock();
   const r=await q(`UPDATE p2v10_schedule_runs SET objective=?,state=?,owner=NULL,lease_until=0,next_attempt=?,updated=?,receipt=?
        WHERE slot=? AND owner=?`,objective||null,state,updated+60_000,updated,receipt?JSON.stringify(receipt):null,slot,owner).run();
   if(r.meta.changes!==1) return {state:'lease_lost'};
   return {state,id:objective||null,...(receipt?{receipt}:{})};
  }
  try{
   // Expire only explicitly runner-created work from a closed window with no live lease.
   // Hand-authored or unmarked work is not silently invalidated.
   await q(`UPDATE p2v10_objectives SET state='expired_schedule_window',updated=? WHERE state IN ('pending','executing','waiting_review','changes_requested')
      AND EXISTS(SELECT 1 FROM p2v10_schedule_runs s WHERE s.objective=p2v10_objectives.id AND s.managed=1 AND s.slot<? AND s.lease_until<=?)
      AND ${guards}`,now,slot,now).run();
   let row=await q('SELECT id FROM p2v10_objectives WHERE slot=?',slot).first();
   let managed=false;
   if(!row){
    const unrelated=await q("SELECT 1 AS n FROM p2v10_objectives WHERE slot<>? AND state IN ('pending','executing','waiting_review','changes_requested') LIMIT 1",slot).first();
    if(unrelated)return finish('blocked_queue_has_other_open_work');
    const created=await core.tick();row=await q('SELECT id FROM p2v10_objectives WHERE slot=?',slot).first();
    managed=created.state==='waiting_review'&&created.id===row?.id;
   }
   if(!row)return finish('blocked_queue_has_other_open_work');
   objective=row.id;
   await q('UPDATE p2v10_schedule_runs SET objective=?,managed=max(managed,?) WHERE slot=? AND owner=?',objective,managed?1:0,slot,owner).run();
   function permitted(){return eligibleSchedule(clock(),windows).slot===slot;}
   async function currentLease(){
     return permitted()&&Boolean(await q(`SELECT 1 AS n FROM p2v10_schedule_runs WHERE slot=? AND owner=? AND lease_until>? AND ${guards}`,slot,owner,clock()).first());
   }
   async function recordPair(work,pair){
    const time=clock();
    if(!permitted())return false;
    const existing=await q('SELECT COUNT(*) n FROM p2v10_reviews WHERE task=? AND digest=?',objective,work.digest).first();
    if(Number(existing.n)!==0)return false;
    // Both receipts recorded in one transaction. If either rejects, reopen onto a new digest.
    const marker='PAIR-'+owner;
    const statements=[
     q(`UPDATE p2v10_objectives SET state=?,updated=? WHERE id=? AND digest=? AND state='waiting_review'
      AND EXISTS(SELECT 1 FROM p2v10_schedule_runs WHERE slot=? AND owner=? AND lease_until>?)
      AND NOT EXISTS(SELECT 1 FROM p2v10_reviews WHERE task=? AND digest=?) AND ${guards}`,
      marker,time,objective,work.digest,slot,owner,time,objective,work.digest)
    ];
    for(const r of pair){
      statements.push(q(`INSERT INTO p2v10_reviews(task,digest,reviewer,origin,verdict,feedback,receipt,created)
       SELECT id,digest,?,'approved_model',?,?,?,? FROM p2v10_objectives WHERE id=? AND digest=? AND state=?`,
       r.employee,r.verdict,r.feedback,r.receipt,time,objective,work.digest,marker));
    }
    statements.push(q(`UPDATE p2v10_objectives SET state=?,updated=? WHERE id=? AND digest=? AND state=?`,
     pair.some(r=>r.verdict==='reject')?'changes_requested':'waiting_review',time,objective,work.digest,marker));
    const result=await db.batch(statements);
    return result[0].meta.changes===1;
   }
   for(let round=0;round<2;round++){
    if(!await currentLease())return finish('policy_changed');
    let work=await core.inspect(objective);
    if(work?.candidate?.kind==='organic_internal_release_candidate'&&work.state==='verified_internal_candidate')return finish('dispatched_internal',work.candidate);
    if(work?.state==='changes_requested'){
     const r=await core.revise(objective);
     if(r.state==='blocked_revision_budget')return finish('blocked_revision_budget');
     work=await core.inspect(objective);
    }
    if(!work||work.state!=='waiting_review'||!work.draft||await digest(work.draft)!==work.digest)return finish('blocked_invalid_or_unready_artifact');
    const current=work.reviews.filter(x=>x.digest===work.digest);
    if(current.length){
      const settled=await core.dispatch(objective);
      return settled.receipt?finish('dispatched_internal',settled.receipt):finish('waiting_reviews');
    }
    const adapters=typeof getReviewers==='function'?await getReviewers({db,clock}):null;
    if(!adapters||Object.keys(ROLES).some(role=>adapters[role]?.origin!=='approved_model'||adapters[role]?.employee!==ROLES[role]||typeof adapters[role]?.review!=='function'))
      return finish('reviewer_unavailable');
    // Never supply one review or reviewer discussion as context to the other.
    const outcomes=await Promise.allSettled(Object.keys(ROLES).map(async role=>{
      const result=await adapters[role].review({draft:JSON.parse(work.draft),digest:work.digest});
      const r=result?.receipt;
      if(!['accept','reject'].includes(result?.verdict)||!safeFeedback(result?.feedback)||r?.role!==role||r?.employee!==ROLES[role]||r?.digest!==work.digest||
        !['workforce_v10_model_review_v1','workforce_v10_cf_review_v1','workforce_v10_workers_ai_review_v1'].includes(r?.schema)||!sha.test(r?.result_hash||''))throw Error('invalid review receipt');
      return {employee:ROLES[role],verdict:result.verdict,feedback:result.feedback.trim(),proof:r.result_hash,receipt:'WV10R-'+(await digest(JSON.stringify([objective,work.digest,role,r.result_hash]))).slice(0,44)};
    }));
    if(outcomes.some(x=>x.status!=='fulfilled'))return finish('reviewer_unavailable');
    const pair=outcomes.map(x=>x.value);
    if(pair[0].proof===pair[1].proof||!await currentLease()||!await recordPair(work,pair))return finish('policy_changed');
    if(pair.some(x=>x.verdict==='reject')){
     const change=await core.revise(objective);
     if(change.state==='blocked_revision_budget')return finish('blocked_revision_budget');
     continue;
    }
    const dispatch=await core.dispatch(objective);
    return dispatch.receipt?finish('dispatched_internal',dispatch.receipt):finish('waiting_reviews');
   }
   return finish('waiting_reviews');
  }catch{return finish('reviewer_unavailable');}
 }
 return {setup,readiness,run};
}

export function createScheduledCfBudget({db,verifyPolicy,clock=Date.now}){
 return async incoming=>{
  const r=incoming||{};
  if(typeof verifyPolicy!=='function'||!Object.hasOwn(ROLES,r.role)||r.employee!==ROLES[r.role]||r.model!=='@cf/google/gemma-4-26b-a4b-it'||
    !/^[a-f0-9]{32}$/.test(r.accountId||'')||!sha.test(r.digest||'')||!boundedSafe.test(r.requestId||'')||
    r.maxInputTokens!==4096||r.maxOutputTokens!==320||r.maxNeurons!==64)return {allowed:false};
  const q=(sql,...a)=>db.prepare(sql).bind(...a);
  if(!await q(`SELECT 1 AS n FROM system_controls WHERE key='emergency_stop' AND value='false'`).first())return {allowed:false};
  const p=await verifyPolicy(Object.freeze({accountId:r.accountId,model:r.model}));
  const now=clock(),utc=new Date(now).toISOString().slice(0,10),when=Date.parse(p?.attestedAt||'');
  const hardFree=p?.quotaEnforcement==='provider_hard_free_limit'&&p?.providerDailyLimitNeurons===10_000&&p?.headroomMeasured===false&&p.remainingNeurons==null;
  const measured=p?.quotaEnforcement!=='provider_hard_free_limit'&&Number.isSafeInteger(p?.remainingNeurons)&&p.remainingNeurons>=64;
  if(p?.verified!==true||p?.bindingVerified!==true||p?.billing!=='workers_free_only'||p?.accountId!==r.accountId||p?.model!==r.model||
    !Number.isFinite(when)||new Date(when).toISOString()!==p.attestedAt||when>now||now-when>(hardFree?600_000:86_400_000)||p?.quotaDay!==utc||
    !boundedSafe.test(p?.policyEvidenceId||'')||(!hardFree&&!measured))return {allowed:false};
  const reservationId='CF-'+crypto.randomUUID();
  const result=await q(`INSERT OR IGNORE INTO p2v10_schedule_ai_budget(id,request_id,account_id,utc_day,role,digest,neurons,tokens,policy_evidence,created)
   SELECT ?,?,?,?,?,?,64,4416,?,? WHERE ${guards}
   AND EXISTS (SELECT 1 FROM p2v10_schedule_runs s JOIN p2v10_objectives o ON o.id=s.objective
        WHERE s.state='running' AND s.owner IS NOT NULL AND s.lease_until>? AND o.state='waiting_review' AND o.digest=?)
   AND (SELECT COUNT(*) FROM p2v10_schedule_ai_budget WHERE utc_day=?)<4
   AND (SELECT COALESCE(SUM(neurons),0) FROM p2v10_schedule_ai_budget WHERE account_id=? AND utc_day=?)+64<=?`,
   reservationId,r.requestId,r.accountId,utc,r.role,r.digest,p.policyEvidenceId,now,now,r.digest,utc,r.accountId,utc,(hardFree?256:Math.min(256,p.remainingNeurons))).run();
  if(result.meta.changes!==1)return {allowed:false};
  return {allowed:true,requestId:r.requestId,accountId:r.accountId,billing:'workers_free_only',bindingVerified:true,reservedNeurons:64,quotaDay:utc,reservationId,policyEvidenceId:p.policyEvidenceId,attestedAt:p.attestedAt};
 };
}

/** Bind the adapter using code-supplied policy and a specifically reviewed factory. */
export function createCfScheduleReviewFactory({createReviewers,verifyPolicy}={}){
 if(typeof createReviewers!=='function'||typeof verifyPolicy!=='function')return null;
 return (env,{db,clock})=>{
  const reserveBudget=createScheduledCfBudget({db,clock,verifyPolicy});
  return createReviewers(env,{reserveBudget,now:()=>new Date(clock())});
 };
}
