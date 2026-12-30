-- 009: one row per AI model call, so OPS HQ can show what the AI really costs.
-- Holds no prompt, answer or customer identity. Additive and idempotent.
-- Rollback: DROP TABLE public.ai_usage_events; (the panel then says "Veri yok")
CREATE TABLE IF NOT EXISTS public.ai_usage_events (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  feature TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  cached_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ai_usage_events_day ON public.ai_usage_events(day);
ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
