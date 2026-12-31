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


def _live(net_profit: float, margin: float) -> dict:
    return {"connected": True, "data_source": "live_sync", "currency": "TRY", "pnl": {"net_sales": 50000.0, "net_profit": net_profit, "net_margin_pct": margin, "orders": 80}}


def _wire_db(monkeypatch, db: SQLiteSupabaseDB, live_profit: dict = None):
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_GOALS.clear()
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    ops_hq_v2._MEM_TIMELINE.clear()
    ops_hq_v2._MEM_PREFS.clear()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(
        main,
        "_collect_exp2_context_sync",
        lambda email, lang="tr": {
            "db": db,
            "user_name": "EvidenceTester",
            "shopify_stores": [],
            "live_profit": live_profit or {"connected": False, "data_source": "missing", "pnl": {"net_sales": 0, "net_profit": 0, "orders": 0}, "skus": [], "customers": []},
            "tax_summary": {"profile": {"country": "TR", "currency": "TRY", "reserve_saved": 0}, "calculations": {"estimated_tax_due": 0}},
            "upcoming_dates": [],
            "ads_summary": {"total_spend": 0, "roas": None, "channels": []},
            "ledger_items": [],
        },
    )


def test_action_lifecycle_transitions_and_verified_evidence_gate(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "audit_13_lifecycle.db"))
    _wire_db(monkeypatch, db)
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('lifecycle@ops.test')}"}

    # Cannot create directly as Verified without workflow & authoritative proof
    r_bad_create = client.post("/exp2/actions", headers=hdr, json={
        "title": "Premature Verified",
        "status": "Verified",
        "client_request_id": "bad-ver-1",
    })
    assert r_bad_create.status_code == 400

    # Create valid New action
    r_new = client.post("/exp2/actions", headers=hdr, json={
        "title": "Verify carrier surcharges",
        "category": "Profit",
        "client_request_id": "lc-1",
    })
    assert r_new.status_code == 200
    aid = r_new.json()["action"]["id"]

    # Illegal transition: New -> Verified skipped workflow
    r_skip = client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={
        "status": "Verified",
        "actual_outcome": "+3% margin",
        "measurement_source": "live_sync",
    })
    assert r_skip.status_code == 400

    # From here on the store is connected; OPS stores the figures at acceptance as the baseline.
    _wire_db(monkeypatch, db, _live(15000.0, 30.0))

    # Valid progression: New -> Accepted -> In Progress -> Completed
    assert client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={"status": "Accepted"}).status_code == 200
    assert client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={"status": "In Progress"}).status_code == 200
    assert client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={"status": "Completed"}).status_code == 200

    # Completed -> Verified MUST fail if measurement_source is self_reported
    r_self = client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={
        "status": "Verified",
        "actual_outcome": "I feel margin improved",
        "measurement_source": "self_reported",
    })
    assert r_self.status_code == 400

    # Completed -> Verified MUST fail if verified_measurement/actual_outcome is blank
    r_empty = client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={
        "status": "Verified",
        "actual_outcome": "",
        "verified_measurement": "",
        "measurement_source": "live_sync",
    })
    assert r_empty.status_code == 400

    # A client can name live_sync, but without a connected store OPS has nothing to measure with.
    # (This used to answer 200 and store whatever figure the browser sent.)
    assert client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={"status": "Measuring"}).status_code == 200
    claim = {
        "status": "Verified",
        "actual_outcome": "Packaging change lifted the margin",
        "verified_measurement": "+99pp invented by the client",
        "measurement_source": "live_sync",
        "lang": "en",
    }
    _wire_db(monkeypatch, db)
    assert client.post(f"/v2/coo/actions/{aid}", headers=hdr, json=claim).status_code == 400

    # With live data the verified figure is OPS' own before/after comparison, never the client's text.
    _wire_db(monkeypatch, db, _live(17100.0, 34.2))
    r_ver = client.post(f"/v2/coo/actions/{aid}", headers=hdr, json=claim)
    assert r_ver.status_code == 200
    act = r_ver.json()["action"]
    assert act["status"] == "Verified"
    assert act["evidence_type"] == "verified"
    assert act["measurement_source"] == "live_sync"
    assert act["verified_at"]
    assert "99" not in act["verified_measurement"]
    assert "Margin 30.0% → 34.2% (+4.2 pp)" in act["verified_measurement"]
    # A higher total on the same day is no result: OPS has not compared the weeks around the action.
    assert act["measurement"]["result"] == "totals_only" and act["measurement"]["effect"] is None
    assert act["actual_outcome"] == "Packaging change lifted the margin"

    # Reopening the measurement removes the verified badge.
    back = client.post(f"/v2/coo/actions/{aid}", headers=hdr, json={"status": "Measuring"}).json()["action"]
    assert back["evidence_type"] == "self_reported" and back["verified_measurement"] == "" and not back["verified_at"]


def test_snooze_expiry_auto_reactivation_and_persistence(tmp_path, monkeypatch):
    db_file = str(tmp_path / "audit_13_snooze.db")
    db = SQLiteSupabaseDB(db_file)
    _wire_db(monkeypatch, db)
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('snooze@ops.test')}"}

    r_past = client.post("/exp2/actions", headers=hdr, json={"title": "Past Snoozed Action", "client_request_id": "snz-past"})
    r_future = client.post("/exp2/actions", headers=hdr, json={"title": "Future Snoozed Action", "client_request_id": "snz-fut"})
    id_past = r_past.json()["action"]["id"]
    id_future = r_future.json()["action"]["id"]

    assert client.post(f"/v2/coo/actions/{id_past}", headers=hdr, json={
        "status": "Snoozed",
        "snoozed_until": "2020-01-01T00:00:00Z",
    }).status_code == 200
    assert client.post(f"/v2/coo/actions/{id_future}", headers=hdr, json={
        "status": "Snoozed",
        "snoozed_until": "2099-12-31T00:00:00Z",
    }).status_code == 200

    # Clear memory to ensure expiry reactivation runs & persists via DB
    ops_hq_v2._MEM_ACTIONS.clear()
    bundle = client.get("/exp2/bundle?lang=en", headers=hdr).json()
    past_row = next(a for a in bundle["actions"] if a["id"] == id_past)
    fut_row = next(a for a in bundle["actions"] if a["id"] == id_future)

    assert past_row["status"] == "New"
    assert past_row["reactivated_from_snooze"] is True
    assert past_row["snoozed_until"] == ""
    assert fut_row["status"] == "Snoozed"

    # Confirm persisted as New across fresh DB instance
    ops_hq_v2._MEM_ACTIONS.clear()
    _wire_db(monkeypatch, SQLiteSupabaseDB(db_file))
    bundle2 = client.get("/exp2/bundle?lang=en", headers=hdr).json()
    assert next(a for a in bundle2["actions"] if a["id"] == id_past)["status"] == "New"


def test_self_reported_goals_strictly_separate_from_verified_outcomes(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "audit_13_goals.db"))
    _wire_db(monkeypatch, db)
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('goals@ops.test')}"}

    # Cannot mark a goal verified without authoritative measurement_source
    r_bad_goal = client.post("/v2/coo/momentum", headers=hdr, json={
        "title": "Fake verified goal",
        "status": "completed",
        "evidence_type": "verified",
        "measurement_source": "manual",
    })
    assert r_bad_goal.status_code == 400

    # Self-reported completion only increments self_reported_completed, NOT verified progress
    r_self_goal = client.post("/v2/coo/momentum", headers=hdr, json={
        "title": "Self-reported SKU audit",
        "status": "completed",
        "evidence_type": "self_reported",
        "measurement_source": "manual",
    })
    assert r_self_goal.status_code == 200

    bdata = client.get("/exp2/bundle?lang=en", headers=hdr).json()
    mom = bdata["momentum"]
    assert mom["self_reported_completed"] >= 1
    assert mom["verified_objectives_completed"] == 0
    assert mom["verified_progress_pct"] is None


def test_owner_correction_and_forget_outlast_the_next_sync(tmp_path, monkeypatch):
    """A corrected fact is not overwritten by data, a forgotten one is erased and not suggested again."""
    db = SQLiteSupabaseDB(str(tmp_path / "memory_words.db"))
    _wire_db(monkeypatch, db)
    client = TestClient(main.app)
    email = "owner@ops.test"
    hdr = {"Authorization": f"Bearer {_tok(email)}"}

    def sync(margin):
        return ops_hq_v2.sync_living_memory_from_context(
            db, email, raw_mem=ops_hq_v2._safe_db_select(db, "ops_business_memory", email) or [],
            live_profit={"connected": True, "currency": "TRY", "pnl": {"net_sales": 50000, "net_margin_pct": margin}},
            tax_summary=main._compute_tax_summary({"country": "TR", "business_type": "ltd", "revenue_ytd": 50000, "expenses_ytd": 18000, "reserve_saved": 4000, "currency": "TRY"}),
        )

    learned = {ops_hq_v2._decorate_memory_record(r)["fact_key"]: r for r in sync(28.0) if "auto_learned" in ops_hq_v2._parse_tags(r.get("tags"))}
    assert len(learned) >= 2
    corrected, forgotten = list(learned.values())[:2]
    assert client.post(f"/v2/coo/memory/{corrected['id']}/decision", headers=hdr, json={"decision": "edit", "value_text": "Owner wording"}).status_code == 200
    assert client.delete(f"/v2/coo/memory/{forgotten['id']}", headers=hdr).status_code == 200

    ops_hq_v2._MEM_MEMORY.clear()
    rows = sync(35.0)
    view = ops_hq_v2.build_living_memory_overview(email, rows, True, db=db)
    assert [m["value_text"] for m in view["visible_records"] if m["id"] == corrected["id"]] == ["Owner wording"]
    assert all(m["fact_key"] != ops_hq_v2._decorate_memory_record(forgotten)["fact_key"] for m in view["visible_records"])
    assert forgotten["value_text"] not in str(rows)
