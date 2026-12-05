-- Deliberately no backfill from legacy CRM flags or directory data.
-- This table is for a trusted verifier, not public lead or model payloads.
CREATE TABLE IF NOT EXISTS verified_contact_permissions (
    lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    channel TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK(purpose IN ('inquiry_reply','marketing')),
    recipient_digest TEXT NOT NULL CHECK(length(recipient_digest) = 64),
    source_kind TEXT NOT NULL CHECK(source_kind IN ('verified_inbound','verified_explicit_opt_in')),
    evidence_id TEXT NOT NULL UNIQUE CHECK(length(evidence_id) BETWEEN 4 AND 120),
    captured_ms INTEGER NOT NULL CHECK(captured_ms > 0),
    expires_ms INTEGER NOT NULL CHECK(expires_ms > captured_ms),
    withdrawn_ms INTEGER CHECK(withdrawn_ms >= captured_ms),
    PRIMARY KEY(lead_id,channel,purpose,recipient_digest)
);
