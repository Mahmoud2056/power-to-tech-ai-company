CREATE TABLE IF NOT EXISTS p2tech_supervision_cycles (
  hour_start INTEGER PRIMARY KEY,
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  status TEXT NOT NULL CHECK (status IN ('running','completed','paused','failed')),
  details_json TEXT NOT NULL DEFAULT '{}'
);
