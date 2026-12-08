const { webcrypto } = require('node:crypto');
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { Miniflare } = require(process.env.P2TECH_MINIFLARE_DIR || 'miniflare');
globalThis.crypto = webcrypto;
const load = path => import(pathToFileURL(process.cwd() + '/' + path));
const origin = 'https://fixture.invalid';

(async () => {
  const { onRequest: api } = await load('functions/api/[[path]].js');
  const { onRequest: intake } = await load('functions/api/lead-intake.js');
  const { ensureChannelTables, P2TECH_PAGE_ID: page } = await load('functions/_p2tech-channels.js');
  const { cairoDate, validateMetaReport } = await load('functions/_meta-insights.js');
  const mf = new Miniflare({ modules:true, script:'export default {fetch:()=>new Response()}', d1Databases:['DB'] });
  const nativeFetch = globalThis.fetch;
  try {
    const DB = await mf.getD1Database('DB');
    const env = { DB, FOUNDER_AUTH_TOKEN:'fixture-founder', P2TECH_INSIGHTS_PAGE_TOKEN:'fixture-page' };
    const auth = { 'x-founder-token':env.FOUNDER_AUTH_TOKEN };
    const request = (path, body, headers=auth) => new Request(origin + '/api/' + path,
      { method:body ? 'POST' : 'GET', headers, body:body ? JSON.stringify(body) : undefined });
    const run = (path, body, headers) => api({ request:request(path,body,headers), env });
    await run('customer/me');
    for (const file of readdirSync('migrations').filter(file => file.endsWith('.sql')).sort()) {
      await DB.batch(readFileSync('migrations/' + file,'utf8').split(';').map(sql => sql.trim()).filter(Boolean).map(sql => DB.prepare(sql)));
    }
    await ensureChannelTables(DB);

    const date = cairoDate(Date.now() - 86400000);
    const report = validateMetaReport({date});
    assert.ok(report);
    assert.equal(report.timezone,'Africa/Cairo');
    const post = page + '_123456789';
    const reel = '987654321';
    let owner = page;
    let identity = page;
    let metricsCalls = 0;
    const metricsPath = 'integrations/meta/insights';
    globalThis.fetch = async (input, options) => {
      const url = new URL(input);
      if (url.origin === origin && url.pathname === '/demos/p2tech-clothing-catalog') {
        return new Response(readFileSync('public_site' + url.pathname + '.html','utf8'), {headers:{'content-type':'text/html; charset=utf-8'}});
      }
      assert.equal(url.origin,'https://graph.facebook.com');
      assert.equal(options.headers.Authorization,'Bearer fixture-page');
      assert.equal(url.searchParams.has('access_token'),false);
      if (url.pathname.endsWith('/me')) return Response.json({id:identity,fan_count:2,followers_count:0});
      if ([post,reel].some(id => url.pathname.endsWith('/'+id))) {
        return Response.json({id:url.pathname.split('/').at(-1),from:{id:owner}});
      }
      metricsCalls++;
      const name = url.searchParams.get('metric');
      const period = url.searchParams.get('period');
      if (period === 'lifetime') {
        assert.ok(url.pathname.endsWith(reel+'/video_insights') || url.pathname.endsWith(post+'/insights'));
        assert.equal(url.searchParams.has('since'),false);
        return Response.json({data:[{name,period,values:[{value:17}]}]});
      }
      assert.equal(url.searchParams.get('since'),String(report.start));
      assert.equal(url.searchParams.get('until'),String(report.end));
      if (name === 'page_total_media_view_unique') return Response.json({error:{code:190,message:'not for output'}},{status:400});
      const end = new Date(report.end * 1000 + (name === 'page_video_view_time' ? 3600000 : 0)).toISOString();
      return Response.json({data:[{name,period,values:[{value:0,end_time:end}]}]});
    };
    const dashboard = await (await run('audience-growth')).json();
    assert.equal(dashboard.kpis.current_followers,null);
    assert.equal(dashboard.kpis.net_new_followers,null);
    assert.equal((await run('audience-growth/snapshot',{followers_count:500})).status,410);
    assert.equal((await run(metricsPath,{date},{})).status,401);
    assert.equal((await run(metricsPath,{date,kind:'post',object_id:'146942974167044_123456789'})).status,400);
    const analytics = await (await run(metricsPath,{date})).json();
    assert.equal(analytics.page_insights_eligibility,'BELOW_DOCUMENTED_100_PAGE_LIKES');
    assert.deepEqual(analytics.metrics.map(metric => metric.value),[0,null,null]);
    assert.equal(analytics.metrics[1].problem,'PAGE_TOKEN_REQUIRED_OR_INVALID');
    assert.equal(analytics.metrics[2].problem,'PROVIDER_PERIOD_NOT_ALIGNED');
    assert.equal(JSON.stringify(analytics).includes('not for output'),false);
    assert.equal(metricsCalls,3);
    const suite={date,source:'business_suite_export',export_date:date,export_timezone:'Africa/Cairo',
      export_reference:'fixture-suite-export',metrics:{page_media_view:6}};
    assert.equal((await run(metricsPath,{...suite,export_timezone:'UTC'})).status,400);
    assert.equal((await run(metricsPath,suite)).status,200);
    const cached = await (await run(metricsPath+'?date='+date)).json();
    assert.deepEqual(new Set(cached.evidence.map(row=>row.source)),new Set(['business_suite_export','meta_graph_v27']));
    identity='146942974167044';
    assert.equal((await (await run(metricsPath,{date})).json()).status,'unavailable');
    assert.equal(metricsCalls,3);
    identity=page;
    owner='146942974167044';
    assert.equal((await (await run(metricsPath,{date,kind:'reel',object_id:reel})).json()).problem,'ASSET_OWNERSHIP_NOT_CONFIRMED');
    owner=page;
    const asset = await (await run(metricsPath,{date,kind:'reel',object_id:reel})).json();
    assert.equal(asset.coverage,'lifetime_snapshot');
    assert.deepEqual(asset.metrics.map(metric => metric.name),['fb_reels_total_plays','post_video_view_time']);
    assert.equal((await (await run(metricsPath,{date,kind:'post',object_id:post})).json()).metrics[0].value,17);

    const researchPath='commercial/research';
    const provenance={observed_at:new Date().toISOString(),review_reference:'fixture-source-reviewed'};
    assert.equal((await run(researchPath,{...provenance,source_kind:'public_request',source_url:'https://www.openstreetmap.org/node/234567'})).status,400);
    assert.equal((await run(researchPath,{...provenance,source_kind:'directory',source_url:'https://openstreetmap.org.example.invalid/node/234567'})).status,400);
    const discovered=await (await run(researchPath,{...provenance,source_kind:'directory',source_url:'https://www.openstreetmap.org/node/234567'})).json();
    assert.equal(discovered.source.intent,'unknown');
    assert.equal(discovered.source.contact_eligible,false);
    const requestSource=await (await run(researchPath,{...provenance,source_kind:'public_request',
      source_url:'https://www.facebook.com/FictionalSource/posts/123456789'})).json();
    assert.equal(requestSource.source.intent,'founder_attested_public_request');
    assert.equal(requestSource.source.contact_eligible,false);
    const registration={referral_code:'fixture-partner',partner_reference:'sandbox-partner',valid_days:30};
    assert.equal((await run('commercial/referral-codes',registration,{})).status,401);
    assert.equal((await run('commercial/referral-codes',registration)).status,201);
    assert.equal((await run('commercial/referral-codes',registration)).status,409);

    const lead = {submission_id:webcrypto.randomUUID(), business_name:'Fixture Clothes', industry:'clothing',city:'Cairo',
      plan_id:'pkg_power_start',contact_value:'clothes@example.invalid',utm_source:'facebook',utm_content:'reel_01',
      utm_campaign:'clothes@example.invalid',referral_code:'fixture-partner',consent:true};
    const submit = data => intake({ request:request('lead-intake',data,{'Origin':origin,'Content-Type':'application/json'}), env });
    assert.equal((await submit({...lead,consent:false})).status,400);
    const reference = (await (await submit(lead)).json()).reference;
    const casePath = 'commercial/cases';
    const opening = {action:'open',lead_id:reference};
    assert.equal((await run(casePath,opening,{})).status,401);
    let result = await (await run(casePath,opening)).json();
    const caseId = result.case.id;
    assert.equal(result.case.next_owner,'EMP-007');
    assert.deepEqual(result.case.timeline[0].evidence.attribution,{utm_source:'facebook',utm_content:'reel_01',referral_code:'fixture-partner'});
    assert.equal((await (await run(casePath,opening)).json()).case.id,caseId);
    const referralPath='commercial/referral-conversions';
    const approval={case_id:caseId,approval_reference:'fixture-approved-commission',amount_piastre:2500};
    assert.equal((await run(referralPath,approval)).status,422);
    const otherRef=(await (await submit({...lead,submission_id:webcrypto.randomUUID(),referral_code:'unknown-referral'})).json()).reference;
    const otherCase=(await (await run(casePath,{...opening,lead_id:otherRef})).json()).case;
    assert.equal(otherCase.timeline[0].evidence.attribution.referral_code,undefined);
    const change = (stage, evidence, extra={}) => run(casePath,{action:'advance',case_id:caseId,stage,
      expected_version:result.case.version,event_id:'fixture-' + stage,evidence,...extra});
    const step = async (stage,evidence,nextOwner) => {
      const response = await change(stage,evidence);
      const body = await response.json();
      assert.equal(response.status,200,JSON.stringify(body));
      result = body;
      assert.equal(body.case.next_owner,nextOwner);
    };
    assert.equal((await change('qa_accepted',{reference:'not-yet'})).status,409);
    await step('qualified',{reference:'genuine-need-review'},'EMP-015');
    await step('demo_ready',{reference:'local-functionality-check'},'EMP-028');
    await step('qa_accepted',{reference:'manual-qa-record'},'EMP-016');
    const offer = {reference:'fixture-offer-confirmed',scope:'clothing_catalog_and_enquiry',amount_piastre:99900,delivery_business_days:3};
    await step('proposal_received',offer,'EMP-016');
    assert.equal((await change('proposal_received',offer,{expected_version:3})).status,200);
    assert.equal((await change('proposal_received',{...offer,amount_piastre:1},{expected_version:3})).status,409);
    assert.equal((await change('offer_accepted',{reference:'reply-456',proposal_reference:'different-offer'})).status,422);
    await step('offer_accepted',{reference:'reply-456',proposal_reference:offer.reference},'EMP-027');
    const payment = {reference:'fixture-cash-receipt'};
    assert.equal((await change('payment_verified',payment)).status,422);
    const period = cairoDate().slice(0,7);
    assert.equal((await run('finance/receipts',{kind:'payment',case_id:caseId,proposal_ref:offer.reference,
      source_ref:payment.reference,amount_piastre:99900,occurred_on:period+'-01'})).status,201);
    assert.equal((await change('payment_verified',payment)).status,422);
    assert.equal((await run('finance/reconcile',{period,cash_received:99900,refunds:0,recorded_costs:0,
      source_ref:'fixture-bank-statement'})).status,200);
    const race = await Promise.all([change('payment_verified',payment),change('payment_verified',payment,{event_id:'fixture-concurrent'})]);
    assert.deepEqual(race.map(response => response.status).sort(),[200,409]);
    result = await race.find(response=>response.status===200).json();
    assert.equal(result.case.next_owner,'EMP-023');
    await step('onboarded',{reference:'fixture-onboarding-check'},'EMP-024');
    await step('delivered',{reference:'fixture-customer-acceptance'},null);
    assert.equal(result.case.timeline.length,9);
    assert.equal((await DB.prepare("SELECT COUNT(*) AS n FROM tasks WHERE id LIKE 'CASE-WORK-%' AND output_json LIKE ?").bind('%'+caseId+'%').first()).n,8);
    const recorded=await run(referralPath,approval);
    assert.equal(recorded.status,201);
    assert.deepEqual((await recorded.json()).conversion,{case_id:caseId,referral_code:'fixture-partner',amount_piastre:2500,
      currency:'EGP',state:'recorded',paid:false});
    assert.equal((await run(referralPath,approval)).status,200);
    assert.equal((await run(referralPath,{...approval,amount_piastre:2501})).status,409);
    assert.equal((await run('finance/receipts',{kind:'refund',case_id:caseId,proposal_ref:offer.reference,
      source_ref:'fixture-refund',amount_piastre:1,occurred_on:period+'-01'})).status,201);
    assert.equal((await run(referralPath,approval)).status,422);

    for (const [id,output] of [['missing',null],['corrupt','{'],['simulated','{"is_simulation":true,"inbox_id":"fake"}'],
      ['qa','{"qa_gate_passed":false,"execution_scope":"analysis_only"}'],['receipt','{}'],['analysis','{"execution_scope":"analysis_only"}']]) {
      await DB.prepare(`INSERT INTO tasks (id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,completion_evidence,status,created_at,updated_at)
        VALUES (?,'EMP-024','FOUNDER','Customer','Channels','Fixture',?,'Claims a completed customer action','completed','2026-12-06','2026-12-06')`).bind(id,output).run();
    }
    await DB.prepare(`INSERT INTO p2tech_channel_inbox
      (id,external_mid,channel,page_or_phone_id,sender_id,inbound_text,detected_intent,assigned_employee_id,assigned_employee_name,draft_reply_ar,
        task_id,outgoing_message_id,delivery_status,created_at,updated_at)
      VALUES ('fixture-id','fixture-mid','messenger',?,'anonymous','test','pricing','EMP-024','N','draft','receipt','provider-fixture',
        'sent_via_p2tech_messenger_api','2026-12-06','2026-12-06')`).bind(page).run();
    const tasks = new Map((await (await run('tasks')).json()).map(row => [row.id,row]));
    assert.equal(tasks.get('missing').result_stage,'unclassified_completion');
    assert.equal(tasks.get('corrupt').result_stage,'unclassified_completion');
    assert.equal(tasks.get('simulated').result_stage,'simulated_draft');
    assert.equal(tasks.get('qa').result_stage,'qa_rejected');
    assert.equal(tasks.get('analysis').result_stage,'internal_analysis');
    assert.equal(tasks.get('receipt').provider_receipt.id,'provider-fixture');
    assert.equal(tasks.get('receipt').result_stage,'provider_receipt_recorded');
    const { POLICY_RULES } = await load('functions/_founder-policies.js');
    const policyPath = 'founder/policies';
    const writePolicy = (key, overrides={}) => run(policyPath,{policy_id:'fixture-'+key,rule_key:key,
      employee_id:'EMP-024',workflow:'internal_task',priority:50,expected_version:0,
      original_instruction:'Founder fixture instruction',verification_requirement:'Observe the active version in the trace',...overrides});
    assert.equal((await run(policyPath,{policy_id:'unauthorized'},{})).status,401);
    const rules = new Map();
    for (const key of Object.keys(POLICY_RULES)) {
      const response=await writePolicy(key);
      const body=await response.json();
      assert.equal(response.status,201,JSON.stringify(body));
      rules.set(key,body.policy);
    }
    const updated=await (await writePolicy('privacy',{expected_version:1,priority:60})).json();
    assert.equal(updated.policy.supersedes_id,rules.get('privacy').correction_id);
    rules.set('privacy',updated.policy);
    assert.equal((await writePolicy('privacy',{expected_version:1})).status,409);
    assert.equal((await writePolicy('privacy',{expected_version:2,employee_id:'EMP-015'})).status,409);
    const stamp=new Date().toISOString();
    await DB.prepare(`INSERT INTO p2tech_founder_policy_versions
      (tenant_id,policy_id,correction_id,rule_key,original_instruction,approved_rule,employee_id,workflow,priority,effective_at,version,verification_requirement,recorded_at)
      VALUES ('different-tenant','foreign-privacy','COR-FOREIGN','privacy','private foreign source',?,'EMP-024','internal_task',100,?,1,'test',?)`)
      .bind(POLICY_RULES.privacy,stamp,stamp).run();
    env.GEMINI_API_KEY='fixture-model';
    Object.assign(env,{ P2TECH_GEMINI_METER:'enforce', P2TECH_GEMINI_DAILY_ATTEMPTS:'30',
      P2TECH_GEMINI_ZERO_COST_MODELS:'gemini-3.5-flash-lite,gemini-3.8-flash,gemini-3.6-flash',
      P2TECH_GEMINI_ZERO_COST_ATTESTED:'true' });
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
    let seenPrompt='';
    globalThis.fetch=async (input,init) => {
      assert.equal(new URL(input).hostname,'generativelanguage.googleapis.com');
      assert.equal(init.redirect,'manual');
      seenPrompt=JSON.parse(init.body).system_instruction.parts[0].text;
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'هرتّب تحليل الطلبات داخليًا وأرفق الدليل قبل المراجعة.'}]}}],
        usageMetadata:{promptTokenCount:10,candidatesTokenCount:10,totalTokenCount:20}});
    };
    const corrected=await (await run('tasks',{assigned_employee_id:'EMP-024',objective:'راجع ترتيب طلبات الدعم'})).json();
    assert.equal(corrected.output.founder_policies.length,8);
    for (const [key,rule] of rules) {
      assert.ok(seenPrompt.includes(rule.correction_id));
      assert.ok(seenPrompt.includes(POLICY_RULES[key]));
      assert.ok(corrected.output.founder_policies.some(entry=>entry.correction_id===rule.correction_id && entry.version===rule.version));
    }
    assert.equal(seenPrompt.includes(updated.policy.supersedes_id),false);
    assert.equal(seenPrompt.includes('COR-FOREIGN'),false);
    assert.equal(seenPrompt.includes('Fixture Clothes'),false);
    assert.equal(corrected.output.founder_policies.find(row=>row.rule_key==='privacy').effect,'reduced_prompt_context');
    const other=await (await run('tasks',{assigned_employee_id:'EMP-015',objective:'راجع حالة تجريبية مختلفة'})).json();
    assert.deepEqual(other.output.founder_policies,[]);
    await DB.prepare('DELETE FROM p2tech_provider_requests').run();
    const { fetchGemini } = await load('functions/_gemini-meter.js');
    const meterEnv={...env,P2TECH_GEMINI_METER:'enforce',P2TECH_GEMINI_DAILY_ATTEMPTS:'3',
      P2TECH_GEMINI_ZERO_COST_MODELS:'gemini-3.5-flash-lite',P2TECH_GEMINI_ZERO_COST_ATTESTED:'true'};
    await DB.prepare("UPDATE system_controls SET value='false' WHERE key='emergency_stop'").run();
    const init={method:'POST',body:JSON.stringify({fixture:'private prompt value'})};
    let providerAttempts=0;
    globalThis.fetch=async (url,request)=>{
      providerAttempts++;
      assert.equal(new URL(url).search,'');
      assert.equal(request.headers.get('x-goog-api-key'),'fixture-model');
      if (providerAttempts===1) return Response.json({error:{code:429}},{status:429});
      if (providerAttempts===2) {
        return Response.json({responseId:'provider-receipt-2',candidates:[{finishReason:'STOP'}],
          usageMetadata:{promptTokenCount:11,candidatesTokenCount:0,thoughtsTokenCount:7,totalTokenCount:18}});
      }
      throw new Error('provider timeout fixture');
    };
    const meteredCall = (override={},retry=0,model='gemini-3.5-flash-lite') => fetchGemini({...meterEnv,...override},model,init,
      {workflow:'fixture_employee_task',employeeId:'EMP-024',taskId:'TSK-FIXTURE-01',retry});
    assert.equal((await meteredCall({P2TECH_GEMINI_ZERO_COST_ATTESTED:'false'})).status,403);
    assert.equal((await meteredCall({},0,'gemini-3.8-flash')).status,403);
    assert.equal((await meteredCall({DB:{prepare(){throw new Error('unavailable');}}})).status,503);
    assert.equal(providerAttempts,0);
    assert.equal((await meteredCall()).status,429);
    assert.equal((await meteredCall({},1)).status,200);
    assert.equal((await api({request:request('voice/ephemeral-token',{}),env:meterEnv})).status,200);
    assert.equal(providerAttempts,2);
    const concurrent = await Promise.allSettled([meteredCall({},2),meteredCall({},2)]);
    assert.equal(concurrent.filter(entry=>entry.status==='rejected').length,1);
    assert.equal(concurrent.find(entry=>entry.status==='fulfilled').value.status,429);
    assert.equal(providerAttempts,3);
    const receipts=(await DB.prepare('SELECT * FROM p2tech_provider_requests ORDER BY retry_count').all()).results;
    assert.deepEqual(receipts.map(r=>r.status),['provider_http_failure','provider_response','network_failure']);
    assert.deepEqual(receipts.map(r=>r.input_tokens),[null,11,null]);
    assert.deepEqual(receipts.map(r=>r.output_tokens),[null,0,null]);
    assert.equal(receipts[1].provider_request_id,'provider-receipt-2');
    assert.ok(receipts.every(r=>r.task_id==='TSK-FIXTURE-01' && r.employee_id==='EMP-024' && r.actual_cost_micros===null));
    assert.equal(JSON.stringify(receipts).includes('private prompt value'),false);
    assert.equal((await run('finance/provider-usage',null,{})).status,401);
    const usage=await (await api({request:request('finance/provider-usage'),env:meterEnv})).json();
    assert.equal(usage.requests,3);
    assert.equal(usage.token_receipts,1);
    assert.equal(usage.failures,2);
    assert.equal(usage.actual_cost_micros,null);
    assert.equal(usage.actual_cost_source,'unreconciled');
    await DB.prepare("UPDATE system_controls SET value='true' WHERE key='emergency_stop'").run();
    assert.equal((await meteredCall({P2TECH_GEMINI_DAILY_ATTEMPTS:'4'})).status,429);
    assert.equal(providerAttempts,3);
    console.log('D1 fixtures passed: T05 evidence scope, T06 scoped analytics, T10/T14 commercial case, T15 scoped correction rules, T16 provider receipts and quota, and T19 attribution without outbound delivery.');
  } finally {
    globalThis.fetch = nativeFetch;
    await mf.dispose();
  }
})().catch(error => { console.error(error); process.exitCode=1; });
