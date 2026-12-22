-- OPS Intelligence V2.0 — Durable Ledger, Business Memory, Action Center, OPS Momentum & OPS HQ
-- Idempotent SQL migration for Supabase / PostgreSQL (with strict tenant isolation via user_email).

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  description TEXT NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('income', 'expense')),
  amount NUMERIC NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'TRY',
  entry_date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_user_created ON public.ledger_entries (user_email, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_business_memory (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  value_text TEXT NOT NULL,
  provenance TEXT NOT NULL DEFAULT 'merchant_provided',
  confidence TEXT NOT NULL DEFAULT 'high',
  retention_days INT NOT NULL DEFAULT 365,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_memory_user ON public.ops_business_memory (user_email, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_actions (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_text TEXT NOT NULL DEFAULT '',
  suggested_action TEXT NOT NULL DEFAULT '',
  impact_score NUMERIC NOT NULL DEFAULT 50,
  urgency_score NUMERIC NOT NULL DEFAULT 50,
  confidence_score NUMERIC NOT NULL DEFAULT 50,
  ease_score NUMERIC NOT NULL DEFAULT 50,
  priority_score NUMERIC NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'New',
  estimated_impact TEXT NOT NULL DEFAULT '',
  actual_outcome TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_actions_user ON public.ops_actions (user_email, priority_score DESC);

CREATE TABLE IF NOT EXISTS public.ops_momentum_goals (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL,
  target_value NUMERIC,
  current_value NUMERIC,
  unit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  evidence_type TEXT NOT NULL DEFAULT 'self_reported',
  week_key TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_momentum_user ON public.ops_momentum_goals (user_email, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_hq_records (
  id TEXT PRIMARY KEY,
  module_name TEXT NOT NULL,
  record_key TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (module_name, record_key)
);

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_business_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_momentum_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_hq_records ENABLE ROW LEVEL SECURITY;
