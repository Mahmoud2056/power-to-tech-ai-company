-- Independent supervision evidence, not a substitute for task or provider receipts.
CREATE TABLE IF NOT EXISTS v14_supervision_checks(
 slot_ms INTEGER PRIMARY KEY CHECK(slot_ms % 3600000=0),
 state TEXT NOT NULL CHECK(state IN('completed','failed')),
 supervisor TEXT NOT NULL CHECK(supervisor IN ('EMP-001','EMP-026')),
 evidence_id TEXT NOT NULL UNIQUE,
 recorded_ms INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS v14_supervision_corrections(
 id TEXT PRIMARY KEY,
 slot_ms INTEGER NOT NULL REFERENCES v14_supervision_checks(slot_ms),
 opened_by TEXT NOT NULL,
 accountable_owner TEXT NOT NULL,
 issue_code TEXT NOT NULL,
 opened_ms INTEGER NOT NULL,
 due_ms INTEGER NOT NULL CHECK(due_ms>opened_ms),
 verified_by TEXT,
 proof_id TEXT UNIQUE,
 verified_ms INTEGER,
 UNIQUE (slot_ms, issue_code),
 CHECK(verified_by IS NULL OR (verified_by<>opened_by AND verified_by<>accountable_owner))
);
