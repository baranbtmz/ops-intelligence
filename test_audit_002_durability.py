from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import jwt

import main
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB


def _tok(email: str, plan: str = "scale") -> str:
    return jwt.encode(
        {"sub": email, "plan": plan, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.validate_jwt_secret(),
        algorithm=main.JWT_ALGORITHM,
    )


def _wire_isolated_db(monkeypatch, db: SQLiteSupabaseDB):
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(
        main,
        "_collect_exp2_context_sync",
        lambda email, lang="tr": {
            "db": db,
            "user_name": email.split("@")[0],
            "shopify_stores": [],
            "live_profit": {"connected": False, "data_source": "missing", "pnl": {"net_sales": 0, "net_profit": 0, "orders": 0}, "skus": [], "customers": []},
            "tax_summary": {"profile": {"country": "TR", "currency": "TRY", "reserve_saved": 0}, "calculations": {"estimated_tax_due": 0}},
            "upcoming_dates": [],
            "ads_summary": {"total_spend": 0, "roas": None, "channels": []},
            "ledger_items": [],
        },
    )


def _clear_process_memory():
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_GOALS.clear()
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    ops_hq_v2._MEM_TIMELINE.clear()
    ops_hq_v2._MEM_PREFS.clear()
    main._MEM_LEDGER_STORE.clear()


def test_sqlite_crud_idempotency_and_restart_durability(tmp_path, monkeypatch):
    _clear_process_memory()
    db_file = str(tmp_path / "audit_12_durability.db")
    db1 = SQLiteSupabaseDB(db_file)
    _wire_isolated_db(monkeypatch, db1)

    client1 = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('founder-a@ops.test')}"}

    # 1. Create action with client_request_id + replay idempotency
    req_body = {
        "title": "Audit 12 Test Action",
        "category": "Profit",
        "suggested_action": "Verify SKU COGS margin",
        "due_date": "2026-12-30",
        "client_request_id": "idem-req-001",
    }
    r1 = client1.post("/exp2/actions", headers=hdr, json=req_body)
    assert r1.status_code == 200
    a1 = r1.json()["action"]

    r2 = client1.post("/exp2/actions", headers=hdr, json=req_body)
    assert r2.status_code == 200
    a2 = r2.json()["action"]
    assert a1["id"] == a2["id"], "Duplicate client_request_id must return same action without creating a duplicate row"

    # 2. CRUD for Business Memory, Momentum Goal, Growth Timeline, Ledger
    r_mem = client1.post("/v2/coo/memory", headers=hdr, json={
        "category": "goal",
        "title": "Q1 Margin Target",
        "value_text": "38% net margin",
        "provenance": "merchant_provided",
    })
    assert r_mem.status_code == 200
    mem_id = r_mem.json()["item"]["id"]

    r_goal = client1.post("/v2/coo/momentum", headers=hdr, json={
        "goal_id": None,
        "title": "Audit supplier quotes",
        "status": "completed",
        "evidence_type": "self_reported",
    })
    assert r_goal.status_code == 200
    goal_id = r_goal.json()["goal"]["id"]

    r_tl = client1.post("/exp2/timeline", headers=hdr, json={
        "event_type": "decision",
        "title": "Switched logistics carrier",
        "summary": "Reduced average shipping rate",
    })
    assert r_tl.status_code == 200
    tl_id = r_tl.json()["entry"]["id"]

    r_led = client1.post("/ledger/items", headers=hdr, json={
        "description": "Packaging batch #4",
        "type": "expense",
        "amount": 4200.0,
        "currency": "TRY",
        "date": "2026-12-23",
    })
    assert r_led.status_code == 200
    led_id = r_led.json()["item"]["id"]

    # 3. Simulate full server restart: wipe all in-memory stores & instantiate brand new SQLiteSupabaseDB on same disk path
    _clear_process_memory()
    db2 = SQLiteSupabaseDB(db_file)
    _wire_isolated_db(monkeypatch, db2)
    client2 = TestClient(main.app)

    bundle = client2.get("/exp2/bundle?lang=en", headers=hdr)
    assert bundle.status_code == 200
    bdata = bundle.json()

    matching_actions = [a for a in bdata["actions"] if a["title"] == "Audit 12 Test Action"]
    assert len(matching_actions) == 1, "Idempotent action must exist exactly once after restart"
    assert matching_actions[0]["id"] == a1["id"]

    assert any(m["id"] == mem_id and m["title"] == "Q1 Margin Target" for m in bdata["memory"])
    assert any(g["id"] == goal_id and g["status"] == "completed" for g in bdata["momentum"]["goals"])
    # Self-reported goals must remain separate from verified progress
    assert bdata["momentum"]["self_reported_completed"] >= 1
    assert bdata["momentum"]["verified_progress_pct"] is None

    tl_res = client2.get("/exp2/timeline", headers=hdr)
    assert tl_res.status_code == 200
    assert any(e["id"] == tl_id for e in tl_res.json()["entries"])

    led_res = client2.get("/ledger/items", headers=hdr)
    assert led_res.status_code == 200
    assert any(i["id"] == led_id and float(i["amount"]) == 4200.0 for i in led_res.json()["items"])

    # Delete operations must also persist cleanly
    assert client2.delete(f"/v2/coo/memory/{mem_id}", headers=hdr).status_code == 200
    assert client2.delete(f"/exp2/timeline/{tl_id}", headers=hdr).status_code == 200
    assert client2.delete(f"/ledger/items/{led_id}", headers=hdr).status_code == 200

    _clear_process_memory()
    db3 = SQLiteSupabaseDB(db_file)
    _wire_isolated_db(monkeypatch, db3)
    client3 = TestClient(main.app)
    bdata3 = client3.get("/exp2/bundle", headers=hdr).json()
    assert not any(m["id"] == mem_id for m in bdata3["memory"])
    assert not any(e["id"] == tl_id for e in client3.get("/exp2/timeline", headers=hdr).json()["entries"])
    assert not any(i["id"] == led_id for i in client3.get("/ledger/items", headers=hdr).json()["items"])


def test_failed_durable_write_returns_503_and_does_not_persist(tmp_path, monkeypatch):
    _clear_process_memory()
    db = SQLiteSupabaseDB(str(tmp_path / "audit_12_fail.db"))
    _wire_isolated_db(monkeypatch, db)
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('failtest@ops.test')}"}

    db.fail_writes = True

    r_act = client.post("/exp2/actions", headers=hdr, json={
        "title": "Should Fail Durably",
        "category": "Profit",
        "client_request_id": "fail-req-1",
    })
    assert r_act.status_code == 503

    r_mem = client.post("/v2/coo/memory", headers=hdr, json={
        "category": "goal",
        "title": "Failed Memory",
        "value_text": "nope",
    })
    assert r_mem.status_code == 503

    r_goal = client.post("/v2/coo/momentum", headers=hdr, json={
        "goal_id": "goal-fail",
        "title": "Failed Goal",
        "status": "completed",
    })
    assert r_goal.status_code == 503

    r_tl = client.post("/exp2/timeline", headers=hdr, json={
        "event_type": "decision",
        "title": "Failed Timeline",
        "summary": "nope",
    })
    assert r_tl.status_code == 503

    r_led = client.post("/ledger/items", headers=hdr, json={
        "description": "Failed Expense",
        "type": "expense",
        "amount": 100.0,
    })
    assert r_led.status_code == 503

    db.fail_writes = False
    _clear_process_memory()
    bdata = client.get("/exp2/bundle", headers=hdr).json()
    assert not any(a["title"] == "Should Fail Durably" for a in bdata["actions"])
    assert not any(m["title"] == "Failed Memory" for m in bdata["memory"])
    assert not any(i["description"] == "Failed Expense" for i in client.get("/ledger/items", headers=hdr).json()["items"])


def test_tenant_isolation_with_sqlite_backend(tmp_path, monkeypatch):
    _clear_process_memory()
    db = SQLiteSupabaseDB(str(tmp_path / "audit_12_tenants.db"))
    _wire_isolated_db(monkeypatch, db)
    client = TestClient(main.app)

    hdr_a = {"Authorization": f"Bearer {_tok('alice@store-a.test')}"}
    hdr_b = {"Authorization": f"Bearer {_tok('bob@store-b.test')}"}

    ra = client.post("/exp2/actions", headers=hdr_a, json={
        "title": "Alice Private Secret Strategy",
        "category": "Profit",
        "client_request_id": "alice-sec-1",
    })
    assert ra.status_code == 200
    alice_action_id = ra.json()["action"]["id"]

    rm = client.post("/v2/coo/memory", headers=hdr_a, json={
        "category": "constraint",
        "title": "Alice Secret Supplier",
        "value_text": "Confidential cost 12 TRY",
    })
    assert rm.status_code == 200
    alice_mem_id = rm.json()["item"]["id"]

    rl = client.post("/ledger/items", headers=hdr_a, json={
        "description": "Alice Private Expense",
        "type": "expense",
        "amount": 7777.0,
    })
    assert rl.status_code == 200
    alice_led_id = rl.json()["item"]["id"]

    # Bob must not see or mutate Alice's records
    bob_bundle = client.get("/exp2/bundle", headers=hdr_b).json()
    assert not any(a["id"] == alice_action_id or "Alice" in a["title"] for a in bob_bundle["actions"])
    assert not any(m["id"] == alice_mem_id or "Alice" in m["title"] for m in bob_bundle["memory"])
    assert not any(i["id"] == alice_led_id for i in client.get("/ledger/items", headers=hdr_b).json()["items"])

    # Bob cannot update or delete Alice's records
    r_cross_upd = client.post(f"/v2/coo/actions/{alice_action_id}", headers=hdr_b, json={"status": "Dismissed"})
    assert r_cross_upd.status_code == 404

    client.delete(f"/v2/coo/memory/{alice_mem_id}", headers=hdr_b)
    client.delete(f"/ledger/items/{alice_led_id}", headers=hdr_b)

    # Alice still owns all of her records intact
    alice_bundle = client.get("/exp2/bundle", headers=hdr_a).json()
    assert any(a["id"] == alice_action_id and a["status"] != "Dismissed" for a in alice_bundle["actions"])
    assert any(m["id"] == alice_mem_id for m in alice_bundle["memory"])
    assert any(i["id"] == alice_led_id for i in client.get("/ledger/items", headers=hdr_a).json()["items"])
