import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createEmployeeCapabilityGateway} from '../functions/_employee-capability-v14.js';
import {createEmployeeCapabilityHandler} from '../functions/api/ops/employee-capability-v14.js';

const origin = 'https://9ac0db12.power-to-tech-ai-company.pages.dev';
const clock=()=>Date.parse('2026-12-05T04:25:00Z');
const key = n => createHash('sha256').update('synthetic only ' + n).digest('base64url');
const hash = s => createHash('sha256').update(s).digest('hex');
const hashes=Object.fromEntries([1,3,9].map(n=>['EMP-'+String(n).padStart(3,'0'),hash(key(n))]));
const handler=createEmployeeCapabilityHandler({clock});
function go(env, path='', bearer=key(1), requestInit={}){
 return handler({env, request:new Request(origin+'/api/ops/employee-capability-v14'+path,{
   headers:bearer===null?{}:{authorization:'Bearer '+bearer},...requestInit,
 })});
}
function config(DB){
 return {DB,CF_PAGES_BRANCH:'p2tech-v14-sandbox', CF_PAGES_URL:origin,
   P2TECH_EMPLOYEE_CAPABILITY_V14_MODE:'preview_readonly',
   P2TECH_EMPLOYEE_V14_PREVIEW_KEY_HASHES:JSON.stringify(hashes)};
}
test('registry retains exact roster with no unproven readiness',async ()=>{
 const fakeDB={prepare(){throw Error('description should not access DB');}};
 const gw=createEmployeeCapabilityGateway({db:fakeDB,authenticate:s=>s});
 for(let i=1;i<=33;i++){
  const id='EMP-'+String(i).padStart(3,'0');
  const x=await gw.describe(id);
  assert.equal(x.employee,id);assert.equal(x.lifecycle_ready,undefined);
  assert.equal(x.autonomous_role_ready,false);
  assert.ok(x.role && x.responsibility);
  assert.equal(x.tools.every(t=>t.state==='adapter_bound' && t.test_state==='no_live_role_verification'),true);
  assert.ok(['blocked','not_implemented'].includes(x.professional_workflow.state));
 }
 for(const unknown of ['EMP-000','EMP-034','emp-001','FOUNDER',null]) assert.equal((await gw.describe(unknown)).state,'unauthorized');
 assert.equal((await createEmployeeCapabilityGateway({authenticate:s=>s}).describe('EMP-001')).tools[0].state,'blocked');
});
test('immutable preview, method, distinct bearer, scope and narrow input fail closed before database access',async ()=>{
 const DB={prepare(){assert.fail('read called before authorization');}};
 const e=config(DB);
 assert.equal((await go({...e,P2TECH_EMPLOYEE_CAPABILITY_V14_MODE:undefined})).status,404);
 assert.equal((await go({...e,CF_PAGES_BRANCH:'main'})).status,404);
 assert.equal((await go({...e,CF_PAGES_URL:'https://wrong.example'})).status,404);
 const p=await handler({env:{...e,CF_PAGES_URL:'https://power-to-tech-ai-company.pages.dev'},request:new Request('https://power-to-tech-ai-company.pages.dev/api/ops/employee-capability-v14')});
 assert.equal(p.status,404);
 assert.equal((await go(e,'',key(1),{method:'POST'})).status,405);
 assert.equal((await go(e,'',null)).status,401);
 assert.equal((await go(e,'',key(2))).status,401);
 const malformed={...e,P2TECH_EMPLOYEE_V14_PREVIEW_KEY_HASHES:'not-json'};
 assert.equal((await go(malformed)).status,401);
 const reused={...e,P2TECH_EMPLOYEE_V14_PREVIEW_KEY_HASHES:JSON.stringify({...hashes,'EMP-020':hash(key(1))})};
 assert.equal((await go(reused)).status,401);
 assert.equal((await go({...e,FOUNDER_AUTH_TOKEN:key(1)})).status,401);
 assert.equal((await go(e,'?tool=company_workload&days=1',key(9))).status,403);
 assert.equal((await go(e,'?tool=website_inquiry_intake',key(9))).status,403);
 assert.equal((await go(e,'?tool=own_workload&days=1&employee=EMP-009')).status,400);
 assert.equal((await go(e,'?tool=own_workload&days=1&days=1')).status,400);
 assert.equal((await go(e,'?tool=own_workload&days=31')).status,400);
 assert.equal((await go(e,'?tool=constructor')).status,403);
 const roster=await go(e,'',key(9));
 assert.equal(roster.status,200);
 assert.deepEqual((await roster.json()).tools.map(t=>t.name),['own_workload']);
 assert.equal(roster.headers.get('cache-control'),'private, no-store');
});
test('through real Miniflare D1: aggregate reliable labels, employee scope, and no raw leads or false qualification',async t=>{
 const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response()}}',d1Databases:['DB']});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 await db.batch([
   db.prepare('CREATE TABLE tasks(id TEXT, assigned_employee_id TEXT, status TEXT, updated_at TEXT, objective TEXT)'),
   db.prepare('CREATE TABLE leads_runtime(id TEXT, data_json TEXT, created_at TEXT)'),
 ]);
 const task=(id,owner,status,time='2026-12-05T01:00:00Z')=>db.prepare('INSERT INTO tasks VALUES(?,?,?,?,?)').bind(id,owner,status,time,'private narrative never returned');
 const entry=(id,extra={},at='2026-12-05T01:00:00Z')=>db.prepare('INSERT INTO leads_runtime VALUES(?,?,?)').bind(id,JSON.stringify({
   source_engine:'Website Contact',consent_scope:'this_inquiry_only',consent_status:'opted_in',consent_recorded_at:'2026-12-05T01:00:00Z',
   contact_value:'synthetic-sensitive@example.invalid', ...extra}),at);
 await db.batch([
  task('t1','EMP-001','completed'),task('t2','EMP-009','QUEUED'),task('t3','EMP-003','blocked_by_policy'),
  task('t4','EMP-001','running','2026-12-05T01:02:00+02:00'),task('t5','EMP-001','running','2026-12-05T18:02:00Z'),
  task('t6','EMP-001','something_private'),entry('WEB-1'),entry('WEB-2',{is_test:1}),
  entry('OTHER-3'),entry('WEB-4',{consent_status:'withdrawn'}),entry('WEB-5',{consent_scope:'marketing'}),
  entry('WEB-6',{consent_recorded_at:''}),entry('WEB-7',{},'2026-12-04T23:01:00+02:00'),
  entry('WEB-8',{consent_recorded_at:'2026-12-05T12:00:00Z'}),entry('WEB-9',{consent_recorded_at:'not-a-date'}),
  db.prepare('INSERT INTO leads_runtime VALUES(?,?,?)').bind('WEB-10','invalid JSON','2026-12-05T01:00:00Z'),
 ]);
 const e=config(db);
 const own=await (await go(e,'?tool=own_workload&days=1')).json();
 assert.deepEqual(own.result,{queued:0,active:1,labeled_completed:1,blocked:0,other:1});
 assert.match(own.evidence.digest,/^[a-f0-9]{64}$/);
 assert.equal(own.evidence.proves_completed_work,false);
 const global=await (await go(e,'?tool=company_workload&days=1')).json();
 assert.deepEqual(global.result,{queued:1,active:1,labeled_completed:1,blocked:1,other:1});
 const inquiry=await (await go(e,'?tool=website_inquiry_intake',key(3))).json();
 assert.deepEqual(inquiry.result,{inquiry_submissions:1});
 assert.doesNotMatch(JSON.stringify([own,global,inquiry]),/synthetic-sensitive|private narrative|qualified|payment/);
 assert.equal((await go(config(null),'?tool=own_workload&days=1')).status,503);
 const cols=await db.prepare('SELECT COUNT(*) AS n FROM tasks').first();
 assert.equal(cols.n,6);
});
