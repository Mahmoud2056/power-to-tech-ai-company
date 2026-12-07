const { webcrypto } = require('node:crypto');
globalThis.crypto = webcrypto;
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { Miniflare } = require(process.env.P2TECH_MINIFLARE_DIR || 'miniflare');
const { cwd } = process;
const m = rel => import(pathToFileURL(cwd() + '/' + rel));
(async () => {
  const { onRequest: api } = await m('functions/api/[[path]].js');
  const { onRequest: channels } = await m('functions/api/ops/channels.js');
  const { ensureChannelTables, P2TECH_PAGE_ID } = await m('functions/_p2tech-channels.js');
  const { recordSignedInquiry, claimFounderApproval, recordFounderApproval } = await m('functions/_channel-authorization.js');
  const { runHourlySupervision, supervisionCoverage } = await m('cloudflare_cron_worker/supervision.js');
  const mf = new Miniflare({ modules: true, script: 'export default {fetch:()=>new Response()}', d1Databases: ['DB'] });
  const nativeFetch=globalThis.fetch;
  try {
    const DB = await mf.getD1Database('DB');
    const env={DB,FOUNDER_AUTH_TOKEN:'fixture-founder', P2TECH_PAGE_ACCESS_TOKEN:'fixture-only',
      P2TECH_MESSENGER_PUBLIC_APPROVED:'true',P2TECH_PAGE_PUBLISH_MODE:'live_publish'};
    const auth={'x-founder-token':env.FOUNDER_AUTH_TOKEN};
    const request = (path, body, headers=auth) => new Request('https://fixture.invalid/api/'+path,
      {method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
    await api({request:request('customer/me'),env});
    for(const file of readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort()) {
      await DB.batch(readFileSync('migrations/'+file,'utf8').split(';').map(x=>x.trim()).filter(Boolean).map(x=>DB.prepare(x)));
    }
    await ensureChannelTables(DB);
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
    const ops=body=>channels({request:request('ops/channels',body),env});
    const now=Date.now();
    const mid='fixture-in';
    const sender='1234567';
    const rowId='fixture-inbox';
    await DB.prepare(`INSERT INTO p2tech_channel_inbox
      (id,external_mid,channel,page_or_phone_id,sender_id,sender_name,inbound_text,detected_intent,assigned_employee_id,
       assigned_employee_name,draft_reply_ar,approval_status,delivery_status,created_at,updated_at)
      VALUES (?,?,'messenger',?,?,'Synthetic','pricing','pricing_inquiry','EMP-024','Agent','Approved copy',
        'pending','draft_pending_approval','2026-12-06','2026-12-06')`).bind(rowId,mid,P2TECH_PAGE_ID,sender).run();
    const action={action:'approve_and_send_inbox',inbox_id:rowId,approved_reply:'Approved copy'};
    let sends=0, posts=0;
    globalThis.fetch=async (url, init) => {
      const href=String(url);
      assert.match(href,/^https:\/\/graph\.facebook\.com\/v27\.0\//);
      if(href.includes('/me?')) return Response.json({id:P2TECH_PAGE_ID,name:'Fixture'});
      if(href.endsWith('/messages')) {
        assert.equal(JSON.parse(init.body).recipient.id,sender);
        sends++;
        return Response.json({message_id:'reply-fixture',recipient_id:sender});
      }
      if(href.endsWith('/feed') && init.method==='POST') {
        posts++;
        return Response.json({id:P2TECH_PAGE_ID+'_98765'});
      }
      if(href.includes('_98765?')) return Response.json({id:P2TECH_PAGE_ID+'_98765',is_published:true});
      throw new Error('Unexpected provider test call');
    };
    assert.equal((await ops(action)).status,403);
    assert.equal(await recordSignedInquiry(DB,{channel:'whatsapp',assetId:P2TECH_PAGE_ID,recipientId:sender,inboundId:mid,inboundMs:now}),true);
    assert.equal((await ops(action)).status,403);
    assert.equal(await recordSignedInquiry(DB,{channel:'messenger',assetId:P2TECH_PAGE_ID,recipientId:sender,inboundId:mid,inboundMs:now-86400001}),false);
    assert.equal(await recordSignedInquiry(DB,{channel:'messenger',assetId:P2TECH_PAGE_ID,recipientId:sender,inboundId:mid,inboundMs:now}),true);
    assert.equal((await ops({...action,approved_reply:'modified'})).status,409);
    assert.ok([200,409].includes((await Promise.all([ops(action),ops(action)]))[0].status));
    assert.equal(sends,1);
    assert.equal((await ops(action)).status,200);
    const reel={operation:'facebook_reel',assetId:P2TECH_PAGE_ID,subjectId:'fixture-reel',payload:'exact bytes'};
    assert.ok(await recordFounderApproval(DB,reel,now));
    assert.equal(await claimFounderApproval(DB,{...reel,payload:'different'},now+1),false);
    assert.equal(await claimFounderApproval(DB,reel,now+600001),false);
    assert.equal(await claimFounderApproval(DB,reel,now+10),true);
    assert.equal(await claimFounderApproval(DB,reel,now+11),false);
    const another={...reel,subjectId:'other-reel'};
    await recordFounderApproval(DB,another,now);
    await DB.prepare("UPDATE system_controls SET value='true' WHERE key='emergency_stop'").run();
    assert.equal(await claimFounderApproval(DB,another,now+1),false);
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
    await DB.prepare(`INSERT INTO p2tech_content_queue
      (id,idempotency_key,page_id,content_kind,topic_ar,caption_ar,cta_url,created_at,updated_at,publish_status)
      VALUES ('post-test','post-key',?,'post','Title','Exact caption','https://example.invalid','2026-12-06','2026-12-06','queued_in_d1')`)
      .bind(P2TECH_PAGE_ID).run();
    assert.equal((await ops({action:'approve_post',content_id:'post-test',approved_caption:'Different'})).status,409);
    assert.equal((await ops({action:'approve_post',content_id:'post-test',approved_caption:'Exact caption'})).status,200);
    assert.equal((await ops({action:'approve_post',content_id:'post-test',approved_caption:'Exact caption'})).status,200);
    assert.equal(posts,1);
    globalThis.fetch=nativeFetch;

    const financial=(path,body)=>api({request:request('finance/'+path,body),env});
    const period=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit'}).format(new Date());
    const date=period+'-01';
    for(const [kind, amount_piastre] of [['payment',100000],['refund',20000],['direct_cost',10000]]) {
      assert.equal((await financial('receipts',{kind,amount_piastre,case_id:'fixture-case',source_ref:'fixture-'+kind,occurred_on:date})).status,201);
    }
    let fin=await (await financial('summary')).json();
    assert.equal(fin.ledger_status,'RECORDED_UNRECONCILED');
    assert.equal(fin.actual.collected_cash_egp,null);
    const review={period,cash_received:100000,refunds:20000,recorded_costs:10000,source_ref:'fixture-statement'};
    assert.equal((await financial('reconcile',{...review,cash_received:99999})).status,409);
    assert.equal((await financial('reconcile',review)).status,200);
    fin=await (await financial('summary')).json();
    assert.equal(fin.actual.operating_cash_surplus_egp,700);
    assert.equal((await financial('receipts',{kind:'operating_expense',amount_piastre:300,case_id:'fixture-case',source_ref:'extra',occurred_on:date})).status,201);
    assert.equal((await (await financial('summary')).json()).actual.collected_cash_egp,null);
    await DB.prepare(`INSERT INTO tasks
      (id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,status,created_at,updated_at)
      VALUES ('qa-bad','EMP-024','EMP-001','QA','quality','Fixture','{"qa_gate_passed":false}','completed','2026-12-06','2026-12-06')`).run();
    assert.equal(await runHourlySupervision(DB,now-3600000,now), 'completed');
    assert.equal(await runHourlySupervision(DB,now-3600000,now), 'already_claimed');
    assert.equal((await DB.prepare("SELECT COUNT(*) AS n FROM tasks WHERE id='SUP-QA-qa-bad' AND assigned_employee_id='EMP-030'").first()).n,1);
    const coverage = await supervisionCoverage(DB,now);
    assert.equal(coverage.slots.length,24);
    assert.equal(coverage.slots.filter(x=>x.status==='completed').length,1);
    assert.equal(coverage.fully_verified,false);
    console.log('D1 fixture: T01 outbound scope, T04 consent, T02 statement matching, T11 supervision gap accounting passed.');
  } finally {globalThis.fetch=nativeFetch; await mf.dispose();}
})().catch(e => {console.error(e);process.exitCode=1});
