// Founder-protected P2Tech Omnichannel Control, Live AI Simulation & 24/7 Facebook Growth Ops Endpoint.
// Strictly pinned to P2Tech Page 1476777775520022 (Meta App 1872749660528296). Zero secret echo.
import {
  P2TECH_PAGE_ID,
  P2TECH_APP_ID,
  ensureChannelTables,
  processInboundChannelMessage,
  runP2TechPageGrowthCycle,
  verifyP2TechPageIdentity,
  sendP2TechMessengerReply,
} from '../../_p2tech-channels.js';

const NO_CACHE = { 'Cache-Control': 'no-store' };
const enc = new TextEncoder();

async function matchFounderToken(provided, expected) {
  if (!provided || !expected || String(provided).length > 512) return false;
  const [a, b] = await Promise.all([provided, expected].map(async (v) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(v)))));
  let diff = 0;
  for (let i = 0; i < 32; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function respond(status, body) {
  return Response.json(body, { status, headers: NO_CACHE });
}

function buildCloudflareSecretsChecklist(env) {
  const has = (k) => Boolean(env?.[k] && String(env[k]).trim());
  return {
    facebook_page_24_7_growth: {
      target_page_id: P2TECH_PAGE_ID,
      required_secrets: [
        { name: 'P2TECH_PAGE_ACCESS_TOKEN', set: has('P2TECH_PAGE_ACCESS_TOKEN') || has('P2TECH_DRAFT_PAGE_ACCESS_TOKEN'), purpose: 'Permanent Page token scoped ONLY to P2Tech 1476777775520022 (pages_show_list, pages_read_engagement, pages_manage_posts, pages_messaging)' },
        { name: 'P2TECH_PAGE_PUBLISH_MODE', set: has('P2TECH_PAGE_PUBLISH_MODE'), current_mode: env?.P2TECH_PAGE_PUBLISH_MODE || 'draft_only', purpose: 'Set to draft_only first, then live_publish for 24/7 automatic publishing' },
        { name: 'P2TECH_DRAFT_MODE', set: env?.P2TECH_DRAFT_MODE === 'test', purpose: 'Set to test to enable isolated /api/ops/meta/post & /api/ops/meta/reel verification' },
        { name: 'P2TECH_DRAFT_TEST_KEY', set: has('P2TECH_DRAFT_TEST_KEY'), purpose: 'Dedicated Bearer secret for /api/ops/meta/*' },
        { name: 'P2TECH_DRAFT_TEST_RUN_ID', set: has('P2TECH_DRAFT_TEST_RUN_ID'), purpose: 'Idempotent test run label (e.g. p2tech_run_20261204)' },
      ],
    },
    messenger_ai_auto_reply: {
      webhook_url: 'https://power-to-tech-ai-company.pages.dev/api/webhooks/coexist/facebook',
      required_secrets: [
        { name: 'P2TECH_NEXT_FB_WEBHOOK_ENABLED', set: env?.P2TECH_NEXT_FB_WEBHOOK_ENABLED === 'true', purpose: 'Enables signed Meta webhook for P2Tech 1476777775520022' },
        { name: 'P2TECH_NEXT_FB_APP_SECRET', set: has('P2TECH_NEXT_FB_APP_SECRET'), purpose: 'App Secret of Meta App 1872749660528296' },
        { name: 'P2TECH_NEXT_FB_VERIFY_TOKEN', set: has('P2TECH_NEXT_FB_VERIFY_TOKEN'), purpose: 'Verify token matching Messenger API Setup Callback URL' },
        { name: 'P2TECH_MESSENGER_AI_ENABLED', set: env?.P2TECH_MESSENGER_AI_ENABLED === 'true', purpose: 'Enables automatic AI employee triage & Egyptian Arabic reply drafting on inbound messages' },
        { name: 'P2TECH_MESSENGER_AUTO_REPLY', set: env?.P2TECH_MESSENGER_AUTO_REPLY === 'live_approved', current_mode: env?.P2TECH_MESSENGER_AUTO_REPLY || 'draft_only', purpose: 'Set to live_approved ONLY after Meta approves pages_messaging to enable 24/7 automatic replies' },
        { name: 'P2TECH_MESSENGER_TEST_MODE', set: env?.P2TECH_MESSENGER_TEST_MODE === 'test', purpose: 'Set to test for authorized App Tester roundtrip before Meta approval' },
        { name: 'P2TECH_MESSENGER_TEST_PSID', set: has('P2TECH_MESSENGER_TEST_PSID'), purpose: 'Authorized Meta App Tester PSID for review recording' },
        { name: 'P2TECH_MESSENGER_TEST_OPERATOR_KEY', set: has('P2TECH_MESSENGER_TEST_OPERATOR_KEY'), purpose: 'Operator Bearer key (must differ from Approval key)' },
        { name: 'P2TECH_MESSENGER_TEST_APPROVAL_KEY', set: has('P2TECH_MESSENGER_TEST_APPROVAL_KEY'), purpose: 'Separate Approver Bearer key for Meta App Review' },
        { name: 'P2TECH_MESSENGER_TEST_ACCESS_TOKEN', set: has('P2TECH_MESSENGER_TEST_ACCESS_TOKEN'), purpose: 'Page token for 1476777775520022 with pages_messaging in test mode' },
      ],
    },
    whatsapp_coexistence_or_cloud_api: {
      webhook_url: 'https://power-to-tech-ai-company.pages.dev/api/webhooks/coexist/whatsapp',
      required_secrets: [
        { name: 'P2TECH_NEXT_WA_WEBHOOK_ENABLED', set: env?.P2TECH_NEXT_WA_WEBHOOK_ENABLED === 'true', purpose: 'Enables signed Meta WhatsApp webhook lane' },
        { name: 'P2TECH_NEXT_WABA_ID', set: has('P2TECH_NEXT_WABA_ID'), purpose: 'WhatsApp Business Account ID (Test or Coexistence)' },
        { name: 'P2TECH_NEXT_WA_PHONE_ID', set: has('P2TECH_NEXT_WA_PHONE_ID'), purpose: 'WhatsApp Cloud Phone Number ID' },
        { name: 'P2TECH_NEXT_WA_APP_SECRET', set: has('P2TECH_NEXT_WA_APP_SECRET') || has('P2TECH_NEXT_FB_APP_SECRET'), purpose: 'Meta App Secret for WhatsApp webhook HMAC-SHA256 verification (shares App 1872749660528296 secret)' },
        { name: 'P2TECH_NEXT_WA_VERIFY_TOKEN', set: has('P2TECH_NEXT_WA_VERIFY_TOKEN'), purpose: 'Verify token entered in WhatsApp Webhook configuration' },
        { name: 'P2TECH_WA_ACCESS_TOKEN', set: has('P2TECH_WA_ACCESS_TOKEN') || has('WHATSAPP_CLOUD_ACCESS_TOKEN'), purpose: 'WhatsApp Cloud API System User / Permanent Access Token' },
        { name: 'P2TECH_WA_AI_ENABLED', set: env?.P2TECH_WA_AI_ENABLED === 'true', purpose: 'Enables AI employee triage & reply drafting on inbound WhatsApp messages' },
        { name: 'P2TECH_WA_AUTO_REPLY', set: env?.P2TECH_WA_AUTO_REPLY === 'live_approved', current_mode: env?.P2TECH_WA_AUTO_REPLY || 'draft_only', purpose: 'Set to live_approved once Test Number or Coexistence is verified' },
      ],
    },
  };
}

export async function onRequest({ request, env }) {
  if (!env?.FOUNDER_AUTH_TOKEN || !env?.DB) return respond(503, { detail: 'Channels control unavailable' });
  if (!await matchFounderToken(request.headers.get('x-founder-token'), env.FOUNDER_AUTH_TOKEN)) {
    return respond(401, { detail: 'Founder authentication required' });
  }
  const db = env.DB;
  await ensureChannelTables(db);

  if (request.method === 'GET') {
    const [inbox, queue, metrics, comments, inboundHealth] = await Promise.all([
      db.prepare('SELECT id, channel, sender_id, sender_name, inbound_text, detected_intent, assigned_employee_id, assigned_employee_name, draft_reply_ar, approval_status, delivery_status, outgoing_message_id, model_used, opted_out, is_simulation, created_at FROM p2tech_channel_inbox ORDER BY created_at DESC LIMIT 20').all().catch(() => ({ results: [] })),
      db.prepare('SELECT id, idempotency_key, page_id, content_kind, topic_ar, caption_ar, author_employee_id, reviewer_employee_id, approval_status, publish_status, meta_asset_id, meta_post_url, model_used, created_at FROM p2tech_content_queue ORDER BY created_at DESC LIMIT 15').all().catch(() => ({ results: [] })),
      db.prepare('SELECT * FROM p2tech_page_metrics ORDER BY captured_at DESC LIMIT 10').all().catch(() => ({ results: [] })),
      db.prepare('SELECT * FROM p2tech_comment_triage ORDER BY created_at DESC LIMIT 15').all().catch(() => ({ results: [] })),
      db.prepare('SELECT channel, signed_receipt_count, last_received_at FROM p2tech_inbound_only_health').all().catch(() => ({ results: [] })),
    ]);

    return respond(200, {
      page_id: P2TECH_PAGE_ID,
      meta_app_id: P2TECH_APP_ID,
      secrets_checklist: buildCloudflareSecretsChecklist(env),
      inbound_signed_receipts: inboundHealth.results || [],
      recent_inbox: inbox.results || [],
      content_growth_queue: queue.results || [],
      page_metrics: metrics.results || [],
      comment_triage: comments.results || [],
    });
  }

  if (request.method !== 'POST') return respond(405, { detail: 'Method not allowed' });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== 'string') return respond(400, { detail: 'action is required' });

  if (body.action === 'simulate_messenger' || body.action === 'simulate_whatsapp') {
    const channel = body.action === 'simulate_whatsapp' ? 'whatsapp' : 'messenger';
    const messageText = String(body.message_text || '').trim();
    if (!messageText) return respond(400, { detail: 'message_text is required' });
    const res = await processInboundChannelMessage(env, {
      channel,
      externalMid: `sim_${channel}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      pageOrPhoneId: channel === 'whatsapp' ? (env.P2TECH_NEXT_WA_PHONE_ID || 'whatsapp_unconfigured') : P2TECH_PAGE_ID,
      senderId: String(body.sender_id || `sim_user_${channel}`),
      senderName: String(body.sender_name || 'عميل تجريبي'),
      messageText,
      isSimulation: true,
    });
    return respond(200, { simulation_only: true, ...res });
  }

  if (body.action === 'run_growth_cycle') {
    const slotLabel = String(body.slot_label || 'founder_manual').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'founder_manual';
    const forceDraftOnly = body.force_draft_only !== false;
    const res = await runP2TechPageGrowthCycle(env, { slotLabel, forceDraftOnly });
    return respond(200, res);
  }

  if (body.action === 'check_p2tech_token') {
    const token = env.P2TECH_PAGE_ACCESS_TOKEN || env.P2TECH_DRAFT_PAGE_ACCESS_TOKEN || '';
    const check = await verifyP2TechPageIdentity(token);
    return respond(200, { target_page_id: P2TECH_PAGE_ID, ...check });
  }

  if (body.action === 'approve_and_send_inbox') {
    return respond(403, { detail:'Public Messenger approval is pending. Use the scoped test inbox.' });
  }

  return respond(400, { detail: 'Unsupported action' });
}
