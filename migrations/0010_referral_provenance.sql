CREATE TABLE IF NOT EXISTS p2tech_research_sources (
  id TEXT PRIMARY KEY,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('directory','public_request')),
  source_url TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  review_reference TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  UNIQUE(source_kind,source_url,observed_at)
);
CREATE TABLE IF NOT EXISTS p2tech_referral_codes (
  code TEXT PRIMARY KEY,
  partner_reference TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS p2tech_referral_conversions (
  case_id TEXT PRIMARY KEY REFERENCES p2tech_commercial_cases(id),
  referral_code TEXT NOT NULL REFERENCES p2tech_referral_codes(code),
  payment_reference TEXT NOT NULL REFERENCES financial_receipts(source_ref),
  approval_reference TEXT NOT NULL UNIQUE,
  amount_piastre INTEGER NOT NULL CHECK (amount_piastre >= 0),
  currency TEXT NOT NULL CHECK (currency='EGP'),
  recorded_at TEXT NOT NULL
);
