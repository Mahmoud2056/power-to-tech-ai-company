import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {digest,cairoSlot} from '../functions/_workforce-v10.js';
import {WORKFORCE_V10_OWNED_PAGE as PAGE,createWorkforceV10OwnedPagePublisher as make,
  installWorkforceV10OwnedPagePublisher as install,readOwnedPageSlotGrant} from '../functions/_workforce-v10-owned-page-publisher.js';

const at=Date.parse('2026-12-04T07:10:00.000Z'), {slot}=cairoSlot(at);
const postNumeric='149876543210000', POST=PAGE+'_'+postNumeric, OLD='146942974167044';
const task='WV10-'+'a'.repeat(24), grantId='WV10G-'+'b'.repeat(24), otherTask='WV10-'+'f'.repeat(24);
const good={type:'organic_post_draft',caption:'شوف أكتر سؤال بيتكرر في الرسائل وخلي الرد أقصر. جرّبها النهارده.',channel:'facebook_owned_page',paid:false,revision:0};
const scope='own_page_organic_text';
const deadline=Date.parse('2026-12-04T08:00:00.000Z');
const nonce='readback-fixture-proof';
async function fixture({overrides={}, noGrant=false, time=at, grantPatch={}, source=good, looseRead=false}={}){
  const s=new DatabaseSync(':memory:');
  s.exec("CREATE TABLE system_controls(key TEXT PRIMARY KEY,value TEXT); INSERT INTO system_controls VALUES ('emergency_stop','false'),('workforce_v10_owned_page_publish','enabled');"+
    "CREATE TABLE p2v10_objectives(id TEXT PRIMARY KEY,slot TEXT,state TEXT,revision INTEGER,draft TEXT,digest TEXT,due INTEGER);"+
    "CREATE TABLE p2v10_schedule_runs(slot TEXT PRIMARY KEY,objective TEXT,state TEXT);"+
    "CREATE TABLE p2v10_reviews(task TEXT,digest TEXT,reviewer TEXT,origin TEXT,verdict TEXT,receipt TEXT);"+
    "CREATE TABLE p2v10_deliverables(task TEXT PRIMARY KEY,digest TEXT,kind TEXT);");
  const db={
    prepare(sql) {
      const st=s.prepare(sql);
      const p=(a=[])=>({
        bind:(...pinned)=>p(pinned),
        first:async()=>st.get(...a),
        all:async()=>({results:st.all(...a)}),
        run:async()=>({meta:{changes:st.run(...a).changes}}),
        runSync:()=>({meta:{changes:st.run(...a).changes}}),
      });
      return p();
    },
    async batch(stmts){
      s.exec('BEGIN');
      try{const result=stmts.map(x=>x.runSync());s.exec('COMMIT');return result;}
      catch(err){s.exec('ROLLBACK');throw err;}
    }
  };
  let t=time;
  const now=()=>t;
  await install(db);
  const raw=JSON.stringify(source);
  const sha=await digest(raw);
  const req={slot,objectiveId:task,draftDigest:sha,revision:0};
  s.prepare('INSERT INTO p2v10_objectives VALUES (?,?,?,?,?,?,?)').run(task,slot,'verified_internal_candidate',0,raw,sha,at-20_000);
  s.prepare('INSERT INTO p2v10_schedule_runs VALUES (?,?,?)').run(slot,task,'dispatched_internal');
  s.prepare('INSERT INTO p2v10_deliverables VALUES (?,?,?)').run(task,sha,'organic_internal_release_candidate');
  for(const [employee,tag] of [['EMP-028','c'],['EMP-029','d']]){
    s.prepare('INSERT INTO p2v10_reviews VALUES (?,?,?,?,?,?)').run(task,sha,employee,'approved_model','accept','WV10R-'+tag.repeat(44));
  }
  const grant={slot,id:grantId,page_id:PAGE,scope,opens_at:deadline-3_600_000,closes_at:deadline,active:1,
    policy_evidence:'fixture-policy',...grantPatch};
  if(!noGrant){
    s.prepare('INSERT INTO p2v10_owned_publish_grants VALUES (?,?,?,?,?,?,?,?)')
      .run(grant.slot,grant.id,grant.page_id,grant.scope,grant.opens_at,grant.closes_at,grant.active,grant.policy_evidence);
  }
  const all={id:[],sends:[],reads:[]};
  const controls={...overrides};
  const normal=(patch={})=>({postId:POST,pageId:PAGE,permalink:'https://www.facebook.com/'+PAGE+'/posts/'+postNumeric,
    publication:'published',publicVisibilityVerified:true,message:source.caption,evidenceId:nonce,...patch});
  const pub=make({
    db,clock:now,
    readScheduledGrant:looseRead?async()=>grant:readOwnedPageSlotGrant,
    verifyPageIdentity:async input=>{
      all.id.push(input);
      return controls.identity?controls.identity(s,now):{verified:true,pageId:PAGE,scope,evidenceId:'identity-fixture',observedAt:t};
    },
    submitOrganicPost:async input=>{
      all.sends.push(input);
      return controls.send?controls.send(input):{accepted:true,pageId:PAGE,postId:POST};
    },
    readBackOrganicPost:async input=>{
      all.reads.push(input);return controls.read?controls.read(input):normal();
    },
  });
  return {db,s,all,pub,req,normal,controls,now,setTime:n=>{t=n;}, audit:()=>s.prepare('SELECT phase,reason FROM p2v10_owned_publish_audit ORDER BY seq').all()};
}
test('unwired lane has no default sends; report distinguishes internal draft, scheduled, and verified',async()=>{
  const f=await fixture();
  assert.equal((await make({db:f.db}).publishDue(f.req)).state,'blocked_unconfigured');
  assert.equal((await f.pub.status(f.req)).state,'scheduled');
  f.s.exec("UPDATE p2v10_reviews SET verdict='reject' WHERE reviewer='EMP-028'");
  assert.equal((await f.pub.status(f.req)).state,'internal_candidate_review_stale');
  f.s.exec("UPDATE p2v10_objectives SET state='waiting_review'");
  assert.equal((await f.pub.status(f.req)).state,'internal_draft');
  assert.equal((await f.pub.publishDue(f.req)).state,'blocked_unverified_candidate');
  assert.equal(f.all.sends.length,0);assert.equal(f.all.id.length,0);
});
test('pinned page, exact approved caption and revision, distinct receipt, and provider readback phases',async()=>{
  const f=await fixture();
  assert.equal((await f.pub.publishDue(f.req)).state,'submitted');
  const [call]=f.all.sends;
  assert.deepEqual(call,{pageId:PAGE,scope,kind:'text',paid:false,caption:good.caption,slot,objectiveId:task,digest:f.req.draftDigest,
    revision:0,idempotencyKey:call.idempotencyKey});
  assert.match(call.idempotencyKey,/^WV10P-[a-f0-9]{64}$/);
  assert.equal((await f.pub.publishDue(f.req)).replay,true);
  assert.equal(f.all.sends.length,1);
  const settled=await f.pub.reconcile({slot});
  assert.equal(settled.state,'verified_published');
  assert.equal(settled.post_id,POST);assert.match(settled.public_url,/^https:\/\/www\.facebook\.com\//);
  f.controls.read=()=>f.normal({pageId:OLD});
  assert.equal((await f.pub.reconcile({slot})).state,'verified_published');
  assert.deepEqual(f.audit().map(x=>x.phase),['submitting','submitted','verified_published']);
});
test('no grant or false read hook, forbidden draft, wrong revision, bad digest, fixture/manual/rejected/duplicate reviews, and unscheduled candidate all fail closed',async()=>{
  for(const options of [
    {noGrant:true}, {noGrant:true,looseRead:true}, {grantPatch:{page_id:OLD}}, {grantPatch:{scope:'groups'}},
    {grantPatch:{active:0}}, {grantPatch:{opens_at:at+120_000}}, {grantPatch:{closes_at:at-1}},
    {source:{...good,channel:'group'}},{source:{...good,paid:true}},{source:{...good,type:'organic_reel'}},
    {source:{...good,caption:'كلمونا عند رابط example.xyz دلوقتي'}},
  ]){
    const f=await fixture(options);
    const r=await f.pub.publishDue(f.req);assert.match(r.state,/^blocked_/);
    assert.equal(f.all.sends.length,0);
  }
  const f=await fixture();
  assert.equal((await f.pub.publishDue({...f.req,revision:1})).state,'blocked_unverified_candidate');
  assert.equal((await f.pub.publishDue({...f.req,draftDigest:'e'.repeat(64)})).state,'blocked_unverified_candidate');
  for(const sql of [
    "UPDATE p2v10_reviews SET origin='fixture' WHERE reviewer='EMP-028'",
    "UPDATE p2v10_reviews SET origin='authenticated_human' WHERE reviewer='EMP-028'",
    "UPDATE p2v10_reviews SET verdict='reject' WHERE reviewer='EMP-029'",
    "DELETE FROM p2v10_reviews WHERE reviewer='EMP-029'",
    "UPDATE p2v10_reviews SET receipt=(SELECT receipt FROM p2v10_reviews WHERE reviewer='EMP-028')",
    "UPDATE p2v10_schedule_runs SET state='reviewer_unavailable'",
    "UPDATE p2v10_objectives SET draft='unbound bytes'",
    "UPDATE p2v10_deliverables SET kind='unrelated'",
  ]){
    const f=await fixture();f.s.exec(sql);
    assert.match((await f.pub.publishDue(f.req)).state,/^blocked_/);
    assert.equal(f.all.sends.length,0);
  }
});
test('denies wrong page, stale identity, emergency stop, and changed D1 approval/grant between check and barrier',async()=>{
  for(const identity of [
    ()=>({verified:true,pageId:OLD,scope,evidenceId:'foreign-page-proof',observedAt:at}),
    ()=>({verified:true,pageId:PAGE,scope,evidenceId:'stale-page-proof',observedAt:at-120_000}),
    (s)=>{s.exec("UPDATE p2v10_reviews SET verdict='reject' WHERE reviewer='EMP-029'");return {verified:true,pageId:PAGE,scope,evidenceId:'identity-fixture',observedAt:at};},
    (s)=>{s.exec("UPDATE p2v10_owned_publish_grants SET active=0");return {verified:true,pageId:PAGE,scope,evidenceId:'identity-fixture',observedAt:at};},
  ]){
    const f=await fixture({overrides:{identity}});
    assert.match((await f.pub.publishDue(f.req)).state,/^blocked_/);
    assert.equal(f.all.sends.length,0);
  }
  for(const sql of ["UPDATE system_controls SET value='true' WHERE key='emergency_stop'","DELETE FROM system_controls WHERE key='emergency_stop'","UPDATE system_controls SET value='disabled' WHERE key='workforce_v10_owned_page_publish'"]){
    const f=await fixture();f.s.exec(sql);
    assert.equal((await f.pub.publishDue(f.req)).state,'blocked_slot_or_policy');
    assert.equal(f.all.id.length,0);assert.equal(f.all.sends.length,0);
  }
});
test('concurrent claims, stale candidate after one claim and ordinary retry cannot duplicate submission',async()=>{
  const f=await fixture();
  const out=await Promise.all([f.pub.publishDue(f.req),f.pub.publishDue(f.req)]);
  assert.ok(out.some(r=>r.state==='submitted'));
  assert.equal(f.all.sends.length,1);
  assert.equal((await f.pub.publishDue({...f.req,objectiveId:otherTask})).state,'blocked_slot_already_bound');
  assert.equal((await f.pub.publishDue({...f.req,revision:1})).state,'blocked_slot_already_bound');
  assert.equal(f.all.sends.length,1);
});
test('uncertain provider result stays pending; exact provider correlation can advance without resending',async()=>{
  const f=await fixture({overrides:{send:()=>{throw Error('lost acknowledgement');}}});
  const first=await f.pub.publishDue(f.req);
  assert.equal(first.state,'pending_confirmation');assert.equal(first.automatic_resend,false);
  assert.equal((await f.pub.publishDue(f.req)).state,'pending_confirmation');
  assert.equal((await f.pub.reconcile({slot})).state,'pending_confirmation'); // matching text alone insufficient
  f.controls.read=r=>f.normal({correlation:'provider_confirmed_idempotency',idempotencyKey:r.idempotencyKey});
  f.setTime(deadline+60_000); // reconciliation may read after the publish window
  assert.equal((await f.pub.reconcile({slot})).state,'verified_published');
  assert.equal(f.all.sends.length,1);
  assert.deepEqual(f.audit().map(x=>x.phase),['submitting','pending_confirmation','verified_published']);
});
test('verified requires real scoped ID, exact caption, explicit public state and canonical permalink',async()=>{
  const f=await fixture();
  assert.equal((await f.pub.publishDue(f.req)).state,'submitted');
  for(const bad of [
    {publication:'draft'}, {publication:'scheduled'}, {publicVisibilityVerified:false},
    {pageId:OLD}, {postId:PAGE+'_149876543210001'}, {message:'بديل مش متراجع.'},
    {permalink:'https://facebook.com.example.com/'+PAGE+'/posts/'+postNumeric},
    {permalink:'https://www.facebook.com/'+OLD+'/posts/'+postNumeric},
    {permalink:'https://www.facebook.com/'+PAGE+'/posts/149876543210999'},
    {evidenceId:''},
  ]){
    f.controls.read=()=>f.normal(bad);
    const state=await f.pub.reconcile({slot});
    assert.equal(state.state,'submitted');assert.equal(state.public_url,undefined);
  }
  f.s.exec("UPDATE system_controls SET value='true' WHERE key='emergency_stop'");
  const count=f.all.reads.length;
  assert.equal((await f.pub.reconcile({slot})).state,'submitted');
  assert.equal(f.all.reads.length,count);assert.equal(f.all.sends.length,1);
});
