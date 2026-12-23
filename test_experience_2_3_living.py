"""Automated verification suite for OPS Experience 2.3 — Living Intelligence (Issues #15, #18, #19)."""
from fastapi.testclient import TestClient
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
            tax_summary={"profile": {"jurisdiction": "TR"}, "calculations": {"estimated_total_tax": 8000, "reserve_progress_pct": 50}},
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
        tax_summary={"profile": {"jurisdiction": "TR"}, "calculations": {"estimated_total_tax": 8000, "reserve_progress_pct": 50}},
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
