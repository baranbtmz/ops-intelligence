-- 007: per-account state that lived only in server memory and was lost at every deploy:
-- Circle notifications, blocked authors, mission claims, and isolated demo workspaces.
-- Additive and idempotent. Rollback: DROP TABLE public.ops_user_state; (the app then falls back to memory)
CREATE TABLE IF NOT EXISTS public.ops_user_state (
  user_email TEXT NOT NULL,
  state_key TEXT NOT NULL,
  value_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_email, state_key)
);
CREATE INDEX IF NOT EXISTS idx_ops_user_state_key ON public.ops_user_state(state_key, updated_at);
ALTER TABLE public.ops_user_state ENABLE ROW LEVEL SECURITY;
