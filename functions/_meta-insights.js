import { P2TECH_PAGE_ID, META_GRAPH_V27, verifyP2TechPageIdentity } from './_p2tech-channels.js';

export const META_REPORT_TIMEZONE = 'Africa/Cairo';
const ONE_DAY = 24 * 60 * 60 * 1000;
const RETENTION = 30;
const definitions = {
  page: {
    page_media_view: 'content_displays_and_plays',
    page_total_media_view_unique: 'unique_media_viewers',
    page_video_view_time: 'video_watch_time_ms',
  },
  post: {
    post_media_view: 'post_displays_and_plays',
    post_total_media_view_unique: 'unique_post_viewers',
  },
  reel: {
    fb_reels_total_plays: 'reel_plays_including_replays',
    post_video_view_time: 'reel_watch_time_ms_including_replays',
  },
};
const identifier = /^\d{5,30}$/;
const suiteRef = /^[a-zA-Z0-9_.:/-]{4,120}$/;
const count = value => Number.isSafeInteger(value) && value >= 0;

export function cairoDate(epoch = Date.now()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: META_REPORT_TIMEZONE, dateStyle: 'short' }).format(epoch);
}

function localMidnight(day) {
  const base = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(base)) return null;
  const fields = new Intl.DateTimeFormat('en', {
    timeZone: META_REPORT_TIMEZONE, timeZoneName: 'longOffset',
  }).formatToParts(base);
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(fields.find(p => p.type === 'timeZoneName')?.value || '');
  if (!match) return null;
  const offset = (parseInt(match[2],10) * 60 + parseInt(match[3],10)) * (match[1] === '+' ? 1 : -1);
  const result = base - offset * 60000;
  const starts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: META_REPORT_TIMEZONE, dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23',
  }).format(result);
  // Time-zone changes can skip midnight. Reject the ambiguous day instead of relabeling the report.
  return starts === day + ' 00:00' ? result : null;
}

export function validateMetaReport(body, now = Date.now()) {
  const day = body?.date;
  const kind = body?.kind || 'page';
  if (!Object.hasOwn(definitions, kind) || typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const dayMs = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(dayMs) || new Date(dayMs).toISOString().slice(0,10) !== day ||
      day >= cairoDate(now) || dayMs < now - RETENTION * ONE_DAY) return null;
  const id = body.object_id || (kind === 'page' ? P2TECH_PAGE_ID : '');
  if (kind === 'page' ? id !== P2TECH_PAGE_ID
      : kind === 'post' ? !(typeof id === 'string' && id.startsWith(P2TECH_PAGE_ID + '_') && identifier.test(id.split('_')[1] || '') && id.split('_').length === 2)
      : !identifier.test(id)) return null;
  const start = localMidnight(day);
  const end = localMidnight(new Date(dayMs + ONE_DAY).toISOString().slice(0,10));
  if (start === null || end === null || end <= start) return null;
  return { kind, id, day, start: start / 1000, end: end / 1000, timezone: META_REPORT_TIMEZONE };
}

function graphError(status, code) {
  if (code === 190 || status === 401) return 'PAGE_TOKEN_REQUIRED_OR_INVALID';
  if (code === 10 || code === 200 || status === 403) return 'MISSING_INSIGHTS_PERMISSION';
  if (code === 100) return 'METRIC_OR_REQUEST_UNSUPPORTED';
  if (code === 4 || code === 17 || status === 429) return 'RATE_LIMITED';
  return 'GRAPH_REQUEST_FAILED';
}

async function graph(token, path, params) {
  try {
    const url = new URL(META_GRAPH_V27 + '/' + path);
    url.search = new URLSearchParams(params).toString();
    const result = await fetch(url, { headers: { Authorization: 'Bearer ' + token },
      redirect: 'error', signal: AbortSignal.timeout(8000) });
    const data = await result.json().catch(() => ({}));
    if (!result.ok || data.error) {
      const code = Number.isSafeInteger(data.error?.code) ? data.error.code : null;
      return { problem: graphError(result.status, code), provider_code: code };
    }
    return data;
  } catch {
    return { problem: 'GRAPH_UNREACHABLE' };
  }
}

async function readMetric(token, report, name, unit) {
  const isPage = report.kind === 'page';
  const period = isPage ? 'day' : 'lifetime';
  const edge = report.kind === 'reel' ? 'video_insights' : 'insights';
  const data = await graph(token, report.id + '/' + edge, { metric: name, period,
    ...(isPage ? { since: report.start, until: report.end } : {}) });
  const matching = Array.isArray(data.data) && data.data.find(row => row.name === name && row.period === period);
  const values = Array.isArray(matching?.values) ? matching.values : [];
  const value = isPage ? values.find(row => Date.parse(row.end_time) === report.end * 1000) : values.at(-1);
  const observed = isPage && !value ? values.map(row => Date.parse(row.end_time))
    .filter(Number.isFinite).slice(0,3).map(ms => new Date(ms).toISOString()) : [];
  return { name, unit, period,
    value: count(value?.value) ? value.value : null,
    ...(count(value?.value) ? { provider_end_time: value.end_time || null } :
      { problem: data.problem || (observed.length ? 'PROVIDER_PERIOD_NOT_ALIGNED' : 'NO_VALUE_FOR_REQUESTED_PERIOD'),
        provider_code: data.provider_code ?? null, ...(observed.length ? { observed_provider_end_times:observed } : {}) }),
  };
}

function outcome(report, metrics, extra = {}) {
  return {
    status: metrics.some(metric => count(metric.value)) ? 'values_available' : 'unavailable',
    page_id: P2TECH_PAGE_ID,
    object_id: report.id,
    kind: report.kind,
    report_date: report.day,
    coverage: report.kind === 'page' ? 'cairo_calendar_day' : 'lifetime_snapshot',
    timezone: report.timezone,
    source: 'meta_graph_v27',
    metrics,
    fallback: 'Business Suite export; preserve its reporting period and labels.',
    ...extra,
  };
}

export async function collectMetaInsights(env, report) {
  const token = env?.P2TECH_INSIGHTS_PAGE_TOKEN || env?.P2TECH_PAGE_ACCESS_TOKEN;
  if (!token) return outcome(report, [], { problem: 'PAGE_TOKEN_REQUIRED' });
  const identity = await verifyP2TechPageIdentity(token);
  if (!identity.ok) return outcome(report, [], { problem: identity.reason });
  if (report.kind !== 'page') {
    const asset = await graph(token, report.id, { fields: 'id,from' });
    if (asset.id !== report.id || String(asset.from?.id || '') !== P2TECH_PAGE_ID) {
      return outcome(report, [], { problem: asset.problem || 'ASSET_OWNERSHIP_NOT_CONFIRMED' });
    }
  }
  const metrics = await Promise.all(Object.entries(definitions[report.kind])
    .map(([name, unit]) => readMetric(token, report, name, unit)));
  return outcome(report, metrics, { page_likes: identity.fan_count,
    ...(report.kind === 'page' && count(identity.fan_count) && identity.fan_count < 100
      ? { page_insights_eligibility: 'BELOW_DOCUMENTED_100_PAGE_LIKES' } : {}),
  });
}

export function businessSuiteEvidence(report, body) {
  if (report.kind !== 'page' || !suiteRef.test(body?.export_reference || '') ||
    body.export_timezone !== report.timezone || body.export_date !== report.day) return null;
  if (!body.metrics || typeof body.metrics !== 'object' || Array.isArray(body.metrics)) return null;
  const configured = definitions.page;
  const entries = Object.entries(body.metrics);
  if (!entries.length || entries.some(([key, value]) => !Object.hasOwn(configured, key) || !count(value))) return null;
  return { ...outcome(report, entries.map(([name,value]) => ({ name, value, unit: configured[name], period: 'day' }))),
    source:'business_suite_export', verification:'founder_attested_export', export_reference:body.export_reference };
}

export function saveMetaEvidence(db, report, result, captured = new Date().toISOString()) {
  return db.prepare(`INSERT INTO p2tech_insights_evidence
    (page_id,object_id,kind,period_date,timezone,source,evidence_json,captured_at) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(page_id,object_id,kind,period_date,timezone,source) DO UPDATE SET
      evidence_json=excluded.evidence_json,captured_at=excluded.captured_at`)
    .bind(P2TECH_PAGE_ID, report.id, report.kind, report.day, report.timezone, result.source, JSON.stringify(result), captured).run();
}

export async function readMetaEvidence(db, report) {
  const rows = await db.prepare(`SELECT source,evidence_json,captured_at FROM p2tech_insights_evidence
    WHERE page_id=? AND object_id=? AND kind=? AND period_date=? AND timezone=? ORDER BY captured_at DESC`)
    .bind(P2TECH_PAGE_ID, report.id, report.kind, report.day, report.timezone).all();
  return rows.results.map(row => ({...JSON.parse(row.evidence_json), captured_at:row.captured_at}));
}
