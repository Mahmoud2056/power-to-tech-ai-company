import { webcrypto } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/[[path]].js';
globalThis.crypto ||= webcrypto;

const env = {
  GEMINI_API_KEY: 'mock-key',
  FOUNDER_AUTH_TOKEN: 'mock-founder',
  TELEGRAM_FOUNDER_CHAT_ID: '123456789',
  TELEGRAM_WEBHOOK_SECRET: 'mock-webhook',
  TELEGRAM_BOT_TOKEN: 'mock-bot-token',
};
function api(path, body, headers = {}) {
  return onRequest({
    env,
    request: new Request('https://fixture.invalid/api/' + path, {
      method: 'POST', headers: {'Content-Type':'application/json', ...headers}, body: JSON.stringify(body),
    }),
  });
}
function redirectNetwork(t, replies) {
  const prompts = [], outbound = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.startsWith('https://generativelanguage.googleapis.com/')) {
      prompts.push(JSON.parse(init.body));
      assert.ok(replies.length, 'unexpected model retry');
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:replies.shift()}]}}]});
    }
    assert.match(url, /^https:\/\/api\.telegram\.org\/botmock-bot-token\/sendMessage$/);
    outbound.push(JSON.parse(init.body));
    return Response.json({ok:true,result:{message_id:42}});
  });
  return {prompts,outbound};
}

test('protected founder command uses the role lens, preserves evidence and never sends it externally', async t => {
  const reply = 'من سجل D1 بس: راجع TSK-ABCD على https://example.test/a?ref=1,999، والنص «ما اتنشرش».';
  const {prompts,outbound} = redirectNetwork(t, [reply, 'الكاش المؤكد 0.00 ج.م، والباقي توقع.']);
  const command = {command_ar: 'يا زياد، ايه آخر وضع الربط؟'};
  assert.equal((await api('founder/command',command)).status,401);
  const auth = {'X-Founder-Token':env.FOUNDER_AUTH_TOKEN};
  const response = await api('founder/command',command,auth);
  assert.equal(response.status,200);
  const data = await response.json();
  assert.equal(data.assigned_employee_id,'EMP-002');
  assert.equal(data.output.summary_ar,reply);
  assert.equal(data.output.execution_scope,'analysis_only');
  assert.equal(data.output.published,false);
  assert.match(data.completion_evidence,/No external action verified/);
  assert.match(data.id,/^TSK-/);
  const tech = prompts[0].system_instruction.parts[0].text;
  assert.match(tech,/تعليق لطيف/);
  assert.match(tech,/افصل اختبار النظام/);
  await api('founder/command',{command_ar:'يا مصطفى، إيه حالة الأرقام؟'},auth);
  const finance = prompts[1].system_instruction.parts[0].text;
  assert.match(finance,/افصل التحصيل الفعلي/);
  assert.doesNotMatch(finance,/افصل اختبار النظام/);
  assert.equal(outbound.length,0);
});

test('invented biography and human impersonation cannot complete an internal task',async t=>{
  const {prompts,outbound} = redirectNetwork(t, ["I'm a real person and I grew up in Cairo.",'أنا اتولدت في القاهرة.']);
  const auth = {'X-Founder-Token':env.FOUNDER_AUTH_TOKEN};
  const data = await (await api('founder/command',{command_ar:'يا زياد، إيه رأيك؟'},auth)).json();
  assert.equal(prompts.length,2);
  assert.equal(data.status,'blocked');
  assert.equal(data.output.execution_scope,'attempt_only');
  assert.equal(data.output.qa_gate_passed,false);
  assert.ok(data.output.qa_violations.includes('unverified_human_identity_or_personal_history'));
  assert.match(data.output.summary_ar,/مساعد ذكي/);
  assert.doesNotMatch(data.output.summary_ar,/القاهرة|grew up/i);
  assert.equal(outbound.length,0);
});

test('unverified publish is still rejected by existing governance on the real route',async t=>{
  const {prompts,outbound} = redirectNetwork(t,['تم النشر بالفعل.','مسودة غير منشورة، في انتظار الموافقة.']);
  const data = await (await api('founder/command',{command_ar:'يا جنى، إيه حالة المسودة؟'},{'X-Founder-Token':env.FOUNDER_AUTH_TOKEN})).json();
  assert.equal(data.assigned_employee_id,'EMP-012');
  assert.equal(prompts.length,2);
  assert.match(prompts[1].contents.at(-1).parts[0].text,/unauthorized_approval_or_publish_claim/);
  assert.equal(data.output.published,false);
  assert.match(data.output.summary_ar,/مسودة غير منشورة/);
  assert.equal(outbound.length,0);
});

test('authorized Telegram reply keeps task receipt without internal model boilerplate; bad secret sends nothing',async t=>{
  const reply = 'لقيت سجل TSK-XYZ؛ مفيش دليل يؤكد التسليم.';
  const {prompts,outbound} = redirectNetwork(t,[reply]);
  const update = {message:{chat:{id:123456789,type:'private'},from:{id:123456789,is_bot:false,username:'fixture'},text:'يا زياد، إيه اللي متأكدين منه؟'}};
  assert.equal((await api('webhooks/telegram',update,{'X-Telegram-Bot-Api-Secret-Token':'wrong'})).status,403);
  const res = await api('webhooks/telegram',update,{'X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET});
  assert.equal(res.status,200);
  assert.equal(prompts.length,1);
  assert.equal(outbound.length,1);
  assert.match(outbound[0].text,/^زياد .*?\[TSK-[^\]]+\]/);
  assert.ok(outbound[0].text.endsWith(reply));
  assert.doesNotMatch(outbound[0].text,/gemini-|EMP-002|🧠/i);
});

test('legacy meeting uses same role-aware style but does not save an invented biography',async t=>{
  const {prompts,outbound} = redirectNetwork(t,['من سجل D1 بس؛ مفيش نتيجة خارجية مؤكدة.','أنا اتولدت في القاهرة.','نراجع آخر مرحلة بدليل.','أفصل الكاش المؤكد عن أي توقع.']);
  const res=await api('meetings/start',{}, {'X-Founder-Token':env.FOUNDER_AUTH_TOKEN});
  assert.equal(res.status,200);
  const body=await res.json();
  assert.equal(prompts.length,4);
  assert.match(prompts[0].system_instruction.parts[0].text,/ابدأ بالقرار/);
  assert.match(prompts[3].system_instruction.parts[0].text,/افصل التحصيل الفعلي/);
  assert.doesNotMatch(JSON.stringify(body),/اتولدت/);
  assert.match(JSON.stringify(body),/أنا مساعد ذكي/);
  assert.equal(outbound.length,0);
});

test('a publication timing question in founder chat or Telegram cannot launch publisher or model',async t=>{
  const {prompts,outbound} = redirectNetwork(t,[]);
  const question = 'هتتنشر امتى؟';
  const auth={'X-Founder-Token':env.FOUNDER_AUTH_TOKEN};
  const body=await (await api('founder/command',{command_ar:question},auth)).json();
  assert.equal(body.status,'read_only');
  assert.equal(body.output.mode,'publication_status');
  assert.match(body.output.summary_ar,/مفيش عندي ميعاد مؤكد/);
  assert.match(body.output.summary_ar,/مسار الريلز المجدولة منفصل/);
  assert.match(body.output.summary_ar,/الخطوة على جنى/);
  assert.doesNotMatch(body.output.summary_ar, /محتاج موافقتك|Approve|هننشره فورًا/);
  const update = {message:{chat:{id:123456789,type:'private'},from:{id:123456789,is_bot:false,username:'fixture'},text:question}};
  assert.equal((await api('webhooks/telegram',update,{'X-Telegram-Bot-Api-Secret-Token':env.TELEGRAM_WEBHOOK_SECRET})).status,200);
  assert.equal(prompts.length,0);
  assert.equal(outbound.length,1);
  assert.equal(outbound[0].text,body.output.summary_ar);
});

test('status separates scoped owned Page records even when they share the same topic',async()=>{
  const {isOwnPagePublicationQuestion, ownPagePublicationStatus} = await import('../functions/_internal-colleague-voice.js');
  assert.equal(isOwnPagePublicationQuestion('انشر البوست دلوقتي'),false);
  assert.equal(isOwnPagePublicationQuestion('امتى البوست هيتنشر؟'),true);
  const page='10000000';
  const draft={publish_status:'meta_draft_verified_unpublished',approval_status:'pending_founder_approval',meta_asset_id:page+'_42'};
  const live={publish_status:'published_live_verified',meta_asset_id:page+'_45',updated_at:'2026-12-04 07:00'};
  const queued={publish_status:'queued_in_d1',approval_status:'auto_approved_growth_schedule'};
  const map={'P2P-ABCDEFAA':draft,'P2P-ABCDEFAF':live,'P2P-ABCDEFA0':queued};
  const db={prepare(sql) {assert.match(sql,/^SELECT /); return {bind(...params) {return {first:async()=> {
    if (sql.includes('COUNT')) {assert.deepEqual(params,[page]); return {n:2};}
    assert.equal(params[1],page);
    return map[params[0]] || null;
  }};}};}};
  const ambiguous=await ownPagePublicationStatus(db,'هتتنشر امتى؟',page);
  assert.match(ambiguous,/2 سجل بوست/);
  assert.doesNotMatch(ambiguous,/P2P-|facebook\.com/);
  assert.match(await ownPagePublicationStatus(db,'هتتنشر امتى P2P-ABCDEFAA',page),/لسه ما اتنشرتش/);
  assert.match(await ownPagePublicationStatus(db,'هتتنشر امتى P2P-ABCDEFAF',page),/facebook\.com\/10000000_45/);
  assert.match(await ownPagePublicationStatus(db,'هتتنشر امتى P2P-ABCDEFA0',page),/من غير طلب موافقة جديدة/);
});
