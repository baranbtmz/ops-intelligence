"""Automated verification suite for OPS Experience 2.3 — Living Intelligence (Issues #15, #18, #19)."""
from fastapi.testclient import TestClient
from datetime import date, timedelta
import analytics_ie_engine as ie
import main
import ops_hq_v2


def _setup_isolated(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"founder@opsintelligence.org"})
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_AUTO_LEARN.clear()
    ops_hq_v2._MEM_MEMORY_HISTORY.clear()
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_CIRCLE_EVENTS.clear()
    ops_hq_v2._MEM_MISSION_CLAIMS.clear()
    ops_hq_v2._MEM_MISSION_APPEALS.clear()
    ops_hq_v2._MEM_BLOCKED_AUTHORS.clear()


def test_living_memory_autolearn_idempotency_controls_and_isolation(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)
    tok_a = main.create_token("merchant-a@example.com", "scale")
    tok_b = main.create_token("merchant-b@example.com", "scale")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # 1. Disable auto-learn -> zero auto suggestions created during sync
    res_off = c.post("/v2/coo/memory/auto-learn", headers=hdr_a, json={"enabled": False})
    assert res_off.status_code == 200 and res_off.json()["auto_learn_enabled"] is False
    rows_off = ops_hq_v2.sync_living_memory_from_context(
        None,
        "merchant-a@example.com",
        live_profit={"connected": True, "currency": "TRY", "pnl": {"net_sales": 50000, "net_margin_pct": 28.0}},
    )
    assert not any("auto_learned" in (r.get("tags") or []) for r in rows_off)

    # 2. Enable auto-learn -> sync produces pending_review suggestion idempotently
    assert c.post("/v2/coo/memory/auto-learn", headers=hdr_a, json={"enabled": True}).status_code == 200
    for _ in range(2):
        rows_on = ops_hq_v2.sync_living_memory_from_context(
            None,
            "merchant-a@example.com",
            raw_mem=ops_hq_v2._MEM_MEMORY.get("merchant-a@example.com") or [],
            live_profit={"connected": True, "currency": "TRY", "pnl": {"net_sales": 50000, "net_margin_pct": 28.0}},
            tax_summary=main._compute_tax_summary({"country": "TR", "business_type": "ltd", "revenue_ytd": 50000, "expenses_ytd": 18000, "reserve_saved": 4000, "currency": "TRY"}),
        )
    auto_rows = [r for r in rows_on if "auto_learned" in (r.get("tags") or [])]
    assert len(auto_rows) == 2  # deduplicated by fact_key across repeat syncs

    # 3. Tenant B cannot decide/approve Tenant A's memory record
    mem_id = auto_rows[0]["id"]
    assert c.post(f"/v2/coo/memory/{mem_id}/decision", headers=hdr_b, json={"decision": "approve"}).status_code == 404

    # 4. PII / secret blocked on manual upsert
    bad = c.post("/v2/coo/memory", headers=hdr_a, json={"category": "business_profile", "title": "Token", "value_text": "shpat_1234567890abcdef"})
    assert bad.status_code == 400

    # 5. Approve & reject decisions persist cleanly, and rejected fact is not re-suggested on next sync
    dec1 = c.post(f"/v2/coo/memory/{auto_rows[0]['id']}/decision", headers=hdr_a, json={"decision": "approve"})
    assert dec1.status_code == 200 and dec1.json()["item"]["approval_status"] == "approved"
    dec2 = c.post(f"/v2/coo/memory/{auto_rows[1]['id']}/decision", headers=hdr_a, json={"decision": "reject"})
    assert dec2.status_code == 200 and dec2.json()["item"]["approval_status"] == "rejected"

    rows_after = ops_hq_v2.sync_living_memory_from_context(
        None,
        "merchant-a@example.com",
        raw_mem=ops_hq_v2._MEM_MEMORY.get("merchant-a@example.com") or [],
        live_profit={"connected": True, "currency": "TRY", "pnl": {"net_sales": 50000, "net_margin_pct": 28.0}},
        tax_summary=main._compute_tax_summary({"country": "TR", "business_type": "ltd", "revenue_ytd": 50000, "expenses_ytd": 18000, "reserve_saved": 4000, "currency": "TRY"}),
    )
    bundle = ops_hq_v2.build_living_memory_overview("merchant-a@example.com", rows_after, True)
    assert len(bundle["pending_suggestions"]) == 0


def test_business_mind_macro_scenario_and_multi_horizon_projections(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)
    tok = main.create_token("founder-mind@example.com", "growth")
    sc = c.post(
        "/v2/coo/scenario",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "base_revenue": 100000,
            "base_cogs": 40000,
            "base_fixed_costs": 20000,
            "base_ad_spend": 15000,
            "cogs_inflation_pct": 10,
            "fx_shift_pct": 5,
            "price_change_pct": 8,
            "volume_change_pct": 0,
        },
    )
    assert sc.status_code == 200
    data = sc.json()["scenario"]
    assert data["projected"]["revenue"] == 108000.0
    assert data["projected"]["cogs"] > 40000.0

    # < 14 days history -> honest insufficient_history (never fabricated projections)
    short = ie.compute_multi_horizon_projections([1000.0] * 10, margin_pct=25.0)
    assert short["status"] == "insufficient_history" and short["horizons"] == {}

    # >= 14 days history -> validated Month/Quarter/Year horizons with Optimistic >= Base >= Pessimistic
    full = ie.compute_multi_horizon_projections([2000.0 + (i % 5) * 150 for i in range(21)], margin_pct=30.0)
    assert full["status"] == "validated"
    for hkey in ("month_end", "quarter_end", "year_end"):
        hb = full["horizons"][hkey]
        assert hb["optimistic_revenue"] >= hb["base_revenue"] >= hb["pessimistic_revenue"]

    mind = ie.compute_business_mind_nodes(live_profit={"connected": False, "currency": "TRY"}, projections=full)
    assert len(mind["nodes"]) == 7


def test_ops_circle_missions_antabuse_block_and_hq_telemetry(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)
    tok = main.create_token("circle-user@example.com", "starter")
    hdr = {"Authorization": f"Bearer {tok}"}

    assert c.post("/cobuild/missions/claim", headers=hdr, json={"task_id": "mt_ai_workflow"}).status_code == 200
    # Reject PII inside mission submission
    pii = c.post("/feedback", headers=hdr, json={"kind": "task", "task_id": "mt_ai_workflow", "message": "Contact customer test@victim.com ASAP"})
    assert pii.status_code == 400

    # Valid submission succeeds; repeat submit does NOT award double credit
    ok1 = c.post("/feedback", headers=hdr, json={"kind": "task", "task_id": "mt_ai_workflow", "message": "Daily profitability alerts save me 20 minutes every morning."})
    assert ok1.status_code == 200 and ok1.json()["bonus_awarded"] == 5
    ok2 = c.post("/feedback", headers=hdr, json={"kind": "task", "task_id": "mt_ai_workflow", "message": "Duplicate attempt for same mission reward."})
    assert ok2.status_code == 200 and ok2.json()["bonus_awarded"] == 0

    # Appeal & blocklist
    assert c.post("/cobuild/missions/appeal", headers=hdr, json={"task_id": "mt_ai_workflow", "reason": "Objective review context clarified."}).status_code == 200
    blk = c.post("/cobuild/block", headers=hdr, json={"author_handle": "spammer-1", "block": True})
    assert blk.status_code == 200 and "spammer-1" in blk.json()["blocked_authors"]

    # HQ telemetry captures claims, submissions, appeals & credits cleanly
    adm_tok = main.create_token("founder@opsintelligence.org", "scale")
    ov = c.get("/ops-hq/overview", headers={"Authorization": f"Bearer {adm_tok}"})
    assert ov.status_code == 200
    hq = ov.json()["ops_hq"]
    assert hq["business_mind_strategy"]["strategy_id"] == "STRAT-BM-001"
    ct = hq["circle_telemetry"]
    assert ct["missions_claimed"] >= 1 and ct["missions_submitted"] >= 1 and ct["missions_appealed"] >= 1


def test_quick_note_journal_durability_isolation_reminders_and_ai_opt_in(monkeypatch):
    import os
    import pathlib
    import tempfile
    from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

    _setup_isolated(monkeypatch)
    ops_hq_v2._MEM_JOURNAL.clear()

    with tempfile.TemporaryDirectory() as td:
        db = SQLiteSupabaseDB(os.path.join(td, "journal_qa.sqlite"))
        monkeypatch.setattr(main, "get_supabase", lambda: db)
        c = TestClient(main.app)
        tok_a = main.create_token("journal-a@example.com", "scale")
        tok_b = main.create_token("journal-b@example.com", "scale")
        hdr_a = {"Authorization": f"Bearer {tok_a}"}
        hdr_b = {"Authorization": f"Bearer {tok_b}"}

        # 1. Save past-date decision note (default private: allow_ai_context=False), idempotent via client_request_id
        r1 = c.post("/v2/coo/journal", headers=hdr_a, json={
            "title": "Meta ROAS Drop Check",
            "body": "PRIVATE_SUPPLIER_SECRET_77 margin note on Nov 15",
            "category": "decision",
            "target_date": "2025-11-15",
            "target_time": "10:30",
            "timezone_name": "Europe/Istanbul",
            "client_request_id": "req-past-1",
            "linked_entity_label": "Meta Campaign Q4",
        })
        assert r1.status_code == 200
        note_past = r1.json()["note"]
        assert note_past["target_date"] == "2025-11-15"
        assert note_past["created_at"][:10] != "2025-11-15"
        assert note_past["allow_ai_context"] is False

        r1_dup = c.post("/v2/coo/journal", headers=hdr_a, json={
            "title": "Meta ROAS Drop Check Duplicate",
            "body": "Should deduplicate by client_request_id",
            "target_date": "2025-11-15",
            "client_request_id": "req-past-1",
        })
        assert r1_dup.status_code == 200
        assert r1_dup.json()["note"]["id"] == note_past["id"]

        # 2. Simulate restart / cross-device reload by clearing memory cache -> persists from SQLite DB
        ops_hq_v2._MEM_JOURNAL.clear()
        fetched = c.get("/v2/coo/journal?date_from=2025-11-01&date_to=2025-11-30&q=ROAS", headers=hdr_a)
        assert fetched.status_code == 200
        notes_nov = fetched.json()["notes"]
        assert len(notes_nov) == 1 and notes_nov[0]["id"] == note_past["id"]

        # 3. Tenant isolation: User B cannot view, edit, complete, promote or delete User A's note
        assert len(c.get("/v2/coo/journal", headers=hdr_b).json()["notes"]) == 0
        assert c.post(f"/v2/coo/journal/{note_past['id']}/complete-reminder", headers=hdr_b, json={"completed": True}).status_code == 404
        assert c.post(f"/v2/coo/journal/{note_past['id']}/promote", headers=hdr_b, json={"target": "action"}).status_code == 404
        assert c.delete(f"/v2/coo/journal/{note_past['id']}", headers=hdr_b).status_code == 404

        today = ops_hq_v2._today_yyyy_mm_dd()
        due_day = (date.fromisoformat(today) - timedelta(days=2)).isoformat()
        next_week = (date.fromisoformat(today) + timedelta(days=5)).isoformat()
        # 4. Weekly recurring reminder surfaces in Daily Brief and advances +7 days upon completion
        rem_res = c.post("/v2/coo/journal", headers=hdr_a, json={
            "title": "Weekly Stock Audit",
            "category": "reminder",
            "target_date": due_day,
            "target_time": "09:00",
            "recurrence": "weekly",
            "reminder_at": f"{due_day}T09:00",
        })
        assert rem_res.status_code == 200
        rem_id = rem_res.json()["note"]["id"]

        bnd = c.get("/exp2/bundle", headers=hdr_a)
        assert bnd.status_code == 200
        brief_rems = bnd.json()["daily_brief"]["due_reminders"]
        assert any(r["id"] == rem_id for r in brief_rems)

        comp_res = c.post(f"/v2/coo/journal/{rem_id}/complete-reminder", headers=hdr_a, json={"completed": True})
        assert comp_res.status_code == 200
        assert comp_res.json()["note"]["target_date"] == next_week
        assert comp_res.json()["note"]["reminder_completed"] is False

        # 5. Strict AI privacy guard: private note NOT in Ask OPS unless allow_ai_context=True
        ask_priv = c.post("/exp2/ask", headers=hdr_a, json={"question": "What did my journal say about PRIVATE_SUPPLIER_SECRET_77?", "conversation_id": "c-priv", "lang": "en"})
        assert ask_priv.status_code == 200
        priv_reply = ask_priv.json()["reply"]
        assert "PRIVATE_SUPPLIER_SECRET_77" not in priv_reply["summary"]
        assert "Meta ROAS Drop Check" not in priv_reply["summary"]

        c.post("/v2/coo/journal", headers=hdr_a, json={"id": note_past["id"], "allow_ai_context": True})
        ask_optin = c.post("/exp2/ask", headers=hdr_a, json={"question": "Summarize my permitted journal notes on Meta ROAS", "conversation_id": "c-optin", "lang": "en"})
        assert ask_optin.status_code == 200
        optin_reply = ask_optin.json()["reply"]
        assert "Meta ROAS Drop Check" in optin_reply["summary"]

        # 6. Explicit promotion to Action Center and Business Memory
        pr_act = c.post(f"/v2/coo/journal/{note_past['id']}/promote", headers=hdr_a, json={"target": "action"})
        assert pr_act.status_code == 200 and pr_act.json()["action"]["id"]
        pr_mem = c.post(f"/v2/coo/journal/{note_past['id']}/promote", headers=hdr_a, json={"target": "memory"})
        assert pr_mem.status_code == 200 and pr_mem.json()["memory"]["id"]

        # 7. Task registry + 3D CSS regression check (no overlapping negative margin or z-index stacking bug)
        task_ids = {t["task_id"] for t in ops_hq_v2.DEFAULT_HQ_TASKS}
        assert {"EXP23-3D", "EXP23-QN", "EXP23-BJ"}.issubset(task_ids)
        v3d = pathlib.Path("visual-3d.js").read_text(encoding="utf-8")
        assert "margin-top:-102px" not in v3d
        assert "z-index:20" not in v3d
