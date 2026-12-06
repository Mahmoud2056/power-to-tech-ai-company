CREATE TABLE IF NOT EXISTS customer_sessions (
  account_id TEXT PRIMARY KEY REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_digest TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_auth_limits (
  key_digest TEXT NOT NULL,
  time_bucket INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  PRIMARY KEY (key_digest, time_bucket)
);
CREATE INDEX IF NOT EXISTS customer_auth_limits_time ON customer_auth_limits (time_bucket);
