"""Audit #003, A003-05 (#12, #19): credits, limits and analysis rights change completely or not at all.

The rules run twice: on a real temporary PostgreSQL with migrations/*.sql, and on the Python twin the demo uses.
The races, the crash and the access rights can only be shown on the real one."""
import json
import os

import pytest

os.environ.setdefault("JWT_SECRET", "local-test-secret-minimum-32-characters-long")

import ops_credit
from ops_hq_v2 import DurablePersistenceError
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB
from scripts.qa.temp_postgres import TempPostgres, available

A, B, C = "ayse@shop.test", "burak@shop.test", "deniz@shop.test"


@pytest.fixture(scope="module")
def server():
    if not available():
        if os.getenv("CI"):
            pytest.fail("PostgreSQL is missing on CI: the concurrency tests must run there")
        pytest.skip("PostgreSQL is not installed here")
    pg = TempPostgres()
    try:
        pg.migrate()
        yield pg
    finally:
        pg.stop()


class Pg:
    def __init__(self, db):
        self.db = db
        db.sql("TRUNCATE public.users, public.feedback_submissions, public.ops_reward_ledger, public.ops_usage_ledger, public.ops_circle_audit")
        self.rows = lambda table: db.rows(f"SELECT * FROM public.{table}")

    def add(self, table, **row):
        self.db.sql(f"INSERT INTO public.{table} ({', '.join(row)}) VALUES ({', '.join(self.db.call('f', {'x': json.dumps(v) if isinstance(v, list) else v}).split('=> ', 1)[1][:-1] for v in row.values())})")

    def set(self, table, sets, where="TRUE"):
        self.db.sql(f"UPDATE public.{table} SET " + ", ".join(f"{k} = '{v}'" if v is not None else f"{k} = NULL" for k, v in sets.items()) + f" WHERE {where}")


class Twin:
    def __init__(self, path):
        self.db = SQLiteSupabaseDB(path)
        self.rows = lambda table: self.db.table(table).select("*").execute().data

    def add(self, table, **row):
        self.db.table(table).insert(row).execute()

    def set(self, table, sets, where="TRUE"):
        conn = self.db._conn()
        conn.execute(f"UPDATE {table} SET " + ", ".join(f"{k} = ?" for k in sets) + f" WHERE {where}", list(sets.values()))
        conn.commit()
        conn.close()


@pytest.fixture(params=["postgres", "python"])
def world(request, tmp_path):
    w = Pg(request.getfixturevalue("server")) if request.param == "postgres" else Twin(str(tmp_path / "t.db"))
    for email in (A, B, C):
        w.add("users", email=email, name="x")
    return w


@pytest.fixture
def pg(server):
    w = Pg(server)
    for email in (A, B, C):
        w.add("users", email=email, name="x")
    return w


def user(w, email=A):
    return next(u for u in w.rows("users") if u["email"] == email)


def balance(w, email=A):
    return user(w, email)["bonus_analyses"]


def day(offset):
    from datetime import datetime, timedelta, timezone
    return (datetime.now(timezone.utc) - timedelta(days=offset)).isoformat()


# ── The same rules on both ─────────────────────────────────────────────────────────────────────────
def test_a_contribution_pays_once_and_unknown_accounts_get_nothing(world):
    first = ops_credit.grant(world.db, A, 5, "mission", "k")
    assert (first["status"], first["granted"], first["balance"], len(first["paid"])) == ("applied", 5, 5, 1)
    again = ops_credit.grant(world.db, A, 5, "mission", "k")
    assert (again["status"], again["granted"], again["balance"], again["paid"]) == ("repeat", 0, 5, [])
    assert ops_credit.grant(world.db, "kimse@shop.test", 5, "mission", "z")["status"] == "no_account"
    assert balance(world) == 5 and len(world.rows("ops_reward_ledger")) == 1 and ops_credit.check(world.db) == []


def test_limits_queue_and_later_days_pay_without_losing(world, monkeypatch):
    assert [ops_credit.grant(world.db, A, 10, "answer", f"k{i}")["status"] for i in range(3)] == ["applied", "applied", "queued"]
    assert balance(world) == 20 and ops_credit.settle(world.db, A) == []
    world.set("ops_reward_ledger", {"applied_at": day(1)}, "status = 'applied'")
    monkeypatch.setenv("OPS_CIRCLE_MONTHLY_BUDGET", "0")
    assert ops_credit.settle(world.db, A) == []
    monkeypatch.delenv("OPS_CIRCLE_MONTHLY_BUDGET")
    assert [r["amount"] for r in ops_credit.settle(world.db, A)] == [10] and balance(world) == 30
    for i in range(8):  # six of these seven days are used up to the weekly limit of 60
        world.set("ops_reward_ledger", {"applied_at": day(2)}, "status = 'applied'")
        ops_credit.grant(world.db, A, 10, "answer", f"w{i}")
    assert balance(world) == 60 and ops_credit.check(world.db) == []


def test_gifts_do_not_use_up_the_community_limits_and_a_kind_can_have_a_daily_number(world):
    assert ops_credit.grant(world.db, A, 90, "award", "gift", limited=False)["balance"] == 90
    assert [ops_credit.grant(world.db, A, 1, "memory", f"m{i}", per_day=3)["status"] for i in range(5)] == ["applied"] * 3 + ["day_limit"] * 2
    assert ops_credit.grant(world.db, A, 22, "answer", "big")["status"] == "applied" and balance(world) == 115


def test_two_members_do_not_pay_each_other_in_turn(world):
    assert ops_credit.grant(world.db, B, 5, "answer", "1", counterpart=A)["status"] == "applied"
    assert ops_credit.grant(world.db, A, 5, "answer", "2", counterpart=B)["status"] == "mutual" and balance(world) == 0


def test_a_correction_never_goes_below_zero_and_says_what_it_took(world):
    ops_credit.grant(world.db, A, 5, "award", "g", limited=False)
    out = ops_credit.grant(world.db, A, -20, "adjust", "a", limited=False)
    assert (out["granted"], out["balance"]) == (-5, 0) and ops_credit.check(world.db) == []


def test_reversal_takes_back_once_and_only_what_is_left(world):
    ops_credit.grant(world.db, A, 5, "mission", "k")
    row = world.rows("ops_reward_ledger")[0]["id"]
    for i in range(2):
        assert ops_credit.reserve_analysis(world.db, A, 0, "analysis", f"r{i}")["source"] == "bonus"
    out = ops_credit.reverse(world.db, row, "hq@shop.test", "Kopya içerik")
    assert (out["status"], out["was"], out["recovered"]) == ("reversed", "applied", 3) and balance(world) == 0
    assert ops_credit.reverse(world.db, row, "hq@shop.test", "Kopya içerik")["status"] == "already"
    assert ops_credit.reverse(world.db, "rw-yok", "hq@shop.test", "Kopya içerik")["status"] == "missing"
    assert ops_credit.grant(world.db, A, 5, "mission", "k")["status"] == "repeat" and ops_credit.check(world.db) == []
    assert [a["target"] for a in world.rows("ops_circle_audit")] == [row]


def test_reversing_a_queued_reward_only_empties_the_queue(world):
    for i in range(3):
        ops_credit.grant(world.db, A, 10, "answer", f"k{i}")
    queued = next(r["id"] for r in world.rows("ops_reward_ledger") if r["status"] == "queued")
    assert ops_credit.reverse(world.db, queued, "hq@shop.test", "Yanlış kayıt")["recovered"] == 0
    assert balance(world) == 20 and ops_credit.check(world.db) == []


def test_analysis_rights_use_the_plan_first_then_credits_and_come_back_after_a_failure(world):
    ops_credit.grant(world.db, A, 1, "award", "g", limited=False)
    first = ops_credit.reserve_analysis(world.db, A, 1, "analysis", "one")
    assert (first["status"], first["source"], first["used"], first["limit"]) == ("reserved", "plan", 1, 2)
    assert ops_credit.reserve_analysis(world.db, A, 1, "analysis", "one")["status"] == "running"
    ops_credit.finish_analysis(world.db, A, first["id"], done=True)
    assert ops_credit.reserve_analysis(world.db, A, 1, "analysis", "one")["status"] == "repeat"
    assert ops_credit.reserve_analysis(world.db, A, 1, "shopify_check", allow_bonus=False)["status"] == "denied"
    second = ops_credit.reserve_analysis(world.db, A, 1, "analysis", "two")
    assert (second["source"], second["bonus"], second["used"], second["limit"]) == ("bonus", 0, 2, 2)
    assert ops_credit.reserve_analysis(world.db, A, 1, "analysis", "three")["status"] == "denied"
    ops_credit.finish_analysis(world.db, A, second["id"], done=False)
    ops_credit.finish_analysis(world.db, A, second["id"], done=False)  # a repeated release returns nothing more
    assert balance(world) == 1 and user(world)["analyses_this_month"] == 1 and ops_credit.check(world.db) == []
    assert ops_credit.reserve_analysis(world.db, A, 1, "analysis", "two")["status"] == "reserved"  # a failed one may be tried again
    assert ops_credit.reserve_analysis(world.db, "kimse@shop.test", 1, "analysis")["status"] == "no_account"


def test_the_monthly_quota_starts_again_and_credits_stay(world):
    world.set("users", {"analyses_this_month": 7, "bonus_analyses": 0, "last_analysis": "2025-01-20T10:00:00+00:00"}, f"email = '{A}'")
    assert ops_credit.month_usage(user(world))["used"] == 0
    out = ops_credit.reserve_analysis(world.db, A, 2, "analysis")
    assert (out["status"], out["used"]) == ("reserved", 1)
    world.set("users", {"analyses_this_month": 2, "last_analysis": day(0)}, f"email = '{B}'")  # before the migration, this month
    assert ops_credit.reserve_analysis(world.db, B, 2, "analysis")["status"] == "denied"


def test_a_right_left_open_by_a_dead_process_is_given_back(world):
    ops_credit.grant(world.db, A, 1, "award", "g", limited=False)
    ops_credit.reserve_analysis(world.db, A, 0, "analysis", "lost")
    assert ops_credit.reserve_analysis(world.db, A, 0, "analysis", "next")["status"] == "denied"
    world.set("ops_usage_ledger", {"updated_at": day(1)})
    assert ops_credit.reserve_analysis(world.db, A, 0, "analysis", "next")["status"] == "reserved"
    assert balance(world) == 0 and ops_credit.check(world.db) == []


def test_a_vote_decides_and_pays_in_one_step(world):
    world.add("feedback_submissions", user_email=C, kind="task", task_id="mt_layout_template", message="x")
    sid = world.rows("feedback_submissions")[0]["id"]
    vote = lambda who, ok=True, counted=True: ops_credit.vote(world.db, sid, who, ok, counted, author_amount=5, voter_amount=2, per_day=5)
    one = vote(A)
    assert (one["peer_status"], one["author"], one["voter"]["granted"]) == ("pending", None, 2)
    assert vote(A)["status"] == "repeat" and vote("yeni@shop.test", counted=False)["voter"] is None
    two = vote(B)
    assert (two["peer_status"], two["was"], two["author"]["granted"]) == ("approved", "pending", 5)
    assert [balance(world, e) for e in (A, B, C)] == [2, 2, 5]
    row = world.rows("feedback_submissions")[0]
    assert row["helpful_votes"] == 2 and row["peer_voters"] == [A, "yeni@shop.test", B] and row["peer_reward_granted"]
    assert ops_credit.vote(world.db, 999999, A, True, True, author_amount=5, voter_amount=2, per_day=5)["status"] == "missing"


def test_a_failed_call_is_reported_and_not_swallowed(world):
    with pytest.raises(DurablePersistenceError):
        ops_credit.grant(world.db, A, 0, "mission", "k")
    assert world.rows("ops_reward_ledger") == []


# ── Many at the same moment, on real PostgreSQL ────────────────────────────────────────────────────
class Recorder:
    """Builds the exact call the product makes, without running it."""
    def __init__(self):
        self.made = []

    def rpc(self, name, args):
        self.made.append(TempPostgres.call(name, args))
        raise RuntimeError("recorded")


def race(pg, calls):
    rec = Recorder()
    for call in calls:
        with pytest.raises(DurablePersistenceError):
            call(rec)
    return [json.loads(x) for x in pg.db.together(rec.made)]


def test_the_same_reward_twenty_times_at_once_pays_once(pg):
    out = race(pg, [lambda db: ops_credit.grant(db, A, 5, "mission", "same")] * 20)
    assert sorted(o["status"] for o in out) == ["applied"] + ["repeat"] * 19
    assert balance(pg) == 5 and ops_credit.check(pg.db) == []


def test_many_rewards_at_once_never_pass_the_daily_limit(pg):
    out = race(pg, [lambda db, i=i: ops_credit.grant(db, A, 5, "answer", f"k{i}") for i in range(20)])
    assert sum(o["granted"] for o in out) <= 25 and balance(pg) == 25
    assert sorted(r["status"] for r in pg.rows("ops_reward_ledger")) == ["applied"] * 5 + ["queued"] * 15 and ops_credit.check(pg.db) == []


def test_many_members_at_once_never_pass_the_community_budget(pg, monkeypatch):
    monkeypatch.setenv("OPS_CIRCLE_MONTHLY_BUDGET", "30")
    for i in range(16):
        pg.add("users", email=f"m{i}@shop.test", name="x")
    race(pg, [lambda db, i=i: ops_credit.grant(db, f"m{i}@shop.test", 5, "answer", f"k{i}") for i in range(16)])
    assert sum(u["bonus_analyses"] for u in pg.rows("users")) == 30 and ops_credit.check(pg.db) == []


def test_two_members_rewarding_each_other_at_once_get_one_reward(pg):
    out = race(pg, [lambda db, i=i: ops_credit.grant(db, *((A, 5, "answer", f"a{i}") if i % 2 else (B, 5, "answer", f"b{i}")), counterpart=B if i % 2 else A) for i in range(6)])
    assert {o["status"] for o in out} == {"applied", "mutual"} and 0 in (balance(pg, A), balance(pg, B))


def test_analyses_started_together_cannot_overspend(pg):
    ops_credit.grant(pg.db, A, 3, "award", "g", limited=False)
    out = race(pg, [lambda db, i=i: ops_credit.reserve_analysis(db, A, 4, "analysis", f"r{i}") for i in range(20)])
    assert sorted(o["source"] or "none" for o in out) == ["bonus"] * 3 + ["none"] * 13 + ["plan"] * 4
    assert balance(pg) == 0 and user(pg)["analyses_this_month"] == 7 and ops_credit.check(pg.db) == []


def test_one_click_sent_ten_times_uses_one_right(pg):
    out = race(pg, [lambda db: ops_credit.reserve_analysis(db, A, 10, "analysis", "click")] * 10)
    assert sorted(o["status"] for o in out) == ["reserved"] + ["running"] * 9 and user(pg)["analyses_this_month"] == 1


def test_rewards_reversals_and_analyses_mixed_leave_balance_and_ledger_equal(pg):
    ops_credit.grant(pg.db, A, 10, "award", "g", limited=False)
    row = pg.rows("ops_reward_ledger")[0]["id"]
    race(pg, [lambda db: ops_credit.reverse(db, row, "hq@shop.test", "Yanlış kayıt")] * 4 + [lambda db, i=i: ops_credit.grant(db, A, 2, "review", f"k{i}") for i in range(6)]
         + [lambda db, i=i: ops_credit.reserve_analysis(db, A, 0, "analysis", f"r{i}") for i in range(8)])
    assert balance(pg) >= 0 and ops_credit.check(pg.db) == [] and len(pg.rows("ops_circle_audit")) == 1


def test_votes_at_the_same_moment_all_count_and_pay_the_author_once(pg):
    pg.add("feedback_submissions", user_email=C, kind="task", task_id="mt_layout_template", message="x")
    sid = pg.rows("feedback_submissions")[0]["id"]
    for i in range(12):
        pg.add("users", email=f"v{i}@shop.test", name="x")
    race(pg, [lambda db, i=i: ops_credit.vote(db, sid, f"v{i}@shop.test", True, True, author_amount=5, voter_amount=2, per_day=5) for i in range(12)])
    row = pg.rows("feedback_submissions")[0]
    assert row["helpful_votes"] == 12 and len(row["peer_voters"]) == 12 and balance(pg, C) == 5
    assert ops_credit.check(pg.db) == []


def test_a_connection_that_dies_half_way_leaves_nothing_behind(pg):
    sql = TempPostgres.call("ops_credit_grant", {"p_id": "rw-x", "p_email": A, "p_amount": 5, "p_reason": "mission", "p_counterpart": "", "p_note": "", "p_limited": True, "p_per_day": 0, "p_daily": 25, "p_weekly": 60, "p_month": 2000})
    p = pg.db.start(f"SET application_name = 'dying'; BEGIN; {sql}; SELECT pg_sleep(60);\n")
    pg.db.wait_for("application_name = 'dying' AND wait_event = 'PgSleep'", 1)
    assert balance(pg) == 0  # nobody sees half a payment
    pg.db.sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE application_name = 'dying'")
    p.communicate()
    assert balance(pg) == 0 and pg.rows("ops_reward_ledger") == []
    assert ops_credit.grant(pg.db, A, 5, "mission", "x")["status"] == "applied" and balance(pg) == 5


# ── The migration itself ───────────────────────────────────────────────────────────────────────────
def test_only_the_server_may_call_the_functions(pg):
    for role in ("anon", "authenticated"):
        for call in ("ops_credit_grant('x','ayse@shop.test',5,'award','','',FALSE,0,25,60,2000)", "ops_credit_check()", "ops_analysis_reserve('x','ayse@shop.test',5,'a',TRUE,30)"):
            with pytest.raises(RuntimeError, match="permission denied"):
                pg.db.sql(f"SELECT public.{call}", role)
    assert balance(pg) == 0
    open_to_all = pg.db.rows("SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname LIKE 'ops\\_%' AND has_function_privilege('anon', p.oid, 'EXECUTE')")
    assert open_to_all == []


def test_the_migration_can_run_again_and_opens_the_ledger_with_the_old_balance(pg):
    pg.set("users", {"bonus_analyses": 4}, f"email = '{A}'")
    pg.db.migrate("012")
    pg.db.migrate("012")
    rows = pg.rows("ops_reward_ledger")
    assert [(r["amount"], r["reason"], r["limited"]) for r in rows] == [(4, "opening", False)] and ops_credit.check(pg.db) == []


def test_one_answer_per_mission_and_member(pg):
    pg.add("feedback_submissions", user_email=A, kind="task", task_id="mt_layout_template")
    with pytest.raises(RuntimeError, match="uq_feedback_member_subject"):
        pg.add("feedback_submissions", user_email=A, kind="task", task_id="mt_layout_template")
    for _ in range(2):  # free feedback stays unlimited
        pg.add("feedback_submissions", user_email=A, kind="feedback", task_id="")
