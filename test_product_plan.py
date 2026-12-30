"""2.4.2 package 04B: a product plan compares today's own figures with the owner's plan, and saved plans stay with their account."""
import math

import pytest

import analytics_ie_engine as ie
import ops_hq_v2
from test_exp24_persistence import A, B, LIVE, _hdr, _restart, env  # noqa: F401  (same isolated database)

SKU = {"sku_key": "SER-1", "title": "Serum", "price": 220.0, "units_sold": 60, "gross_revenue": 12000.0, "unit_cost": 80.0, "cost_source": "shopify",
       "total_cogs": 4800.0, "shipping_alloc": 1200.0, "gateway_alloc": 360.0, "net_profit": 5640.0, "inventory": 40}


def plan(changes=None, **sku):
    return ie.compute_product_plan({**SKU, **sku}, window_days=60, currency="TRY", plan=changes or {})


def test_today_is_the_profit_screens_own_figure_and_an_empty_plan_changes_nothing():
    r = plan()
    assert r["today"]["profit"] == round(SKU["net_profit"] / 60 * 30, 2) == 2820.0
    assert r["today"]["revenue"] == 6000.0 and r["today"]["units"] == 30.0 and r["today"]["price"] == 200.0
    assert r["profit_delta"] == 0 and r["units_to_match"] == 30 and r["confidence"] == "high"


def test_price_cost_and_ads_follow_the_money_by_hand():
    r = plan({"price": 180, "unit_cost": 70, "ads_month": 500, "units_month": 45})
    # 180 less a 3% fee, 20 shipping and 70 cost keeps 84.60; 45 of them less 500 for ads.
    assert r["planned"]["per_unit"] == 84.6 and r["planned"]["profit"] == 3307.0 and r["profit_delta"] == 487.0
    assert r["units_to_match"] == math.ceil((2820 + 500) / 84.6) == 40
    assert "demand_assumed" in r["limits"] and r["confidence"] == "medium"


def test_a_price_change_without_expected_sales_says_demand_was_left_unchanged():
    assert "demand_unchanged" in plan({"price": 150})["limits"]


def test_missing_figures_stay_unknown_and_are_never_zero():
    r = plan(unit_cost=0.0, cost_source="missing")
    assert r["today"]["profit"] is None and r["profit_delta"] is None and r["units_to_match"] is None and r["confidence"] == "low"
    r = plan(units_sold=0, gross_revenue=0.0, shipping_alloc=0.0, gateway_alloc=0.0)
    assert r["today"]["units"] is None and r["today"]["profit"] is None and r["stock"]["status"] == "needs_sales"
    assert plan()["stock"] == {"status": "needs_lead_time"}
    assert "cost_estimated" in plan(cost_source="estimated")["limits"]


def test_a_loss_per_sale_has_no_number_of_sales_that_repairs_it():
    r = plan({"price": 90})
    assert r["planned"]["per_unit"] < 0 and r["units_to_match"] is None


def test_reorder_uses_the_shared_formula_and_the_suppliers_limits():
    s = plan({"lead_days": 16, "service_level": 95})["stock"]
    ctrl = ie.compute_inventory_controls(avg_daily_demand=1, demand_std_daily=1, lead_time_days=16)
    assert s["reorder_point"] == math.ceil(ctrl["smart_restock_reorder_point"]) == 23 and s["safety_stock"] == 7
    assert s["order_in_days"] == 17 and s["order_qty"] == 13 and s["order_cost"] == 1040.0 and s["runs_out_before_delivery"] is False
    s = plan({"lead_days": 16, "min_order": 20, "pack_size": 12})["stock"]
    assert s["order_qty"] == 24
    assert plan({"lead_days": 16, "on_order": 50})["stock"]["order_qty"] == 0
    late = plan({"lead_days": 60})["stock"]
    assert late["order_in_days"] == 0 and late["runs_out_before_delivery"] is True


@pytest.mark.parametrize("bad", [{"price": "abc"}, {"price": -1}, {"price": float("nan")}, {"units_month": float("inf")}, {"service_level": 93}, {"pack_size": 0}])
def test_impossible_values_are_refused(bad):
    with pytest.raises(ValueError):
        plan(bad)


def test_saved_plans_survive_a_restart_stay_private_and_change_no_figure(env):
    c, _, ctx = env
    ctx["live"] = {**LIVE, "skus": [SKU], "sales_window_days": 60}
    before = c.get("/exp2/bundle", headers=_hdr(A)).json()["kpis"]
    # The request cannot bring its own version of today.
    r = c.post("/exp2/plan", headers=_hdr(A), json={"sku_key": "SER-1", "plan": {"price": 180, "today": {"profit": 1}}}).json()["result"]
    assert r["today"]["profit"] == 2820.0 and "today" not in r["plan"]
    assert c.get("/exp2/scenarios", headers=_hdr(A)).json()["scenarios"] == []
    item = c.post("/exp2/scenarios", headers=_hdr(A), json={"sku_key": "SER-1", "name": "Yaz\nindirimi", "plan": {"price": 180}}).json()["scenario"]
    _restart()
    got = c.get("/exp2/scenarios", headers=_hdr(A)).json()["scenarios"]
    assert [x["id"] for x in got] == [item["id"]] and got[0]["name"] == "Yaz indirimi" and got[0]["plan"] == {"price": 180.0}
    assert c.get("/exp2/scenarios", headers=_hdr(B)).json()["scenarios"] == []
    assert c.delete("/exp2/scenarios/" + item["id"], headers=_hdr(B)).status_code == 404
    assert c.post("/exp2/scenarios", headers=_hdr(B), json={"sku_key": "SER-1", "id": item["id"], "plan": {}}).status_code == 404
    again = c.post("/exp2/scenarios", headers=_hdr(A), json={"sku_key": "SER-1", "id": item["id"], "name": "Kış", "plan": {"price": 190}}).json()["scenario"]
    assert again["id"] == item["id"] and again["created_at"] == item["created_at"]
    assert c.get("/exp2/bundle", headers=_hdr(A)).json()["kpis"] == before
    assert c.post("/exp2/plan", headers=_hdr(A), json={"sku_key": "nope"}).status_code == 404
    assert c.post("/exp2/plan", headers=_hdr(A), json={"sku_key": "SER-1", "plan": {"price": -5}}).status_code == 400
    assert c.delete("/exp2/scenarios/" + item["id"], headers=_hdr(A)).status_code == 200
    assert c.get("/exp2/scenarios", headers=_hdr(A)).json()["scenarios"] == []


def test_the_limit_refuses_instead_of_dropping_an_older_plan(env):
    _, db, _ = env
    for i in range(ops_hq_v2.MAX_SCENARIOS):
        ops_hq_v2.save_scenario(db, A, scenario_id="", name=str(i), sku_key="x", title="", plan={}, seen={})
    with pytest.raises(ValueError):
        ops_hq_v2.save_scenario(db, A, scenario_id="", name="one more", sku_key="x", title="", plan={}, seen={})
    assert len(ops_hq_v2.list_scenarios(db, A)) == ops_hq_v2.MAX_SCENARIOS
