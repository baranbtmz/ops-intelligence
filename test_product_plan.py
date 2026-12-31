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


def test_a_saved_plan_is_compared_with_the_full_days_after_it():
    from datetime import date
    item = {"updated_at": "2026-12-10T21:00:00Z", "plan": {"ads_month": 100.0}, "seen": {"currency": "TRY", "planned_profit": 900.0, "planned_units": 40.0}}
    sku = {**SKU, "recent_sales": {"2026-12-10": [9, 900.0], "2026-12-11": [2, 50.0], "2026-12-20": [3, 100.0], "2026-12-21": [7, 700.0]}}
    look = lambda i=item, s=sku, cur="TRY", w=60, day=date(2026, 12, 21): ie.plan_outcome(i, s, currency=cur, window_days=w, today=day)
    # 11 to 20 December: ten full days; the day of saving and today do not count.
    assert look() == {"days": 10, "early": True, "units": 5, "units_month": 15.0, "kept_month": 450.0, "planned_units": 40.0, "planned_kept": 1000.0}
    assert look(w=5)["days"] == 5  # orders are only known for the last five days
    assert look(day=date(2026, 12, 11)) is None and look(cur="EUR") is None and look(s=None) is None


def test_daily_product_sales_add_up_to_the_products_own_figures():
    import pandas as pd
    import profit_digest
    now = pd.Timestamp.now(tz="UTC")
    orders = pd.DataFrame([{"id": str(i), "created_at": now - pd.Timedelta(days=d), "total_price": 200.0, "financial_status": "paid",
                            "line_items": [{"sku": "SER-1", "title": "Serum", "quantity": 2, "price": 100.0}]} for i, d in enumerate((1, 1, 5))])
    out = profit_digest.compute_live_profit_and_cohorts(orders, None, [], [], shop_domain="x.myshopify.com")
    s = out["skus"][0]
    assert sum(v[0] for v in s["recent_sales"].values()) == s["units_sold"] == 6 and len(s["recent_sales"]) == 2
    assert abs(sum(v[1] for v in s["recent_sales"].values()) - s["net_profit"]) < 0.05


def test_alert_rules_use_own_figures_skip_unknown_ones_and_never_claim_a_mail_that_failed(env, monkeypatch):
    import main
    c, _, ctx = env
    rules = [{"id": i, "user_email": A, "name": f"r{i}", "metric": m, "operator": op, "threshold": 20, "action_type": "email_alert", "is_active": True}
             for i, (m, op) in enumerate((("profit_margin", "<"), ("orders_count", "<"), ("customer_count", "<")))]

    class Q:
        def __getattr__(self, _):
            return lambda *a, **k: self
        def execute(self):
            return type("R", (), {"data": rules})()
    monkeypatch.setattr(main, "get_supabase", lambda: type("D", (), {"table": lambda self, n: Q()})())

    async def failed(*a, **k):
        return False
    monkeypatch.setattr(main, "send_email", failed)
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", lambda *a, **k: ctx["live"])
    ctx["live"] = {**LIVE, "pnl": {**LIVE["pnl"], "net_profit": None, "net_margin_pct": None}}
    r = c.post("/cobuild/automations/evaluate", headers=_hdr(A), json={"profit_margin": 1, "customer_count": 1}).json()
    assert [x["metric"] for x in r["triggered"]] == ["orders_count"] and r["triggered"][0]["value"] == 12 and r["triggered"][0]["email_sent"] is False
    assert "gönderilemedi" in r["triggered"][0]["result"] and {x["metric"] for x in r["unknown"]} == {"profit_margin", "customer_count"}
    ctx["live"] = {"connected": False}
    r = c.post("/cobuild/automations/evaluate", headers=_hdr(A), json={}).json()
    assert r["triggered"] == [] and r["evaluated"] == 0 and len(r["unknown"]) == 3
