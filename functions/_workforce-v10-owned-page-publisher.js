// Workforce 10.0: isolated APPLICATION GATE for approved organic text on the new company Page.
// No HTTP route, default provider, credential, grant writer, or external network implementation.
import {cairoSlot, digest} from './_workforce-v10.js';

export const WORKFORCE_V10_OWNED_PAGE = '1476777775520022';
const PAGE=WORKFORCE_V10_OWNED_PAGE, SCOPE='own_page_organic_text';
const SLOT=/^\d{4}-\d{2}-\d{2}\/(?:am|pm)$/;
const TASK=/^WV10-[a-f0-9]{24}$/;
const HASH=/^[a-f0-9]{64}$/;
const GRANT=/^WV10G-[a-f0-9]{24}$/;
const PAIR=/^WV10R-[a-f0-9]{44}$/;
const PROOF=/^[A-Za-z0-9_-]{8,128}$/;
const captionHazard=/https?:|www\.|(?:[a-z0-9.-]+\.[a-z]{2,24})\b|@|[\p{N}]|[\u0000-\u0008\u000a-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/iu;
const permission="EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false') AND "+
  "EXISTS(SELECT 1 FROM system_controls WHERE key='workforce_v10_owned_page_publish' AND value='enabled')";
const notStopped="EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')";
const DDL=[
  "CREATE TABLE IF NOT EXISTS p2v10_owned_publish_grants (slot TEXT PRIMARY KEY,id TEXT NOT NULL UNIQUE,page_id TEXT NOT NULL,scope TEXT NOT NULL,opens_at INTEGER NOT NULL,closes_at INTEGER NOT NULL,active INTEGER NOT NULL DEFAULT 0,policy_evidence TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS p2v10_owned_publications (id TEXT PRIMARY KEY,slot TEXT NOT NULL UNIQUE,objective TEXT NOT NULL,digest TEXT NOT NULL,revision INTEGER NOT NULL,page_id TEXT NOT NULL,grant_id TEXT NOT NULL,attempt TEXT NOT NULL UNIQUE,identity_evidence TEXT NOT NULL,approved_caption TEXT NOT NULL,state TEXT NOT NULL,rank INTEGER NOT NULL,post_id TEXT,post_url TEXT,publication_evidence TEXT,created INTEGER NOT NULL,updated INTEGER NOT NULL,UNIQUE(objective,digest),UNIQUE(page_id,post_id))",
  "CREATE TABLE IF NOT EXISTS p2v10_owned_publish_audit (seq INTEGER PRIMARY KEY AUTOINCREMENT,publication TEXT NOT NULL,phase TEXT NOT NULL,time INTEGER NOT NULL,reason TEXT NOT NULL,UNIQUE(publication,phase))",
];
const readSQL='SELECT * FROM p2v10_owned_publications WHERE slot=?';
const plain=x=>x && typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const safeTime=x=>Number.isSafeInteger(x)&&x>=0&&x<=8.64e15;

function result(state, fields={}) {return Object.freeze({state,...fields,automatic_resend:false});}
function fromRow(row, replay=true){
  if(row.rank===40&&row.state==='verified_published'){
    return result('verified_published',{slot:row.slot,post_id:row.post_id,public_url:row.post_url,replay});
  }
  return result(row.rank===30&&row.state==='submitted'?'submitted':'pending_confirmation',{
    slot:row.slot,post_id:row.post_id||null,replay
  });
}
function validPostId(id){return typeof id==='string'&&new RegExp('^'+PAGE+'_[1-9][0-9]{5,29}$').test(id);}
function canonicalPermalink(value,postId){
  if(typeof value!=='string'||value.length>240||!validPostId(postId))return null;
  const numeric=postId.slice(PAGE.length+1);
  try {
    const u=new URL(value);
    if(u.origin!=='https://www.facebook.com'||u.username||u.password||u.hash)return null;
    if(u.pathname==='/'+PAGE+'/posts/'+numeric && !u.search)return u.href;
    if(u.pathname==='/permalink.php' && u.searchParams.get('story_fbid')===numeric && u.searchParams.get('id')===PAGE &&
      [...u.searchParams.keys()].length===2)return u.href;
  }catch{}
  return null;
}
function validGrant(g,slot,ms){
  return g?.slot===slot&&GRANT.test(g.id||'')&&g.page_id===PAGE&&g.scope===SCOPE&&g.active===1&&
    PROOF.test(g.policy_evidence||'')&&safeTime(g.opens_at)&&safeTime(g.closes_at)&&g.opens_at<=ms&&ms<g.closes_at&&
    g.closes_at-g.opens_at<=3_600_000&&cairoSlot(g.opens_at).slot===slot&&cairoSlot(g.closes_at-1).slot===slot;
}
function identityOk(i,ms){
  return i?.verified===true&&i.pageId===PAGE&&i.scope===SCOPE&&PROOF.test(i.evidenceId||'')&&
    safeTime(i.observedAt)&&i.observedAt<=ms&&ms-i.observedAt<=60_000;
}

export async function installWorkforceV10OwnedPagePublisher(db){
  await db.batch(DDL.map(sql=>db.prepare(sql)));
}

// This is a read helper only. A separate trusted policy must provision its D1 slot grants.
export async function readOwnedPageSlotGrant({db,slot}){
  if(!SLOT.test(slot||''))return null;
  return db.prepare('SELECT slot,id,page_id,scope,opens_at,closes_at,active,policy_evidence FROM p2v10_owned_publish_grants WHERE slot=?')
    .bind(slot).first();
}

export function createWorkforceV10OwnedPagePublisher({
  db, clock=Date.now, readScheduledGrant, verifyPageIdentity, submitOrganicPost, readBackOrganicPost,
}={}){
  const ready=db&&[readScheduledGrant,verifyPageIdentity,submitOrganicPost,readBackOrganicPost].every(f=>typeof f==='function');
  const q=(sql,...args)=>db.prepare(sql).bind(...args);
  const read=slot=>q(readSQL,slot).first();
  const enabled=()=>q('SELECT 1 AS n WHERE '+permission).first();
  const notEmergency=()=>q('SELECT 1 AS n WHERE '+notStopped).first();

  async function transition(row, rank, phase, {postId=null,url=null,proof=null,reason}){
    // Compare-and-set and append an immutable phase in one D1 batch; never rewrite a higher state.
    const time=Math.max(clock(),row.updated||0);
    if(!safeTime(time))return read(row.slot);
    await db.batch([
      q('UPDATE p2v10_owned_publications SET rank=?,state=?,updated=?,post_id=COALESCE(post_id,?),post_url=COALESCE(post_url,?),publication_evidence=COALESCE(publication_evidence,?) WHERE id=? AND rank<? AND (post_id IS NULL OR ? IS NULL OR post_id=?)',
        rank,phase,time,postId,url,proof,row.id,rank,postId,postId),
      q('INSERT OR IGNORE INTO p2v10_owned_publish_audit(publication,phase,time,reason) SELECT id,state,updated,? FROM p2v10_owned_publications WHERE id=? AND rank=? AND updated=?',
        reason,row.id,rank,time),
    ]);
    return read(row.slot);
  }

  async function reconcile({slot}={}){
    if(!ready)return result('blocked_unconfigured');
    if(!SLOT.test(slot||''))return result('blocked_invalid_slot');
    let row;
    try{
      row=await read(slot);
      if(!row)return result('no_submission');
      if(row.page_id!==PAGE)return result('blocked_page_identity');
      if(row.rank===40)return fromRow(row);
      if(!await notEmergency())return fromRow(row);
      const evidence=await readBackOrganicPost(Object.freeze({
        pageId:PAGE, expectedPostId:row.post_id||null, idempotencyKey:row.id,
      }));
      // Without a recorded provider ID, only an adapter that independently verified remote
      // correlation can resume. A guessed ID, matching text or a success response is not proof.
      const id=evidence?.postId;
      const correlated=row.post_id ? id===row.post_id :
        evidence?.correlation==='provider_confirmed_idempotency' && evidence?.idempotencyKey===row.id;
      const url=canonicalPermalink(evidence?.permalink,id);
      if(!evidence||evidence.pageId!==PAGE||!correlated||!url||evidence.publication!=='published'||
         evidence.publicVisibilityVerified!==true||evidence.message!==row.approved_caption||!PROOF.test(evidence.evidenceId||'')){
        return fromRow(row);
      }
      const settled=await transition(row,40,'verified_published',{
        postId:id,url,proof:evidence.evidenceId,reason:'independent_public_owned_page_readback',
      });
      return settled?fromRow(settled):fromRow(row);
    }catch{return row?fromRow(row):result('publisher_state_unavailable');}
  }

  async function publishDue({slot,objectiveId,draftDigest,revision}={}){
    if(!ready)return result('blocked_unconfigured');
    if(!SLOT.test(slot||'')||!TASK.test(objectiveId||'')||!HASH.test(draftDigest||'')||
       !Number.isSafeInteger(revision)||revision<0||revision>20)return result('blocked_invalid_candidate_reference');
    let row=null;
    try{
      const ms=clock();
      if(!safeTime(ms))return result('blocked_invalid_clock');
      const prior=await read(slot);
      if(prior)return prior.page_id!==PAGE||prior.objective!==objectiveId||prior.digest!==draftDigest||prior.revision!==revision?
        result('blocked_slot_already_bound'):fromRow(prior);
      if(cairoSlot(ms).slot!==slot || !await enabled())return result('blocked_slot_or_policy');
      const grant=await readScheduledGrant(Object.freeze({db,slot}));
      if(!validGrant(grant,slot,ms))return result('blocked_slot_grant');
      const work=await q("SELECT w.id,w.slot,w.state,w.revision,w.draft,w.digest,w.due,s.state AS schedule_state,d.kind,d.digest AS candidate_digest FROM p2v10_objectives w JOIN p2v10_schedule_runs s ON s.objective=w.id AND s.slot=w.slot JOIN p2v10_deliverables d ON d.task=w.id WHERE w.id=? AND w.slot=?",
        objectiveId,slot).first();
      if(!work||work.state!=='verified_internal_candidate'||work.schedule_state!=='dispatched_internal'||
        work.kind!=='organic_internal_release_candidate'||work.digest!==draftDigest||
        work.candidate_digest!==draftDigest||work.revision!==revision||!safeTime(work.due)||work.due>ms||
        typeof work.draft!=='string'||work.draft.length>1600||await digest(work.draft)!==draftDigest){
        return result('blocked_unverified_candidate');
      }
      let d;
      try {d=JSON.parse(work.draft);}catch{return result('blocked_unverified_candidate');}
      const allowed=['type','caption','channel','paid','revision'];
      if(!plain(d)||Object.keys(d).length!==allowed.length||!allowed.every(k=>Object.hasOwn(d,k))||
        JSON.stringify(d)!==work.draft||d.type!=='organic_post_draft'||d.channel!=='facebook_owned_page'||
        d.paid!==false||d.revision!==revision||typeof d.caption!=='string'||d.caption.trim().length<12||
        d.caption.length>750||captionHazard.test(d.caption))return result('blocked_content_scope');
      const reviews=(await q('SELECT reviewer,receipt,origin,verdict FROM p2v10_reviews WHERE task=? AND digest=?',objectiveId,draftDigest).all()).results;
      const qa=reviews.find(x=>x.reviewer==='EMP-028'), policy=reviews.find(x=>x.reviewer==='EMP-029');
      if(reviews.length!==2||![qa,policy].every(x=>x?.origin==='approved_model'&&x?.verdict==='accept'&&PAIR.test(x.receipt||''))||
        qa.receipt===policy.receipt)return result('blocked_independent_attestations');

      const identity=await verifyPageIdentity(Object.freeze({pageId:PAGE,scope:SCOPE}));
      const now=clock();
      if(!safeTime(now)||!validGrant(grant,slot,now)||!identityOk(identity,now))return result('blocked_page_or_expired_grant');
      const id='WV10P-'+await digest(JSON.stringify([PAGE,slot,objectiveId,draftDigest,revision]));
      const attempt=crypto.randomUUID();

      // No send without a D1-confirmed claim, including contemporaneous grant, draft, reviews and emergency guard.
      const guardSql='INSERT OR IGNORE INTO p2v10_owned_publications(id,slot,objective,digest,revision,page_id,grant_id,attempt,identity_evidence,approved_caption,state,rank,created,updated) '+
        "SELECT ?,?,?,?,?,?,?,?,?,?,'submitting',10,?,? FROM p2v10_owned_publish_grants g JOIN p2v10_objectives w ON w.slot=g.slot "+
        "JOIN p2v10_schedule_runs s ON s.objective=w.id AND s.slot=w.slot JOIN p2v10_deliverables d ON d.task=w.id "+
        "WHERE g.slot=? AND g.id=? AND g.page_id=? AND g.scope=? AND g.active=1 AND g.opens_at=? AND g.closes_at=? AND g.policy_evidence=? AND ?<g.closes_at "+
        "AND w.id=? AND w.digest=? AND w.revision=? AND w.draft=? AND w.due<=? AND w.state='verified_internal_candidate' "+
        "AND s.state='dispatched_internal' AND d.kind='organic_internal_release_candidate' AND d.digest=w.digest "+
        "AND (SELECT COUNT(*) FROM p2v10_reviews r WHERE r.task=w.id AND r.digest=w.digest)=2 "+
        "AND EXISTS(SELECT 1 FROM p2v10_reviews r WHERE r.task=w.id AND r.digest=w.digest AND r.reviewer='EMP-028' AND r.origin='approved_model' AND r.verdict='accept' AND r.receipt=?) "+
        "AND EXISTS(SELECT 1 FROM p2v10_reviews r WHERE r.task=w.id AND r.digest=w.digest AND r.reviewer='EMP-029' AND r.origin='approved_model' AND r.verdict='accept' AND r.receipt=?) AND "+permission;
      const ack=await db.batch([
        q(guardSql,id,slot,objectiveId,draftDigest,revision,PAGE,grant.id,attempt,identity.evidenceId,d.caption,now,now,
          slot,grant.id,PAGE,SCOPE,grant.opens_at,grant.closes_at,grant.policy_evidence,now,objectiveId,draftDigest,revision,work.draft,now,qa.receipt,policy.receipt),
        q("INSERT OR IGNORE INTO p2v10_owned_publish_audit(publication,phase,time,reason) SELECT id,state,created,'durable_submission_barrier' FROM p2v10_owned_publications WHERE id=? AND attempt=? AND rank=10",id,attempt),
      ]);
      if(ack?.[0]?.meta?.changes!==1||ack?.[1]?.meta?.changes!==1){
        const seen=await read(slot);
        return seen&&seen.page_id===PAGE&&seen.objective===objectiveId&&seen.digest===draftDigest&&seen.revision===revision?
          fromRow(seen):result('blocked_stale_candidate_or_slot_claim');
      }
      row={id,slot,state:'submitting',rank:10,post_id:null,updated:now};
      // The barrier is never recycled. Even if the provider subsequently times out, do not resend.
      const currentGrant=await q("SELECT slot,id,page_id,scope,opens_at,closes_at,active,policy_evidence FROM p2v10_owned_publish_grants WHERE slot=? AND id=? AND "+permission,slot,grant.id).first();
      const latestTime=clock();
      if(!safeTime(latestTime)||!validGrant(currentGrant,slot,latestTime)||
        currentGrant.policy_evidence!==grant.policy_evidence||currentGrant.opens_at!==grant.opens_at||currentGrant.closes_at!==grant.closes_at){
        const updated=await transition(row,20,'pending_confirmation',{reason:'guard_changed_before_submit'});
        return fromRow(updated||row,false);
      }
      let outcome;
      try{
        outcome=await submitOrganicPost(Object.freeze({
          pageId:PAGE,scope:SCOPE,kind:'text',paid:false,caption:d.caption,slot,objectiveId,
          digest:draftDigest,revision,idempotencyKey:id,
        }));
      }catch{}
      if(outcome?.accepted===true&&outcome.pageId===PAGE&&validPostId(outcome.postId)){
        const recorded=await transition(row,30,'submitted',{postId:outcome.postId,reason:'provider_acknowledged_not_publicly_verified'});
        return fromRow(recorded||row,false);
      }
      const ambiguous=await transition(row,20,'pending_confirmation',{reason:'provider_outcome_not_confirmed'});
      return fromRow(ambiguous||row,false);
    }catch{return row?fromRow(row,false):result('publisher_state_unavailable');}
  }
  async function status({slot,objectiveId}={}){
    if(!ready)return result('blocked_unconfigured');
    if(!SLOT.test(slot||'')||!TASK.test(objectiveId||''))return result('blocked_invalid_candidate_reference');
    try{
      const row=await read(slot);
      if(row)return row.page_id===PAGE&&row.objective===objectiveId?fromRow(row):result('blocked_slot_already_bound');
      const w=await q("SELECT w.state,d.kind,d.digest AS approved_digest,w.digest,w.draft,s.state AS schedule_state FROM p2v10_objectives w LEFT JOIN p2v10_schedule_runs s ON s.slot=w.slot AND s.objective=w.id LEFT JOIN p2v10_deliverables d ON d.task=w.id WHERE w.id=? AND w.slot=?",objectiveId,slot).first();
      if(!w)return result('no_candidate');
      if(w.state!=='verified_internal_candidate'||w.kind!=='organic_internal_release_candidate'||w.approved_digest!==w.digest||
        typeof w.draft!=='string'||w.draft.length>1600||await digest(w.draft)!==w.digest)return result('internal_draft');
      const reviews=(await q('SELECT reviewer,receipt,origin,verdict FROM p2v10_reviews WHERE task=? AND digest=?',objectiveId,w.digest).all()).results;
      const canSchedule=reviews.length===2&&new Set(reviews.map(x=>x.reviewer)).size===2&&new Set(reviews.map(x=>x.receipt)).size===2&&
        reviews.every(x=>['EMP-028','EMP-029'].includes(x.reviewer)&&x.origin==='approved_model'&&x.verdict==='accept'&&PAIR.test(x.receipt||''));
      if(!canSchedule)return result('internal_candidate_review_stale');
      const grant=await readScheduledGrant(Object.freeze({db,slot}));
      const now=clock();
      if(safeTime(now)&&validGrant(grant,slot,grant?.opens_at)&&now<grant.closes_at&&
        w.schedule_state==='dispatched_internal'&&await enabled())return result('scheduled',{slot});
      return result('verified_internal_candidate',{slot});
    }catch{return result('publisher_state_unavailable');}
  }
  return Object.freeze({status,publishDue,reconcile});
}
