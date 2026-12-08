const MODEL = /^gemini-[a-z0-9.-]{3,64}$/;
const REFERENCE = /^[a-zA-Z0-9_.:-]{1,130}$/;
const BUSINESS_DATE = new Intl.DateTimeFormat('sv-SE', { timeZone:'Africa/Cairo', dateStyle:'short' });
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/';
const boundedId = value => typeof value === 'string' && REFERENCE.test(value) ? value : null;
const tokens = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const denied = (code, status = 403) => Response.json({ code }, { status });

export function geminiMeterEnabled(env) {
  return env?.P2TECH_GEMINI_METER === 'enforce';
}

export async function fetchGemini(env, model, init, context = {}) {
  if (!env?.GEMINI_API_KEY || !MODEL.test(model)) return denied('PROVIDER_NOT_CONFIGURED',503);
  const headers = new Headers(init.headers);
  headers.set('x-goog-api-key',env.GEMINI_API_KEY);
  const url = ENDPOINT + model + ':generateContent';
  // Do not forward credentials on redirects; manual works on the deployed compatibility date.
  const request = { ...init, headers, redirect:'manual', signal:init.signal || AbortSignal.timeout(15000) };
  if (!geminiMeterEnabled(env)) return denied('PROVIDER_METER_REQUIRED',503);

  const authorized = String(env.P2TECH_GEMINI_ZERO_COST_MODELS || '').split(',').map(name=>name.trim());
  const limit = Number(env.P2TECH_GEMINI_DAILY_ATTEMPTS || '');
  const db = env.DB;
  if (!db || env.P2TECH_GEMINI_ZERO_COST_ATTESTED !== 'true' || !authorized.includes(model) ||
      !Number.isSafeInteger(limit) || limit < 1 || limit > 150) return denied('UNAPPROVED_PROVIDER_CONFIGURATION');
  if (typeof init.body !== 'string' || new TextEncoder().encode(init.body).length > 131072) {
    return denied('PROVIDER_CONTEXT_TOO_LARGE',413);
  }

  const now = new Date();
  const day = BUSINESS_DATE.format(now);
  const id = crypto.randomUUID();
  let reserved;
  try {
    reserved = await db.prepare(`INSERT INTO p2tech_provider_requests
      (id,date_cairo,provider,model,workflow,employee_id,task_id,retry_count,status,quota_units,cost_basis,started_at)
      SELECT ?,?,'gemini',?,?,?,?,?,'reserved',1,'free_project_attestation',?
      WHERE (SELECT COUNT(*) FROM p2tech_provider_requests WHERE date_cairo=? AND provider='gemini') < ?
      AND EXISTS(SELECT 1 FROM system_controls WHERE key='emergency_stop' AND value='false')
      RETURNING id`).bind(id,day,model,boundedId(context.workflow) || 'internal',
        boundedId(context.employeeId),boundedId(context.taskId),tokens(context.retry) ?? 0,
        now.toISOString(),day,limit).first();
  } catch {
    return denied('PROVIDER_LEDGER_UNAVAILABLE',503);
  }
  if (!reserved) return denied('PROVIDER_DAILY_LIMIT_OR_STOP',429);

  let response;
  let payload;
  let status = 'network_failure';
  try {
    response = await fetch(url,request);
    payload = await response.clone().json().catch(()=>null);
    if (!response.ok) status = 'provider_http_failure';
    else if (!payload?.candidates?.length) status = 'no_candidate';
    else if (payload.candidates.every(candidate => !candidate.finishReason || candidate.finishReason === 'STOP')) status = 'provider_response';
    else status = 'incomplete_provider_response';
  } finally {
    const usage = payload?.usageMetadata;
    const providerId = boundedId(payload?.responseId) || boundedId(response?.headers.get('x-request-id'));
    try {
      await db.prepare(`UPDATE p2tech_provider_requests SET provider_request_id=?,status=?,http_status=?,
        input_tokens=?,output_tokens=?,thinking_tokens=?,total_tokens=?,estimated_cost_micros=0,completed_at=?
        WHERE id=? AND status='reserved'`).bind(providerId,status,response?.status ?? null,
        tokens(usage?.promptTokenCount),tokens(usage?.candidatesTokenCount),tokens(usage?.thoughtsTokenCount),
        tokens(usage?.totalTokenCount),new Date().toISOString(),id).run();
    } catch {
      // A reservation still counts against the daily budget if final status could not be saved.
    }
  }
  return response;
}

export async function readGeminiUsage(db, day = BUSINESS_DATE.format(Date.now())) {
  const row = await db.prepare(`SELECT COUNT(*) AS requests,
    SUM(CASE WHEN completed_at IS NULL THEN 1 ELSE 0 END) AS pending_receipts,
    SUM(CASE WHEN status IN ('network_failure','provider_http_failure','no_candidate','incomplete_provider_response') THEN 1 ELSE 0 END) AS failures,
    COUNT(total_tokens) AS token_receipts,
    SUM(input_tokens) AS recorded_input_tokens, SUM(output_tokens) AS recorded_output_tokens,
    SUM(thinking_tokens) AS recorded_thinking_tokens, SUM(total_tokens) AS recorded_total_tokens,
    SUM(estimated_cost_micros) AS estimated_cost_micros, SUM(actual_cost_micros) AS actual_cost_micros
    FROM p2tech_provider_requests WHERE date_cairo=? AND provider='gemini'`).bind(day).first();
  return { date_cairo:day,provider:'gemini',...row,actual_cost_source:'unreconciled',coverage:'metered_requests_only' };
}
