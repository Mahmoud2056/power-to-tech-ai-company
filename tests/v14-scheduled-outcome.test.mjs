import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {webcrypto} from 'node:crypto';
import {test} from 'node:test';
import worker from '../cloudflare_cron_worker/worker.js';

const {Miniflare}=createRequire(import.meta.url)(process.env.MINIFLARE_PACKAGE||'miniflare');
globalThis.crypto ||= webcrypto;

test('scheduled entry point commits linked internal evidence and rolls it all back on D1 failure', async t=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture");}};',d1Databases:['DB'],compatibilityDate:'2025-03-01'});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 // This is outside every provider/notification slot; no live credentials or actions.
 const RealDate=Date;
 t.mock.method(globalThis,'Date',class extends RealDate {
  constructor(...args){super(...(args.length?args:['2026-12-03T01:17:00Z']));}
  static now(){return new RealDate('2026-12-03T01:17:00Z').valueOf();}
 });
 const nativeFetch=globalThis.fetch;
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  const endpoint=new URL(url);
  if(['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname))return nativeFetch(url,opts);
  assert.equal(endpoint.hostname,'generativelanguage.googleapis.com');
  assert.equal(opts.headers['x-goog-api-key'],'synthetic-fixture');
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'تحليل داخلي تجريبي'}]}}],usageMetadata:{totalTokenCount:12}});
 });
 const tick=async()=>{
  let run;
  await worker.scheduled({cron:'*/15 * * * *'}, {DB:db,GEMINI_API_KEY:'synthetic-fixture'}, {waitUntil(p){run=p;}});
  return run;
 };
 const first=await tick();
 assert.equal(first.status,'analysis_ready');
 assert.equal(first.externally_verified,false);
 const actual=await db.prepare('SELECT status,tasks_executed FROM cron_executions WHERE id=?').bind(first.id).first();
 assert.deepEqual(actual,{status:'analysis_ready',tasks_executed:0});
 const task=await db.prepare('SELECT status FROM tasks WHERE id=?').bind(first.task_id).first();
 assert.equal(task.status,'analysis_ready');
 const outcome=JSON.parse((await db.prepare("SELECT payload_json FROM events WHERE event_type='cron.independent_execution'").first()).payload_json);
 assert.deepEqual([outcome.cron_id,outcome.task_id,outcome.provider_receipt_id,outcome.analysis_generated],[first.id,first.task_id,null,true]);
 await db.prepare("CREATE TRIGGER reject_test_outcome BEFORE INSERT ON events WHEN NEW.event_type='cron.independent_execution' BEGIN SELECT RAISE(ABORT,'synthetic fault'); END;").run();
 const failed=await tick();
 assert.equal(failed.status,'outcome_not_committed');
 assert.equal(failed.task_id,undefined);
 for(const table of ['tasks','events','cron_executions','employee_runtime']){
  assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first()).n,1,table);
 }
 const runtime=await db.prepare('SELECT tasks_completed,tokens_used FROM employee_runtime').first();
 assert.deepEqual(runtime,{tasks_completed:0,tokens_used:12});
});

test('staging Worker denies nonfixture DB and confirms a persisted blocked model without network',async t=>{
 const {runSyntheticAcceptance,default: acceptance}=await import('../cloudflare_cron_worker/acceptance/worker.js');
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("fixture");}};',d1Databases:['DB'],compatibilityDate:'2025-03-01'});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 const nativeFetch=globalThis.fetch;
 t.mock.method(globalThis,'fetch',(url,opts)=>{
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname),'no provider request permitted');
  return nativeFetch(url,opts);
 });
 assert.match((await runSyntheticAcceptance({SYNTHETIC_D1:db})).state,/synthetic_database_required/);
 assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM sqlite_schema WHERE type='table' AND name='tasks'").first()).n,0);
 await db.prepare("CREATE TABLE restore_probe (tenant TEXT NOT NULL, marker TEXT NOT NULL)").run();
 await db.prepare("INSERT INTO restore_probe VALUES ('synthetic-a','seed_ok'),('synthetic-b','untouched')").run();
 assert.equal((await acceptance.fetch()).status,404);
 let settle;
 await acceptance.scheduled({}, {SYNTHETIC_D1:db,GEMINI_API_KEY:'must-not-propagate'}, {waitUntil(p){settle=p;}});
 await settle;
 const row=await db.prepare('SELECT COUNT(*) AS n FROM cron_executions WHERE status=? AND tasks_executed=0').bind('blocked_model').first();
 assert.equal(row.n,1);
});
