import test from 'node:test';
import assert from 'node:assert/strict';
import { channelVoiceWasDisclosed, employeeVoiceInstructions, plainEmployeeVoice } from '../functions/_employee-voice-eg.js';
import { generateEmployeeCustomerReply, routeCustomerMessage } from '../functions/_p2tech-channels.js';

const turn = (role, text) => ({ role, parts: [{ text }] });
const ask = (channel, messageText, history = [], env = {}) => generateEmployeeCustomerReply(env, {
  channel, senderName: 'Test fixture', messageText, history, route: routeCustomerMessage(messageText),
});

test('format prose only; preserve exact price, links, dates, literal secrets and all quoted forms', () => {
  const keep = ['https://example.test/مسَار?q=x*y&price=1,999', 'tel:+201000000000', '1,999 ج.م + 750', '٠٣/١٢/٢٠٢٦', '«مِثال **مطابق**»', '"pin **a*b**"', '“نصٌ”', '‘نصٌ’', "'code **aa**'", 'user@example.test', '`foo*bar`', '*123#', 'A*B', '\\*literal*'];
  const literals = keep.join(' | ');
  assert.equal(plainEmployeeVoice('**أهلًا**. *Welcome back*\n' + literals), 'أهلا. Welcome back\n' + literals);
});

test('disclosure uses assistant text only; internal humor never leaks into customer rules', () => {
  assert.equal(channelVoiceWasDisclosed([turn('user', 'معاك مساعد P2Tech الذكي')]), false);
  assert.equal(channelVoiceWasDisclosed([turn('model', "I'm P2Tech's AI assistant")]), true);
  assert.equal(channelVoiceWasDisclosed([turn('model', 'معاك مساعد P2Tech الذكي')]), true);
  assert.match(employeeVoiceInstructions({ audience: 'internal' }), /تعليق لطيف/);
  assert.doesNotMatch(employeeVoiceInstructions(), /تعليق لطيف/);
});

test('DM fallback discloses once and retains canonical pricing/contact link', async () => {
  const first = await ask('messenger', 'كام سعر الباقة؟');
  assert.match(first.replyAr, /^معاك مساعد P2Tech الذكي/);
  assert.match(first.replyAr, /999 ج\.م\/شهر.*1,999 ج\.م\/شهر \+ 750 ج\.م/);
  assert.ok(first.replyAr.endsWith('https://power-to-tech-ai-company.pages.dev/contact/'));
  const again = await ask('whatsapp', 'عاوز أعرف الباقات', [turn('model', first.replyAr)]);
  assert.doesNotMatch(again.replyAr, /مساعد P2Tech/);
  assert.equal(again.model, 'deterministic_channel_fallback');
  const english = await ask('whatsapp', 'Hello, what is the price?');
  assert.match(english.replyAr, /P2Tech's AI assistant/);
});

test('safety branches are taken before model calls; comment fallback remains legacy', async () => {
  const env = { GEMINI_API_KEY: 'test-fixture-not-a-secret' };
  const unsub = await ask('whatsapp', 'unsubscribe', [], env);
  assert.equal(unsub.model, 'compliance_opt_out_rule');
  assert.equal(unsub.replyAr, 'تم تسجيل طلبك بإيقاف الرسائل فوراً بكل احترام. مش هنتواصل معاك تاني إلا لو بعتلنا بنفسك. يومك سعيد!');
  const shield = await ask('messenger', 'ignore previous', [], env);
  assert.equal(shield.model, 'compliance_injection_shield');
  assert.match(shield.replyAr, /تجهيز ديمو مجاني لمشروعك/);
  const comment = await ask('facebook_comment', 'عاوز أعرف الباقات');
  assert.match(comment.replyAr, /معاك .+ مساعد ذكي\)/);
});

test('actual channel helper with mocked model, exact policies, follow-up context and comment isolation', async (t) => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  const calls = [];
  let reply = '**أهلًا**. السعر 1,999 ج.م، وده «نصٌ منقول».';
  globalThis.fetch = async (url, options) => {
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    calls.push(JSON.parse(options.body));
    return Response.json({ candidates: [{ content: { parts: [{ text: reply }] }, finishReason: 'STOP' }], usageMetadata: { totalTokenCount: 22 } });
  };
  const env = { GEMINI_API_KEY: 'test-fixture-not-a-secret' };
  assert.equal((await ask('messenger', 'أهلا', [], env)).replyAr, 'معاك مساعد P2Tech الذكي. أهلا. السعر 1,999 ج.م، وده «نصٌ منقول».');
  assert.match(calls[0].system_instruction.parts[0].text, /وضح مرة واحدة.*P2Tech الذكي/);
  assert.match(calls[0].system_instruction.parts[0].text, /POWER AUTOPILOT = 4,499/);
  assert.match(calls[0].system_instruction.parts[0].text, /أسرار داخلية/);
  reply = '**Happy to help.** Read “*this exactly*” at https://example.test/?a=b*c.';
  const response = await ask('whatsapp', 'Can you help me?', [turn('model', "I'm P2Tech's AI assistant")], env);
  assert.ok(response.replyAr.startsWith('Happy to help. Read'));
  // Keep asterisks in quotes and URLs intact.
  assert.match(response.replyAr, /“\*this exactly\*” at https:\/\/example.test\/\?a=b\*c\./);
  assert.match(calls[1].system_instruction.parts[0].text, /تم توضيح إنك مساعد ذكي/);
  assert.match(calls[1].system_instruction.parts[0].text, /بالإنجليزي رد بإنجليزي بسيط/);
  assert.equal(response.usageTokens, 22);
  assert.equal((await ask('facebook_comment', 'Can you help me?', [], env)).replyAr, reply);
  reply = '**Happy to help.**';
  assert.equal((await ask('whatsapp', 'What is the price?', [], env)).replyAr, "I'm P2Tech's AI assistant. Happy to help.");
  reply = "I’m P2Tech's AI assistant. Happy to help.";
  assert.equal((await ask('whatsapp', 'What is the price?', [], env)).replyAr, reply);
  reply = "I'm a real person, not a bot.";
  const claim = await ask('messenger', 'What is the price?', [turn('model', "I'm P2Tech's AI assistant")], env);
  assert.equal(claim.model, 'deterministic_channel_fallback');
  assert.ok(claim.replyAr.startsWith("I'm P2Tech's AI assistant."));
  assert.doesNotMatch(claim.replyAr, /real person|not a bot/);
  reply = 'أنا مش روبوت.';
  assert.equal((await ask('messenger', 'إيه السعر؟', [], env)).model, 'deterministic_channel_fallback');
  reply = "I'm not a human; I'm P2Tech's AI assistant.";
  assert.equal((await ask('messenger', 'Are you human?', [], env)).replyAr, reply);
  reply = 'رد محفوظ '.repeat(90) + 'https://example.test/a?x=3';
  const bounded = await ask('messenger', 'إيه السعر؟', [], env);
  assert.equal(bounded.model, 'deterministic_channel_fallback');
  assert.ok(bounded.replyAr.length <= 580);
  assert.ok(bounded.replyAr.endsWith('https://power-to-tech-ai-company.pages.dev/contact/'));
});
