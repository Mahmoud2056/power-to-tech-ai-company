import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classifyTaskCompletion as classify, readTaskCompletionPage } from '../functions/_task-completion-v14.js';

const created_at = '2026-12-04T09:00:00.000Z';
const verifiedTime = '2026-12-04T09:20:00.000Z';
const now = Date.parse(verifiedTime);
const expectedTarget = Object.freeze({ accountId: 'meta-production', assetId: '1476777775520022', environment:'production' });
const base = Object.freeze({ id:'TSK-21C3AD46', assigned_employee_id:'EMP-012', created_at, status:'completed', dependency_task_ids_json:'[]' });
const actionRef = '1476777775520022_122094970839577608';
const fingerprint = 'c'.repeat(64);
function provenPublication(task=base) {
  const phases=['creation','executive','quality','compliance','execution','verification'];
  const employees=[task.assigned_employee_id,'EMP-001','EMP-028','EMP-029','EMP-025','EMP-030'];
  const events=phases.map((phase,i)=>({phase,employeeId:employees[i],runId:'run-'+i,recordId:'proof-'+i,verdict:'pass',
    artifactDigest:fingerprint,taskId:task.id,recordedAt:verifiedTime,...expectedTarget}));
  Object.assign(events[4],{origin:'signed_execution_receipt',actionRef});
  Object.assign(events[5],{origin:'authoritative_readback',actionRef,checks:{actionPerformed:true,publicationRef:actionRef,providerState:'published'}});
  return {taskId:task.id,artifactDigest:fingerprint,type:'publishing',target:{...expectedTarget},events};
}
test('T05 regression fixture: historical completed + failed QA cannot become externally complete, even with otherwise valid proof',()=>{
  const row={...base,output_json:JSON.stringify({execution_scope:'analysis_only',qa_gate_passed:false,mode:'qa_rejected'})};
  const snapshot=structuredClone(row);
  const r=classify(row,{ledger:provenPublication(),expectedTarget,now});
  assert.deepEqual(r,{historical_status:'completed',effective_status:'BLOCKED',verified_scope:'none',external_execution_verified:false,reason:'qa_rejected'});
  assert.deepEqual(row,snapshot);
});
test('analysis, draft, attempts, and unspecified history cannot qualify as external work',()=>{
  const specs=[
    ['analysis_only','ANALYSIS_READY'],['draft_only','DRAFT_READY'],['attempt_only','BLOCKED'],[undefined,'VERIFYING']
  ];
  for(const [scope,effective_status] of specs){
    const modelText={execution_scope:scope,publication_id:actionRef,published:true,mode:'external_done'};
    const r=classify({...base,output_json:JSON.stringify(modelText),completion_evidence:'It was sent.'});
    assert.equal(r.effective_status,effective_status);
    assert.equal(r.external_execution_verified,false);
  }
});
test('verified external completion needs trusted separate events, expected page and same action read back from provider',()=>{
  const r=classify(base,{ledger:provenPublication(),expectedTarget,now});
  assert.equal(r.effective_status,'VERIFIED_DONE');
  assert.equal(r.external_execution_verified,true);
  assert.equal(classify(base,{ledger:provenPublication(),now}).reason,'expected_target_missing');
  const wrong=provenPublication();
  wrong.target.assetId=wrong.events[4].assetId=wrong.events[5].assetId='146942974167044';
  assert.equal(classify(base,{ledger:wrong,expectedTarget,now}).reason,'wrong_account_asset_or_environment');
  const changed=provenPublication(); changed.events[5].actionRef='some_other_publication';
  assert.equal(classify(base,{ledger:changed,expectedTarget,now}).reason,'missing_independent_readback');
  const draft=provenPublication(); draft.events[5].checks.providerState='draft';
  assert.equal(classify(base,{ledger:draft,expectedTarget,now}).reason,'task_type_evidence_incomplete');
});
test('does not let duplicates, failed reviews, failed dependencies, inaccessible artifacts, or mismatched evidence claim completion',()=>{
  const a=provenPublication();a.events[1].runId=a.events[0].runId;
  assert.equal(classify(base,{ledger:a,expectedTarget,now}).reason,'independence_not_verified');
  const b=provenPublication();b.events[2].verdict='rejected';
  assert.equal(classify(base,{ledger:b,expectedTarget,now}).reason,'independent_review_failed');
  const c=provenPublication();c.events[5].artifactDigest='a'.repeat(64);
  assert.equal(classify(base,{ledger:c,expectedTarget,now}).reason,'invalid_or_stale_evidence_record');
  const row={...base,dependency_task_ids_json:'["PRIOR-1"]'};
  assert.equal(classify(row,{ledger:provenPublication(),expectedTarget,now,dependencyStates:{'PRIOR-1':{effective_status:'FAILED'}}}).reason,'dependency_not_verified');
  const d=provenPublication(); d.type='video'; d.events=[d.events[0],d.events[2],d.events[5]];
  const checks={actionPerformed:true,playable:true,captionAudioAlignmentVerified:true,editorialApproved:true,
    editorialSource:'authorized_human',artifactRef:'ART-001',manifestRef:'MAN-001',artifactAccessible:false};
  d.events[2].checks=checks;
  assert.equal(classify(base,{ledger:d,now}).reason,'task_type_evidence_incomplete');
  checks.artifactAccessible=true; checks.captionAudioAlignmentVerified=false;
  assert.equal(classify(base,{ledger:d,now}).reason,'task_type_evidence_incomplete');
  checks.captionAudioAlignmentVerified=true;
  const result=classify(base,{ledger:d,now});
  assert.equal(result.effective_status,'VERIFIED_DONE');
  assert.equal(result.verified_scope,'internal');
  assert.equal(result.external_execution_verified,false);
});
test('real local D1 database slices historical outcomes without mutating tasks or exposing payloads', async () => {
  const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
  const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:['DB']});
  try {
    const db=await mf.getD1Database('DB');
    await db.prepare('CREATE TABLE tasks(id TEXT PRIMARY KEY, assigned_employee_id TEXT, status TEXT, output_json TEXT, dependency_task_ids_json TEXT, created_at TEXT)').run();
    const fixture=[
      ['TSK-21C3AD46',JSON.stringify({execution_scope:'analysis_only',qa_gate_passed:false,private:'fixture private content'})],
      ['TSK-21C3AD47',JSON.stringify({execution_scope:'analysis_only'})],
      ['TSK-21C3AD48',JSON.stringify({published:true})]
    ];
    for (const [id,payload] of fixture) {
      await db.prepare('INSERT INTO tasks VALUES (?,?,?,?,?,?)').bind(id,'EMP-012','completed',payload,'[]',created_at).run();
    }
    const before=await db.prepare('SELECT * FROM tasks ORDER BY id').all();
    const first=await readTaskCompletionPage(db,{limit:2});
    assert.equal(first.next,'TSK-21C3AD47');
    assert.deepEqual(first.items.map(x=>x.effective_status),['BLOCKED','ANALYSIS_READY']);
    assert.ok(!JSON.stringify(first).includes('fixture private content'));
    const next=await readTaskCompletionPage(db,{afterId:first.next});
    assert.equal(next.next,null);
    assert.equal(next.items[0].effective_status,'VERIFYING');
    assert.deepEqual((await db.prepare('SELECT * FROM tasks ORDER BY id').all()).results,before.results);
    await assert.rejects(readTaskCompletionPage(db,{limit:101}),TypeError);
  } finally { await mf.dispose(); }
});
