CREATE TABLE IF NOT EXISTS p2tech_insights_evidence (
  page_id TEXT NOT NULL,
  object_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  period_date TEXT NOT NULL,
  timezone TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('meta_graph_v27','business_suite_export')),
  evidence_json TEXT NOT NULL,
  captured_at TEXT NOT NULL,
  PRIMARY KEY(page_id,object_id,kind,period_date,timezone,source)
);
