-- Only an independently authorized finance adapter may insert evidence.
-- Never backfill from client flags, test fixtures, or historical proposal status.
CREATE TABLE IF NOT EXISTS verified_proposal_receipts (
  reference TEXT PRIMARY KEY CHECK(length(reference) BETWEEN 4 AND 120),
  proposal_id TEXT NOT NULL UNIQUE REFERENCES proposals(id),
  amount_piastre INTEGER NOT NULL CHECK(typeof(amount_piastre)='integer' AND amount_piastre>0),
  environment TEXT NOT NULL CHECK(environment IN ('sandbox','production')),
  evidence_ref TEXT NOT NULL UNIQUE CHECK(length(evidence_ref) BETWEEN 4 AND 120),
  verified_at TEXT NOT NULL,
  consumed_at TEXT
);
