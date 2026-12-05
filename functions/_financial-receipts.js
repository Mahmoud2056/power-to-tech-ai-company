const RECEIPT_KINDS = new Set(['payment', 'refund', 'direct_cost', 'operating_expense']);
const REFERENCE = /^[A-Za-z0-9_.:/-]{1,120}$/;

export function validateReceipt(body, today) {
  const source = body?.source_ref;
  const caseId = body?.case_id;
  const proposal = body?.proposal_ref;
  const invoice = body?.invoice_ref;
  const day = body?.occurred_on;
  const amount = body?.amount_piastre;
  if (![source, caseId].every(value => typeof value === 'string' && REFERENCE.test(value))) return false;
  if (![proposal, invoice].every(value => value == null || typeof value === 'string' && REFERENCE.test(value))) return false;
  if (!RECEIPT_KINDS.has(body.kind) || !Number.isSafeInteger(amount) || amount < 1 || amount > 100000000000) return false;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > today) return false;
  const parsed = new Date(day);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

export async function recordVerifiedReceipt(db, body, now) {
  const result = await db.prepare(`INSERT INTO financial_receipts
    (source_ref, case_id, proposal_ref, invoice_ref, kind, amount_piastre, occurred_on, recorded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(source_ref) DO NOTHING`)
    .bind(body.source_ref, body.case_id, body.proposal_ref ?? null, body.invoice_ref ?? null,
      body.kind, body.amount_piastre, body.occurred_on, now).run();
  if (result.meta?.changes === 1) return 'recorded';
  const row = await db.prepare('SELECT * FROM financial_receipts WHERE source_ref = ?').bind(body.source_ref).first();
  const same = row && ['case_id', 'proposal_ref', 'invoice_ref', 'kind', 'amount_piastre', 'occurred_on']
    .every(key => (row[key] ?? null) === (body[key] ?? null));
  return same ? 'already_recorded' : 'conflicting_source_reference';
}

export async function readFinancialReceipts(db, month) {
  const unavailable = { status: 'UNAVAILABLE', recorded_totals: null };
  if (!db) return unavailable;
  try {
    const row = await db.prepare(`SELECT COUNT(*) AS receipts,
      SUM(CASE WHEN kind = 'payment' THEN amount_piastre ELSE 0 END) AS collected,
      SUM(CASE WHEN kind = 'refund' THEN amount_piastre ELSE 0 END) AS refunds,
      SUM(CASE WHEN kind = 'direct_cost' THEN amount_piastre ELSE 0 END) AS direct,
      SUM(CASE WHEN kind = 'operating_expense' THEN amount_piastre ELSE 0 END) AS operating,
      COUNT(DISTINCT CASE WHEN kind = 'payment' THEN case_id END) AS paid_cases
      FROM financial_receipts WHERE substr(occurred_on, 1, 7) = ?`).bind(month).first();
    if (!row?.receipts) return unavailable;
    const totals = {
      collected_cash_egp: row.collected / 100,
      refunds_egp: row.refunds / 100,
      direct_delivery_costs_egp: row.direct / 100,
      operating_expense_egp: row.operating / 100,
      operating_cash_surplus_egp: (row.collected - row.refunds - row.direct - row.operating) / 100,
      paid_cases: row.paid_cases,
      receipts: row.receipts,
    };
    const reviewed = await db.prepare(`SELECT receipt_count,cash_received,refunds,recorded_costs,reviewed_at
      FROM financial_statement_reviews WHERE period=?`).bind(month).first().catch(() => null);
    const matchingReview = reviewed?.receipt_count === row.receipts && reviewed.cash_received === row.collected &&
      reviewed.refunds === row.refunds && reviewed.recorded_costs === row.direct + row.operating;
    return { status: matchingReview ? 'FOUNDER_RECONCILED' : 'RECORDED_UNRECONCILED', recorded_totals: totals,
      reconciled_at: matchingReview ? reviewed.reviewed_at : null };
  } catch {
    return unavailable;
  }
}

export function validStatementReview(body, today) {
  if (!body || typeof body.source_ref !== 'string' || !REFERENCE.test(body.source_ref) ||
      typeof body.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period) || body.period > today.slice(0, 7)) return false;
  return ['cash_received', 'refunds', 'recorded_costs'].every(key => Number.isSafeInteger(body[key]) && body[key] >= 0);
}

export async function reconcileStatement(db, review, now) {
  const saved = await db.prepare(`INSERT INTO financial_statement_reviews
    (period,source_ref,receipt_count,cash_received,refunds,recorded_costs,reviewed_by,reviewed_at)
    SELECT ?,?,COUNT(*),?,?,?,'FOUNDER',? FROM financial_receipts WHERE substr(occurred_on,1,7)=?
    HAVING COUNT(*) > 0
      AND SUM(CASE WHEN kind='payment' THEN amount_piastre ELSE 0 END)=?
      AND SUM(CASE WHEN kind='refund' THEN amount_piastre ELSE 0 END)=?
      AND SUM(CASE WHEN kind IN ('direct_cost','operating_expense') THEN amount_piastre ELSE 0 END)=?
    ON CONFLICT(period) DO UPDATE SET source_ref=excluded.source_ref,receipt_count=excluded.receipt_count,
      cash_received=excluded.cash_received,refunds=excluded.refunds,recorded_costs=excluded.recorded_costs,
      reviewed_at=excluded.reviewed_at RETURNING period`)
    .bind(review.period, review.source_ref, review.cash_received, review.refunds, review.recorded_costs, now,
      review.period, review.cash_received, review.refunds, review.recorded_costs).first();
  return Boolean(saved);
}
