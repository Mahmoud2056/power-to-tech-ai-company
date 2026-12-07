CREATE TABLE IF NOT EXISTS p2tech_provider_requests (
  id TEXT PRIMARY KEY,
  date_cairo TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider = 'gemini'),
  model TEXT NOT NULL,
  workflow TEXT NOT NULL,
  employee_id TEXT,
  task_id TEXT,
  retry_count INTEGER NOT NULL,
  provider_request_id TEXT,
  status TEXT NOT NULL,
  http_status INTEGER,
  input_tokens INTEGER,
  output_tokens INTEGER,
  thinking_tokens INTEGER,
  total_tokens INTEGER,
  quota_units INTEGER NOT NULL,
  estimated_cost_micros INTEGER,
  actual_cost_micros INTEGER,
  cost_basis TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS p2tech_provider_requests_day
ON p2tech_provider_requests (date_cairo, provider);
