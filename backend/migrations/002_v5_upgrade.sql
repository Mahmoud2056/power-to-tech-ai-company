-- Power To Tech 5.0 — Durable Upgrade Migration (SQLite & Cloudflare D1 Compatible)
-- Preserves all 18 existing Power To Tech 4.0 tables and adds v5.0 autonomous modules.

CREATE TABLE IF NOT EXISTS audience_snapshots (
    id TEXT PRIMARY KEY,
    platform TEXT NOT NULL DEFAULT 'facebook',
    page_id TEXT NOT NULL,
    snapshot_date TEXT NOT NULL,
    followers_count INTEGER NOT NULL,
    net_new_followers INTEGER NOT NULL DEFAULT 0,
    unfollows INTEGER NOT NULL DEFAULT 0,
    organic_reach INTEGER NOT NULL DEFAULT 0,
    non_follower_reach INTEGER NOT NULL DEFAULT 0,
    engagement_rate_pct REAL NOT NULL DEFAULT 0.0,
    video_completion_rate_pct REAL NOT NULL DEFAULT 0.0,
    shares_count INTEGER NOT NULL DEFAULT 0,
    profile_visits INTEGER NOT NULL DEFAULT 0,
    website_visits INTEGER NOT NULL DEFAULT 0,
    qualified_leads_attributed INTEGER NOT NULL DEFAULT 0,
    paying_customers_attributed INTEGER NOT NULL DEFAULT 0,
    page_restrictions TEXT NOT NULL DEFAULT 'none',
    data_source TEXT NOT NULL DEFAULT 'verified_manual_audit',
    notes_ar TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS growth_experiments (
    id TEXT PRIMARY KEY,
    title_ar TEXT NOT NULL,
    strategy_code TEXT NOT NULL,
    content_series TEXT NOT NULL DEFAULT '',
    hypothesis_ar TEXT NOT NULL,
    owner_employee_id TEXT NOT NULL DEFAULT 'EMP-031',
    collaborators_json TEXT NOT NULL DEFAULT '[]',
    baseline_metric TEXT NOT NULL DEFAULT '',
    target_metric TEXT NOT NULL DEFAULT '',
    actual_result TEXT NOT NULL DEFAULT 'pending_live_data',
    status TEXT NOT NULL DEFAULT 'active',
    yassin_audit_status TEXT NOT NULL DEFAULT 'insufficient_data',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS growth_manual_queue (
    id TEXT PRIMARY KEY,
    action_type TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'facebook',
    title_ar TEXT NOT NULL,
    instructions_ar TEXT NOT NULL,
    draft_text_ar TEXT NOT NULL DEFAULT '',
    target_url TEXT NOT NULL DEFAULT '',
    owner_employee_id TEXT NOT NULL DEFAULT 'EMP-031',
    status TEXT NOT NULL DEFAULT 'pending_founder_action',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    title_ar TEXT NOT NULL,
    meeting_type TEXT NOT NULL DEFAULT 'daily_standup',
    scheduled_for_cairo TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    founder_attended INTEGER NOT NULL DEFAULT 1,
    participants_json TEXT NOT NULL DEFAULT '[]',
    agenda_json TEXT NOT NULL DEFAULT '[]',
    transcript_json TEXT NOT NULL DEFAULT '[]',
    decisions_json TEXT NOT NULL DEFAULT '[]',
    summary_ar TEXT NOT NULL DEFAULT '',
    voice_provider_used TEXT NOT NULL DEFAULT 'hybrid_arabic_voice',
    created_at TEXT NOT NULL,
    ended_at TEXT
);

CREATE TABLE IF NOT EXISTS meeting_action_items (
    id TEXT PRIMARY KEY,
    meeting_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    responsible_employee_id TEXT NOT NULL,
    objective_ar TEXT NOT NULL,
    dependencies_json TEXT NOT NULL DEFAULT '[]',
    deadline TEXT,
    budget_egp REAL NOT NULL DEFAULT 0.0,
    acceptance_criteria TEXT NOT NULL DEFAULT '',
    completion_evidence TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'QUEUED',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS social_publications (
    id TEXT PRIMARY KEY,
    content_id TEXT,
    platform TEXT NOT NULL DEFAULT 'facebook',
    post_type TEXT NOT NULL DEFAULT 'text',
    message_ar TEXT NOT NULL,
    media_url TEXT NOT NULL DEFAULT '',
    external_post_id TEXT,
    published_url TEXT,
    status TEXT NOT NULL DEFAULT 'queued',
    idempotency_key TEXT NOT NULL UNIQUE,
    error_message TEXT,
    reach INTEGER NOT NULL DEFAULT 0,
    engagement INTEGER NOT NULL DEFAULT 0,
    published_by_employee_id TEXT NOT NULL DEFAULT 'EMP-012',
    created_at TEXT NOT NULL,
    published_at TEXT
);

CREATE TABLE IF NOT EXISTS whatsapp_conversations (
    id TEXT PRIMARY KEY,
    wa_id TEXT NOT NULL,
    sender_name TEXT NOT NULL DEFAULT '',
    channel TEXT NOT NULL DEFAULT 'whatsapp_cloud_api',
    direction TEXT NOT NULL DEFAULT 'inbound',
    message_text TEXT NOT NULL,
    reply_text TEXT NOT NULL DEFAULT '',
    detected_intent TEXT NOT NULL DEFAULT 'general_inquiry',
    business_type TEXT NOT NULL DEFAULT 'small_business',
    assigned_closer_id TEXT NOT NULL DEFAULT 'EMP-016',
    recommended_package_id TEXT,
    lead_id TEXT,
    consent_status TEXT NOT NULL DEFAULT 'inbound_inquiry',
    ai_disclosed INTEGER NOT NULL DEFAULT 1,
    delivery_status TEXT NOT NULL DEFAULT 'recorded',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telegram_audit_log (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL,
    username TEXT NOT NULL DEFAULT '',
    command_text TEXT NOT NULL,
    authorized INTEGER NOT NULL DEFAULT 0,
    task_id TEXT,
    reply_ar TEXT NOT NULL DEFAULT '',
    delivery_status TEXT NOT NULL DEFAULT 'recorded',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cron_executions (
    id TEXT PRIMARY KEY,
    trigger_source TEXT NOT NULL DEFAULT 'cloudflare_cron_worker',
    cairo_time TEXT NOT NULL,
    matched_slot TEXT NOT NULL DEFAULT 'heartbeat',
    tasks_executed INTEGER NOT NULL DEFAULT 0,
    summary_ar TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'completed',
    duration_ms INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS free_tools_usage (
    id TEXT PRIMARY KEY,
    tool_name TEXT NOT NULL,
    client_fingerprint TEXT NOT NULL DEFAULT 'anonymous',
    business_name TEXT NOT NULL DEFAULT '',
    industry TEXT NOT NULL DEFAULT '',
    opted_in INTEGER NOT NULL DEFAULT 0,
    lead_id TEXT,
    created_at TEXT NOT NULL
);
