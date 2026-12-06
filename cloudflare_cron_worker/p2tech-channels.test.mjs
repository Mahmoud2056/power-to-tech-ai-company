import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { test } from 'node:test';
import {
  P2TECH_PAGE_ID,
  routeCustomerMessage,
  processInboundChannelMessage,
  verifyP2TechPageIdentity,
  runP2TechPageGrowthCycle,
} from '../functions/_p2tech-channels.js';

globalThis.crypto ||= webcrypto;

function makeMemoryDb() {
  const rows = { inbox: new Map(), queue: new Map(), metrics: [] };
  return {
    rows,
    prepare(sql) {
      let args = [];
      return {
        bind(...v) { args = v; return this; },
        async first() {
          if (sql.includes('FROM p2tech_channel_inbox WHERE external_mid')) {
            return rows.inbox.get(args[0]) || null;
          }
          if (sql.includes('FROM p2tech_content_queue WHERE idempotency_key')) {
            return rows.queue.get(args[0]) || null;
          }
          return null;
        },
        async all() { return { results: [] }; },
        async run() {
          if (sql.includes('INSERT INTO p2tech_channel_inbox')) {
            rows.inbox.set(args[1], {
              id: args[0], external_mid: args[1], channel: args[2],
              assigned_employee_id: args[8], draft_reply_ar: args[10],
              delivery_status: args[12], outgoing_message_id: args[13],
            });
          } else if (sql.includes('INSERT INTO p2tech_content_queue')) {
            rows.queue.set(args[1], {
              id: args[0], idempotency_key: args[1], page_id: args[2],
              caption_ar: args[5], publish_status: args[11], meta_asset_id: null,
            });
          } else if (sql.includes('UPDATE p2tech_content_queue SET meta_asset_id')) {
            for (const q of rows.queue.values()) {
              if (q.id === args[4]) {
                q.meta_asset_id = args[0];
                q.meta_post_url = args[1];
                q.publish_status = args[2];
              }
            }
          } else if (sql.includes('INSERT INTO p2tech_page_metrics')) {
            rows.metrics.push({ id: args[0], page_id: args[1], followers_count: args[3] });
          }
          return { meta: { changes: 1 } };
        },
      };
    },
  };
}

test('customer intent router assigns pricing, demo/size, opt-out, and general inquiries accurately', () => {
  assert.equal(routeCustomerMessage('بكام الاشتراك والباقات؟').employeeId, 'EMP-016');
  assert.equal(routeCustomerMessage('عايز ديمو لمتجر ملابس وتنظيم المقاسات').employeeId, 'EMP-024');
  assert.equal(routeCustomerMessage('توقف عن إرسال الرسائل').employeeId, 'EMP-029');
  assert.equal(routeCustomerMessage('stop').intent, 'opt_out');
  assert.equal(routeCustomerMessage('محتاج تفاصيل عن خدماتكم').employeeId, 'EMP-032');
});

test('verifyP2TechPageIdentity rejects legacy Power2Tech Page 146942974167044 and accepts 1476777775520022', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: '146942974167044', name: 'Power2Tech' }));
  const bad = await verifyP2TechPageIdentity('synthetic-legacy-token');
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'wrong_page_rejected_legacy_or_other');

  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: P2TECH_PAGE_ID, name: 'P2Tech', followers_count: 12, fan_count: 12 }));
  const good = await verifyP2TechPageIdentity('synthetic-p2tech-token');
  assert.equal(good.ok, true);
  assert.equal(good.page_id, P2TECH_PAGE_ID);
  assert.equal(good.followers_count, 12);
});

test('Messenger inbound message drafts AI reply, deduplicates by mid, and requires an individual approval even when live_approved is set', async (t) => {
  let sendCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    const s = String(url);
    if (s.includes('generativelanguage.googleapis.com')) {
      return Response.json({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'أهلاً بحضرتك في P2Tech (مساعد ذكي)! باقة POWER GROWTH بـ 1,999 ج.م/شهر + 750 تأسيس.' }] } }],
        usageMetadata: { totalTokenCount: 30 },
      });
    }
    if (s.includes('/me?fields=id')) return Response.json({ id: P2TECH_PAGE_ID, name: 'P2Tech' });
    if (s.includes(`/${P2TECH_PAGE_ID}/messages`)) {
      sendCalls++;
      return Response.json({ recipient_id: '999000111', message_id: 'm_verified_out_1' });
    }
    return Response.json({ ok: true });
  });

  const db = makeMemoryDb();
  // Safe default mode (draft only, zero Meta send!)
  const draftRes = await processInboundChannelMessage(
    { DB: db, GEMINI_API_KEY: 'synthetic-key' },
    { channel: 'messenger', externalMid: 'm_in_001', pageOrPhoneId: P2TECH_PAGE_ID, senderId: '999000111', messageText: 'بكام الباقة الشهرية؟' }
  );
  assert.equal(draftRes.assigned_employee_id, 'EMP-016');
  assert.equal(draftRes.delivery_status, 'draft_pending_approval');
  assert.equal(draftRes.outgoing_message_id, null);
  assert.equal(sendCalls, 0);

  // Deduplication prevents duplicate reply on webhook retry
  const dup = await processInboundChannelMessage(
    { DB: db, GEMINI_API_KEY: 'synthetic-key' },
    { channel: 'messenger', externalMid: 'm_in_001', pageOrPhoneId: P2TECH_PAGE_ID, senderId: '999000111', messageText: 'بكام الباقة الشهرية؟' }
  );
  assert.equal(dup.deduplicated, true);

  // A feature flag alone never authorizes an external reply.
  const liveRes = await processInboundChannelMessage(
    { DB: db, GEMINI_API_KEY: 'synthetic-key', P2TECH_MESSENGER_AUTO_REPLY: 'live_approved', P2TECH_PAGE_ACCESS_TOKEN: 'synthetic-p2tech-token' },
    { channel: 'messenger', externalMid: 'm_in_002', pageOrPhoneId: P2TECH_PAGE_ID, senderId: '999000111', messageText: 'عايز ديمو لمتجر ملابس ومقاسات' }
  );
  assert.equal(liveRes.assigned_employee_id, 'EMP-024');
  assert.equal(liveRes.delivery_status, 'draft_pending_approval');
  assert.equal(liveRes.outgoing_message_id, null);
  assert.equal(sendCalls, 0);
});

test('24/7 P2Tech Facebook growth cycle verifies Page ID 1476777775520022 and creates verified unpublished draft by default', async (t) => {
  let feedPublishedFlag = null;
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const s = String(url);
    if (s.includes('generativelanguage.googleapis.com')) {
      return Response.json({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'بوست نمو عضوي لمتاجر الملابس من P2Tech عبر /contact/ #P2Tech' }] } }],
      });
    }
    if (s.includes('/me?fields=id')) return Response.json({ id: P2TECH_PAGE_ID, name: 'P2Tech', followers_count: 25, fan_count: 25 });
    if (s.endsWith(`/${P2TECH_PAGE_ID}/feed`) && opts?.method === 'POST') {
      feedPublishedFlag = new URLSearchParams(opts.body).get('published');
      return Response.json({ id: `${P2TECH_PAGE_ID}_777888999` });
    }
    if (s.includes(`${P2TECH_PAGE_ID}_777888999?fields=id,is_published`)) {
      return Response.json({ id: `${P2TECH_PAGE_ID}_777888999`, is_published: false });
    }
    return Response.json({ data: [] });
  });

  const db = makeMemoryDb();
  const res = await runP2TechPageGrowthCycle(
    { DB: db, GEMINI_API_KEY: 'synthetic-key', P2TECH_PAGE_ACCESS_TOKEN: 'synthetic-p2tech-token', P2TECH_PAGE_PUBLISH_MODE: 'draft_only' },
    { slotLabel: 'test_slot' }
  );
  assert.equal(res.page_identity.ok, true);
  assert.equal(res.followers_synced.followers_count, 25);
  assert.equal(feedPublishedFlag, 'false');
  assert.equal(res.meta_action, 'meta_draft_verified_unpublished');
  assert.equal(res.content_item.meta_asset_id, `${P2TECH_PAGE_ID}_777888999`);
});
