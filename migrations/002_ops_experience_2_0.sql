-- OPS Experience 2.0 — Conversations, Growth Timeline, Notification Preferences, Model Evaluation & Enhanced Action/Memory Columns
-- Safe, backward-compatible, idempotent migration with Row Level Security enabled.

ALTER TABLE IF EXISTS public.ops_actions
  ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'Founder',
  ADD COLUMN IF NOT EXISTS due_date TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS related_metrics JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS measurement_plan TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS dismissal_reason TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS snoozed_until TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.ops_business_memory
  ADD COLUMN IF NOT EXISTS relevance NUMERIC NOT NULL DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE IF EXISTS public.ops_momentum_goals
  ADD COLUMN IF NOT EXISTS weight NUMERIC NOT NULL DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS due_date TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS period_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS measurement_source TEXT NOT NULL DEFAULT 'manual';

CREATE TABLE IF NOT EXISTS public.ops_conversations (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_conv_user ON public.ops_conversations (user_email, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_growth_timeline (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  evidence_text TEXT NOT NULL DEFAULT '',
  metric_before TEXT NOT NULL DEFAULT '',
  metric_after TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'observed',
  causal_attribution TEXT NOT NULL DEFAULT 'observed_only',
  event_date TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_timeline_user ON public.ops_growth_timeline (user_email, event_date DESC);

CREATE TABLE IF NOT EXISTS public.ops_notification_prefs (
  user_email TEXT PRIMARY KEY,
  brief_frequency TEXT NOT NULL DEFAULT 'daily',
  timezone_name TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  motivation_tone TEXT NOT NULL DEFAULT 'analytical_supportive',
  onboarding_step INT NOT NULL DEFAULT 1,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.model_predictions (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  shop_domain TEXT NOT NULL DEFAULT '',
  model_name TEXT NOT NULL,
  model_version TEXT NOT NULL DEFAULT 'v2.0',
  metric_name TEXT NOT NULL,
  horizon_days INT NOT NULL DEFAULT 30,
  predicted_value NUMERIC NOT NULL,
  actual_value NUMERIC,
  mae NUMERIC,
  rmse NUMERIC,
  wape NUMERIC,
  confidence TEXT NOT NULL DEFAULT 'Medium',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  evaluated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_model_preds_user ON public.model_predictions (user_email, created_at DESC);

ALTER TABLE public.ops_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_growth_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_notification_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.model_predictions ENABLE ROW LEVEL SECURITY;
