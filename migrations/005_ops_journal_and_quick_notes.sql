-- OPS Experience 2.3 — OPS Quick Note & OPS Business Journal
-- Durable, tenant-isolated notes, past/present/future calendar targets, one-off/recurring reminders,
-- strict opt-in AI context (default FALSE), and explicit Action/Memory promotion.

CREATE TABLE IF NOT EXISTS public.ops_journal_notes (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  target_date TEXT NOT NULL,
  target_time TEXT NOT NULL DEFAULT '',
  timezone_name TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  reminder_at TEXT NOT NULL DEFAULT '',
  recurrence TEXT NOT NULL DEFAULT 'none',
  reminder_completed BOOLEAN NOT NULL DEFAULT FALSE,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  allow_ai_context BOOLEAN NOT NULL DEFAULT FALSE,
  linked_entity_type TEXT NOT NULL DEFAULT '',
  linked_entity_id TEXT NOT NULL DEFAULT '',
  linked_entity_label TEXT NOT NULL DEFAULT '',
  converted_action_id TEXT NOT NULL DEFAULT '',
  converted_memory_id TEXT NOT NULL DEFAULT '',
  client_request_id TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_journal_user_date ON public.ops_journal_notes (user_email, target_date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ops_journal_user_idem
  ON public.ops_journal_notes (user_email, client_request_id)
  WHERE client_request_id <> '';

ALTER TABLE public.ops_journal_notes ENABLE ROW LEVEL SECURITY;
