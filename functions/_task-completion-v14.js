// V14: derive task outcome without rewriting historical rows or trusting their claims.
export const TASK_COMPLETION_STATES = Object.freeze([
  'BACKLOG', 'READY', 'ASSIGNED', 'IN_PROGRESS', 'ANALYSIS_READY', 'DRAFT_READY',
  'AWAITING_APPROVAL', 'EXECUTING', 'EXECUTED', 'IN_REVIEW', 'CHANGES_REQUESTED',
  'VERIFYING', 'VERIFIED_DONE', 'BLOCKED', 'FAILED',
]);
const STATES = new Set(TASK_COMPLETION_STATES);
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{2,119}$/;
const EMP = /^EMP-(00[1-9]|0[12][0-9]|03[0-3])$/;
const DIGEST = /^[a-f0-9]{64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KNOWN_TERMINAL = new Set(['COMPLETED', 'DONE', 'VERIFIED_DONE']);
const ANALYSIS = new Set(['analysis_only', 'internal_analysis']);
const DRAFT = new Set(['draft_only', 'internal_draft']);
const external = new Set(['publishing', 'sales', 'financial']);
const approvedReview = { executive: 'EMP-001', quality: 'EMP-028', compliance: 'EMP-029', verification: 'EMP-030' };
const out = (historical_status, effective_status, verified_scope, reason) => ({
  historical_status, effective_status, verified_scope,
  external_execution_verified: effective_status === 'VERIFIED_DONE' && verified_scope === 'external',
  reason,
});
const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function decode(v) {
  if (typeof v === 'string' && v.length <= 1_000_000) {
    try { return JSON.parse(v); } catch { return null; }
  }
  return v;
}
function date(v) {
  if (typeof v !== 'string' || !DAY.test(v)) return false;
  const t = Date.parse(v + 'T00:00:00.000Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
}
function stamp(v) {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) && new Date(t).toISOString() === v ? t : null;
}
const nonblank = (v, max = 500) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const id = v => typeof v === 'string' && ID.test(v);
const deny = new Set(['failed', 'fail', 'rejected', 'qa_rejected', 'changes_requested', 'blocked', 'denied']);
function failedQa(output) {
  const verdict = x => typeof x === 'string' && deny.has(x.trim().toLowerCase());
  return output.qa_gate_passed === false || verdict(output.qa_status) || verdict(output.qa_verdict) ||
    verdict(output.qa?.status) || verdict(output.qa?.verdict) ||
    output.qa?.passed === false || verdict(output.mode) ||
    (Array.isArray(output.qa_violations) && output.qa_violations.length > 0);
}
function actionableEvidence(type, checks) {
  if (!obj(checks) || checks.actionPerformed !== true) return false;
  switch (type) {
    case 'research': return id(checks.sourceRef) && date(checks.sourceDate) && nonblank(checks.relevantExtract) && checks.findingsReviewed === true;
    case 'design': return id(checks.artifactRef) && checks.artifactAccessible === true && checks.previewReviewed === true;
    case 'video': return id(checks.artifactRef) && id(checks.manifestRef) && checks.artifactAccessible === true &&
      checks.playable === true && checks.captionAudioAlignmentVerified === true && checks.editorialApproved === true &&
      ['independent_editor', 'authorized_human'].includes(checks.editorialSource);
    case 'publishing': return id(checks.publicationRef) && checks.providerState === 'published';
    case 'analytics': return id(checks.metricRef) && id(checks.sourceRef) && id(checks.pageRef) && date(checks.sourceDate) &&
      date(checks.periodStart) && date(checks.periodEnd) && checks.periodStart <= checks.periodEnd &&
      checks.sourceDate >= checks.periodEnd && Number.isFinite(checks.metricValue);
    case 'sales': return id(checks.transitionRef) && id(checks.commercialEvidenceRef) &&
      nonblank(checks.fromStage, 40) && nonblank(checks.toStage, 40) && checks.fromStage !== checks.toStage;
    case 'financial': return id(checks.transactionRef) && id(checks.sourceRef) && checks.sourceApproved === true;
    default: return false;
  }
}
// ledger MUST be a narrowly bound trusted repository. Neither task.output nor a model,
// request body, or client-provided callback may be used as a ledger/expected target.
function validateLedger(task, proof, target, now) {
  if (!obj(proof) || !Array.isArray(proof.events) || !obj(proof.target) || proof.taskId !== task.id ||
      typeof proof.artifactDigest !== 'string' || !DIGEST.test(proof.artifactDigest)) return 'trusted_proof_missing';
  if (!['research', 'design', 'video', 'publishing', 'analytics', 'sales', 'financial'].includes(proof.type))
    return 'unknown_evidence_type';
  const isExternal = external.has(proof.type);
  const isAnalytics = proof.type === 'analytics';
  const phases = isExternal
    ? ['creation', 'executive', 'quality', 'compliance', 'execution', 'verification']
    : ['creation', 'quality', 'verification'];
  if (proof.events.length !== phases.length) return 'required_independent_records_missing';
  if (isExternal || isAnalytics) {
    if (!obj(target) || !id(target.accountId) || !id(target.assetId) || target.environment !== 'production')
      return 'expected_target_missing';
    if (['accountId', 'assetId', 'environment'].some(k => proof.target[k] !== target[k]))
      return 'wrong_account_asset_or_environment';
  }
  const actors = new Set(), execs = new Set(), receipts = new Set();
  const start = stamp(task.created_at);
  let previous = start, executed, verified;
  if (start === null || !Number.isSafeInteger(now)) return 'invalid_task_time';
  for (let i = 0; i < phases.length; i++) {
    const e = proof.events[i], phase = phases[i], when = stamp(e?.recordedAt);
    if (!obj(e) || e.phase !== phase || typeof e.employeeId !== 'string' || !EMP.test(e.employeeId) ||
        !id(e.recordId) || !id(e.runId) || e.taskId !== task.id || e.artifactDigest !== proof.artifactDigest ||
        when === null || when < previous || when > now) return 'invalid_or_stale_evidence_record';
    if (deny.has(String(e.verdict).toLowerCase())) return 'independent_review_failed';
    if (e.verdict !== 'pass') return 'evidence_not_affirmative';
    if (actors.has(e.employeeId) || execs.has(e.runId) || receipts.has(e.recordId) ||
        (approvedReview[phase] && e.employeeId !== approvedReview[phase]) ||
        (phase === 'creation' && e.employeeId !== task.assigned_employee_id)) return 'independence_not_verified';
    actors.add(e.employeeId); execs.add(e.runId); receipts.add(e.recordId);
    previous = when;
    if ((isExternal || isAnalytics) && (phase === 'execution' || phase === 'verification')) {
      if (e.accountId !== proof.target.accountId || e.assetId !== proof.target.assetId ||
          e.environment !== proof.target.environment) return 'wrong_account_asset_or_environment';
    }
    if (phase === 'execution') executed = e;
    if (phase === 'verification') verified = e;
  }
  if (!actionableEvidence(proof.type, verified?.checks) || (isAnalytics && (verified.checks.pageRef !== target.assetId || verified.origin !== 'authoritative_readback')))
    return 'task_type_evidence_incomplete';
  if (isExternal && (executed?.origin !== 'signed_execution_receipt' || verified?.origin !== 'authoritative_readback' ||
      !id(executed.actionRef) || executed.actionRef !== verified.actionRef ||
      executed.actionRef !== verified.checks[{publishing:'publicationRef',sales:'transitionRef',financial:'transactionRef'}[proof.type]]))
    return 'missing_independent_readback';
  return 'verified';
}
export function classifyTaskCompletion(row, { ledger = null, expectedTarget = null, dependencyStates = null, now = Date.now() } = {}) {
  if (!obj(row) || !id(row.id)) return out(null, 'BLOCKED', 'none', 'invalid_task');
  const historical = typeof row.status === 'string' ? row.status : null;
  const legacy = historical?.trim().toUpperCase() ?? '';
  const payload = decode(row.output_json ?? row.output);
  const output = obj(payload) ? payload : {};
  const scope = typeof output.execution_scope === 'string' ? output.execution_scope.trim().toLowerCase() : '';
  const depRaw = row.dependency_task_ids_json ?? row.dependency_task_ids ?? [];
  const dependencies = decode(depRaw);

  if (legacy === 'FAILED') return out(historical, 'FAILED', 'none', 'task_failed');
  if (failedQa(output)) return out(historical, legacy === 'CHANGES_REQUESTED' ? legacy : 'BLOCKED', 'none', 'qa_rejected');
  if (legacy === 'BLOCKED') return out(historical, 'BLOCKED', 'none', 'task_blocked');
  if (Array.isArray(output.unmet_dependency_task_ids) && output.unmet_dependency_task_ids.length)
    return out(historical, 'BLOCKED', 'none', 'dependency_not_verified');
  if (!Array.isArray(dependencies) || dependencies.length > 32 || dependencies.some(x => !id(x)))
    return out(historical, 'BLOCKED', 'none', 'dependencies_invalid');
  if (dependencies.some(x => x === row.id || !obj(dependencyStates) || !Object.hasOwn(dependencyStates,x) ||
      dependencyStates[x]?.effective_status !== 'VERIFIED_DONE'))
    return out(historical, 'BLOCKED', 'none', 'dependency_not_verified');
  if (KNOWN_TERMINAL.has(legacy)) {
    if (ANALYSIS.has(scope)) return out(historical, 'ANALYSIS_READY', 'analysis', 'historical_internal_analysis');
    if (DRAFT.has(scope)) return out(historical, 'DRAFT_READY', 'draft', 'historical_internal_draft');
    if (scope === 'attempt_only') return out(historical, 'BLOCKED', 'none', 'attempt_not_completion');
    if (!ledger) return out(historical, 'VERIFYING', 'none', scope ? 'trusted_proof_missing' : 'historical_scope_not_recorded');
    const result = validateLedger(row, ledger, expectedTarget, now);
    if (result !== 'verified') return out(historical, 'BLOCKED', 'none', result);
    return out(historical, 'VERIFIED_DONE', external.has(ledger.type) ? 'external' : 'internal', 'verified_evidence');
  }
  if (legacy === 'QUEUED' || legacy === 'PENDING') return out(historical, 'BACKLOG', 'none', 'nonterminal');
  return out(historical, STATES.has(legacy) ? legacy : 'BLOCKED', 'none', STATES.has(legacy) ? 'nonterminal' : 'unknown_historical_status');
}
// Read-only reporting: cannot prove external work until trusted, typed receipt repositories
// are integrated. Exposes outcomes, not task objectives, model output, or customer data.
export async function readTaskCompletionPage(db, { afterId = null, limit = 50 } = {}) {
  if (!db?.prepare || (afterId !== null && !id(afterId)) || !Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new TypeError('Invalid read-only task completion query');
  const stmt = db.prepare('SELECT id, assigned_employee_id, status, output_json, dependency_task_ids_json, created_at FROM tasks WHERE id > ? ORDER BY id LIMIT ?');
  const result = await stmt.bind(afterId ?? '', limit + 1).all();
  if (!Array.isArray(result?.results)) throw new Error('Task completion records unavailable');
  const items = result.results.slice(0,limit).map(row => ({ id: row.id, ...classifyTaskCompletion(row) }));
  return { items, next: result.results.length > limit ? items.at(-1)?.id ?? null : null };
}
