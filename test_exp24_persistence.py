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
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda email: {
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
