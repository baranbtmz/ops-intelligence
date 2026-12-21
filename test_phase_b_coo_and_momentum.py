from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import jwt

import main
import ops_coo_core
import ops_hq


def _tok(email: str, purpose: str | None = None, access_mode: str = "read_only") -> str:
    payload = {
        "sub": email,
        "plan": "growth",
        "exp": datetime.now(timezone.utc) + timedelta(hours=1),
    }
    if purpose == "team_access":
        payload.update({"purpose": "team_access", "member_email": "team@x.com", "invite_code": "c1", "access_mode": access_mode})
    return jwt.encode(payload, main.validate_jwt_secret(), algorithm=main.JWT_ALGORITHM)


def _clear_coo_mem():
    ops_coo_core._MEM_MEMORY.clear()
    ops_coo_core._MEM_ACTIONS.clear()
    ops_coo_core._MEM_GOALS.clear()
    ops_coo_core._MEM_ACHIEVEMENTS.clear()
    ops_coo_core._MEM_TIMELINE.clear()


def test_coo_tenant_isolation_and_readonly_team_block(monkeypatch):
    _clear_coo_mem()
    monkeypatch.setattr(main, "get_supabase", lambda: (_ for _ in ()).throw(RuntimeError("no_db")))
    client = TestClient(main.app)

    tok_a = _tok("alpha@shop.test")
    tok_b = _tok("beta@shop.test")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}
    hdr_b = {"Authorization": f"Bearer {tok_b}"}

    # Tenant A creates Business Memory, Action, Goal & Timeline entry
    assert client.post("/coo/memory", headers=hdr_a, json={
        "category": "business_goals",
        "memory_key": "q1_margin",
        "title": "Reach 22% net margin",
        "content": {"target": 22, "buyer_email": "must_be_stripped@buyer.com", "phone": "555-0100"},
    }).status_code == 200

    # Protected customer PII stripped automatically from Business Memory
    mem_a = client.get("/coo/memory", headers=hdr_a).json()["items"]
    assert len(mem_a) == 1
    assert "buyer_email" not in mem_a[0]["content"]
    assert "phone" not in mem_a[0]["content"]

    # Tenant B cannot see or delete Tenant A's memory, actions, or timeline
    assert client.get("/coo/memory", headers=hdr_b).json()["items"] == []
    client.delete("/coo/memory/business_goals/q1_margin", headers=hdr_b)
    assert len(client.get("/coo/memory", headers=hdr_a).json()["items"]) == 1

    # Read-only team member token cannot mutate goals/actions/memory
    ro_payload = {"sub": "alpha@shop.test", "purpose": "team_access", "access_mode": "read_only"}
    try:
        main._require_coo_write(ro_payload)
        assert False, "Expected HTTPException 403"
    except Exception as exc:
        assert getattr(exc, "status_code", None) == 403


def test_weekly_momentum_math_zero_goals_omits_pct_and_weighted_goals(monkeypatch):
    _clear_coo_mem()
    monkeypatch.setattr(main, "get_supabase", lambda: (_ for _ in ()).throw(RuntimeError("no_db")))
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('wm@shop.test')}"}

    # When 0 eligible goals exist, goal_completion_pct MUST be None (never 0% or fake %)
    m0 = client.get("/coo/momentum", headers=hdr).json()["momentum"]
    assert m0["eligible_goals_count"] == 0
    assert m0["goal_completion_pct"] is None

    # Create weighted eligible goals (weight 3.0 + weight 1.0 = 4.0)
    g1 = client.post("/coo/goals", headers=hdr, json={"title": "Cut shipping bleed", "category": "reduced_operational_costs", "weight": 3.0}).json()["goal"]
    client.post("/coo/goals", headers=hdr, json={"title": "Audit SKU SK-9", "category": "profitability_improvement", "weight": 1.0})

    # Complete g1 (weight 3 / 4 = 75.0%)
    comp = client.post(f"/coo/goals/{g1['goal_key']}/complete", headers=hdr, json={"measured_value": 18.5, "attribution_type": "ops_action_verified"})
    assert comp.status_code == 200
    assert comp.json()["achievement"]["attribution_type"] == "ops_action_verified"

    m1 = client.get("/coo/momentum", headers=hdr).json()["momentum"]
    assert m1["goal_completion_pct"] == 75.0
    assert m1["completed_goals_count"] == 1
    assert m1["remaining_goals_count"] == 1
    assert len(m1["verified_achievements"]) == 1


def test_achievement_engine_anti_double_counting_and_causal_attribution():
    _clear_coo_mem()
    kwargs = dict(
        user_email="ach@shop.test",
        merchant_id="ach@shop.test",
        category="inventory_improvement",
        metric_definition="Stockout frequency below 2%",
        baseline=8.5,
        current_value=1.8,
        measurement_period="2026-W51",
        data_source="shopify_inventory_levels",
        verification_status="verified",
        related_action_ids=["act_1"],
        confidence_or_limitations="Observed over 14 days",
        attribution_type="observed_business_improvement",
    )
    a1 = ops_coo_core.record_achievement(None, **kwargs)
    a2 = ops_coo_core.record_achievement(None, **kwargs)
    assert a1["achievement_id"] == a2["achievement_id"]
    assert len(ops_coo_core._MEM_ACHIEVEMENTS["ach@shop.test"]) == 1
    assert a1["attribution_type"] == "observed_business_improvement"


def test_action_center_priority_formula_and_value_loop_closure(monkeypatch):
    _clear_coo_mem()
    monkeypatch.setattr(main, "get_supabase", lambda: (_ for _ in ()).throw(RuntimeError("no_db")))
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('loop@shop.test')}"}

    # Exact formula: 0.35*80 + 0.25*60 + 0.25*80 + 0.15*40 = 28 + 15 + 20 + 6 = 69.0
    assert ops_coo_core.compute_priority_score(80, 60, 80, 40) == 69.0

    # Normal action vs critical_override risk
    r1 = client.post("/coo/actions", headers=hdr, json={
        "category": "Profit",
        "title": "Fix negative-margin bundle",
        "impact_score": 80,
        "urgency_score": 60,
        "confidence_score": 80,
        "ease_score": 40,
        "estimated_impact": "+EUR 450/mo",
    })
    assert r1.status_code == 200
    fp = r1.json()["action"]["action_fingerprint"]
    assert r1.json()["action"]["priority_score"] == 69.0

    # Complete & Verify closes Value Loop -> writes Business Memory + Growth Timeline
    p = client.patch(f"/coo/actions/{fp}", headers=hdr, json={
        "status": "Verified",
        "actual_outcome": "+EUR 410 measured over 14 days",
    })
    assert p.status_code == 200
    assert p.json()["action"]["actual_outcome"] == "+EUR 410 measured over 14 days"

    mem = client.get("/coo/memory", headers=hdr).json()["items"]
    cats = {m["category"] for m in mem}
    assert "action_history" in cats
    assert "verified_outcomes" in cats

    tl = client.get("/coo/timeline", headers=hdr).json()["timeline"]
    assert any(e["event_type"] == "milestone_verified" for e in tl)

    # Export + Delete timeline entry cleanly
    exp = client.get("/coo/memory/export", headers=hdr).json()
    assert exp["brand_philosophy"]["core"] == "Understand. Act. Grow."
    eid = tl[0]["entry_id"]
    assert client.delete(f"/coo/timeline/{eid}", headers=hdr).json()["deleted"] is True


def test_daily_brief_honesty_periodic_reviews_and_ops_hq_cs_metrics(monkeypatch):
    _clear_coo_mem()
    monkeypatch.setattr(main, "get_supabase", lambda: (_ for _ in ()).throw(RuntimeError("no_db")))
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('brief@shop.test')}"}

    # Disconnected empty store must NOT invent risks/opportunities
    home = client.get("/coo/home?lang=en", headers=hdr).json()
    assert home["brand_philosophy"]["core"] == "Understand. Act. Grow."
    brief = home["daily_brief"]
    assert brief["sufficient_data"] is False
    assert brief["business_health_summary"] == "insufficient_data"
    assert brief["critical_risks"] == []
    assert brief["opportunities"] == []

    # Save tone preferences & verify all 5 periodic review periods work
    pref = client.post("/coo/preferences", headers=hdr, json={"motivation_tone": "direct_operator", "brief_frequency": "weekly", "language": "en"})
    assert pref.status_code == 200
    for period in ops_coo_core.REVIEW_PERIODS:
        rv = client.get(f"/coo/reviews/{period}", headers=hdr)
        assert rv.status_code == 200
        assert rv.json()["review"]["period"] == period

    # OPS HQ includes customer_success_metrics without fabricated cohort retention
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    ops_hq._MEM_HQ_STORE.clear()
    hq_res = client.get("/ops-hq/overview", headers={"Authorization": f"Bearer {_tok('founder@opsintelligence.org')}"})
    assert hq_res.status_code == 200
    cs = hq_res.json()["ops_hq"]["customer_success_metrics"]
    assert cs["retention_by_achievement_cohort"] is None
    assert hq_res.json()["ops_hq"]["brand_philosophy"]["supporting"] == "Your business. Your progress. Your OPS."
