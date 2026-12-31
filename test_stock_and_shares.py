"""2.4.2 package 05A: stock advice, sales shares and product counts of the daily brief, on synthetic orders."""
from datetime import datetime, timedelta, timezone

import pytest

import analytics_ie_engine as ie
import ops_hq_v2
import workspace_rules
from data_layer import DataTransformer, ShopifyClient
from profit_digest import compute_live_profit_and_cohorts

NOW = datetime.now(timezone.utc)
CFG = [{"sku_key": "__STORE_DEFAULTS__", "shipping_per_order": 0, "gateway_fee_pct": 0, "gateway_fee_fixed": 0, "default_cogs_pct": 40, "currency": "USD"}]


def order(i, days_ago, sku="A", qty=1, price=10.0, status="PAID", variant=None, cancelled=False, refunded=0.0):
    money = lambda v: {"shopMoney": {"amount": str(v)}}
    at = (NOW - timedelta(days=days_ago)).isoformat()
    return {"legacyResourceId": str(i), "name": f"#{i}", "createdAt": at, "cancelledAt": at if cancelled else None, "displayFinancialStatus": status, "displayFulfillmentStatus": "UNFULFILLED",
            "totalPriceSet": money(price * qty), "subtotalPriceSet": money(price * qty), "totalRefundedSet": money(refunded),
            "lineItems": {"nodes": [{"title": f"Item {sku}", "quantity": qty, "sku": sku, "originalUnitPriceSet": money(price), "variant": {"legacyResourceId": variant or f"v-{sku}"}}]}}


def product(sku, stock, tracked=True, price=10.0, cost=4.0, pid=None, variants=None):
    one = lambda code, n, vid: {"legacyResourceId": vid, "title": vid, "sku": code, "price": price, "inventoryQuantity": n, "inventoryItem": {"tracked": tracked, "unitCost": {"amount": cost} if cost is not None else None}}
    return {"legacyResourceId": pid or f"p-{sku}", "title": f"Item {sku}", "variants": {"nodes": [one(*v) for v in variants] if variants else [one(sku, stock, f"v-{sku}")]}}


def store(orders, products):
    lp = compute_live_profit_and_cohorts(
        DataTransformer.orders_to_dataframe([ShopifyClient._map_order(o) for o in orders]),
        DataTransformer.products_to_dataframe([ShopifyClient._map_product(p) for p in products]), CFG, [], shop_domain="s", currency="USD")
    return {**lp, "connected": True, "data_source": "live_sync"}


def sku(lp, key):
    return next(s for s in lp["skus"] if s["sku_key"] == key)


def brief(lp, lang="en"):
    return next((i for i in ops_hq_v2.build_daily_brief("o@example.test", live_profit=lp, lang=lang)["items"] if i["id"] == "brief-stock"), None)


@pytest.mark.parametrize("days", [[], [20], [20, 1], [0.05, 0.01], [3, 2, 1]])
def test_too_little_history_gives_no_order_quantity_and_no_forecast(days):
    lp = store([order(i, d) for i, d in enumerate(days)], [product("A", 0), product("B", 0)])
    a = sku(lp, "A")
    assert a["suggested_reorder_qty"] == 0 and sku(lp, "B")["suggested_reorder_qty"] == 0  # it said 15 for a product nobody bought
    assert a["pace_basis"] == ("insufficient_history" if days else "no_sales")
    assert lp["demand_forecast"]["horizons"] == [] and lp["demand_forecast"]["status"] == "insufficient_history"
    item = brief(lp)
    assert "14 days" not in item["title"]
    assert item["confidence"] == ("Low" if days else "High")
    assert ("not enough history" in item["what_happened"]) == bool(days)
    assert all(x["buy"] == 0 for x in workspace_rules.store_figures(lp)["low_stock"])


@pytest.mark.parametrize("stock,status", [(13, "critical"), (15, "warning"), (29, "warning"), (31, "healthy"), (0, "out_of_stock"), (-2, "out_of_stock")])
def test_stock_limits_and_quantity_use_the_unrounded_pace(stock, status):
    a = sku(store([order(i, d) for i, d in enumerate(range(0, 40))] + [order(99, 39.99)], [product("A", stock)]), "A")  # 41 sold in 40 days
    assert a["reorder_status"] == status and a["pace_basis"] == "ok"
    assert a["suggested_reorder_qty"] == pytest.approx(max(0, 41 / 40 * 30 - stock), abs=1)


def test_a_slow_product_still_has_a_pace():
    lp = store([order(i, d, "A") for i, d in enumerate((400, 200, 1))] + [order(9, 2, "B")], [product("A", 3), product("B", 9)])
    assert sku(lp, "A")["daily_velocity"] > 0 and sku(lp, "A")["days_of_stock_left"] == pytest.approx(400, rel=0.02)


def test_quiet_days_since_the_last_order_slow_the_pace_down():
    lp = store([order(i, 60 + i) for i in range(4)], [product("A", 5)])
    assert lp["sales_window_days"] == pytest.approx(63, abs=0.2)


def test_untracked_stock_is_unknown_and_not_sold_out():
    lp = store([order(i, i * 5) for i in range(5)], [product("A", 0, tracked=False), product("B", 50)])
    a = sku(lp, "A")
    assert a["inventory"] is None and a["reorder_status"] == "unknown" and a["days_of_stock_left"] is None and a["suggested_reorder_qty"] == 0
    assert lp["critical_stock_skus"] == 0 and brief(lp) is None
    text = ie.build_domain_insight_interpretation("inventory", live_profit=lp, lang="en")
    assert "not tracked" in text["what_happened"] and text["metrics"]["unknown_stock_skus"] == 1


def test_the_share_covers_the_whole_catalogue_not_the_first_hundred_rows():
    many = [f"S{i:03d}" for i in range(150)]
    orders = [order(f"{s}-{d}", d * 5, s, price=20.0 if i == 0 else 10.0) for i, s in enumerate(many) for d in range(4)]
    lp = store(orders, [product(s, 0 if i in (0, 149) else 900) for i, s in enumerate(many)])
    assert len(lp["skus"]) == 100 and lp["sku_count"] == 150
    want = round((80 + 40) / (80 + 149 * 40) * 100, 1)
    assert lp["stock_watch"]["revenue_share_pct"] == want and lp["stock_watch"]["out_selling"] == 2
    assert ie.low_stock_share(lp, []) == want
    item = brief(lp)
    assert "of product sales in the last" in item["impact_text"] and "2 products" in item["title"]


def test_the_two_shares_the_owner_checked():
    lp = store([order(i, d, "A", price=119.92 / 3) for i, d in enumerate((1, 10, 20))] + [order(10 + i, d, "B", price=(224.83 - 119.92) / 3) for i, d in enumerate((1, 10, 20))], [product("A", 1), product("B", 900)])
    assert lp["stock_watch"]["revenue_share_pct"] == pytest.approx(53.3, abs=0.05)
    assert ie.revenue_share_pct([{"gross_revenue": 1858}], [{"gross_revenue": 1858}, {"gross_revenue": 1167}]) == 61.4
    assert store([], [product("A", 1)])["stock_watch"]["revenue_share_pct"] is None


def test_variants_are_named_and_counted_apart_from_products():
    shirt = product("T", 0, pid="p1", variants=[("T-S", 0, "1"), ("T-M", 0, "2"), ("T-L", 500, "3")])
    lp = store([order(i, d, s, variant=v) for i, (d, s, v) in enumerate([(d, s, v) for d in (1, 9, 18) for s, v in (("T-S", "1"), ("T-M", "2"))])], [shirt])
    assert (lp["sku_count"], lp["product_count"]) == (3, 1)
    assert "2 variants" in brief(lp)["title"] and "2 varyant" in brief(lp, "tr")["title"] and "2 Varianten" in brief(lp, "de")["title"]


def test_one_sku_code_on_two_variants_does_not_mix_their_stock_and_sales():
    shirt = product("T", 0, pid="p1", variants=[("SAME", 0, "1"), ("SAME", 40, "2")])
    lp = store([order(i, d, "SAME", variant="2") for i, d in enumerate((1, 9, 18))], [shirt])
    assert sku(lp, "SAME#1")["units_sold"] == 0 and sku(lp, "SAME#1")["inventory"] == 0
    assert sku(lp, "SAME#2")["units_sold"] == 3 and sku(lp, "SAME#2")["inventory"] == 40


def test_cancelled_and_refunded_orders_make_no_demand():
    lp = store([order(1, 20), order(2, 10, cancelled=True), order(3, 5, status="REFUNDED", refunded=10.0), order(4, 1, status="VOIDED")], [product("A", 2)])
    assert sku(lp, "A")["units_sold"] == 1 and sku(lp, "A")["orders_with_product"] == 1 and lp["pnl"]["orders"] == 1


def test_sold_out_and_never_sold_are_told_apart_and_costs_promise_no_certainty():
    lp = store([order(i, d) for i, d in enumerate((1, 9, 18))], [product("A", 0, cost=None), product("B", 0), product("C", 0)])
    w = lp["stock_watch"]
    assert (w["low"], w["out_selling"], w["out_idle"]) == (0, 1, 2) and [r["sku_key"] for r in w["rows"]] == ["A"]
    text = brief(lp)
    assert "1 product with sales has no stock left" in text["what_happened"] and "2 products without any sale" in text["what_happened"]
    for lang in ("tr", "en", "de"):
        said = str(ops_hq_v2.build_daily_brief("o@example.test", live_profit=lp, lang=lang))
        assert not any(w in said for w in ("tahminden gerçeğe", "real figure", "echten Wert"))
