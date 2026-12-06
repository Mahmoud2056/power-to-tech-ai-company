const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { webcrypto } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { Miniflare } = require(process.env.P2TECH_MINIFLARE_DIR || 'miniflare');
globalThis.crypto = webcrypto;

(async () => {
  const { onRequest } = await import(pathToFileURL(process.cwd() + '/functions/api/[[path]].js'));
  const { telegramTransportStatus } = await import(pathToFileURL(process.cwd() + '/functions/_telegram-transport-check.js'));
  const worker = new Miniflare({ modules:true, script:'export default {fetch:()=>new Response()}', d1Databases:['DB'] });
  const originalFetch = globalThis.fetch;
  try {
    const DB = await worker.getD1Database('DB');
    const chat = '123456789';
    const env = {
      DB, TELEGRAM_BOT_TOKEN:'99999999:fixture-not-real', TELEGRAM_WEBHOOK_SECRET:'fixture-webhook-secret',
      TELEGRAM_FOUNDER_CHAT_ID:chat, GEMINI_API_KEY:'must-never-be-used',
      ASSETS:{fetch:async request=>{
        assert.equal(new URL(request.url).pathname,'/assets/p2tech-telegram-voice-check.mp3');
        return new Response(readFileSync('cloudflare_edge/assets/p2tech-telegram-voice-check.mp3'),{headers:{'content-type':'audio/mpeg'}});
      }},
    };
    function call(update, bindings=env, key=env.TELEGRAM_WEBHOOK_SECRET) {
      return onRequest({env:bindings,request:new Request('https://p2tech-preview.fixture.test/api/webhooks/telegram',{
        method:'POST',headers:{'x-telegram-bot-api-secret-token':key},body:JSON.stringify(update),
      })});
    }
    const fixture = id => ({ update_id:id, message:{ text:'/v14check',date:Math.floor(Date.now()/1000),
      chat:{id:Number(chat),type:'private'},from:{id:Number(chat),is_bot:false} } });
    await DB.prepare('CREATE TABLE IF NOT EXISTS system_controls (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)').run();
    await DB.prepare("INSERT INTO system_controls (key,value) VALUES ('emergency_stop','false'),('control_external_communication','true')").run();
    const calls = [];
    let wrongVoiceChat = false;
    let textTimeout = false;
    globalThis.fetch = async (url,init) => {
      assert.equal(new URL(url).hostname,'api.telegram.org');
      const method = new URL(url).pathname.split('/').pop();
      calls.push(method);
      if (method === 'sendMessage') {
        assert.equal(JSON.parse(init.body).chat_id,chat);
        if (textTimeout) throw new DOMException('fixture timed out','TimeoutError');
        return Response.json({ok:true,result:{chat:{id:Number(chat)},message_id:500+calls.length,text:'test confirmation'}});
      }
      assert.equal(method,'sendVoice');
      assert.equal(init.body.get('chat_id'),chat);
      assert.equal(init.body.get('voice').type,'audio/mpeg');
      assert.ok(init.body.get('voice').size > 1000);
      return Response.json({ok:true,result:{chat:{id:wrongVoiceChat?99:Number(chat)},message_id:500+calls.length,voice:{file_id:'fixture'}}});
    };
    assert.equal((await call(fixture(1),env,'incorrect')).status,403);
    assert.equal((await call(fixture(1),{...env,TELEGRAM_WEBHOOK_SECRET:undefined})).status,403);
    const foreign = fixture(2);
    foreign.message.from.id=123;
    assert.equal((await (await call(foreign)).json()).status,'blocked');
    const edited = fixture(3);
    assert.equal((await (await call({update_id:3,edited_message:edited.message})).json()).status,'blocked');
    const stale = fixture(4);
    stale.message.date -= 700;
    assert.equal((await (await call(stale)).json()).status,'blocked');
    assert.deepEqual(calls,[]);
    const duplicate = await Promise.all([call(fixture(5)),call(fixture(5))]);
    assert.deepEqual((await Promise.all(duplicate.map(res=>res.json()))).map(res=>res.status).sort(),['blocked_or_already_recorded','recorded']);
    assert.deepEqual(calls,['sendMessage','sendVoice']);
    assert.deepEqual(await telegramTransportStatus(DB),{text:'accepted_by_telegram',voice:'accepted_by_telegram'});
    wrongVoiceChat=true;
    const split=await (await call(fixture(6))).json();
    assert.equal(split.text,'accepted_by_telegram');
    assert.equal(split.voice,'telegram_receipt_chat_mismatch');
    await DB.prepare("UPDATE system_controls SET value='true' WHERE key='emergency_stop'").run();
    assert.equal((await (await call(fixture(7))).json()).status,'blocked_or_already_recorded');
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='control_external_communication'").run();
    assert.equal((await (await call(fixture(7))).json()).status,'blocked_or_already_recorded');
    await DB.prepare("UPDATE system_controls SET value='true' WHERE key='control_external_communication'").run();
    textTimeout=true;
    wrongVoiceChat=false;
    const timeout=await (await call(fixture(7))).json();
    assert.equal(timeout.text,'telegram_request_timed_out');
    assert.equal(timeout.voice,'accepted_by_telegram');
    assert.equal((await (await call(fixture(8))).json()).status,'blocked_or_already_recorded');
    assert.equal(calls.length,6);
    console.log('Telegram D1 fixture passed: private founder, signed webhook, no model, separate receipts, duplicate prevention, emergency stop, and daily cap.');
  } finally {
    globalThis.fetch=originalFetch;
    await worker.dispose();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
