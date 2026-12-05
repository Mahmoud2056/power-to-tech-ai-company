import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createSupervisionLedger,supervisionSlots} from '../functions/_supervision-v14.js';
const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
test('Cairo calendar day rejects impossible dates and accounts for DST',()=>{
 assert.equal(supervisionSlots('2026-12-05').length,24);
 assert.throws(()=>supervisionSlots('2026-02-30'));
 const start=new Date('2026-04-22T00:00:00Z').getTime();
 assert.ok(Array.from({length:7},(_,i)=>supervisionSlots(new Date(start+i*86400000).toISOString().slice(0,10)).length).includes(23));
});
test('real local D1 preserves missing hours and never substitutes a self-approval', async t=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture");}};',d1Databases:['DB'],compatibilityDate:'2025-03-01'});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 const sql=await readFile(new URL('../migrations/0005_v14_supervision.sql',import.meta.url),'utf8');
 await db.batch(sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
 const [a,b]=supervisionSlots('2026-12-05');
 let now=b+1000;
 const led=createSupervisionLedger({db,clock:()=>now,authenticate:async token=>({lead:'EMP-001',qa:'EMP-028',audit:'EMP-030',other:'EMP-009'}[token]),
   verifyEvidence:async check=>['check-proof-1','check-proof-2','review-proof-1'].includes(check.evidence)});
 assert.equal((await led.recordCheck('other',{slot:a,state:'completed',evidence:'check-proof-1'})).state,'denied');
 assert.equal((await led.recordCheck('lead',{slot:a,state:'completed',evidence:'check-proof-1'})).state,'recorded');
 assert.equal((await led.recordCheck('lead',{slot:a,state:'completed',evidence:'check-proof-1'})).state,'already_recorded_or_conflicting');
 assert.equal((await led.recordCheck('lead',{slot:b,state:'failed',evidence:'check-proof-2',correction:{owner:'EMP-028',issue:'quality_failure',due:now+12000}})).state,'recorded');
 const id='V14-'+b+'-quality_failure';
 assert.equal((await led.acceptCorrection('qa',{id,evidence:'review-proof-1'})).state,'not_independently_reviewable');
 assert.equal((await led.acceptCorrection('audit',{id,evidence:'fake-proof-000'})).state,'evidence_required');
 assert.equal((await led.acceptCorrection('audit',{id,evidence:'review-proof-1'})).state,'independently_verified');
 assert.equal((await led.acceptCorrection('audit',{id,evidence:'review-proof-1'})).state,'not_independently_reviewable');
 now=Date.parse('2026-12-06T08:00:00Z');
 const r=await led.reportDay('lead','2026-12-05');
 assert.deepEqual([r.completed,r.failed,r.missed,r.pending,r.open_corrections.length,r.independent_closures],[1,1,22,0,0,1]);
});
