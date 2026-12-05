CREATE TABLE IF NOT EXISTS channel_inquiry_consent (
  channel TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  inbound_id TEXT NOT NULL,
  inbound_ms INTEGER NOT NULL,
  opted_out INTEGER NOT NULL CHECK (opted_out IN (0,1)),
  PRIMARY KEY (channel, asset_id, recipient_id)
);

CREATE TABLE IF NOT EXISTS outbound_action_approvals (
  id TEXT PRIMARY KEY,
  operation TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  payload_digest TEXT NOT NULL,
  approved_by TEXT NOT NULL CHECK (approved_by = 'FOUNDER'),
  expires_at INTEGER NOT NULL,
  claimed_at INTEGER,
  UNIQUE(operation, asset_id, subject_id)
);
