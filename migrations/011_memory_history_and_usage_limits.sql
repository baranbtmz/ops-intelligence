-- 011: business memory changes and hourly ceilings survive a restart and are shared by every server process.
-- Additive and idempotent. ops_usage_slots holds a one-way hash of the caller, never an address or e-mail.
-- Rollback: DROP TABLE public.ops_memory_history; DROP TABLE public.ops_usage_slots; (the app then falls back to process memory)
CREATE TABLE IF NOT EXISTS public.ops_memory_history (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  action TEXT NOT NULL,
  memory_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  value_text TEXT NOT NULL DEFAULT '',
  at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_memory_history_owner ON public.ops_memory_history(user_email, at DESC);
ALTER TABLE public.ops_memory_history ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_usage_slots (
  id TEXT PRIMARY KEY,
  bucket TEXT NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_usage_slots_bucket ON public.ops_usage_slots(bucket, used_at);
ALTER TABLE public.ops_usage_slots ENABLE ROW LEVEL SECURITY;
