-- Power To Tech Autonomous AI Company 4.0 — Initial Schema Migration (SQLite & PostgreSQL compatible)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL,
    department_code TEXT NOT NULL,
    worker_group TEXT NOT NULL,
    manager_id TEXT NOT NULL,
    personality TEXT NOT NULL,
    responsibilities_json TEXT NOT NULL,
    permissions_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'idle',
    current_task_id TEXT,
    daily_objectives_json TEXT NOT NULL DEFAULT '[]',
    tasks_completed INTEGER NOT NULL DEFAULT 0,
    performance_score REAL NOT NULL DEFAULT 0.0,
    tokens_used INTEGER NOT NULL DEFAULT 0,
    ai_cost_egp REAL NOT NULL DEFAULT 0.0,
    commercial_contribution_egp REAL NOT NULL DEFAULT 0.0,
    error_count INTEGER NOT NULL DEFAULT 0,
    avatar_color TEXT NOT NULL DEFAULT '#2563EB',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    assigned_employee_id TEXT NOT NULL,
    requester_employee_id TEXT NOT NULL,
    department TEXT NOT NULL,
    worker_group TEXT NOT NULL,
    objective TEXT NOT NULL,
    inputs_json TEXT NOT NULL DEFAULT '{}',
    allowed_tools_json TEXT NOT NULL DEFAULT '[]',
    expected_output_schema_json TEXT NOT NULL DEFAULT '{}',
    output_json TEXT,
    priority INTEGER NOT NULL DEFAULT 2,
    cost_limit_egp REAL NOT NULL DEFAULT 5.0,
    actual_cost_egp REAL NOT NULL DEFAULT 0.0,
    deadline TEXT,
    approval_required INTEGER NOT NULL DEFAULT 0,
    approval_status TEXT NOT NULL DEFAULT 'not_required',
    validation_criteria TEXT NOT NULL DEFAULT '',
    completion_evidence TEXT NOT NULL DEFAULT '',
    dependency_task_ids_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'queued',
    retry_count INTEGER NOT NULL DEFAULT 0,
    max_retries INTEGER NOT NULL DEFAULT 2,
    error_message TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    department TEXT NOT NULL,
    payload_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope TEXT NOT NULL,
    scope_id TEXT NOT NULL,
    memory_key TEXT NOT NULL,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(scope, scope_id, memory_key)
);

CREATE TABLE IF NOT EXISTS ai_providers (
    provider_id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    model_name TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    api_key_masked TEXT NOT NULL DEFAULT '',
    priority INTEGER NOT NULL DEFAULT 1,
    token_budget INTEGER NOT NULL DEFAULT 1000000,
    tokens_used INTEGER NOT NULL DEFAULT 0,
    rate_limit_rpm INTEGER NOT NULL DEFAULT 30,
    fallback_provider_id TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    allowed_for_confidential_data INTEGER NOT NULL DEFAULT 0,
    estimated_cost_per_1k_tokens_egp REAL NOT NULL DEFAULT 0.01,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS competitors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    official_source TEXT NOT NULL,
    research_date TEXT NOT NULL,
    package_price TEXT NOT NULL,
    setup_fees TEXT NOT NULL,
    included_services TEXT NOT NULL,
    content_volume TEXT NOT NULL,
    video_volume TEXT NOT NULL,
    messaging_limits TEXT NOT NULL,
    advertising_fees TEXT NOT NULL,
    third_party_charges TEXT NOT NULL,
    strengths TEXT NOT NULL,
    weaknesses TEXT NOT NULL,
    customer_complaints TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS service_packages (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name_en TEXT NOT NULL,
    name_ar TEXT NOT NULL,
    category TEXT NOT NULL,
    monthly_price_egp REAL NOT NULL,
    setup_fee_egp REAL NOT NULL DEFAULT 0.0,
    direct_delivery_cost_egp REAL NOT NULL,
    onboarding_cost_egp REAL NOT NULL DEFAULT 0.0,
    included_items_json TEXT NOT NULL,
    excluded_items_json TEXT NOT NULL,
    revision_limit INTEGER NOT NULL DEFAULT 2,
    delivery_sla_days INTEGER NOT NULL DEFAULT 5,
    ai_replies_limit INTEGER NOT NULL DEFAULT 0,
    delivery_ready_tested INTEGER NOT NULL DEFAULT 1,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    business_name TEXT NOT NULL,
    dedup_key TEXT NOT NULL UNIQUE,
    industry TEXT NOT NULL,
    city TEXT NOT NULL,
    source_engine TEXT NOT NULL,
    source_url TEXT NOT NULL,
    source_date TEXT NOT NULL,
    source_verified INTEGER NOT NULL DEFAULT 1,
    contact_channel TEXT NOT NULL,
    contact_value TEXT NOT NULL,
    consent_status TEXT NOT NULL DEFAULT 'public_business_inquiry_pending_approval',
    contact_eligible INTEGER NOT NULL DEFAULT 1,
    suppressed INTEGER NOT NULL DEFAULT 0,
    suppression_reason TEXT,
    observable_issues_json TEXT NOT NULL DEFAULT '[]',
    qualification_score INTEGER NOT NULL DEFAULT 0,
    recommended_package_id TEXT,
    stage TEXT NOT NULL DEFAULT 'Discovered',
    assigned_hunter_id TEXT NOT NULL DEFAULT 'EMP-004',
    assigned_closer_id TEXT NOT NULL DEFAULT 'EMP-016',
    closer_strategy TEXT NOT NULL DEFAULT 'consultative',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outreach_queue (
    id TEXT PRIMARY KEY,
    lead_id TEXT NOT NULL,
    employee_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    message_ar TEXT NOT NULL,
    personalized_reason TEXT NOT NULL,
    compliance_checked INTEGER NOT NULL DEFAULT 0,
    compliance_notes TEXT NOT NULL DEFAULT '',
    qa_checked INTEGER NOT NULL DEFAULT 0,
    founder_approved INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending_review',
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS demos (
    id TEXT PRIMARY KEY,
    lead_id TEXT NOT NULL,
    business_name TEXT NOT NULL,
    industry TEXT NOT NULL,
    summary_ar TEXT NOT NULL,
    observable_problems_json TEXT NOT NULL,
    opportunities_json TEXT NOT NULL,
    sample_post_ar TEXT NOT NULL,
    sample_design_path TEXT NOT NULL,
    sample_ai_chat_json TEXT NOT NULL,
    recommended_package_id TEXT NOT NULL,
    offer_price_egp REAL NOT NULL,
    setup_fee_egp REAL NOT NULL DEFAULT 0.0,
    html_path TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ready',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    lead_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    monthly_amount_egp REAL NOT NULL,
    setup_fee_egp REAL NOT NULL DEFAULT 0.0,
    total_invoice_egp REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    payment_verified INTEGER NOT NULL DEFAULT 0,
    payment_reference TEXT,
    closer_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS financial_ledger (
    id TEXT PRIMARY KEY,
    entry_type TEXT NOT NULL,
    amount_egp REAL NOT NULL,
    customer_id TEXT,
    employee_id TEXT,
    service_code TEXT,
    verified INTEGER NOT NULL DEFAULT 1,
    is_mock_test INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL,
    entry_date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS partners (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    partner_type TEXT NOT NULL,
    city TEXT NOT NULL,
    source_url TEXT NOT NULL,
    contact_channel TEXT NOT NULL,
    commission_rate_pct REAL NOT NULL DEFAULT 15.0,
    wholesale_discount_pct REAL NOT NULL DEFAULT 25.0,
    agreement_status TEXT NOT NULL DEFAULT 'prospect',
    assigned_employee_id TEXT NOT NULL,
    verified_referral_revenue_egp REAL NOT NULL DEFAULT 0.0,
    commissions_paid_egp REAL NOT NULL DEFAULT 0.0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_workspaces (
    tenant_id TEXT PRIMARY KEY,
    business_name TEXT NOT NULL,
    industry TEXT NOT NULL,
    brand_memory_json TEXT NOT NULL DEFAULT '{}',
    catalog_json TEXT NOT NULL DEFAULT '[]',
    faqs_json TEXT NOT NULL DEFAULT '[]',
    delivery_zones_json TEXT NOT NULL DEFAULT '[]',
    content_calendar_json TEXT NOT NULL DEFAULT '[]',
    orders_json TEXT NOT NULL DEFAULT '[]',
    conversations_json TEXT NOT NULL DEFAULT '[]',
    subscription_package_id TEXT NOT NULL,
    subscription_status TEXT NOT NULL DEFAULT 'sandbox_demo',
    ai_replies_limit INTEGER NOT NULL DEFAULT 500,
    ai_replies_used INTEGER NOT NULL DEFAULT 0,
    pharmacy_safety_lock INTEGER NOT NULL DEFAULT 1,
    is_demo_workspace INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_items (
    id TEXT PRIMARY KEY,
    day_number INTEGER NOT NULL,
    channel TEXT NOT NULL,
    content_type TEXT NOT NULL,
    target_industry TEXT NOT NULL,
    title_ar TEXT NOT NULL,
    body_ar TEXT NOT NULL,
    asset_path TEXT NOT NULL DEFAULT '',
    author_employee_id TEXT NOT NULL,
    qa_status TEXT NOT NULL DEFAULT 'reviewed_by_hager',
    founder_approval_status TEXT NOT NULL DEFAULT 'pending_approval',
    published INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS competitions (
    id TEXT PRIMARY KEY,
    title_ar TEXT NOT NULL,
    title_en TEXT NOT NULL,
    side_a_ids_json TEXT NOT NULL,
    side_a_label TEXT NOT NULL,
    side_b_ids_json TEXT NOT NULL,
    side_b_label TEXT NOT NULL,
    side_a_metrics_json TEXT NOT NULL,
    side_b_metrics_json TEXT NOT NULL,
    side_a_score REAL NOT NULL DEFAULT 0.0,
    side_b_score REAL NOT NULL DEFAULT 0.0,
    yassin_audit_status TEXT NOT NULL DEFAULT 'baseline_verified',
    yassin_audit_notes TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_controls (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    idem_key TEXT PRIMARY KEY,
    action_type TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);
