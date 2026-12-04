-- Only the authorized, previously verified synthetic Preview D1: p2tech-meeting-preview-db.
-- The operator inserts a separately reviewed deployment marker; no endpoint can create it.
CREATE TABLE IF NOT EXISTS p2v10_preview_binding(
 marker TEXT PRIMARY KEY, preview_origin TEXT NOT NULL, commit_sha TEXT NOT NULL, branch TEXT NOT NULL,
 account_id TEXT NOT NULL, db_name TEXT NOT NULL, owned_page_id TEXT
);
CREATE TABLE IF NOT EXISTS p2v10_preview_run_once(
 slot TEXT PRIMARY KEY, nonce_hash TEXT NOT NULL UNIQUE, attestation_hash TEXT NOT NULL, state TEXT NOT NULL,
 created INTEGER NOT NULL, result TEXT
);
CREATE TABLE IF NOT EXISTS p2v10_preview_plans(
 slot TEXT PRIMARY KEY, task TEXT NOT NULL, digest TEXT NOT NULL, owned_page_id TEXT NOT NULL, platform_draft_id TEXT NOT NULL,
 scheduled_at_utc TEXT NOT NULL, cairo_slot TEXT NOT NULL, created INTEGER NOT NULL
);
