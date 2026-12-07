CREATE TABLE IF NOT EXISTS p2tech_founder_policy_versions (
  policy_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  correction_id TEXT NOT NULL UNIQUE,
  rule_key TEXT NOT NULL,
  original_instruction TEXT NOT NULL,
  approved_rule TEXT NOT NULL,
  employee_id TEXT NOT NULL,
  workflow TEXT NOT NULL,
  priority INTEGER NOT NULL,
  effective_at TEXT NOT NULL,
  version INTEGER NOT NULL,
  supersedes_id TEXT,
  verification_requirement TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  PRIMARY KEY(tenant_id,policy_id,version)
);
CREATE INDEX IF NOT EXISTS p2tech_founder_policy_active
ON p2tech_founder_policy_versions(tenant_id,workflow,employee_id,effective_at);
