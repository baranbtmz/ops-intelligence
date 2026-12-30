-- 008: OPS Circle as a community (#19). Comments, reactions, follows, challenge entries and notifications each
-- get their own rows, so two members acting at the same moment no longer overwrite each other, and every
-- analysis credit is written to a ledger whose primary key makes a second payment impossible.
-- Additive and idempotent. Apply 007 first, and apply both BEFORE the release that contains ops_circle.py.
-- The JSON columns of 006 (liked_emails_json, saved_emails_json, comments_json) stay but are no longer read.
-- On 2026-12-30 the live ops_circle_posts table had 0 rows, so nothing is copied; check that again before applying.
-- Rollback: DROP TABLE the seven tables created here; the added columns can stay, older code ignores them.
ALTER TABLE public.ops_circle_posts
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'lesson',
  ADD COLUMN IF NOT EXISTS slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS verified_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'visible',
  ADD COLUMN IF NOT EXISTS accepted_comment_id TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_ops_circle_posts_author ON public.ops_circle_posts(user_email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ops_circle_posts_handle ON public.ops_circle_posts(author_handle, created_at DESC);

ALTER TABLE public.ops_circle_profiles
  ADD COLUMN IF NOT EXISTS discoverable BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS show_achievements BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_ops_circle_profiles_handle ON public.ops_circle_profiles(handle);

CREATE TABLE IF NOT EXISTS public.ops_circle_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  parent_id TEXT NOT NULL DEFAULT '',
  user_email TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  author_handle TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_comments_post ON public.ops_circle_comments(post_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ops_circle_comments_author ON public.ops_circle_comments(user_email, created_at);
ALTER TABLE public.ops_circle_comments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_reactions (
  target_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (target_id, user_email, kind)
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_reactions_user ON public.ops_circle_reactions(user_email, kind, created_at DESC);
ALTER TABLE public.ops_circle_reactions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_follows (
  user_email TEXT NOT NULL,
  handle TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_email, handle)
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_follows_handle ON public.ops_circle_follows(handle);
ALTER TABLE public.ops_circle_follows ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_entries (
  user_email TEXT NOT NULL,
  challenge_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  plan_text TEXT NOT NULL DEFAULT '',
  result_text TEXT NOT NULL DEFAULT '',
  post_id TEXT NOT NULL DEFAULT '',
  baseline_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_email, challenge_id, period_key)
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_entries_period ON public.ops_circle_entries(challenge_id, period_key);
ALTER TABLE public.ops_circle_entries ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_notifications (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  kind TEXT NOT NULL,
  actor_name TEXT NOT NULL DEFAULT '',
  actor_handle TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL DEFAULT 0,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_notifications_user ON public.ops_circle_notifications(user_email, created_at DESC);
ALTER TABLE public.ops_circle_notifications ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_reward_ledger (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  counterpart TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_reward_ledger_user ON public.ops_reward_ledger(user_email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ops_reward_ledger_created ON public.ops_reward_ledger(created_at DESC);
ALTER TABLE public.ops_reward_ledger ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_audit (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_circle_audit_created ON public.ops_circle_audit(created_at DESC);
ALTER TABLE public.ops_circle_audit ENABLE ROW LEVEL SECURITY;
