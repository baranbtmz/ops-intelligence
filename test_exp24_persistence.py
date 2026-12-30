"""Experience 2.4 — persistence, tenant isolation and evidence against the schema in migrations/*.sql."""
import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

A, B = "tenant-a@ops.test", "tenant-b@ops.test"
LIVE = {"connected": True, "data_source": "live_sync", "currency": "TRY", "critical_stock_skus": 1, "pnl": {"net_sales": 9000.0, "net_profit": 2700.0, "net_margin_pct": 30.0, "orders": 12}}


def _hdr(email):
    return {"Authorization": f"Bearer {main.create_token(email, 'scale')}"}


def _restart():
    """What a redeploy or a second worker sees: no process memory."""
    for name, val in vars(ops_hq_v2).items():
        if name.startswith("_MEM_") and hasattr(val, "clear") and name != "_MEM_FUNNEL_SESSIONS":
            val.clear()


@pytest.fixture
def env(tmp_path, monkeypatch):
    _restart()
    db = SQLiteSupabaseDB(str(tmp_path / "exp24.db"))
    ctx = {"live": LIVE, "ledger": []}
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda email, lang="tr": {
        "db": db, "user_name": "T", "shopify_stores": [], "live_profit": ctx["live"], "tax_summary": {},
        "upcoming_dates": [], "ads_summary": {}, "ledger_items": ctx["ledger"],
    })
    yield TestClient(main.app), db, ctx
    _restart()


def _rows(db, table, email=None):
    q = db.table(table).select("*")
    return (q.eq("user_email", email) if email else q).execute().data


def test_schema_double_rejects_columns_the_migrations_do_not_have(tmp_path):
    db = SQLiteSupabaseDB(str(tmp_path / "x.db"))
    with pytest.raises(Exception, match="PGRST204"):
        db.table("ops_actions").insert({"id": "a", "user_email": A, "category": "c", "title": "t", "description": "", "target_page": "tax"}).execute()


def test_action_and_its_target_page_survive_restart(env):
    c, db, _ = env
    r = c.post("/exp2/actions", headers=_hdr(A), json={"title": "Raise tax reserve", "target_page": "tax", "client_request_id": "r1"})
    assert r.status_code == 200, r.text
    _restart()
    act = next(a for a in c.get("/exp2/bundle", headers=_hdr(A)).json()["actions"] if a["title"] == "Raise tax reserve")
    assert act["target_page"] == "tax"
    assert c.post("/exp2/actions", headers=_hdr(A), json={"title": "Raise tax reserve", "client_request_id": "r1"}).json()["action"]["idempotent_replay"] is True
    assert len([a for a in _rows(db, "ops_actions", A) if a["title"] == "Raise tax reserve"]) == 1


def test_builtin_records_of_two_tenants_never_share_a_row(env):
    c, db, _ = env
    for e in (A, B):
        assert c.get("/exp2/bundle", headers=_hdr(e)).status_code == 200
    brief_a = next(a for a in c.get("/exp2/bundle", headers=_hdr(A)).json()["actions"] if a["id"].startswith("act-brief-profit"))
    assert c.post(f"/v2/coo/actions/{brief_a['id']}", headers=_hdr(A), json={"status": "Accepted"}).status_code == 200
    _restart()
    brief_b = next(a for a in c.get("/exp2/bundle", headers=_hdr(B)).json()["actions"] if a["id"].startswith("act-brief-profit"))
    assert brief_b["status"] == "New" and brief_b["id"] != brief_a["id"]
    assert [a["status"] for a in _rows(db, "ops_actions", A) if a["id"] == brief_a["id"]] == ["Accepted"]
    assert len(_rows(db, "ops_momentum_goals", A)) == len(_rows(db, "ops_momentum_goals", B)) == 3


def test_client_cannot_overwrite_another_tenants_row_by_id(env):
    c, db, _ = env
    victim = c.post("/exp2/actions", headers=_hdr(A), json={"title": "Private plan"}).json()["action"]["id"]
    hit = c.post("/exp2/actions", headers=_hdr(B), json={"id": victim, "title": "Overwritten"})
    assert hit.json()["action"]["id"] != victim
    assert c.post(f"/v2/coo/actions/{victim}", headers=_hdr(B), json={"status": "Accepted"}).status_code == 404
    row = next(r for r in _rows(db, "ops_actions") if r["id"] == victim)
    assert (row["user_email"], row["title"]) == (A, "Private plan")
    # The write layer itself refuses too, whatever the caller does.
    with pytest.raises(ops_hq_v2.DurablePersistenceError):
        ops_hq_v2._safe_db_upsert(db, "ops_actions", {"id": victim, "user_email": B, "category": "c", "title": "x", "description": ""})


def test_failed_read_is_reported_instead_of_showing_defaults(env):
    c, db, _ = env
    c.get("/exp2/bundle", headers=_hdr(A))
    db.fail_reads = True
    r = c.get("/exp2/bundle", headers=_hdr(A))
    assert r.status_code == 503 and r.json()["code"] == "persistence_unavailable"
    assert "sqlite" not in r.text.lower() and "ops_" not in r.text  # no database diagnostics for browsers
    assert c.get("/ledger/items", headers=_hdr(A)).status_code == 503


def test_unreachable_configured_database_never_degrades_to_process_memory(env, monkeypatch):
    c, _, _ = env
    def boom():
        raise RuntimeError("client could not be created")
    monkeypatch.setattr(main, "get_supabase", boom)
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "configured")
    assert c.post("/v2/coo/memory", headers=_hdr(A), json={"title": "Rule", "value_text": "v"}).status_code == 503
    assert c.post("/ledger/items", headers=_hdr(A), json={"description": "x", "type": "income", "amount": 5}).status_code == 503


def test_auto_learn_opt_out_is_honoured_by_other_workers(env):
    c, db, _ = env
    assert c.post("/v2/coo/memory/auto-learn", headers=_hdr(A), json={"enabled": False}).status_code == 200
    ops_hq_v2._MEM_AUTO_LEARN[A] = True  # a worker that served this merchant before the opt-out
    b = c.get("/exp2/bundle", headers=_hdr(A)).json()
    assert b["living_memory"]["auto_learn_enabled"] is False
    assert not [m for m in _rows(db, "ops_business_memory", A) if "auto_learned" in m["tags"]]


def test_learned_memory_updates_are_stored_when_figures_change(env):
    c, db, ctx = env
    c.get("/exp2/bundle", headers=_hdr(A))
    ctx["live"] = {**LIVE, "pnl": {**LIVE["pnl"], "net_margin_pct": 41.5}}
    c.get("/exp2/bundle", headers=_hdr(A))
    rows = [m for m in _rows(db, "ops_business_memory", A) if "auto_learned" in m["tags"]]
    assert len(rows) == 1 and "41.5" in rows[0]["value_text"]


def test_ask_conversation_continues_after_restart(env):
    c, _, _ = env
    first = c.post("/exp2/ask", headers=_hdr(A), json={"question": "How is my margin?", "lang": "en"}).json()["conversation"]
    _restart()
    second = c.post("/exp2/ask", headers=_hdr(A), json={"question": "And my stock?", "conversation_id": first["id"], "lang": "en"}).json()["conversation"]
    assert second["id"] == first["id"] and len(second["messages"]) == 4
    # Another tenant that guesses the id starts a conversation of their own.
    other = c.post("/exp2/ask", headers=_hdr(B), json={"question": "Show it to me", "conversation_id": first["id"], "lang": "en"}).json()["conversation"]
    assert other["id"] != first["id"] and len(other["messages"]) == 2


def test_browser_cannot_mark_goals_or_timeline_as_verified(env):
    c, _, _ = env
    assert c.post("/v2/coo/momentum", headers=_hdr(A), json={"title": "g", "evidence_type": "verified", "measurement_source": "live_sync"}).status_code == 400
    g = c.post("/v2/coo/momentum", headers=_hdr(A), json={"title": "g", "status": "completed", "evidence_type": "observed", "measurement_source": "live_sync"}).json()["goal"]
    assert g["evidence_type"] == "self_reported"
    e = c.post("/exp2/timeline", headers=_hdr(A), json={"title": "t", "verification_status": "verified_observed"}).json()["entry"]
    assert e["verification_status"] == "self_reported"


def test_ledger_verification_uses_ledger_figures_only(env):
    c, _, ctx = env
    ctx["live"] = {"connected": False}
    ctx["ledger"] = [{"type": "income", "amount": 1000, "currency": "TRY"}, {"type": "expense", "amount": 400, "currency": "TRY"}]
    aid = c.post("/exp2/actions", headers=_hdr(A), json={"title": "Cut packaging cost"}).json()["action"]["id"]
    for st in ("In Progress", "Completed"):
        assert c.post(f"/v2/coo/actions/{aid}", headers=_hdr(A), json={"status": st}).status_code == 200
    ctx["ledger"][1]["amount"] = 300
    ask = {"status": "Verified", "actual_outcome": "cheaper box", "lang": "tr"}
    assert c.post(f"/v2/coo/actions/{aid}", headers=_hdr(A), json={**ask, "measurement_source": "live_sync"}).status_code == 400
    act = c.post(f"/v2/coo/actions/{aid}", headers=_hdr(A), json={**ask, "measurement_source": "ledger_audit"}).json()["action"]
    assert "Defter bakiyesi 600 → 700 TRY (+100)" in act["verified_measurement"]
    # Mixed currencies cannot be summed, so they are not measurable.
    assert "ledger_audit" not in ops_hq_v2.snapshot_measurable_metrics({"ledger_items": ctx["ledger"] + [{"type": "income", "amount": 5, "currency": "EUR"}]})


# ── OPS Circle (#19): what the screen sends is what the server understands ─────────────
@pytest.fixture
def circle(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "circle.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    hdr = lambda who: {"Authorization": f"Bearer {main.create_token(who, 'growth')}"}
    return TestClient(main.app), db, hdr("ayse@shop.com"), hdr("mehmet@shop.com")


def test_circle_follow_challenge_and_profile_are_kept(circle):
    c, _, a, b = circle
    c.post("/v2/circle/posts", headers=b, json={"title": "Kargo dersi", "body": "Kutuyu küçülttük"})
    handle = c.get("/v2/circle", headers=a).json()["posts"][0]["author_handle"]
    assert c.get("/v2/circle?tab=following", headers=a).json()["posts"] == []
    c.post("/v2/circle/profile", headers=a, json={"toggle_follow": handle})
    assert len(c.get("/v2/circle?tab=following", headers=a).json()["posts"]) == 1
    ch = c.get("/v2/circle", headers=a).json()["challenges"]
    c.post("/v2/circle/profile", headers=a, json={"toggle_challenge_id": ch[0]["id"], "display_name": "Ayşe", "sector": "Ev & Yaşam"})
    r = c.get("/v2/circle", headers=a).json()
    assert [x["joined"] for x in r["challenges"]] == [True, False, False]  # joining one is not joining all
    assert r["profile"]["display_name"] == "Ayşe" and r["profile"]["sector"] == "Ev & Yaşam"
    c.post("/v2/circle/posts", headers=a, json={"title": "Katılım", "body": "Metin burada", "challenge_id": ch[0]["id"]})
    assert c.get("/v2/circle", headers=a).json()["challenges"][0]["entries_count"] == 1


def test_circle_report_delete_and_block(circle):
    c, db, a, b = circle
    pid = c.post("/v2/circle/posts", headers=b, json={"title": "Kargo dersi", "body": "Kutuyu küçülttük"}).json()["post"]["id"]
    assert c.post(f"/v2/circle/posts/{pid}/report", headers=b, json={}).status_code == 400
    for _ in range(2):
        assert c.post(f"/v2/circle/posts/{pid}/report", headers=a, json={"reason": "Reklam"}).status_code == 200
    reports = db.table("feedback_submissions").select("*").eq("category", "moderation").execute().data
    assert [x["message"] for x in reports] == ["Reklam"]
    assert c.delete(f"/v2/circle/posts/{pid}", headers=a).status_code == 403
    handle = c.get("/v2/circle", headers=a).json()["posts"][0]["author_handle"]
    c.post("/cobuild/block", headers=a, json={"author_handle": handle})
    hidden = c.get("/v2/circle", headers=a).json()
    assert hidden["posts"] == [] and hidden["blocked_authors"]
    c.post("/cobuild/block", headers=a, json={"author_handle": hidden["blocked_authors"][0], "block": False})
    assert len(c.get("/v2/circle", headers=a).json()["posts"]) == 1
    assert c.delete(f"/v2/circle/posts/{pid}", headers=b).status_code == 200
    assert c.get("/v2/circle", headers=a).json()["posts"] == []


def test_a_report_that_was_not_stored_is_not_confirmed(circle):
    c, db, a, b = circle
    pid = c.post("/v2/circle/posts", headers=b, json={"title": "Kargo dersi", "body": "Kutuyu küçülttük"}).json()["post"]["id"]
    db.fail_writes = True
    assert c.post(f"/v2/circle/posts/{pid}/report", headers=a, json={}).status_code == 503


# ── Journal reminders ─────────────────────────────────────────────────────────────────
@pytest.mark.parametrize("day,recurrence,expected", [
    ("2027-01-31", "monthly", "2027-02-28"), ("2027-02-28", "monthly", "2027-03-31"), ("2027-01-15", "monthly", "2027-02-15"),
    ("2027-12-05", "monthly", "2028-01-05"), ("2027-01-30", "monthly", "2027-02-28"), ("2027-03-01", "weekly", "2027-03-08"),
])
def test_next_occurrence_follows_the_calendar(day, recurrence, expected):
    assert ops_hq_v2._next_occurrence(day, recurrence) == expected


def test_finishing_a_late_reminder_schedules_the_next_one_in_the_future(circle):
    c, _, a, _ = circle
    from datetime import date, timedelta
    late = (date.today() - timedelta(days=10)).isoformat()
    nid = c.post("/v2/coo/journal", headers=a, json={"title": "Stok say", "target_date": late, "reminder_at": f"{late}T09:00", "recurrence": "daily"}).json()["note"]["id"]
    nxt = c.post(f"/v2/coo/journal/{nid}/complete-reminder", headers=a, json={"completed": True}).json()["note"]["target_date"]
    assert nxt > ops_hq_v2._today_yyyy_mm_dd()
    bundle = c.get("/exp2/bundle", headers=a).json()
    assert bundle["daily_brief"]["due_reminders"] == []  # tomorrow's reminder is upcoming, not due
    assert any(e.get("note_id") == nid for e in bundle["upcoming_events"])


# ── A failure is reported as a failure ────────────────────────────────────────────────
def test_unreadable_workspace_is_not_shown_as_an_empty_one(circle):
    c, db, a, _ = circle
    db.fail_reads = True
    assert c.get("/exp2/bundle", headers=a).status_code == 503


def test_failed_profit_calculation_is_reported(circle, monkeypatch):
    c, _, a, _ = circle
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", lambda *args, **kw: 1 / 0)
    assert c.get("/exp2/bundle", headers=a).json()["sync_error"] == "live_profit"


def test_hq_decisions_and_circle_counts_survive_a_restart(circle):
    c, db, a, b = circle
    pid = c.post("/v2/circle/posts", headers=b, json={"title": "Kargo dersi", "body": "Kutuyu küçülttük"}).json()["post"]["id"]
    c.post(f"/v2/circle/posts/{pid}/report", headers=a, json={})
    task = ops_hq_v2.DEFAULT_HQ_TASKS[0]["task_id"]
    ops_hq_v2.approve_hq_task(task, "founder", "Approved", db=db)
    ops_hq_v2._MEM_STATE.clear()
    ops_hq_v2._MEM_CIRCLE_EVENTS.clear()
    snap = ops_hq_v2.build_ops_hq_v2_snapshot(main._collect_hq_real_metrics(db), db=db)
    assert next(t for t in snap["tasks"] if t["task_id"] == task)["founder_approval_status"] == "Approved"
    assert snap["circle_telemetry"]["open_moderation_reports"] == 1
    assert snap["circle_telemetry"]["active_contributors"] == 1


@pytest.mark.parametrize("lang,expected", [("tr", "62.410"), ("de", "62.410"), ("en", "62,410")])
def test_numbers_in_sentences_follow_the_language(lang, expected):
    from commerce_model import fmt_num
    assert fmt_num(62410.4, lang) == expected
    assert fmt_num(12.5, lang) == ("12.50" if lang == "en" else "12,50")


# ── "My OPS": the owner's own layout (2.4.2 package 04A) ──

def _layout(client, who):
    return client.get("/exp2/bundle?lang=tr", headers=_hdr(who)).json()["preferences"]["my_ops"]


def _save(client, who, **patch):
    return client.post("/exp2/preferences", headers=_hdr(who), json={"my_ops": patch})


def test_my_layout_survives_a_restart_and_belongs_to_one_account(env):
    client, db, _ = env
    before = client.get("/exp2/bundle?lang=tr", headers=_hdr(A)).json()
    assert before["preferences"]["my_ops"] == ops_hq_v2.clean_my_ops({})
    assert _save(client, A, sections=["week", "kpis"], hidden=["city"], kpis=["orders", "tax_reserve"], name="Atölye", focus="stock").status_code == 200
    _restart()
    mine = _layout(client, A)
    assert mine["sections"] == ["week", "kpis", "city", "parts", "loop"] and mine["hidden"] == ["city"]
    assert mine["kpis"] == ["orders", "tax_reserve"] and (mine["name"], mine["focus"]) == ("Atölye", "stock")
    assert _layout(client, B) == ops_hq_v2.clean_my_ops({})
    # A layout never touches a figure.
    after = client.get("/exp2/bundle?lang=tr", headers=_hdr(A)).json()
    assert after["kpis"] == before["kpis"] and after["preferences"]["pinned_modules_json"] == before["preferences"]["pinned_modules_json"]


def test_two_devices_changing_different_things_keep_both_and_reset_keeps_the_identity(env):
    client, _, _ = env
    _save(client, A, hidden=["loop"], name="Atölye", focus="cash")
    _save(client, A, kpis=["margin"])  # the other device knew nothing of the first change
    mine = _layout(client, A)
    assert mine["hidden"] == ["loop"] and mine["kpis"] == ["margin"] and mine["rev"] == 2
    back = _save(client, A, reset=True).json()["preferences"]["my_ops"]
    assert back == {**ops_hq_v2.clean_my_ops({}), "name": "Atölye", "focus": "cash", "rev": 3}


def test_a_layout_from_outside_is_cut_down_to_what_exists(env):
    client, _, _ = env
    got = _save(client, A, sections=["parts", "x", "parts"], hidden="all", kpis=["net_worth"], focus="crypto", name="  A\u0000\n B " + "x" * 90, rev=99).json()["preferences"]["my_ops"]
    assert got["sections"] == ["parts", "kpis", "city", "week", "loop"] and got["hidden"] == []
    assert got["kpis"] == ops_hq_v2.MY_OPS_KPIS[:4] and got["focus"] == "" and got["rev"] == 1
    assert got["name"].startswith("A B") and len(got["name"]) == 40


def test_an_unreadable_layout_is_not_shown_as_the_default_and_not_overwritten(env, monkeypatch):
    client, db, _ = env
    _save(client, A, hidden=["city"])
    real = ops_hq_v2.state_get

    def broken(d, email, key, default=None):
        if key == ops_hq_v2.MY_OPS_KEY:
            raise ops_hq_v2.DurablePersistenceError("read failed")
        return real(d, email, key, default)
    monkeypatch.setattr(ops_hq_v2, "state_get", broken)
    assert _layout(client, A) is None
    assert _save(client, A, hidden=[]).status_code == 503
    monkeypatch.setattr(ops_hq_v2, "state_get", real)
    assert _layout(client, A)["hidden"] == ["city"]
