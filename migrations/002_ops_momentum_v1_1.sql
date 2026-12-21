-- OPS Intelligence — Non-Destructive Additive Migration 002 (Addendum V1.1: OPS Momentum)
-- Idempotent tables with Row-Level Security enabled. Never alters or drops existing tables.

-- 1. Weekly / Business Goals (RET-001)
CREATE TABLE IF NOT EXISTS ops_momentum_goals (
    id              BIGSERIAL PRIMARY KEY,
    user_email      TEXT NOT NULL,
    goal_key        TEXT NOT NULL,
    title           TEXT NOT NULL,
    category        TEXT NOT NULL DEFAULT 'strategic_actions',
    metric_name     TEXT NOT NULL DEFAULT '',
    target_value    DOUBLE PRECISION,
    current_value   DOUBLE PRECISION,
    weight          NUMERIC(5,2) NOT NULL DEFAULT 1.00,
    eligible        BOOLEAN NOT NULL DEFAULT TRUE,
    completed       BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at    TIMESTAMPTZ,
    period_key      TEXT NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, goal_key)
);

-- 2. Verified Business Achievements (RET-001, 12 categories, deduplicated)
CREATE TABLE IF NOT EXISTS ops_achievements (
    id                          BIGSERIAL PRIMARY KEY,
    achievement_id              TEXT NOT NULL,
    merchant_id                 TEXT NOT NULL,
    user_email                  TEXT NOT NULL,
    category                    TEXT NOT NULL,
    metric_definition           TEXT NOT NULL,
    baseline_value              DOUBLE PRECISION,
    current_value               DOUBLE PRECISION,
    measurement_period          TEXT NOT NULL,
    data_source                 TEXT NOT NULL,
    verification_status         TEXT NOT NULL DEFAULT 'verified',
    attribution_type            TEXT NOT NULL DEFAULT 'observed_business_improvement', -- vs 'ops_action_verified'
    related_action_ids          JSONB NOT NULL DEFAULT '[]'::jsonb,
    confidence_or_limitations   TEXT NOT NULL DEFAULT '',
    achieved_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, achievement_id)
);

-- 3. Persistent Business Growth Timeline (RET-002)
CREATE TABLE IF NOT EXISTS ops_growth_timeline (
    id              BIGSERIAL PRIMARY KEY,
    user_email      TEXT NOT NULL,
    entry_id        TEXT NOT NULL,
    event_type      TEXT NOT NULL,
    title           TEXT NOT NULL,
    summary         TEXT NOT NULL DEFAULT '',
    evidence        JSONB NOT NULL DEFAULT '{}'::jsonb,
    related_ids     JSONB NOT NULL DEFAULT '[]'::jsonb,
    occurred_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, entry_id)
);

ALTER TABLE ops_momentum_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops_growth_timeline ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_ops_goals_user ON ops_momentum_goals (user_email, period_key);
CREATE INDEX IF NOT EXISTS idx_ops_ach_user ON ops_achievements (user_email, category);
CREATE INDEX IF NOT EXISTS idx_ops_timeline_user ON ops_growth_timeline (user_email, occurred_at DESC);
