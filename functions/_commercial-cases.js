import { readFinancialReceipts } from './_financial-receipts.js';

const steps = [
  'intake', 'qualified', 'demo_ready', 'qa_accepted', 'proposal_received', 'offer_accepted', 'payment_verified', 'onboarded', 'delivered',
];
const owners = {
  intake: 'EMP-007', qualified: 'EMP-015', demo_ready: 'EMP-028', qa_accepted: 'EMP-016',
  proposal_received: 'EMP-016', offer_accepted: 'EMP-027', payment_verified: 'EMP-023', onboarded: 'EMP-024',
};
const REF = /^[a-zA-Z0-9_.:/-]{4,120}$/;
const TRANSITION = /^[a-zA-Z0-9_-]{12,80}$/;
const WEB_LEAD = /^WEB-[a-f0-9-]{36}$/i;
const PILOT_DEMO = '/demos/p2tech-clothing-catalog';
const SCOPE = 'clothing_catalog_and_enquiry';

function queuedWork(db, row, constraint, stamp) {
  const owner = owners[row.stage];
  if (!owner) return null;
  return db.prepare(`INSERT OR IGNORE INTO tasks
    (id,assigned_employee_id,requester_employee_id,department,worker_group,objective,output_json,
     completion_evidence,dependency_task_ids_json,status,created_at,updated_at)
    SELECT ?,?,'FOUNDER','Commercial Pilot','Inbound',?,?,'','[]','QUEUED',?,?
    WHERE EXISTS(SELECT 1 FROM p2tech_commercial_cases WHERE id=? AND last_event_id=?)`)
    .bind('CASE-WORK-' + row.last_event_id, owner, `راجع خطوة ${row.stage} لحالة ${row.id} وقدّم إثبات الخطوة التالية.`,
      JSON.stringify({ case_id:row.id, execution_scope:'internal_handoff', source:constraint }),
      stamp, stamp, row.id, row.last_event_id);
}

async function leadForCase(db, leadId) {
  const row = await db.prepare('SELECT data_json FROM leads_runtime WHERE id=?').bind(leadId).first();
  if (!row) return null;
  try {
    const lead = JSON.parse(row.data_json);
    if (lead.source_engine !== 'Website Contact' || lead.consent_status !== 'opted_in' ||
      lead.consent_scope !== 'this_inquiry_only' || lead.industry !== 'ملابس وأزياء') return null;
    return lead;
  } catch {
    return null;
  }
}

export async function openCommercialCase(db, { lead_id }, stamp = new Date().toISOString()) {
  if (!WEB_LEAD.test(lead_id || '')) return { status:400, code:'invalid_website_lead' };
  const lead = await leadForCase(db, lead_id);
  if (!lead) return { status:403, code:'eligible_clothing_inquiry_required' };
  const id = 'CASE-' + lead_id;
  const eventId = lead_id + '-intake';
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO p2tech_commercial_cases
      (id,lead_id,stage,version,last_event_id,created_at,updated_at) VALUES (?,?,'intake',0,?,?,?)`)
      .bind(id, lead_id, eventId, stamp, stamp),
    db.prepare(`INSERT OR IGNORE INTO p2tech_case_events (id,case_id,stage,version,evidence_json,recorded_at)
      SELECT ?,?,'intake',0,?,? WHERE EXISTS(SELECT 1 FROM p2tech_commercial_cases WHERE id=? AND last_event_id=?)`)
      .bind(eventId, id, JSON.stringify({ lead_id, consent_scope:lead.consent_scope, attribution:lead.attribution || {} }), stamp, id, eventId),
    queuedWork(db,{id,stage:'intake',last_event_id:eventId},'website_intake',stamp),
  ]);
  const saved = await readCommercialCase(db,id);
  return { status:200, case:saved };
}

export async function readCommercialCase(db, id) {
  const row = await db.prepare('SELECT * FROM p2tech_commercial_cases WHERE id=?').bind(id).first();
  if (!row) return null;
  const events = await db.prepare('SELECT id,stage,version,evidence_json,recorded_at FROM p2tech_case_events WHERE case_id=? ORDER BY version')
    .bind(id).all();
  return { ...row, next_owner:owners[row.stage] || null, timeline:events.results.map(({evidence_json,...event})=>({...event,evidence:JSON.parse(evidence_json)})) };
}

function matchesEvent(event, body) {
  if (!event || event.stage !== body.stage || event.version !== body.expected_version + 1) return false;
  const proposed = body.evidence || {};
  if (event.evidence.reference !== proposed.reference) return false;
  if (body.stage === 'proposal_received') {
    return ['scope','amount_piastre','delivery_business_days'].every(key => event.evidence[key] === proposed[key]);
  }
  return body.stage !== 'offer_accepted' || event.evidence.proposal_reference === proposed.proposal_reference;
}

export async function reconciledCasePayment(db,current,receiptRef) {
  const proposal=current.timeline.find(row=>row.stage==='proposal_received')?.evidence;
  if (!proposal || !receiptRef) return null;
  const paid=await db.prepare(`SELECT amount_piastre,occurred_on,proposal_ref,
    (SELECT COALESCE(SUM(r.amount_piastre),0) FROM financial_receipts r
      WHERE r.case_id=p.case_id AND r.proposal_ref=p.proposal_ref AND r.kind='refund') AS refunds
    FROM financial_receipts p WHERE p.source_ref=? AND p.case_id=? AND p.kind='payment'`)
    .bind(receiptRef,current.id).first();
  if (!paid || paid.proposal_ref !== proposal.reference) return null;
  const net=paid.amount_piastre-paid.refunds;
  if (net<proposal.amount_piastre) return null;
  const review=await readFinancialReceipts(db,paid.occurred_on.slice(0,7));
  return review.status==='FOUNDER_RECONCILED' ? {net_piastre:net} : null;
}

async function validateStageEvidence(db, current, body, origin) {
  const e = body.evidence || {};
  if (!REF.test(e.reference || '')) return null;
  const common = { reference:e.reference, recorded_by:'FOUNDER' };
  switch (body.stage) {
    case 'qualified':
      return await leadForCase(db, current.lead_id) ? common : null;
    case 'demo_ready': {
      const response = await fetch(new URL(PILOT_DEMO,origin), { redirect:'error', signal:AbortSignal.timeout(6000) }).catch(() => null);
      if (!response) return null;
      if (!response.ok || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) return null;
      // The single in-scope route is a static asset. No customer URL or redirect is fetched.
      if (!((await response.text()).includes('id="catalog"'))) return null;
      return {...common, path:PILOT_DEMO, checked_at:new Date().toISOString()};
    }
    case 'qa_accepted':
      return {...common, review_scope:'demo_functionality', checked_demo_event:current.last_event_id};
    case 'proposal_received':
      if (e.scope !== SCOPE || !Number.isSafeInteger(e.amount_piastre) || e.amount_piastre <= 0 ||
        e.amount_piastre > 1000000000 || !Number.isSafeInteger(e.delivery_business_days) ||
        e.delivery_business_days < 1 || e.delivery_business_days > 30) return null;
      return {...common, scope:e.scope, amount_piastre:e.amount_piastre, currency:'EGP',
        delivery_business_days:e.delivery_business_days};
    case 'offer_accepted': {
      const proposal = current.timeline.find(row=>row.stage==='proposal_received');
      return proposal && e.proposal_reference === proposal.evidence.reference
        ? {...common, proposal_reference:e.proposal_reference} : null;
    }
    case 'payment_verified':
    case 'onboarded': {
      const receiptRef = body.stage === 'payment_verified' ? e.reference : current.timeline.find(row=>row.stage==='payment_verified')?.evidence?.reference;
      return await reconciledCasePayment(db,current,receiptRef)
        ? {...common, payment_reference:receiptRef, reconciliation:'founder_statement_reconciled'} : null;
    }
    case 'delivered':
      return {...common, acceptance_scope:SCOPE};
    default:
      return null;
  }
}

export async function advanceCommercialCase(db, body, origin, stamp = new Date().toISOString()) {
  const { case_id, event_id, stage, expected_version } = body;
  if (!TRANSITION.test(event_id || '') || !Number.isSafeInteger(expected_version) ||
      !steps.includes(stage) || !String(case_id || '').startsWith('CASE-WEB-')) return { status:400, code:'invalid_transition' };
  const current = await readCommercialCase(db,case_id);
  if (!current) return { status:404, code:'case_not_found' };
  const reuse = current.timeline.find(event=>event.id===event_id);
  if (reuse) return matchesEvent(reuse, body)
    ? {status:200, case:current, replay:true} : {status:409, code:'event_id_conflict'};
  if (current.version!==expected_version || steps[steps.indexOf(current.stage)+1]!==stage) {
    return {status:409,code:'stage_or_version_conflict'};
  }
  const evidence = await validateStageEvidence(db,current,body,origin);
  if (!evidence) return {status:422,code:'required_evidence_missing'};
  const next = {id:case_id,stage,last_event_id:event_id};
  const work = queuedWork(db,next,'approved_case_handoff',stamp);
  try {
    await db.batch([
      db.prepare('UPDATE p2tech_commercial_cases SET stage=?,version=version+1,last_event_id=?,updated_at=? WHERE id=? AND version=?')
        .bind(stage,event_id,stamp,case_id,expected_version),
      db.prepare(`INSERT INTO p2tech_case_events (id,case_id,stage,version,evidence_json,recorded_at)
        SELECT ?,?,?,version,?,? FROM p2tech_commercial_cases WHERE id=? AND last_event_id=?`)
        .bind(event_id,case_id,stage,JSON.stringify(evidence),stamp,case_id,event_id),
      ...(work ? [work] : []),
    ]);
  } catch {
    const retry = await readCommercialCase(db,case_id);
    const observed = retry?.timeline.find(event=>event.id===event_id);
    if (matchesEvent(observed, body)) {
      return {status:200,case:retry,replay:true};
    }
    if (observed || (await db.prepare('SELECT id FROM p2tech_case_events WHERE id=?').bind(event_id).first())) {
      return {status:409,code:'event_id_conflict'};
    }
    throw new Error('commercial_case_write_failed');
  }
  const saved=await readCommercialCase(db,case_id);
  if (matchesEvent(saved?.timeline.find(event => event.id === event_id), body)) return {status:200,case:saved};
  return {status:409,code:'stage_or_version_conflict'};
}
