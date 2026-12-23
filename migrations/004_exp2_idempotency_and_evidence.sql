-- Issue #12 & #13: Server-side Action Center Idempotency + Authoritative Evidence Tracking
-- Do NOT execute on production during Audit #002 remediation sprint; verified against isolated test DB.

ALTER TABLE IF EXISTS public.ops_actions
  ADD COLUMN IF NOT EXISTS client_request_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS measurement_source TEXT NOT NULL DEFAULT 'self_reported',
  ADD COLUMN IF NOT EXISTS verified_measurement TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS evidence_type TEXT NOT NULL DEFAULT 'self_reported';

CREATE UNIQUE INDEX IF NOT EXISTS idx_ops_actions_user_idempotency
  ON public.ops_actions (user_email, client_request_id)
  WHERE client_request_id <> '';
