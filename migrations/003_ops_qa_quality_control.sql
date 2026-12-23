-- OPS HQ Quality Control — Automated Playwright QA Runs & Defect Tracking
-- Safe idempotent migration with Row Level Security enabled.

CREATE TABLE IF NOT EXISTS public.ops_qa_runs (
  id TEXT PRIMARY KEY,
  run_source TEXT NOT NULL DEFAULT 'github_actions',
  commit_sha TEXT NOT NULL DEFAULT '',
  target_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'passed',
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  defects JSONB NOT NULL DEFAULT '[]'::jsonb,
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_qa_runs_created ON public.ops_qa_runs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_qa_defects (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  defect_key TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'functional',
  severity TEXT NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  screen_id TEXT NOT NULL DEFAULT '',
  github_issue_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_qa_defects_status ON public.ops_qa_defects (status, updated_at DESC);

ALTER TABLE public.ops_qa_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_qa_defects ENABLE ROW LEVEL SECURITY;
