import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
const sourceName='V14_SYNTHETIC_SOURCE';
const targetName='V14_SYNTHETIC_RESTORE';
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const schema=[
 'CREATE TABLE IF NOT EXISTS fixture_tenants(id TEXT PRIMARY KEY CHECK(id IN ("SYNTHETIC_A","SYNTHETIC_B")))',
 'CREATE TABLE IF NOT EXISTS fixture_intake(id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES fixture_tenants(id) ON DELETE CASCADE, classification TEXT NOT NULL)',
];
const checks=[
 {table:'fixture_tenants',cols:['id'],sort:'id'},
 {table:'fixture_intake',cols:['id','tenant_id','classification'],sort:'id'},
 {table:'v14_supervision_checks',cols:['slot_ms','state','supervisor','evidence_id','recorded_ms'],sort:'slot_ms'},
 {table:'v14_supervision_corrections',cols:['id','slot_ms','opened_by','accountable_owner','issue_code','opened_ms','due_ms','verified_by','proof_id','verified_ms'],sort:'id'},
];
const declaration=new Map(checks.map(x=>[x.table,x]));
async function snapshot(db){
 const items=[];
 for(const {table,cols,sort} of checks){
  const {results}=await db.prepare('SELECT '+cols.join(',')+' FROM '+table+' ORDER BY '+sort).all();
  items.push([table,results.map(r=>cols.map(key=>r[key]))]);
 }
 return items;
}
function fixtureOnly(payload){
 if(!Array.isArray(payload)||payload.length!==checks.length||payload.some((entry,i)=>!Array.isArray(entry)||entry.length!==2||entry[0]!==checks[i].table||
  !Array.isArray(entry[1])||entry[1].length>10||entry[1].some(row=>!Array.isArray(row)||row.length!==checks[i].cols.length)))return false;
 return payload[0][1].every(([id])=>/^SYNTHETIC_[AB]$/.test(id))&&
  payload[1][1].every(([id,tenant,kind])=>/^SYNTHETIC_[AB]_REQ$/.test(id)&&/^SYNTHETIC_[AB]$/.test(tenant)&&kind==='test_data')&&
  payload[2][1].every(([,s,e,ref])=>['completed','failed'].includes(s)&&e==='EMP-001'&&/^SYNTHETIC_CHECK_\d+$/.test(ref))&&
  payload[3][1].every(([id,,, ,issue])=>/^SYNTHETIC_CORRECTION_\d+$/.test(id)&&issue==='synthetic_fixture');
}
async function restore({target,payload,expectedHash}){
 if(!fixtureOnly(payload)||digest(payload)!==expectedHash)throw new Error('Fixture-only restore rejected');
 const batch=[];
 for(const [table,rows] of payload){
  const {cols}=declaration.get(table);
  const current=await target.prepare('SELECT count(*) AS n FROM '+table).first();
  if(current?.n!==0)throw new Error('Fixture destination already populated');
  for(const row of rows)
    batch.push(target.prepare('INSERT INTO '+table+' ('+cols.join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')').bind(...row));
 }
 if(batch.length)await target.batch(batch);
 return digest(await snapshot(target));
}
test('T18 local subset: export and restore separate synthetic D1 stores, compare checksum and isolate a tenant delete',async t=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture");}};',d1Databases:[sourceName,targetName],compatibilityDate:'2025-03-01'});
 t.after(()=>mf.dispose());
 const source=await mf.getD1Database(sourceName),target=await mf.getD1Database(targetName);
 assert.notEqual(source,target);
 const payroll=await readFile(new URL('../migrations/0005_v14_supervision.sql',import.meta.url),'utf8');
 for(const db of [source,target]){
  const lines=[...schema,...payroll.split(';').map(x=>x.trim()).filter(Boolean)];
  await db.batch(lines.map(x=>db.prepare(x)));
 }
 await source.batch([
  source.prepare("INSERT INTO fixture_tenants VALUES ('SYNTHETIC_A'),('SYNTHETIC_B')"),
  source.prepare("INSERT INTO fixture_intake VALUES ('SYNTHETIC_A_REQ','SYNTHETIC_A','test_data'),('SYNTHETIC_B_REQ','SYNTHETIC_B','test_data')"),
  source.prepare("INSERT INTO v14_supervision_checks VALUES (3600000,'failed','EMP-001','SYNTHETIC_CHECK_1',3600100)"),
  source.prepare("INSERT INTO v14_supervision_corrections(id,slot_ms,opened_by,accountable_owner,issue_code,opened_ms,due_ms) VALUES ('SYNTHETIC_CORRECTION_1',3600000,'EMP-001','EMP-026','synthetic_fixture',3600100,3600200)"),
 ]);
 const data=await snapshot(source),hash=digest(data),forged=structuredClone(data);
 forged[1][1][0][2]='changed';
 await assert.rejects(restore({target,payload:forged,expectedHash:hash}),/rejected/);
 await assert.rejects(restore({target,payload:forged,expectedHash:digest(forged)}),/rejected/);
 const start=performance.now();
 assert.equal(await restore({target,payload:data,expectedHash:hash}),hash);
 t.diagnostic('Synthetic local restore time: '+Math.round(performance.now()-start)+' ms; rows verified: '+data.reduce((n,[,r])=>n+r.length,0));
 await assert.rejects(restore({target,payload:data,expectedHash:hash}),/already populated/);
 await target.prepare("DELETE FROM fixture_tenants WHERE id='SYNTHETIC_A'").run();
 const a=await target.prepare("SELECT COUNT(*) AS n FROM fixture_intake WHERE tenant_id='SYNTHETIC_A'").first();
 const b=await target.prepare("SELECT COUNT(*) AS n FROM fixture_intake WHERE tenant_id='SYNTHETIC_B'").first();
 assert.equal(a.n,0);assert.equal(b.n,1);assert.equal(digest(await snapshot(source)),hash);
});
