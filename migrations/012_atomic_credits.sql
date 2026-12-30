-- 012: atomic analysis credits (Audit #003, A003-05, #12 and #19). Every change of a credit balance, of the monthly
-- usage and of a mission review now happens inside ONE database transaction, together with its ledger row and its
-- limits. A process that dies half way leaves either everything or nothing.
-- Additive and idempotent. Apply BEFORE the release that contains ops_credit.py: that code calls these functions.
-- The Python twin for the demo workspace and the test doubles is ops_credit.py; test_ops_credit.py runs the same
-- scenarios on both. Change them together.
-- Rollback: release the previous code first. It ignores the new columns, table and functions, which can then stay.
-- Credits spent on analyses while this code ran stay spent.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS usage_period TEXT,
  ADD COLUMN IF NOT EXISTS bonus_used_this_month INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.ops_reward_ledger
  ADD COLUMN IF NOT EXISTS limited BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS recovered INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS applied_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_ops_reward_ledger_applied ON public.ops_reward_ledger(applied_at DESC);

CREATE TABLE IF NOT EXISTS public.ops_usage_ledger (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  period TEXT NOT NULL,
  source TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'analysis',
  status TEXT NOT NULL DEFAULT 'reserved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ops_usage_ledger_user ON public.ops_usage_ledger(user_email, created_at DESC);
ALTER TABLE public.ops_usage_ledger ENABLE ROW LEVEL SECURITY;

-- One mission answer, one vote and one report per member and subject, also when two requests arrive together.
CREATE UNIQUE INDEX IF NOT EXISTS uq_feedback_member_subject ON public.feedback_submissions(user_email, kind, task_id)
  WHERE task_id <> '' AND (kind IN ('task', 'vote') OR category = 'moderation');

UPDATE public.ops_reward_ledger SET applied_at = updated_at WHERE status = 'applied' AND applied_at IS NULL;

-- Credits that existed before the ledger get an opening row, so that ledger and balance agree from here on.
INSERT INTO public.ops_reward_ledger (id, user_email, amount, reason, status, limited, applied_at, note)
SELECT 'opening-' || u.id, u.email, u.bonus_analyses - COALESCE(l.total, 0), 'opening', 'applied', FALSE, NOW(), 'balance before migration 012'
FROM public.users u
LEFT JOIN (SELECT user_email, SUM(amount) AS total FROM public.ops_reward_ledger WHERE status = 'applied' GROUP BY user_email) l ON l.user_email = u.email
WHERE u.bonus_analyses - COALESCE(l.total, 0) <> 0
  AND NOT EXISTS (SELECT 1 FROM public.ops_usage_ledger)
ON CONFLICT (id) DO NOTHING;

-- Lock order everywhere: community budget, then submission, then one member at a time, then ledger rows.
CREATE OR REPLACE FUNCTION public.ops_credit_settle(p_email TEXT, p_daily INTEGER, p_weekly INTEGER, p_month INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'utc')::date;
  v_day INTEGER; v_week INTEGER; v_all INTEGER; v_balance INTEGER;
  v_paid JSONB := '[]'::jsonb;
  r RECORD;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.ops_reward_ledger WHERE user_email = p_email AND status = 'queued') THEN
    RETURN v_paid;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(4102012);
  SELECT COALESCE(bonus_analyses, 0) INTO v_balance FROM public.users WHERE email = p_email FOR UPDATE;
  IF NOT FOUND THEN RETURN v_paid; END IF;
  SELECT COALESCE(SUM(amount) FILTER (WHERE (applied_at AT TIME ZONE 'utc')::date >= v_today), 0),
         COALESCE(SUM(amount) FILTER (WHERE (applied_at AT TIME ZONE 'utc')::date >= v_today - 6), 0)
    INTO v_day, v_week FROM public.ops_reward_ledger WHERE user_email = p_email AND limited AND status = 'applied';
  SELECT COALESCE(SUM(amount), 0) INTO v_all FROM public.ops_reward_ledger
    WHERE limited AND status = 'applied' AND applied_at >= date_trunc('month', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc';
  FOR r IN SELECT id, amount FROM public.ops_reward_ledger WHERE user_email = p_email AND status = 'queued' ORDER BY created_at, id FOR UPDATE LOOP
    EXIT WHEN v_day + r.amount > p_daily OR v_week + r.amount > p_weekly OR v_all + r.amount > p_month;
    UPDATE public.ops_reward_ledger SET status = 'applied', applied_at = now(), updated_at = now() WHERE id = r.id;
    v_day := v_day + r.amount; v_week := v_week + r.amount; v_all := v_all + r.amount; v_balance := v_balance + r.amount;
    v_paid := v_paid || jsonb_build_object('id', r.id, 'amount', r.amount);
  END LOOP;
  UPDATE public.users SET bonus_analyses = v_balance WHERE email = p_email;
  RETURN v_paid;
END $$;

CREATE OR REPLACE FUNCTION public.ops_credit_grant(p_id TEXT, p_email TEXT, p_amount INTEGER, p_reason TEXT, p_counterpart TEXT, p_note TEXT, p_limited BOOLEAN, p_per_day INTEGER, p_daily INTEGER, p_weekly INTEGER, p_month INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_balance INTEGER; v_amount INTEGER := p_amount; v_status TEXT; v_paid JSONB := '[]'::jsonb;
BEGIN
  IF p_limited AND p_amount <= 0 THEN RAISE EXCEPTION 'limited credits must be positive'; END IF;
  IF p_limited THEN PERFORM pg_catalog.pg_advisory_xact_lock(4102012); END IF;
  SELECT COALESCE(bonus_analyses, 0) INTO v_balance FROM public.users WHERE email = p_email FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_account', 'granted', 0, 'balance', 0, 'paid', v_paid); END IF;
  IF EXISTS (SELECT 1 FROM public.ops_reward_ledger WHERE id = p_id) THEN v_status := 'repeat';
  ELSIF p_counterpart <> '' AND EXISTS (SELECT 1 FROM public.ops_reward_ledger WHERE user_email = p_counterpart AND counterpart = p_email AND reason = p_reason AND status <> 'reversed' AND created_at > now() - INTERVAL '30 days') THEN v_status := 'mutual';
  ELSIF p_per_day > 0 AND (SELECT count(*) FROM public.ops_reward_ledger WHERE user_email = p_email AND reason = p_reason AND (created_at AT TIME ZONE 'utc')::date = (now() AT TIME ZONE 'utc')::date) >= p_per_day THEN v_status := 'day_limit';
  ELSIF p_limited THEN
    INSERT INTO public.ops_reward_ledger (id, user_email, amount, reason, counterpart, status, note, limited, created_at, updated_at)
      VALUES (p_id, p_email, v_amount, p_reason, p_counterpart, 'queued', p_note, TRUE, clock_timestamp(), clock_timestamp());
  ELSE
    v_amount := GREATEST(p_amount, -v_balance);
    v_balance := v_balance + v_amount;
    INSERT INTO public.ops_reward_ledger (id, user_email, amount, reason, counterpart, status, note, limited, applied_at)
      VALUES (p_id, p_email, v_amount, p_reason, p_counterpart, 'applied', p_note, FALSE, now());
    UPDATE public.users SET bonus_analyses = v_balance WHERE email = p_email;
    v_status := 'applied';
  END IF;
  IF p_limited THEN
    v_paid := public.ops_credit_settle(p_email, p_daily, p_weekly, p_month);
    SELECT COALESCE(bonus_analyses, 0) INTO v_balance FROM public.users WHERE email = p_email;
    IF v_status IS NULL THEN SELECT status INTO v_status FROM public.ops_reward_ledger WHERE id = p_id; END IF;
  END IF;
  RETURN jsonb_build_object('status', v_status, 'granted', CASE WHEN v_status = 'applied' THEN v_amount ELSE 0 END, 'balance', v_balance, 'paid', v_paid);
END $$;

-- Takes back what is still there. Credits that were already used for an analysis cannot be recovered; the row says how many were.
CREATE OR REPLACE FUNCTION public.ops_credit_reverse(p_id TEXT, p_note TEXT, p_actor TEXT, p_audit_id TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_email TEXT; v_balance INTEGER; v_recovered INTEGER := 0; r RECORD;
BEGIN
  SELECT user_email INTO v_email FROM public.ops_reward_ledger WHERE id = p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing'); END IF;
  SELECT COALESCE(bonus_analyses, 0) INTO v_balance FROM public.users WHERE email = v_email FOR UPDATE;
  SELECT * INTO r FROM public.ops_reward_ledger WHERE id = p_id FOR UPDATE;
  IF r.status = 'reversed' THEN RETURN jsonb_build_object('status', 'already'); END IF;
  IF r.status = 'applied' AND v_balance IS NOT NULL THEN
    v_recovered := LEAST(r.amount, v_balance);
    UPDATE public.users SET bonus_analyses = v_balance - v_recovered WHERE email = v_email;
  END IF;
  UPDATE public.ops_reward_ledger SET status = 'reversed', recovered = v_recovered, note = p_note, updated_at = now() WHERE id = p_id;
  INSERT INTO public.ops_circle_audit (id, actor, action, target, note) VALUES (p_audit_id, p_actor, 'reward_reversed', p_id, p_note);
  RETURN jsonb_build_object('status', 'reversed', 'amount', r.amount, 'was', r.status, 'recovered', v_recovered);
END $$;

-- An analysis right is taken BEFORE the work and given back when the work fails. The monthly plan quota goes first,
-- then one-time credits. p_id is the caller's idempotency key.
CREATE OR REPLACE FUNCTION public.ops_analysis_reserve(p_id TEXT, p_email TEXT, p_plan_limit INTEGER, p_kind TEXT, p_allow_bonus BOOLEAN, p_stale_minutes INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_period TEXT := to_char(now() AT TIME ZONE 'utc', 'YYYY-MM');
  u RECORD; r RECORD; v_used INTEGER; v_bonus_used INTEGER; v_balance INTEGER; v_source TEXT; v_status TEXT;
BEGIN
  SELECT * INTO u FROM public.users WHERE email = p_email FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'no_account', 'used', 0, 'limit', 0, 'bonus', 0); END IF;
  v_balance := COALESCE(u.bonus_analyses, 0);
  IF COALESCE(u.usage_period, to_char(u.last_analysis AT TIME ZONE 'utc', 'YYYY-MM'), '') = v_period THEN
    v_used := COALESCE(u.analyses_this_month, 0); v_bonus_used := u.bonus_used_this_month;
  ELSE
    v_used := 0; v_bonus_used := 0;
  END IF;
  FOR r IN SELECT * FROM public.ops_usage_ledger WHERE user_email = p_email AND status = 'reserved' AND updated_at < now() - make_interval(mins => p_stale_minutes) FOR UPDATE LOOP
    UPDATE public.ops_usage_ledger SET status = 'released', updated_at = now() WHERE id = r.id;
    IF r.source = 'bonus' THEN v_balance := v_balance + 1; END IF;
    IF r.period = v_period THEN
      v_used := GREATEST(0, v_used - 1);
      IF r.source = 'bonus' THEN v_bonus_used := GREATEST(0, v_bonus_used - 1); END IF;
    END IF;
  END LOOP;
  SELECT status INTO v_status FROM public.ops_usage_ledger WHERE id = p_id;
  IF v_status = 'reserved' THEN v_status := 'running';
  ELSIF v_status = 'settled' THEN v_status := 'repeat';
  ELSE
    v_source := CASE WHEN v_used - v_bonus_used < p_plan_limit THEN 'plan' WHEN p_allow_bonus AND v_balance > 0 THEN 'bonus' END;
    IF v_source IS NULL THEN v_status := 'denied';
    ELSE
      v_status := 'reserved';
      v_used := v_used + 1;
      IF v_source = 'bonus' THEN v_balance := v_balance - 1; v_bonus_used := v_bonus_used + 1; END IF;
      INSERT INTO public.ops_usage_ledger (id, user_email, period, source, kind) VALUES (p_id, p_email, v_period, v_source, p_kind)
        ON CONFLICT (id) DO UPDATE SET period = EXCLUDED.period, source = EXCLUDED.source, status = 'reserved', updated_at = now();
    END IF;
  END IF;
  UPDATE public.users SET usage_period = v_period, analyses_this_month = v_used, bonus_used_this_month = v_bonus_used, bonus_analyses = v_balance WHERE email = p_email;
  RETURN jsonb_build_object('status', v_status, 'source', v_source, 'used', v_used, 'limit', p_plan_limit + v_bonus_used + v_balance, 'bonus', v_balance);
END $$;

CREATE OR REPLACE FUNCTION public.ops_analysis_finish(p_id TEXT, p_email TEXT, p_done BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_period TEXT := to_char(now() AT TIME ZONE 'utc', 'YYYY-MM');
  r RECORD;
BEGIN
  PERFORM 1 FROM public.users WHERE email = p_email FOR UPDATE;
  SELECT * INTO r FROM public.ops_usage_ledger WHERE id = p_id AND user_email = p_email FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing'); END IF;
  IF p_done THEN UPDATE public.users SET last_analysis = now() WHERE email = p_email; END IF;
  IF r.status <> 'reserved' THEN RETURN jsonb_build_object('status', r.status); END IF;
  UPDATE public.ops_usage_ledger SET status = CASE WHEN p_done THEN 'settled' ELSE 'released' END, updated_at = now() WHERE id = p_id;
  IF NOT p_done THEN
    UPDATE public.users SET
      bonus_analyses = COALESCE(bonus_analyses, 0) + CASE WHEN r.source = 'bonus' THEN 1 ELSE 0 END,
      analyses_this_month = CASE WHEN r.period = usage_period AND r.period = v_period THEN GREATEST(0, COALESCE(analyses_this_month, 0) - 1) ELSE analyses_this_month END,
      bonus_used_this_month = CASE WHEN r.source = 'bonus' AND r.period = usage_period AND r.period = v_period THEN GREATEST(0, bonus_used_this_month - 1) ELSE bonus_used_this_month END
    WHERE email = p_email;
  END IF;
  RETURN jsonb_build_object('status', CASE WHEN p_done THEN 'settled' ELSE 'released' END, 'source', r.source);
END $$;

-- One vote, the decision it leads to, and both payments. Two votes at the same moment both count.
CREATE OR REPLACE FUNCTION public.ops_mission_vote(p_submission BIGINT, p_voter TEXT, p_helpful BOOLEAN, p_counted BOOLEAN, p_author_id TEXT, p_author_amount INTEGER, p_voter_id TEXT, p_voter_amount INTEGER, p_per_day INTEGER, p_daily INTEGER, p_weekly INTEGER, p_month INTEGER)
RETURNS JSONB LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  s RECORD; v_yes INTEGER; v_no INTEGER; v_status TEXT; v_author JSONB; v_voter JSONB;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(4102012);
  SELECT * INTO s FROM public.feedback_submissions WHERE id = p_submission AND kind = 'task' FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'missing'); END IF;
  IF COALESCE(s.peer_voters, '[]'::jsonb) ? p_voter THEN RETURN jsonb_build_object('status', 'repeat'); END IF;
  v_yes := COALESCE(s.helpful_votes, 0) + CASE WHEN p_counted AND p_helpful THEN 1 ELSE 0 END;
  v_no := COALESCE(s.unhelpful_votes, 0) + CASE WHEN p_counted AND NOT p_helpful THEN 1 ELSE 0 END;
  v_status := COALESCE(NULLIF(s.peer_status, ''), 'pending');
  IF v_status = 'pending' THEN
    v_status := CASE WHEN v_yes >= 2 THEN 'approved' WHEN v_no >= 2 AND v_yes = 0 THEN 'rejected' ELSE 'pending' END;
  END IF;
  UPDATE public.feedback_submissions SET peer_voters = COALESCE(s.peer_voters, '[]'::jsonb) || to_jsonb(p_voter), helpful_votes = v_yes, unhelpful_votes = v_no,
    peer_status = v_status, peer_reward_granted = COALESCE(s.peer_reward_granted, FALSE) OR v_status = 'approved' WHERE id = p_submission;
  IF v_status = 'approved' AND COALESCE(NULLIF(s.peer_status, ''), 'pending') = 'pending' THEN
    v_author := public.ops_credit_grant(p_author_id, s.user_email, p_author_amount, 'mission_peer', '', '', TRUE, 0, p_daily, p_weekly, p_month);
  END IF;
  IF p_counted THEN
    v_voter := public.ops_credit_grant(p_voter_id, p_voter, p_voter_amount, 'review', '', '', TRUE, p_per_day, p_daily, p_weekly, p_month);
  END IF;
  RETURN jsonb_build_object('status', 'voted', 'peer_status', v_status, 'was', COALESCE(NULLIF(s.peer_status, ''), 'pending'), 'author', v_author, 'voter', v_voter);
END $$;

-- Read-only check: accounts whose balance is not what their ledgers add up to. An empty answer means they agree.
CREATE OR REPLACE FUNCTION public.ops_credit_check()
RETURNS JSONB LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('user_id', x.id, 'balance', x.have, 'expected', x.want) ORDER BY x.id), '[]'::jsonb) FROM (
    SELECT u.id, COALESCE(u.bonus_analyses, 0) AS have,
      COALESCE((SELECT SUM(CASE WHEN l.status = 'applied' THEN l.amount WHEN l.status = 'reversed' AND l.applied_at IS NOT NULL THEN l.amount - l.recovered ELSE 0 END) FROM public.ops_reward_ledger l WHERE l.user_email = u.email), 0)
      - (SELECT count(*) FROM public.ops_usage_ledger g WHERE g.user_email = u.email AND g.source = 'bonus' AND g.status IN ('reserved', 'settled')) AS want
    FROM public.users u) x
  WHERE x.have <> x.want
$$;

-- Only the server may call these. Supabase otherwise offers every function in "public" to signed-out visitors.
REVOKE ALL ON FUNCTION public.ops_credit_settle(TEXT, INTEGER, INTEGER, INTEGER), public.ops_credit_grant(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER), public.ops_credit_reverse(TEXT, TEXT, TEXT, TEXT), public.ops_analysis_reserve(TEXT, TEXT, INTEGER, TEXT, BOOLEAN, INTEGER), public.ops_analysis_finish(TEXT, TEXT, BOOLEAN), public.ops_mission_vote(BIGINT, TEXT, BOOLEAN, BOOLEAN, TEXT, INTEGER, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER), public.ops_credit_check() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ops_credit_settle(TEXT, INTEGER, INTEGER, INTEGER), public.ops_credit_grant(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER), public.ops_credit_reverse(TEXT, TEXT, TEXT, TEXT), public.ops_analysis_reserve(TEXT, TEXT, INTEGER, TEXT, BOOLEAN, INTEGER), public.ops_analysis_finish(TEXT, TEXT, BOOLEAN), public.ops_mission_vote(BIGINT, TEXT, BOOLEAN, BOOLEAN, TEXT, INTEGER, TEXT, INTEGER, INTEGER, INTEGER, INTEGER, INTEGER), public.ops_credit_check() TO service_role;
