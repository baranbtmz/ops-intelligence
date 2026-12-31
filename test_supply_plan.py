"""2.4.2 package 05B2: suppliers, order rules and the purchase plan on a budget."""
import math
from datetime import date, timedelta

import pytest

import analytics_ie_engine as ie
import supply_plan
from profit_digest import compute_live_profit_and_cohorts
from data_layer import DataTransformer, ShopifyClient
from test_exp24_persistence import A, B, LIVE, _hdr, _restart, env  # noqa: F401  (same isolated database)
from test_stock_and_shares import CFG, order, product

TODAY = date(2026, 12, 30)
LAB = {"id": "lab", "name": "Lab", "lead_days": 16.0, "default": True, "currency": "USD"}


def state(products=None, settings=None, **lab):
    return {"suppliers": [{**LAB, **lab}], "products": products or {}, "settings": settings or {}}


def advice(**kw):
    return ie.order_advice(**{"daily": 1.0, "day_sd": 1.0, "on_hand": 40, "lead_days": 16, "unit_cost": 80.0, **kw})


def test_quantity_and_date_by_hand():
    a = advice()  # reserve 1.65 * 1 * 4 = 6.6; point 16 + 6.6 = 22.6; order 22.6 + 30 - 40 = 12.6
    assert (a["safety_stock"], a["reorder_point"], a["order_in_days"], a["order_qty"], a["order_cost"]) == (7, 23, 17, 13, 1040.0)
    assert a["sure_qty"] == 6  # 16 + 30 - 40, without the reserve
    assert advice(min_order=20, pack_size=12)["order_qty"] == 24 and advice(on_order=50)["order_qty"] == 0
    late = advice(on_hand=4)
    assert late["order_in_days"] == 0 and late["runs_out_before_delivery"] is True


def test_the_cheapest_lot_by_hand_and_only_with_both_costs():
    # D = 365 a year, 100 an order, 25% of 80 = 20 a unit a year: sqrt(2 * 365 * 100 / 20) = 60.4
    a = advice(order_cost=100, holding_pct=25)
    assert a["lot_basis"] == "cheapest" and a["order_qty"] == math.ceil(22.6 + 60.4 - 40 - 1e-9)
    assert advice(order_cost=100)["lot_basis"] == advice(holding_pct=25)["lot_basis"] == advice(order_cost=100, holding_pct=25, unit_cost=None)["lot_basis"] == "30_days"
    assert advice(order_cost=1e7, holding_pct=1, on_hand=0)["order_qty"] <= math.ceil(22.6 + 182)  # never more than half a year


def test_no_supplier_means_no_delivery_time_is_assumed():
    assert supply_plan.rules_for({"suppliers": [], "products": {}, "settings": {}}, "A", "USD", TODAY) is None
    assert supply_plan.rules_for(state(default=False), "A", "USD", TODAY) is None
    assert supply_plan.rules_for(state({"A": {"supplier": "lab"}}, default=False), "A", "USD", TODAY)["supplier"] == "lab"
    assert supply_plan.rules_for(state(order_cost=5.0), "A", "EUR", TODAY)["advice"]["order_cost"] is None  # entered in dollars


def test_overdue_goods_on_the_way_are_not_counted():
    rule = lambda ago: supply_plan.rules_for(state({"A": {"on_order": 50, "on_order_at": (TODAY - timedelta(days=ago)).isoformat()}}), "A", "USD", TODAY)
    assert rule(16)["advice"]["on_order"] == 50 and rule(16)["on_order_late"] is False
    assert rule(17)["advice"]["on_order"] == 0 and rule(17)["on_order_late"] is True


def lp(*skus, currency="USD"):
    return {"connected": True, "currency": currency, "skus": list(skus), "sku_count": len(skus)}


def item(key, *, stock=0, cost=10.0, kept=5.0, daily=1.0, sold=100, rules=None, **kw):
    a = {**ie.order_advice(daily=daily, day_sd=0, on_hand=stock, lead_days=10, unit_cost=cost, **(rules or {})), "supplier": "lab", "on_order_late": False}
    return {"sku_key": key, "title": key, "inventory": stock, "units_sold": sold, "unit_cost": cost or 0, "net_profit": kept * sold, "pace_basis": "ok", "stock_basis": "stocked", "daily_velocity": daily, "supply": a, **kw}


def test_without_a_budget_everything_due_is_in_the_plan():
    p = supply_plan.build(lp(item("A"), item("B", stock=500), item("C", stock=30)), state())
    assert [r["sku_key"] for r in p["order_now"]] == ["A"] and [r["sku_key"] for r in p["order_later"]] == ["C"]
    row = p["order_now"][0]
    assert row["buy_qty"] == row["order_qty"] == 46 and p["total"] == 460.0 and p["over_budget"] is False  # 10 + 30 + 1.65 * sqrt(10)
    assert row["lost_sales"] == 10 and p["cash_on_shelf"] == 5300.0
    assert p["days_tied"] == 33  # ten days until it arrives, then half of 46


def test_a_short_budget_buys_what_earns_most_per_money_first_and_the_reserve_last():
    p = supply_plan.build(lp(item("low", kept=2.0), item("high", kept=8.0), item("loss", kept=-1.0)), state(settings={"budget": 500.0, "currency": "USD"}))
    got = {r["sku_key"]: r["buy_qty"] for r in p["order_now"]}
    assert got == {"high": 40, "low": 10, "loss": 0}  # 40 sure units of the better one before its own reserve
    assert p["total"] == 500.0 and p["needed"] == 1380.0 and p["over_budget"] is True


def test_a_budget_keeps_boxes_and_smallest_orders():
    p = supply_plan.build(lp(item("A", rules={"pack_size": 12}), item("B", kept=1.0, rules={"min_order": 30})), state(settings={"budget": 700.0}))
    got = {r["sku_key"]: r["buy_qty"] for r in p["order_now"]}
    assert got["A"] == 48 and got["B"] == 0 and p["total"] <= 700  # 220 is left, but B is not sold below 30
    for budget in range(0, 1200, 37):
        rows = supply_plan.build(lp(item("A", rules={"pack_size": 12}), item("B", kept=1.0, rules={"min_order": 30}), item("C", cost=3.0)), state(settings={"budget": float(budget)}))
        assert rows["total"] <= max(budget, 0) + 1e-6 or not rows["over_budget"]
        assert all(r["buy_qty"] % r["pack_size"] == 0 and (not r["buy_qty"] or r["buy_qty"] >= r["min_order"]) and r["buy_qty"] <= r["order_qty"] for r in rows["order_now"])


def test_unknown_costs_and_other_currencies_are_named_and_never_added():
    p = supply_plan.build(lp(item("A"), item("B", cost=None)), state(settings={"budget": 5.0, "currency": "EUR"}, min_amount=1000.0))
    assert p["cost_unknown"] == 1 and p["total"] == 460.0 and p["budget"] is None and p["budget_other_currency"] is True
    assert next(r for r in p["order_now"] if r["sku_key"] == "B")["buy_cost"] is None
    assert p["suppliers"] == [{"id": "lab", "amount": 460.0, "missing_to_minimum": 540.0}]
    p = supply_plan.build(lp(item("A", inventory=None), item("B", pace_basis="insufficient_history"), item("C", supply=None)), state())
    assert p["left_out"] == {"no_supplier": 1, "stock_unknown": 1, "short_history": 1} and p["order_now"] == []


def test_profit_screens_product_plan_and_purchase_plan_name_the_same_quantity():
    orders = DataTransformer.orders_to_dataframe([ShopifyClient._map_order(order(i, 80 - i)) for i in range(80)])
    products = DataTransformer.products_to_dataframe([ShopifyClient._map_product(product("A", 12))])
    known = {"suppliers": [LAB], "products": {}, "settings": {}}
    run = lambda **kw: {**compute_live_profit_and_cohorts(orders, products, CFG, [], shop_domain="s", currency="USD", **kw), "connected": True}
    plain, live = run(), run(supply=known)
    a = live["skus"][0]
    qty = a["suggested_reorder_qty"]
    assert qty > plain["skus"][0]["suggested_reorder_qty"]  # the delivery time is in it now
    assert live["demand_forecast"]["sku_demand"][0]["recommended_buy_qty"] == qty == live["stock_watch"]["rows"][0]["suggested_reorder_qty"]
    assert supply_plan.build(live, known)["order_now"][0]["order_qty"] == qty
    assert ie.compute_product_plan(a, window_days=live["sales_window_days"], currency="USD", plan={"lead_days": 16})["stock"]["order_qty"] == qty
    assert plain["pnl"] == live["pnl"]


def test_suppliers_survive_a_restart_and_belong_to_one_account(env):
    c, _, ctx = env
    ctx["live"] = {**LIVE, **lp(item("A")), "currency": "TRY"}
    post = lambda path, body, who=A: c.post("/exp2/supply/" + path, headers=_hdr(who), json=body)
    made = post("suppliers", {"name": "Lab\n1", "lead_days": 14, "default": True, "currency": "USD"}).json()
    sid = made["supply"]["suppliers"][0]["id"]
    assert made["supply"]["suppliers"][0]["name"] == "Lab 1" and made["supply"]["suppliers"][0]["currency"] == "TRY"  # the store's, not the request's
    second = post("suppliers", {"name": "Two", "lead_days": 5, "default": True}).json()["supply"]["suppliers"]
    assert [s["default"] for s in second] == [False, True]
    assert post("products", {"sku_key": "A", "supplier": sid, "on_order": 5, "pack_size": 6}).status_code == 200
    assert post("settings", {"budget": 300, "service_level": 98}).status_code == 200
    _restart()
    got = c.get("/exp2/supply", headers=_hdr(A)).json()
    assert got["supply"]["products"]["A"]["supplier"] == sid and got["plan"]["budget"] == 300.0 and got["plan"]["total"] <= 300
    assert c.get("/exp2/supply", headers=_hdr(B)).json()["supply"]["suppliers"] == []
    assert c.delete("/exp2/supply/suppliers/" + sid, headers=_hdr(B)).status_code == 404
    assert post("suppliers", {"id": sid, "name": "x", "lead_days": 1}, B).status_code == 404
    assert post("products", {"sku_key": "A", "supplier": sid}, B).status_code == 404 and post("products", {"sku_key": "nope"}).status_code == 404
    for bad in ({"name": "", "lead_days": 3}, {"name": "x"}, {"name": "x", "lead_days": 0}, {"name": "x", "lead_days": "soon"}, {"name": "x", "lead_days": 3, "min_amount": -1}):
        assert post("suppliers", bad).status_code == 400
    assert post("settings", {"budget": -1}).status_code == 400 and post("settings", {"service_level": 93}).status_code == 400
    left = c.delete("/exp2/supply/suppliers/" + sid, headers=_hdr(A)).json()["supply"]
    assert [s["name"] for s in left["suppliers"]] == ["Two"] and "supplier" not in left["products"]["A"]
