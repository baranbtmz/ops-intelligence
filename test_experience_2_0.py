"""Automated verification suite for OPS Experience 2.0 (UX-201 .. UX-220 & EXP-200)."""
from types import SimpleNamespace
from unittest.mock import Mock
import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
import analytics_ie_engine


def _auth_header(email: str, plan: str = "free") -> dict:
    tok = main.create_token(email, plan)
    return {"Authorization": f"Bearer {tok}"}


def test_exp2_endpoints_require_auth():
    c = TestClient(main.app)
    for method, path in [
        ("GET", "/exp2/bundle"),
        ("POST", "/exp2/ask"),
        ("GET", "/exp2/insights/financial"),
        ("POST", "/exp2/actions"),
        ("GET", "/exp2/timeline"),
        ("POST", "/exp2/preferences"),
    ]:
        r = c.request(method, path, json={"question": "hi"} if method == "POST" else None)
        assert r.status_code in (401, 403), f"{method} {path} unexpectedly returned {r.status_code}"


def test_exp2_bundle_never_fabricates_numbers_and_isolates_tenants(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    ops_hq_v2._MEM_TIMELINE.clear()

    c = TestClient(main.app)
    h_a = _auth_header("alice@example.com")
    h_b = _auth_header("bob@example.com")

    ra = c.get("/exp2/bundle?lang=en", headers=h_a)
    assert ra.status_code == 200
    da = ra.json()
    assert da["philosophy"] == "Understand. Act. Grow."
    assert da["user"]["name"].lower() == "alice"
    assert da["kpis"]["revenue"] is None
    assert da["kpis"]["net_profit"] is None
    assert da["kpis"]["source"] == "unavailable"
    assert "Baran" not in str(da)

    # Tenant-isolated Ask OPS & Growth Timeline & Actions
    ask_a = c.post("/exp2/ask", headers=h_a, json={"question": "Can I run a 20% discount?", "lang": "en"})
    assert ask_a.status_code == 200
    reply_a = ask_a.json()["reply"]
    assert len(reply_a["inline_metrics"]) == 4
    assert len(reply_a["sources"]) >= 2
    assert len(reply_a["recommended_actions"]) >= 1

    c.post("/exp2/actions", headers=h_a, json={"title": "Alice secret restock", "category": "Inventory", "status": "Accepted"})
    c.post("/exp2/timeline", headers=h_a, json={"title": "Alice milestone", "metric_before": "10", "metric_after": "20"})

    rb = c.get("/exp2/bundle?lang=en", headers=h_b)
    assert rb.status_code == 200
    db = rb.json()
    assert all("Alice" not in x.get("title", "") for x in db["actions"])
    assert all("Alice" not in x.get("title", "") for x in db["conversations"])
    assert all("Alice" not in x.get("title", "") for x in db["timeline"])


def test_exp2_all_10_insight_domains_return_honest_deterministic_payloads(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    c = TestClient(main.app)
    hdr = _auth_header("merchant@example.com")
    domains = ["financial", "product", "inventory", "customer", "marketing", "market", "forecasting", "simulator", "tax", "reports"]
    for dom in domains:
        for lg in ("tr", "en", "de"):
            r = c.get(f"/exp2/insights/{dom}?lang={lg}", headers=hdr)
            assert r.status_code == 200
            ins = r.json()["insight"]
            assert ins["domain"] == dom
            assert ins["what_happened"]
            assert ins["why_it_matters"]
            assert ins["recommended_action"]
            assert "how_calculated" in ins


def test_ie_engine_forecast_requires_14_days_and_computes_wape():
    short = analytics_ie_engine.forecast_sales_outlook([100, 0, 50])
    assert short["status"] == "insufficient_history"
    assert short["projected_daily_avg"] is None

    series = [100, 120, 0, 130, 110, 95, 140, 125, 0, 150, 135, 120, 145, 160, 155, 170]
    ok = analytics_ie_engine.forecast_sales_outlook(series)
    assert ok["status"] == "validated"
    assert ok["zero_demand_days"] == 2
    assert ok["validation_metrics"]["wape"] is not None
    assert ok["validation_metrics"]["mae"] is not None
    assert ok["validation_metrics"]["rmse"] is not None


def test_ie_engine_inventory_controls_and_unknown_cogs_guard():
    inv = analytics_ie_engine.compute_inventory_controls(
        avg_daily_demand=5.0,
        demand_std_daily=2.0,
        lead_time_days=9.0,
        annual_demand=1825.0,
        order_setup_cost=40.0,
        holding_cost_per_unit_year=4.0,
    )
    assert inv["inventory_protection_safety_stock"] > 0
    assert inv["smart_restock_reorder_point"] > 45.0
    assert inv["eoq_status"] == "calculated"
    assert inv["eoq"] is not None

    sim_missing = analytics_ie_engine.run_what_if_scenario(
        unit_price=100, unit_cost=None, variable_cost_per_order=5, fixed_monthly_costs=1000
    )
    assert sim_missing["status"] == "unknown_unit_cost"


def test_ops_hq_registers_exp200_and_all_20_ux_screens_and_blocks_self_approval(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"admin@example.com"})
    c = TestClient(main.app)
    hdr = _auth_header("admin@example.com")

    hq = c.get("/ops-hq/overview", headers=hdr)
    assert hq.status_code == 200
    tasks = {t["task_id"]: t for t in hq.json()["ops_hq"]["tasks"]}
    assert "EXP-200" in tasks
    for num in range(201, 221):
        assert f"UX-{num}" in tasks

    forbid = c.post("/ops-hq/tasks/EXP-200", headers=hdr, json={"status": "Approved", "actor_role": "agent"})
    assert forbid.status_code == 403
