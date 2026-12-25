-- OPS Experience 2.4: OPS Circle 2.0 (Social Posts, Follows, Profiles, Likes/Bookmarks, Notifications) & Cross-Device Preference Sync
CREATE TABLE IF NOT EXISTS public.ops_circle_posts (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'OPS Üyesi',
  author_handle TEXT NOT NULL DEFAULT '@member',
  sector TEXT NOT NULL DEFAULT 'Genel E-Ticaret',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT 'Paylaşım',
  challenge_id TEXT NOT NULL DEFAULT '',
  metric_badge TEXT NOT NULL DEFAULT '',
  hide_financials INTEGER NOT NULL DEFAULT 1,
  likes_count INTEGER NOT NULL DEFAULT 0,
  liked_emails_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_emails_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  comments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ops_circle_posts_created ON public.ops_circle_posts(created_at DESC);
ALTER TABLE public.ops_circle_posts ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.ops_circle_profiles (
  user_email TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'OPS Kurucu',
  handle TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT 'Genel E-Ticaret',
  bio TEXT NOT NULL DEFAULT '',
  hide_financials BOOLEAN NOT NULL DEFAULT TRUE,
  challenge_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  following_handles JSONB NOT NULL DEFAULT '[]'::jsonb,
  joined_sectors JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.ops_circle_profiles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ops_notification_prefs
  ADD COLUMN IF NOT EXISTS pinned_modules_json JSONB NOT NULL DEFAULT '["stage3d","financial","tax","marketing"]'::jsonb,
  ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'tr',
  ADD COLUMN IF NOT EXISTS preferred_theme TEXT NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS hot_corner_enabled BOOLEAN NOT NULL DEFAULT TRUE;
