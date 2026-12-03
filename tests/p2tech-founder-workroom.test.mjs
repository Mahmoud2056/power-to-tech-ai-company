import { webcrypto } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onRequest } from '../functions/api/webhooks/founder-workroom.js';
globalThis.crypto ||= webcrypto;
const secret='synthetic_webhook_secret_for_testing_001';
const founder=999999999;
const bot='syntheticworkroombot';
function fakeDB(options={}) {
  const rows=new Map(), seen=[];
  return { rows, seen, prepare(sql) {
    let args=[]; seen.push(sql);
    return {bind(...v){args=v;return this;},async first() {
      if (options.break) throw Error('synthetic no-database');
      if (sql.includes('system_controls')) return options.stop ? { value:'true' } : null;
      if (sql.includes('FROM tasks')) return {total:3,completed:1,blocked:2,last_update:'2026-12-03T21:45:06'};
      if (sql.includes('FROM cron_executions')) return {created_at:'2026-12-03T21:45:06',status:'completed'};
      if (sql.includes('p2tech_founder_workroom')) return rows.get(args[0]) || null;
      throw Error('unexpected query');
    }, async run() {
      if (options.break) throw Error('synthetic no-database');
      if (sql.startsWith('INSERT')) {
        const [id, employee_id, kind, state, objective, evidence_json, created_at] = args;
        if (rows.has(id)) return {meta:{changes:0}};
        rows.set(id,{employee_id,kind,state,objective,evidence_json,created_at});
      }
      return {meta:{changes:1}};
    }};
  }};
}
function configuration(db=fakeDB(), changes={}) {
  return { DB: db, PTT_WORKROOM_ENABLED:'true', PTT_WORKROOM_BOT_USERNAME:bot,
    PTT_WORKROOM_WEBHOOK_SECRET:secret, PTT_WORKROOM_FOUNDER_CHAT_ID:String(founder),
    PTT_WORKROOM_FOUNDER_USER_ID:String(founder), ...changes };
}
function run(text, env, options={}) {
  const body={update_id:options.id ?? 1,message:{
    chat:{type:options.type ?? 'private',id:options.chat ?? founder},
    from:{id:options.from ?? founder,is_bot: options.isBot ?? false},
    ...(options.forwarded ? {forward_origin:{type:'user'}} : {}),text,
  }};
  return onRequest({env,request:new Request('https://unit-testing.invalid/api/webhooks/founder-workroom',{
    method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':options.secret ?? secret},
    body:JSON.stringify(body),
  })});
}

test('disabled and incorrect webhook secret fail closed without DB work', async()=>{
  assert.equal((await run('/staff',{})).status,404);
  const env=configuration();
  assert.equal((await run('/staff',env,{secret:'wrong'})).status,403);
  assert.deepEqual(env.DB.seen,[]);
});

test('groups, wrong sender, bot or forwarded messages create no task and no reply', async()=>{
  const env=configuration();
  for(const options of [{type:'supergroup'},{from:12345},{chat:12345},{isBot:true},{forwarded:true}]){
    const result=await run('/assign EMP-015 جهز نموذج داخلي',env,options);
    assert.equal(await result.text(),'OK');
  }
  assert.equal(env.DB.rows.size,0);
  assert.deepEqual(env.DB.seen,[]);
});

test('staff and meeting are concise private info, without polling provider or revealing a Meet link', async(t)=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('network disabled'));
  const env=configuration();
  const roster=await (await run('/staff',env)).json();
  assert.equal(roster.chat_id,founder);
  assert.equal(roster.method,'sendMessage');
  assert.match(roster.text,/EMP-001.+عمر/);
  assert.match(roster.text,/EMP-033.+بسمة/);
  assert.equal((roster.text.match(/EMP-\d{3}/g)||[]).length,33);
  const meeting=await (await run('/meeting',env)).json();
  assert.match(meeting.text,/٢:٠٠ ظهرًا/);
  assert.doesNotMatch(meeting.text,/meet\.google|https:/);
  assert.deepEqual(env.DB.seen,[]);
});

test('a valid command stores one manual-review assignment; Telegram replay does not duplicate',async(t)=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('network disabled'));
  const env=configuration();
  const text='/assign@'+bot+' @سلمى جهزي نموذج داخلي';
  const replies=await Promise.all([run(text,env),run(text,env)]);
  const payload=await Promise.all(replies.map(r=>r.text()));
  const result=JSON.parse(payload.find(v=>v!=='OK'));
  const id=result.text.match(/WR-[A-F0-9]{24}/)[0];
  assert.equal(env.DB.rows.size,1);
  assert.equal(env.DB.rows.get(id).employee_id,'EMP-015');
  assert.equal(env.DB.rows.get(id).state,'pending_review');
  assert.match(result.text,/مفيش تنفيذ أو إرسال/);
  const status=await (await run('/status '+id,env,{id:20})).json();
  assert.match(status.text,/مستنّي المراجعة/);
  assert.doesNotMatch(JSON.stringify([...env.DB.rows.entries()]),new RegExp(secret+'|'+founder));
});

test('operations report reads aggregate D1 and persists an evidence-based receipt',async(t)=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('network disabled'));
  const env=configuration();
  const body=await (await run('/run EMP-026 summary',env)).json();
  assert.match(body.text,/D1: 3 سجل، 1 بعلامة مكتمل، 2 متعطّل/);
  assert.match(body.text,/آخر سجل للـCron: completed/);
  assert.match(body.text,/مش إثبات لتسليم/);
  const [stored]=env.DB.rows.values();
  assert.equal(stored.state,'report_recorded');
  assert.equal(JSON.parse(stored.evidence_json).source,'d1.tasks aggregate');
  const id=body.text.match(/WR-[A-F0-9]{24}/)[0];
  const actual=await (await run('/status '+id,env,{id:35})).json();
  assert.match(actual.text,/D1: 3 سجل/);
});

test('arbitrary side effects, suspicious objectives, emergency stop and DB failure are safe',async(t)=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('network disabled'));
  const env=configuration();
  for(const text of [
    '/publish صفحتنا', '/run EMP-012 publish', '/assign EMP-015 https://private.invalid',
    '/assign EMP-015 api_key سري', '/assign EMP-015 كلم رقم 999999999',
    '/assign@differentbot EMP-015 جهز نموذج', '/resume',
  ]) await run(text,env);
  assert.deepEqual(env.DB.seen,[]);
  assert.equal(env.DB.rows.size,0);
  const paused=await (await run('/assign EMP-015 جهزي نموذج داخلي',configuration(fakeDB({stop:true})))).json();
  assert.match(paused.text,/إيقاف الطوارئ/);
  const dbUnavailable=await (await run('/run EMP-026 summary',configuration(fakeDB({break:true})))).json();
  assert.match(dbUnavailable.text,/ما أقدرش أؤكد/);
});

test('video specialist produces a stored original brief, not an assignment or video claim',async(t)=>{
  t.mock.method(globalThis,'fetch',()=>assert.fail('network disabled'));
  const env=configuration();
  await run('/run EMP-012 brief',env,{id:50});
  assert.equal(env.DB.rows.size,0);
  const raw=await run('/run EMP-011 brief',env,{id:51});
  const result=await raw.json();
  const id=result.text.match(/WR-[A-F0-9]{24}/)[0];
  const receipt=env.DB.rows.get(id), artifact=JSON.parse(receipt.evidence_json);
  assert.equal(receipt.employee_id,'EMP-011');
  assert.equal(receipt.state,'artifact_recorded');
  assert.equal(artifact.beats.length,3);
  assert.equal(artifact.media_rendered,false);
  assert.equal(artifact.published,false);
  assert.match(result.text,/بريف مكتوب، مش فيديو مرندر أو منشور/);
  const replay=await run('/run EMP-011 brief',env,{id:51});
  assert.equal(await replay.text(),'OK');
  const readback=await (await run('/status '+id,env,{id:52})).json();
  assert.equal(readback.text,result.text);
});
