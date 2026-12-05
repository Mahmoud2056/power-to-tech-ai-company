import {SEED_DATA} from './_data.js';
import {cairoBounds} from './api/ops/daily-report.js';

const employeeId = n => 'EMP-' + String(n).padStart(3, '0');
const roleObjectives = [
  'operational state, assignments and corrective workflows', 'technical health and authorized recovery',
  'verified growth funnels and experiments', 'documented public buying-intent research', 'validated business discovery',
  'approved prices and cost estimates', 'evidence-based opportunity qualification', 'campaign planning and performance',
  'brand-supported Egyptian Arabic copy', 'professional visual assets', 'video, audio, captions and manifests',
  'content queues and verified publication', 'CRM stages, proposals and commercial progress',
  'eligible documented outreach', 'functional demonstrations', 'scoped proposals and eligible inquiries',
  'deterministic customer value', 'permitted follow-up and objections', 'evidence-backed partnerships',
  'authorized referral tracking', 'consent-bound customer reengagement', 'delivery milestones and acceptance',
  'authorized customer onboarding', 'eligible customer support', 'integration health and external receipts',
  'cloud quotas, backups and incidents', 'verified finance and budget limits', 'independent deliverable QA',
  'enforceable compliance and privacy', 'independent evidence audit', 'measured organic conversion',
  'authorized multichannel communications', 'permitted community and partnership research',
];
const roleIndex = new Map(SEED_DATA.employees.map(x => [x.id, x.role]));
const opsRoles = new Set([1, 22, 28, 30].map(employeeId));
const inquiryRoles = new Set([3, 13, 31].map(employeeId));
const knownIds = Array.from({length: 33}, (_, i) => employeeId(i + 1));
const known = new Set(knownIds);
const rolePrerequisites = new Map([
  [employeeId(12), 'publishing_authorization_not_bound'],
  [employeeId(14), 'outreach_authorization_not_bound'],
  [employeeId(21), 'reengagement_consent_not_bound'],
  [employeeId(23), 'tenant_provisioning_authorization_not_bound'],
  [employeeId(25), 'integration_credentials_not_bound'],
  [employeeId(27), 'financial_receipt_adapter_not_bound'],
  [employeeId(32), 'channel_authorization_not_bound'],
]);

const statusFields = Object.freeze(['queued', 'active', 'labeled_completed', 'blocked', 'other']);
const count = (row, keys) => {
  if (!row || keys.some(k => !Number.isSafeInteger(row[k]) || row[k] < 0)) return null;
  return Object.fromEntries(keys.map(k => [k, row[k]]));
};
const windowInput = Object.freeze({
  type: 'object', additionalProperties: false, required: Object.freeze(['days']),
  properties: Object.freeze({days: Object.freeze({enum: Object.freeze([1, 7, 30])})}),
});
const emptyInput = Object.freeze({type: 'object', additionalProperties: false});
const resultShape = fields => Object.freeze({
  type: 'object', additionalProperties: false, required: Object.freeze([...fields]),
  properties: Object.freeze(Object.fromEntries(fields.map(k => [k, Object.freeze({type:'integer', minimum:0})]))),
});
const taskCounts = `
  COUNT(CASE WHEN lower(status) IN ('queued','pending') THEN 1 END) AS queued,
  COUNT(CASE WHEN lower(status) IN ('in_progress','executing','running','waiting_review') THEN 1 END) AS active,
  COUNT(CASE WHEN lower(status) = 'completed' THEN 1 END) AS labeled_completed,
  COUNT(CASE WHEN lower(status) LIKE 'blocked%' OR lower(status)='failed' THEN 1 END) AS blocked,
  COUNT(CASE WHEN status IS NULL OR (lower(status) NOT IN ('queued','pending','in_progress','executing','running','waiting_review','completed','failed') AND lower(status) NOT LIKE 'blocked%') THEN 1 END) AS other`;
const boundDates = (now, days) => {
  const day = cairoBounds(now).day;
  const startDay = new Date(Date.parse(day + 'T00:00:00Z') - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  return [cairoBounds(Date.parse(startDay + 'T12:00:00Z')).start, new Date(now).toISOString()];
};
const taskAdapter = async ({db, employee, args, now}) => {
  const [start, end] = boundDates(now, args.days);
  const own = !!employee;
  const values = own ? [employee, start, end] : [start, end];
  const row = await db.prepare(`SELECT ${taskCounts} FROM tasks
    WHERE ${own ? 'assigned_employee_id = ? AND ' : ''}julianday(updated_at) >= julianday(?) AND julianday(updated_at) <= julianday(?)`).bind(...values).first();
  return count(row, statusFields);
};
const inquiryAdapter = async ({db, now}) => {
  const {start} = cairoBounds(now);
  const end = new Date(now).toISOString();
  const row = await db.prepare(`SELECT COUNT(*) AS inquiry_submissions FROM leads_runtime
   WHERE id LIKE 'WEB-%' AND julianday(created_at) >= julianday(?) AND julianday(created_at) <= julianday(?)
     AND CASE WHEN json_valid(data_json)<>1 THEN 0 ELSE (
       json_extract(data_json,'$.source_engine')='Website Contact'
       AND json_extract(data_json,'$.consent_scope')='this_inquiry_only'
       AND json_extract(data_json,'$.consent_status')='opted_in'
       AND julianday(json_extract(data_json,'$.consent_recorded_at')) IS NOT NULL
       AND julianday(json_extract(data_json,'$.consent_recorded_at')) <= julianday(created_at)
       AND COALESCE(json_extract(data_json,'$.is_test'),0)=0
     ) END`).bind(start,end).first();
  return count(row, ['inquiry_submissions']);
};
const tool = (allowed, inputSchema, fields, scope, execute) => Object.freeze({
  allowed, inputSchema, outputSchema: resultShape(fields), scope, execute,
  environment: 'pinned_pages_preview_only', cost: 'no_ai_credits_or_outbound_actions',
  approval: 'preview_feature_enablement_and_employee_auth_required',
  evidence: 'live_aggregate_read_and_ephemeral_result_digest_not_execution_completion',
});
const tools = Object.freeze({
  own_workload: tool(known, windowInput, statusFields, 'assigned_employee_id_from_verified_identity', ctx => taskAdapter(ctx)),
  company_workload: tool(opsRoles, windowInput, statusFields, 'organization_aggregate_no_task_content', ctx => taskAdapter({...ctx, employee: null})),
  website_inquiry_intake: tool(inquiryRoles, emptyInput, ['inquiry_submissions'], 'current_cairo_day_website_submissions_only_not_unique_leads', inquiryAdapter),
});
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const isInput = (name, input) => isObject(input) && (name === 'website_inquiry_intake'
  ? Object.keys(input).length === 0
  : Object.keys(input).length === 1 && Object.hasOwn(input, 'days') && [1,7,30].includes(input.days));

export function createEmployeeCapabilityGateway({db, authenticate, clock = Date.now} = {}) {
  async function principal(credentials) {
    if (typeof authenticate !== 'function') return null;
    let id;
    try { id = await authenticate(credentials); } catch { return null; }
    return typeof id === 'string' && known.has(id) && roleIndex.has(id) ? id : null;
  }
  const hasDb = typeof db?.prepare === 'function';
  return {
    async describe(credentials) {
      const id = await principal(credentials);
      if (!id) return {state: 'unauthorized'};
      const allowed = Object.entries(tools).filter(([,t]) => t.allowed.has(id)).map(([name,t]) => ({
        name, input_schema: t.inputSchema, output_schema: t.outputSchema, scope: t.scope,
        environment: t.environment, cost: t.cost, approval: t.approval, evidence: t.evidence,
        state: hasDb ? 'adapter_bound' : 'blocked', test_state: 'no_live_role_verification',
      }));
      const reason = rolePrerequisites.get(id);
      return {
        state: 'ok', employee: id, role: roleIndex.get(id),
        responsibility: roleObjectives[knownIds.indexOf(id)], tools: allowed,
        professional_workflow: {state: reason ? 'blocked' : 'not_implemented', ...(reason ? {reason} : {})},
        autonomous_role_ready: false,
      };
    },
    async execute(credentials, invocation) {
      const id = await principal(credentials);
      if (!id) return {state: 'unauthorized'};
      if (!isObject(invocation) || Object.keys(invocation).length !== 2 || !Object.hasOwn(invocation, 'tool') || !Object.hasOwn(invocation, 'input') ||
          typeof invocation.tool !== 'string' || !Object.hasOwn(tools, invocation.tool)) return {state:'denied'};
      const name = invocation.tool;
      const adapter = tools[name];
      if (!adapter.allowed.has(id)) return {state: 'denied'};
      if (!isInput(name, invocation.input)) return {state: 'invalid_input'};
      const now = clock();
      if (!hasDb || !Number.isSafeInteger(now)) return {state: 'unavailable'};
      let result;
      try {
        let timer;
        try {
          // The underlying read may finish after the deadline; it cannot mutate D1.
          result = await Promise.race([
            adapter.execute({db, employee:id, args: {...invocation.input}, now}),
            new Promise(resolve => { timer = setTimeout(() => resolve(null), 4000); }),
          ]);
        } finally { clearTimeout(timer); }
        if (!result || clock() - now > 4000) return {state:'unavailable'};
        const observedAt = new Date(now).toISOString();
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([name,id,observedAt,invocation.input,result])));
        return {
          state:'ok', employee: id, tool: name, result,
          evidence: {type: 'ephemeral_database_read', captured_at: observedAt,
            digest: Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2,'0')).join(''),
            external_action: false, proves_completed_work: false},
        };
      } catch { return {state:'unavailable'}; }
    },
  };
}

export async function authenticateEmployeeBearer(header, hashConfig) {
  const m = /^Bearer ([A-Za-z0-9_-]{43,128})$/.exec(typeof header === 'string' && header.length <= 135 ? header : '');
  if (!m || typeof hashConfig !== 'string' || hashConfig.length > 4096) return null;
  const raw = JSON.parse(hashConfig);
  if (!isObject(raw) || Object.keys(raw).some(id => !known.has(id) || typeof raw[id] !== 'string' || !/^[a-f0-9]{64}$/.test(raw[id]))) return null;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1])));
  const matching = Object.entries(raw).filter(([, stored]) => h.reduce((diff,b,i) => diff | (b ^ Number.parseInt(stored.slice(i*2,i*2+2),16)),0) === 0);
  return matching.length === 1 ? matching[0][0] : null;
}
