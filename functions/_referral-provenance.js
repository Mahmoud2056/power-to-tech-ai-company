import { readCommercialCase, reconciledCasePayment } from './_commercial-cases.js';

const REFERENCE = /^[a-zA-Z0-9_.:/-]{4,120}$/;
const CODE = /^[a-z0-9_-]{6,32}$/;
const FACEBOOK = new Set(['www.facebook.com','facebook.com']);

function sourceUrl(raw, kind) {
  if (typeof raw !== 'string' || raw.length > 400) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || url.search) return null;
    if (kind === 'directory' && ['www.openstreetmap.org','openstreetmap.org'].includes(url.hostname) &&
      /^\/(node|way|relation)\/[1-9]\d{3,19}\/?$/.test(url.pathname)) {
      return 'https://www.openstreetmap.org' + url.pathname.replace(/\/$/,'');
    }
    if (kind === 'public_request' && FACEBOOK.has(url.hostname) &&
      /^\/(?:groups\/)?[a-zA-Z0-9._-]{2,100}\/(?:posts|permalink)\/[0-9A-Za-z]{6,80}\/?$/.test(url.pathname)) {
      return 'https://www.facebook.com' + url.pathname.replace(/\/$/,'');
    }
    return null;
  } catch {
    return null;
  }
}

export async function recordResearchSource(db, body, now = new Date()) {
  const url = sourceUrl(body.source_url,body.source_kind);
  const observed = typeof body.observed_at === 'string' ? Date.parse(body.observed_at) : NaN;
  if (!url || !Number.isFinite(observed) || observed > now.getTime() ||
      !REFERENCE.test(body.review_reference || '')) return {status:400,code:'invalid_source_or_review'};
  const id = 'SRC-' + crypto.randomUUID();
  const date = new Date(observed).toISOString();
  const result = await db.prepare(`INSERT INTO p2tech_research_sources
    (id,source_kind,source_url,observed_at,review_reference,recorded_at) VALUES (?,?,?,?,?,?)
    ON CONFLICT(source_kind,source_url,observed_at) DO NOTHING RETURNING id`)
    .bind(id,body.source_kind,url,date,body.review_reference,now.toISOString()).first();
  if (!result) return {status:409,code:'source_already_recorded'};
  return {status:201,source:{id,url,observed_at:date,source_kind:body.source_kind,
    intent:body.source_kind === 'directory' ? 'unknown' : 'founder_attested_public_request',
    contact_eligible:false,verification:'source_url_validated_founder_attested'}};
}

export async function createReferralCode(db, body, now = new Date()) {
  const code=body.referral_code;
  const days=body.valid_days;
  if (!CODE.test(code || '') || !REFERENCE.test(body.partner_reference || '') ||
      !Number.isSafeInteger(days) || days < 1 || days > 90) return { status:400,code:'invalid_referral_code' };
  const until=new Date(now.getTime()+days*86400000).toISOString();
  const row=await db.prepare(`INSERT INTO p2tech_referral_codes (code,partner_reference,created_at,expires_at)
    VALUES (?,?,?,?) ON CONFLICT(code) DO NOTHING RETURNING code,expires_at`)
    .bind(code,body.partner_reference,now.toISOString(),until).first();
  return row ? {status:201,referral:row} : {status:409,code:'referral_code_already_exists'};
}

export async function websiteReferral(db, value, stamp) {
  if (typeof value !== 'string' || !CODE.test(value)) return null;
  const row=await db.prepare('SELECT code FROM p2tech_referral_codes WHERE code=? AND created_at<=? AND expires_at>?')
    .bind(value,stamp,stamp).first().catch(()=>null);
  return row?.code || null;
}

export async function recordReferralConversion(db, body, now = new Date()) {
  if (typeof body.case_id !== 'string' || !/^CASE-WEB-[a-f0-9-]{36}$/i.test(body.case_id) ||
      !REFERENCE.test(body.approval_reference || '') || !Number.isSafeInteger(body.amount_piastre) || body.amount_piastre < 0) {
    return {status:400,code:'invalid_referral_conversion'};
  }
  const customer=await readCommercialCase(db,body.case_id);
  const referral=customer?.timeline.find(event=>event.stage === 'intake')?.evidence?.attribution?.referral_code;
  const receipt=customer?.timeline.find(event=>event.stage === 'payment_verified')?.evidence?.payment_reference;
  if (!referral || !receipt || customer.stage !== 'delivered') return {status:422,code:'delivered_referred_case_required'};
  const payment=await reconciledCasePayment(db,customer,receipt);
  if (!payment || payment.net_piastre < body.amount_piastre) return {status:422,code:'reconciled_payment_required'};
  const row=await db.prepare(`INSERT INTO p2tech_referral_conversions
    (case_id,referral_code,payment_reference,approval_reference,amount_piastre,currency,recorded_at)
    VALUES (?,?,?,?,?,'EGP',?) ON CONFLICT DO NOTHING RETURNING case_id,referral_code,amount_piastre,currency`)
    .bind(customer.id,referral,receipt,body.approval_reference,body.amount_piastre,now.toISOString()).first();
  if (row) return {status:201,conversion:{...row,state:'recorded',paid:false}};
  const previous=await db.prepare('SELECT case_id,referral_code,approval_reference,amount_piastre,currency FROM p2tech_referral_conversions WHERE case_id=?')
    .bind(customer.id).first();
  return previous?.approval_reference===body.approval_reference && previous.amount_piastre===body.amount_piastre
    ? {status:200,conversion:{case_id:customer.id,referral_code:referral,amount_piastre:previous.amount_piastre,currency:previous.currency,state:'recorded',paid:false}}
    : {status:409,code:'referral_conversion_conflict'};
}
