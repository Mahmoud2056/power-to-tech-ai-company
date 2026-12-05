CREATE TABLE IF NOT EXISTS financial_receipts (
  source_ref TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  proposal_ref TEXT,
  invoice_ref TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('payment', 'refund', 'direct_cost', 'operating_expense')),
  amount_piastre INTEGER NOT NULL CHECK (amount_piastre > 0 AND amount_piastre <= 100000000000),
  occurred_on TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_financial_receipts_date ON financial_receipts (occurred_on);
