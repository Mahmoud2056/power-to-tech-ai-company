import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cairoDateTime, deliverFounderMeetReminder } from './standup-reminder.js';

const winter='2026-12-03T12:00:00Z', summer='2026-07-03T11:00:00Z';
const fakeLink='https://meet.google.com/abc-defg-hij', fakeId='999999999';
const noRequests=()=>assert.fail('no network expected');
function setup(controls={}, overrides={}) {
  const db={ rows: new Map(), writes: [] };
  db.prepare=(sql)=>{
    let a=[];
    return {
      bind(...values){a=values;return this;},
      async first(){
        if (controls.error) throw Error('mock D1 outage');
        return controls[a[0]] == null ? null : {value:controls[a[0]]};
      },
      async run(){
        db.writes.push(a);
        let changes=0;
        if (sql.startsWith('INSERT') && !db.rows.has(a[0])) {
          db.rows.set(a[0],{status:a[1],reason:a[2],time:a[3]}); changes=1;
        }
        if (sql.startsWith('UPDATE')) {
          const row=db.rows.get(a[3]);
          if (row?.status===a[4] && (a[5]==null || row.time<a[5])) {
            db.rows.set(a[3],{status:a[0],reason:a[1],time:a[2]}); changes=1;
          }
        }
        return {meta:{changes}};
      },
    };
  };
  return {DB:db,STANDUP_MEET_ENABLED:'true',STANDUP_TELEGRAM_RECIPIENT_VERIFIED:'true',
    STANDUP_MEET_URL:fakeLink,TELEGRAM_BOT_TOKEN:'synthetic-bot',TELEGRAM_FOUNDER_CHAT_ID:fakeId,...overrides};
}
function telegram(chat={type:'private',id:Number(fakeId)}, outcomes=[]) {
  const calls=[];
  return {calls,async request(url,opts){
    assert.match(url,/^https:\/\/api.telegram.org\/botsynthetic-bot\//);
    const method=url.split('/').at(-1);
    calls.push({method, body:JSON.parse(opts.body)});
    if(method==='getChat')return Response.json({ok:true,result:chat});
    assert.equal(method,'sendMessage');
    const next=outcomes.shift();
    if(next==='throw')throw Error('mock timeout');
    if(next==='limited')return Response.json({ok:false,parameters:{retry_after:2}},{status:429});
    return Response.json({ok:true,result:{message_id:1}});
  }};
}
const run=(env,request=noRequests,time=winter,sleep)=>deliverFounderMeetReminder(env,{now:()=>new Date(time),request,sleep});
test('14:00 Cairo maps to the right UTC time in winter and summer',()=>{
  assert.deepEqual(cairoDateTime(new Date(winter)),{date:'2026-12-03',hour:14,minute:0});
  assert.deepEqual(cairoDateTime(new Date(summer)),{date:'2026-07-03',hour:14,minute:0});
  assert.equal(cairoDateTime(new Date('2026-12-02T22:00:00Z')).hour,0);
});
test('disabled, early, unverified recipient, malformed link and group destinations are fail-closed',async()=>{
  for(const [overrides,status,time] of [
    [{STANDUP_MEET_ENABLED:'false'},'disabled',winter],
    [{},'outside_window','2026-12-03T11:59:59Z'],
    [{STANDUP_MEET_URL:fakeLink+'?extra=1'},'blocked_configuration',winter],
    [{STANDUP_TELEGRAM_RECIPIENT_VERIFIED:'false'},'blocked_configuration',winter],
    [{TELEGRAM_FOUNDER_CHAT_ID:'-1000000000'},'blocked_configuration',winter],
  ]) {
    const env=setup({},overrides);
    assert.equal((await run(env,noRequests,time)).status,status);
    assert.deepEqual(env.DB.writes,[]);
  }
});
test('danger and emergency controls prevent any receipt and network work',async()=>{
  for(const [controls,status] of [[{emergency_stop:'true'},'paused_emergency_stop'],[{control_external_communication:'false'},'paused_external_control'],[{error:true},'blocked_controls']]){
    const env=setup(controls);
    assert.equal((await run(env)).status,status);
    assert.deepEqual(env.DB.writes,[]);
  }
});
test('private ID verified; concurrent invocations send once and never persist link/identity',async()=>{
  const env=setup(), tg=telegram();
  const results=await Promise.all([run(env,tg.request,summer),run(env,tg.request,summer)]);
  assert.deepEqual(results.map(v=>v.status).sort(),['already_recorded','delivered']);
  assert.deepEqual(tg.calls.map(c=>c.method),['getChat','sendMessage']);
  assert.ok(tg.calls[1].body.text.includes(fakeLink));
  assert.equal(tg.calls[1].body.link_preview_options.is_disabled,true);
  assert.doesNotMatch(JSON.stringify(env.DB.writes),/meet\.google|999999999|synthetic-bot/);
});
test('non-private type or different identity never receives link',async()=>{
  for(const chat of [{type:'group',id:Number(fakeId)},{type:'private',id:12345}]){
    const tg=telegram(chat);
    assert.equal((await run(setup(),tg.request)).status,'blocked_recipient');
    assert.deepEqual(tg.calls.map(c=>c.method),['getChat']);
  }
});
test('retry only explicit bounded Telegram 429, not an uncertain attempt',async()=>{
  const env=setup(), tg=telegram(undefined,['throw']);
  assert.equal((await run(env,tg.request)).status,'delivery_unknown');
  assert.equal((await run(env,tg.request)).status,'already_recorded');
  assert.deepEqual(tg.calls.map(c=>c.method),['getChat','sendMessage']);
  const retry=telegram(undefined,['limited']), sleeps=[];
  assert.equal((await run(setup(),retry.request,winter,async ms=>sleeps.push(ms))).status,'delivered');
  assert.deepEqual(sleeps,[2000]);
  assert.deepEqual(retry.calls.map(c=>c.method),['getChat','sendMessage','sendMessage']);
});
test('record missed window / expired claim without sending',async()=>{
  const time='2026-12-03T12:15:30Z';
  assert.equal((await run(setup(),noRequests,time)).status,'missed');
  const env=setup();
  env.DB.rows.set('2026-12-03',{status:'claimed',time:winter});
  assert.equal((await run(env,noRequests,time)).status,'delivery_unknown');
  assert.equal(env.DB.rows.get('2026-12-03').reason,'claim_expired_do_not_retry');
});
test('verification finishing outside window does not dispatch',async()=>{
  const tg=telegram();let tm='2026-12-03T12:14:59Z';
  const res=await deliverFounderMeetReminder(setup(),{
    now:()=>new Date(tm),
    request:async(...args)=>{const x=await tg.request(...args);tm='2026-12-03T12:15:01Z';return x;},
  });
  assert.equal(res.status,'missed');
  assert.deepEqual(tg.calls.map(c=>c.method),['getChat']);
});
