import { PAGE_ID, openInbox, testEnabled } from '../../_p2tech-messenger-test.js';
import { routeCustomerMessage, generateEmployeeCustomerReply } from '../../_p2tech-channels.js';

const GRAPH = 'https://graph.facebook.com/v27.0';

function json(status, body = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function hasKey(request, key) {
  const header = request.headers.get('authorization') || '';
  if (!key || header.length > 512) return false;
  const bytes = new TextEncoder();
  const [a, b] = await Promise.all([header, 'Bearer ' + key].map(async value =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.encode(value)))));
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
}

async function hasFounderKey(request, key) {
  const supplied = request.headers.get('x-founder-token') || '';
  if (!key || !supplied || supplied.length > 512) return false;
  const bytes = new TextEncoder();
  const [a, b] = await Promise.all([supplied, key].map(async value =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.encode(value)))));
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0;
}

export async function onRequest({ request, env }) {
  if (!testEnabled(env)) return json(404);
  const method = request.method;
  const approver = await hasKey(request, env.P2TECH_MESSENGER_TEST_APPROVAL_KEY);
  const operator = await hasKey(request, env.P2TECH_MESSENGER_TEST_OPERATOR_KEY);
  const founder = await hasFounderKey(request, env.FOUNDER_AUTH_TOKEN);
  if (!approver && !operator && !founder) return json(401);
  const db = env.DB;
  try {
    await openInbox(db);
    if (method === 'GET') {
      const list = await db.prepare(
        "SELECT mid, received_ms, question, category, reply, outgoing_id, state FROM p2tech_messenger_test WHERE state <> 'erased' ORDER BY received_ms DESC LIMIT 20"
      ).all();
      return json(200, { mode: 'test', messages: list.results });
    }
    if (method !== 'POST') return json(405);
    const body = await request.json().catch(() => null);
    if (!body || !/^m_[A-Za-z0-9_:\-.]{1,255}$/.test(body.mid || '')) return json(400);
    if (body.action === 'founder_test_draft') {
      if (!founder || !env.P2TECH_MESSENGER_TEST_OPERATOR_KEY) return json(403);
      const row = await db.prepare(
        "SELECT question FROM p2tech_messenger_test WHERE mid = ? AND state IN ('received','draft') AND received_ms > ?"
      ).bind(body.mid, Date.now() - 86400000).first();
      if (!row?.question) return json(409, { state: 'unavailable' });
      const route = routeCustomerMessage(row.question);
      const generated = await generateEmployeeCustomerReply({}, { channel: 'messenger', senderName: 'Test Customer', messageText: row.question, route });
      const reply = String(generated.replyAr || '').trim().slice(0, 600);
      if (!reply) return json(503, { state: 'draft_unavailable' });
      const saved = await db.prepare(
        "UPDATE p2tech_messenger_test SET reply = ?, category = ?, state = 'draft' WHERE mid = ? AND state IN ('received','draft') AND received_ms > ?"
      ).bind(reply, route.category, body.mid, Date.now() - 86400000).run();
      return json(saved.meta.changes === 1 ? 200 : 409, { state: saved.meta.changes === 1 ? 'draft' : 'unavailable',
        assigned_employee_id: route.employeeId, assigned_employee_name: route.employeeName, category: route.category,
        reply, model: 'deterministic_test_template', sent: false });
    }
    if (body.action === 'erase') {
      if (!approver) return json(403);
      const result = await db.prepare(
        "UPDATE p2tech_messenger_test SET question = '', category = NULL, reply = NULL, outgoing_id = NULL, state = 'erased' WHERE mid = ? AND state NOT IN ('erased','sending')"
      ).bind(body.mid).run();
      return json(200, { erased: result.meta.changes === 1 });
    }
    if (body.action === 'ai_draft') {
      if (!operator) return json(403);
      const row = await db.prepare(
        "SELECT question FROM p2tech_messenger_test WHERE mid = ? AND state IN ('received','draft')"
      ).bind(body.mid).first();
      if (!row || !row.question) return json(409, { state: 'unavailable' });
      const route = routeCustomerMessage(row.question);
      const gen = await generateEmployeeCustomerReply(env, {
        channel: 'messenger',
        senderName: 'Test Customer',
        messageText: row.question,
        route,
      });
      const reply = String(gen.replyAr || '').trim().slice(0, 600);
      const result = await db.prepare(
        "UPDATE p2tech_messenger_test SET reply = ?, category = ?, state = 'draft' WHERE mid = ? AND state IN ('received','draft')"
      ).bind(reply, route.category, body.mid).run();
      return json(result.meta.changes === 1 ? 200 : 409, {
        state: result.meta.changes === 1 ? 'draft' : 'unavailable',
        assigned_employee_id: route.employeeId,
        assigned_employee_name: route.employeeName,
        category: route.category,
        reply,
        model: gen.model,
      });
    }
    if (body.action === 'draft') {
      if (!operator) return json(403);
      const reply = typeof body.reply === 'string' ? body.reply.trim() : '';
      if (!['question','demo','support'].includes(body.category) || !reply || reply.length > 600) return json(400);
      const result = await db.prepare(
        "UPDATE p2tech_messenger_test SET reply = ?, category = ?, state = 'draft' WHERE mid = ? AND state IN ('received','draft')"
      ).bind(reply, body.category, body.mid).run();
      return json(result.meta.changes === 1 ? 200 : 409, { state: result.meta.changes === 1 ? 'draft' : 'unavailable' });
    }
    if (body.action !== 'approve_and_send' || (!approver && !founder)) return json(403);
    const token = env.P2TECH_MESSENGER_TEST_ACCESS_TOKEN;
    if (!token || !env.P2TECH_MESSENGER_TEST_OPERATOR_KEY || !env.P2TECH_MESSENGER_TEST_APPROVAL_KEY || env.P2TECH_MESSENGER_TEST_OPERATOR_KEY === env.P2TECH_MESSENGER_TEST_APPROVAL_KEY) return json(503);
    const row = await db.prepare(
      "SELECT reply FROM p2tech_messenger_test WHERE mid = ? AND state = 'draft' AND received_ms > ?"
    ).bind(body.mid, Date.now() - 86400000).first();
    if (!row || body.approved_reply !== row.reply) return json(409, { state: 'draft_changed_or_expired' });
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    const identity = await fetch(GRAPH + '/me?fields=id', { headers, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    if (!identity.ok || (await identity.json()).id !== PAGE_ID) return json(409, { state: 'wrong_page' });
    const claimed = await db.prepare(
      "UPDATE p2tech_messenger_test SET state = 'sending' WHERE mid = ? AND state = 'draft' AND reply = ? AND received_ms > ?"
    ).bind(body.mid, row.reply, Date.now() - 86400000).run();
    if (claimed.meta.changes !== 1) return json(409, { state: 'draft_changed_or_expired' });
    try {
      const response = await fetch(GRAPH + '/' + PAGE_ID + '/messages', {
        method: 'POST', headers, redirect: 'manual', signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          recipient: { id: env.P2TECH_MESSENGER_TEST_PSID },
          messaging_type: 'RESPONSE', message: { text: row.reply },
        }),
      });
      const result = await response.json();
      if (!response.ok || result.recipient_id !== env.P2TECH_MESSENGER_TEST_PSID ||
          typeof result.message_id !== 'string' || !result.message_id) throw Error('Unverified send');
      await db.prepare("UPDATE p2tech_messenger_test SET state = 'accepted_by_meta', outgoing_id = ? WHERE mid = ?")
        .bind(result.message_id, body.mid).run();
      return json(200, { state: 'accepted_by_meta', message_id: result.message_id });
    } catch {
      return json(502, { state: 'reconcile_in_test_inbox_before_retry' });
    }
  } catch {
    return json(503, { state: 'test_inbox_unavailable' });
  }
}
