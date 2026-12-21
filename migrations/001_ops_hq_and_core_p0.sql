-- OPS Intelligence — Non-Destructive Additive Migration 001
-- Creates OPS HQ governance tables and Core P0 customer tables (Business Memory, Action Center, Model Evaluations).
-- Safe to run multiple times (idempotent). Does NOT alter or drop existing tables (`users`, `analyses`, etc.).

-- 1. Business Memory (P0, tenant-isolated per merchant user_email)
CREATE TABLE IF NOT EXISTS business_memory (
    id              BIGSERIAL PRIMARY KEY,
    user_email      TEXT NOT NULL,
    category        TEXT NOT NULL,
    memory_key      TEXT NOT NULL,
    title           TEXT NOT NULL DEFAULT '',
    content         JSONB NOT NULL DEFAULT '{}'::jsonb,
    provenance      TEXT NOT NULL DEFAULT 'merchant_provided', -- 'merchant_provided' | 'ai_inferred' | 'system_observed'
    confidence      NUMERIC(4,3) NOT NULL DEFAULT 1.000,
    relevance_score NUMERIC(4,3) NOT NULL DEFAULT 1.000,
    retention_days  INTEGER,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, category, memory_key)
);

-- 2. Action Center Items (P0, 11 categories, 9 lifecycle states)
CREATE TABLE IF NOT EXISTS action_center_items (
    id                  BIGSERIAL PRIMARY KEY,
    user_email          TEXT NOT NULL,
    shop_domain         TEXT NOT NULL DEFAULT '',
    action_fingerprint  TEXT NOT NULL,
    category            TEXT NOT NULL,
    title               TEXT NOT NULL,
    description         TEXT NOT NULL,
    supporting_evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    business_importance TEXT NOT NULL DEFAULT '',
    suggested_action    TEXT NOT NULL DEFAULT '',
    estimated_impact    TEXT NOT NULL DEFAULT '',
    actual_outcome      TEXT NOT NULL DEFAULT '',
    outcome_plan        TEXT NOT NULL DEFAULT '',
    impact_score        NUMERIC(5,2) NOT NULL DEFAULT 50,
    urgency_score       NUMERIC(5,2) NOT NULL DEFAULT 50,
    confidence_score    NUMERIC(5,2) NOT NULL DEFAULT 50,
    ease_score          NUMERIC(5,2) NOT NULL DEFAULT 50,
    priority_score      NUMERIC(6,2) NOT NULL DEFAULT 50,
    critical_override   BOOLEAN NOT NULL DEFAULT FALSE,
    status              TEXT NOT NULL DEFAULT 'New',
    dismiss_reason      TEXT NOT NULL DEFAULT '',
    owner               TEXT NOT NULL DEFAULT 'Founder',
    related_metrics     JSONB NOT NULL DEFAULT '[]'::jsonb,
    due_at              TIMESTAMPTZ,
    snoozed_until       TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, action_fingerprint)
);

-- 3. Analytical Model Prediction & Outcome Tracking (Phase C continuous improvement)
CREATE TABLE IF NOT EXISTS model_predictions (
    id              BIGSERIAL PRIMARY KEY,
    user_email      TEXT NOT NULL,
    shop_domain     TEXT NOT NULL DEFAULT '',
    model_name      TEXT NOT NULL,
    model_version   TEXT NOT NULL,
    metric_name     TEXT NOT NULL,
    horizon_days    INTEGER NOT NULL DEFAULT 30,
    predicted_value DOUBLE PRECISION,
    actual_value    DOUBLE PRECISION,
    mae             DOUBLE PRECISION,
    rmse            DOUBLE PRECISION,
    wape            DOUBLE PRECISION,
    confidence      TEXT NOT NULL DEFAULT 'Medium',
    metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
    target_date     TIMESTAMPTZ,
    evaluated_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. OPS HQ Founder Governance Store (Tasks, AI Review Center, Risks, Decisions, Experiments, Competitors, Market, Campaigns)
CREATE TABLE IF NOT EXISTS ops_hq_records (
    id          BIGSERIAL PRIMARY KEY,
    module      TEXT NOT NULL, -- 'tasks' | 'risks' | 'decisions' | 'experiments' | 'competitors' | 'market' | 'campaigns'
    record_key  TEXT NOT NULL,
    payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_by  TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (module, record_key)
);

-- Enable Row-Level Security (backend uses service-role key; anon clients stay blocked by default)
ALTER TABLE business_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE action_center_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE model_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops_hq_records ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_business_memory_user ON business_memory (user_email, category);
CREATE INDEX IF NOT EXISTS idx_action_center_user_status ON action_center_items (user_email, status);
CREATE INDEX IF NOT EXISTS idx_model_predictions_user ON model_predictions (user_email, model_name);
CREATE INDEX IF NOT EXISTS idx_ops_hq_module ON ops_hq_records (module, record_key);
