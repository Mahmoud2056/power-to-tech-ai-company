CREATE TABLE IF NOT EXISTS p2tech_commercial_cases (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL UNIQUE REFERENCES leads_runtime(id),
  stage TEXT NOT NULL,
  version INTEGER NOT NULL,
  last_event_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS p2tech_case_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES p2tech_commercial_cases(id),
  stage TEXT NOT NULL,
  version INTEGER NOT NULL,
  evidence_json TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  UNIQUE(case_id, version)
);
