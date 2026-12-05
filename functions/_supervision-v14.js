import {cairoBounds} from './api/ops/daily-report.js';

const HOUR=3_600_000;
const EVIDENCE=/^[A-Za-z0-9_.:-]{6,110}$/;
const ISSUE=/^[a-z][a-z0-9_]{3,64}$/;
const EMP=/^EMP-(?:00[1-9]|0[12][0-9]|03[0-3])$/;
const supervisors=new Set(['EMP-001','EMP-026']);
const auditors=new Set(['EMP-028','EMP-029','EMP-030']);
const safeNow=t=>Number.isSafeInteger(t)&&t>0;
const isSlot=t=>safeNow(t)&&t%HOUR===0;
export function supervisionSlots(day){
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw new TypeError('Use a Cairo calendar day');
 const noon=Date.parse(day+'T12:00:00.000Z');
 if(!Number.isFinite(noon)||new Date(noon).toISOString().slice(0,10)!==day)throw new TypeError('Invalid calendar day');
 const b=cairoBounds(noon),start=Date.parse(b.start),end=Date.parse(b.end);
 // Account for 23/25 hour DST dates without inventing or double counting an elapsed hour.
 const slots=[];
 for(let t=start;t<end;t+=HOUR)slots.push(t);
 return slots;
}
export function createSupervisionLedger({db,authenticate,verifyEvidence,clock=Date.now}={}){
 const q=(statement,...params)=>db.prepare(statement).bind(...params);
 const actor=async (credential,allowed)=>{
  try{const id=await authenticate(credential);return allowed.has(id)?id:null;}catch{return null;}
 };
 const verified=async expected=>{
  if(typeof verifyEvidence!=='function')return false;
  try{return await verifyEvidence(Object.freeze(expected))===true;}catch{return false;}
 };
 async function recordCheck(credential,record){
  const who=await actor(credential,supervisors),now=clock();const {slot,state,evidence,correction}=record??{};
  if(!who)return {state:'denied'};
  if(!isSlot(slot)||!safeNow(now)||now<slot||now>=slot+2*HOUR||!['completed','failed'].includes(state)||!EVIDENCE.test(evidence??''))
    return {state:'invalid'};
  if(state==='failed'&&(!ISSUE.test(correction?.issue??'')||!EMP.test(correction?.owner??'')||
      !safeNow(correction?.due)||correction.due<=now||correction.due>now+7*24*HOUR))return {state:'invalid_correction'};
  if(!await verified({kind:'hourly_check',slot,state,evidence,employee:who}))return {state:'evidence_required'};
  const statements=[q('INSERT OR IGNORE INTO v14_supervision_checks (slot_ms,state,supervisor,evidence_id,recorded_ms) VALUES (?,?,?,?,?)',slot,state,who,evidence,now)];
  if(state==='failed'){
   const correctionId='V14-'+slot+'-'+correction.issue;
   statements.push(q(`INSERT OR IGNORE INTO v14_supervision_corrections
    (id,slot_ms,opened_by,accountable_owner,issue_code,opened_ms,due_ms)
    SELECT ?,slot_ms,?,?,?,?,? FROM v14_supervision_checks WHERE slot_ms=? AND state='failed'
    AND supervisor=? AND evidence_id=? AND recorded_ms=?`,
    correctionId,who,correction.owner,correction.issue,now,correction.due,slot,who,evidence,now));
  }
  try {
   const result=await db.batch(statements);
   return {state:result[0].meta.changes===1?'recorded':'already_recorded_or_conflicting'};
  }catch{return {state:'unavailable'};}
 }
 async function acceptCorrection(credential,submission){
  const who=await actor(credential,auditors),now=clock(),{id,evidence}=submission??{};
  if(!who)return {state:'denied'};
  if(!EVIDENCE.test(id??'')||!EVIDENCE.test(evidence??'')||!safeNow(now))return {state:'invalid'};
  try{
   const row=await q('SELECT slot_ms,opened_by,accountable_owner,verified_by FROM v14_supervision_corrections WHERE id=?',id).first();
   if(!row||row.verified_by||who===row.opened_by||who===row.accountable_owner)return {state:'not_independently_reviewable'};
   if(!await verified({kind:'correction_readback',slot:row.slot_ms,id,evidence,employee:who}))return {state:'evidence_required'};
   const result=await q(`UPDATE v14_supervision_corrections SET verified_by=?,proof_id=?,verified_ms=?
      WHERE id=? AND verified_by IS NULL AND opened_by<>? AND accountable_owner<>?`,who,evidence,now,id,who,who).run();
   return {state:result.meta.changes===1?'independently_verified':'not_independently_reviewable'};
  }catch{return {state:'unavailable'};}
 }
 async function reportDay(credential,day){
  const who=await actor(credential,new Set([...supervisors,...auditors])),now=clock();
  if(!who)return {state:'denied'};
  try{
   const slots=supervisionSlots(day);
   const [checks,corrections]=await Promise.all([
    q('SELECT slot_ms,state FROM v14_supervision_checks WHERE slot_ms BETWEEN ? AND ?',slots[0],slots.at(-1)).all(),
    q('SELECT accountable_owner,issue_code,due_ms,verified_ms FROM v14_supervision_corrections WHERE slot_ms BETWEEN ? AND ?',slots[0],slots.at(-1)).all()
   ]);
   const observed=new Map(checks.results.map(x=>[x.slot_ms,x.state]));
   const totals={completed:0,failed:0,missed:0,pending:0};
   for(const slot of slots)totals[observed.get(slot)??(slot+HOUR<=now?'missed':'pending')]++;
   return {state:'observed',cairo_day:day,elapsed_hour_slots:slots.length,...totals,
    open_corrections:corrections.results.filter(x=>!x.verified_ms).map(({accountable_owner,issue_code,due_ms})=>({accountable_owner,issue_code,due_ms})),
    independent_closures:corrections.results.filter(x=>x.verified_ms).length,external_actions:false};
  }catch{return {state:'unavailable'};}
 }
 return {recordCheck,acceptCorrection,reportDay};
}
