import { strict as a } from 'node:assert';
import { test } from 'node:test';
import { mkdtempSync,rmSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { onRequest } from '../functions/api/lead-intake.js';
const origin='https://p2tech.example';
const data={submission_id:'33cc1000-1431-4d13-8d27-1e9a3451a428',business_name:'مطعم تجربة',industry:'restaurants',plan_id:'pkg_power_start',contact_value:'example+qa@example.org',city:'القاهرة',consent:true};
const req=(b=data,headers={})=>new Request(origin+'/api/lead-intake',{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(b)
});
const handle=(r,DB)=>onRequest({request:r,env:{DB}});
const py=`
import sqlite3,sys,json
con=sqlite3.connect(sys.argv[1])
con.row_factory=sqlite3.Row
statements=json.load(sys.stdin)
out=[]
with con:
 for sql,args in statements:
  cur=con.execute(sql,args)
  out.append([dict(x) for x in cur.fetchall()])
print(json.dumps(out))
`;
function db(t){
  const dir=mkdtempSync(join(tmpdir(),'p2tech-intake-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const exec=(...s)=>JSON.parse(execFileSync('python3',['-c',py,join(dir,'db')],{input:JSON.stringify(s),encoding:'utf8'}));
  return {
    prepare(q){return {run(){return exec([q,[]]);},bind(...v){const st=[q,v];Object.defineProperty(st,'first',{value:()=>exec(st)[0][0]||null});return st;}};},
    batch(queries){return exec(...queries);},
    query(q){return exec([q,[]])[0];},
  };
}
test('Arabic intake persists one consent-scoped lead and two zero-token internal artifacts',async t=>{
  t.mock.method(globalThis,'fetch',()=>a.fail('No external communications or model calls'));
  const DB=db(t);
  const res=await handle(req(),DB);
  a.equal(res.status,200);
  const body=await res.json();
  a.deepEqual(body,{accepted:true,reference:'WEB-'+data.submission_id});
  const lead=JSON.parse(DB.query('SELECT data_json FROM leads_runtime')[0].data_json);
  a.equal(lead.consent_scope,'this_inquiry_only'); a.equal(lead.stage,'New');
  a.equal(lead.business_name,'مطعم تجربة'); a.equal(lead.contact_value,data.contact_value);
  const tasks=DB.query('SELECT * FROM tasks ORDER BY id');
  a.deepEqual(tasks.map(x=>x.assigned_employee_id),['EMP-007','EMP-015']);
  a.equal(JSON.parse(tasks[1].output_json).customer_reply_sent,false);
  a.deepEqual(JSON.parse(tasks[1].dependency_task_ids_json),[tasks[0].id]);
  a.deepEqual(tasks.map(x=>JSON.parse(x.output_json).tokens_used),[0,0]);
  a.doesNotMatch(JSON.stringify(tasks),/example\.org|مطعم تجربة/);
});
test('retrying the same submission preserves exactly three durable records',async t=>{
  const DB=db(t);
  const one=await (await handle(req(),DB)).json();
  const two=await (await handle(req(),DB)).json();
  a.deepEqual(two,one);
  a.equal(DB.query('SELECT COUNT(*) AS n FROM leads_runtime')[0].n,1);
  a.equal(DB.query('SELECT COUNT(*) AS n FROM tasks')[0].n,2);
});
test('no explicit consent, malformed fields, or other origins write anything',async()=>{
  const DB={prepare(){a.fail('must not touch database');}};
  a.equal((await handle(req({...data,consent:false}),DB)).status,400);
  a.equal((await handle(req({...data,business_name:'<x>'}),DB)).status,400);
  a.equal((await handle(req({...data,contact_value:'not contact'}),DB)).status,400);
  a.equal((await handle(req(data,{Origin:'https://elsewhere.example'}),DB)).status,403);
  a.equal((await handle(req(data,{'Content-Type':'text/plain'}),DB)).status,415);
  a.equal((await handle(req({...data,business_name:'a'.repeat(4500)}),DB)).status,400);
});
test('storage failures never return a success receipt',async t=>{
  a.equal((await handle(req())).status,503);
  const DB=db(t);
  DB.batch=()=>{throw Error('simulated failure');};
  a.equal((await handle(req(),DB)).status,503);
  a.equal(DB.query('SELECT COUNT(*) AS n FROM leads_runtime')[0].n,0);
});
test('public form sends only after explicit request and uses safe text rendering',()=>{
  const page=readFileSync(new URL('../public_site/contact/index.html',import.meta.url),'utf8');
  const js=readFileSync(new URL('../public_site/assets/ptt-contact-intake.js',import.meta.url),'utf8');
  a.match(page,/name="consent" required/);a.match(page,/ptt-contact-intake\.js/);a.doesNotMatch(page,/bindAnalyzerForm/);
  a.match(js,/fetch\('\/api\/lead-intake'/);a.doesNotMatch(js,/innerHTML/);
});

test('hard daily cap does not create tasks for rejected submissions',async t=>{
  const DB=db(t);
  await handle(req(),DB);
  DB.query("WITH RECURSIVE seq(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM seq WHERE x < 199) INSERT INTO leads_runtime SELECT 'WEB-QA-'||x, '{}', strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM seq");
  const capped=await handle(req({...data,submission_id:'33cc1000-1431-4d13-8d27-1e9a3451a429'}),DB);
  a.equal(capped.status,429);
  a.equal(DB.query('SELECT COUNT(*) AS n FROM tasks')[0].n,2);
});
