CREATE TABLE IF NOT EXISTS financial_statement_reviews (
  period TEXT PRIMARY KEY,
  source_ref TEXT NOT NULL UNIQUE,
  receipt_count INTEGER NOT NULL CHECK (receipt_count > 0),
  cash_received INTEGER NOT NULL,
  refunds INTEGER NOT NULL,
  recorded_costs INTEGER NOT NULL,
  reviewed_by TEXT NOT NULL CHECK (reviewed_by = 'FOUNDER'),
  reviewed_at TEXT NOT NULL
);
