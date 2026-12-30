-- 010: website funnel for OPS HQ. The counters lived in server memory and went back to zero at every deploy.
-- One row per browser session and step; session_id is a random value made in the browser, with no address, account or
-- device data. Additive and idempotent. Until it is applied the panel counts in memory and says so.
-- Rollback: DROP TABLE public.hq_funnel_events;
CREATE TABLE IF NOT EXISTS public.hq_funnel_events (
  session_id TEXT NOT NULL,
  event TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, event)
);
CREATE INDEX IF NOT EXISTS idx_hq_funnel_events_day ON public.hq_funnel_events(event, day);
ALTER TABLE public.hq_funnel_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hq_funnel_events FROM anon, authenticated;
