"""Plan 05C2: customer figures are observed over days that have passed, estimates are named, and unknown is never zero."""
from datetime import date, datetime, timedelta, timezone
import json

import customer_insights as ci
import main
from data_layer import DataTransformer, ShopifyClient
from profit_digest import compute_live_profit_and_cohorts
from test_shopify_reconciliation import money

TODAY = date(2026, 12, 31)
LAST = TODAY - timedelta(days=1)


def buy(key, ago, sales=100.0, kept=40.0, sold=True):
    return {"key": key, "day": LAST - timedelta(days=ago), "sales": sales, "kept": kept, "sold": sold}


def build(orders, spend=None, start=LAST - timedelta(days=400), **kw):
    ads = {} if spend is None else {"ads_known": lambda a, b: True, "ads_between": lambda a, b: spend}
    return ci.build(orders, today=TODAY, history_start=start, **ads, **kw)


def at(rows, days):
    return next(r for r in rows if r["days"] == days)


def test_a_customer_counts_for_a_window_only_after_it_has_passed():
    old = [buy(f"a{i}", 200) for i in range(20)] + [buy(f"a{i}", 150, 50, 20) for i in range(5)]
    r = build(old + [buy(f"new{i}", 3) for i in range(80)])
    assert at(r["repeat"], 90) == {"days": 90, "customers": 20, "again": 5, "pct": 25.0}  # not 5 of 100
    assert at(r["repeat"], 30)["pct"] == 0.0  # the second order came after 50 days
    assert at(r["value"], 90) == {"days": 90, "customers": 20, "sales": 112.5, "kept": 45.0}
    assert at(r["value"], 365)["sales"] is None and at(r["repeat"], 365)["pct"] is None


def test_the_window_includes_its_last_day_and_not_the_next():
    base = [buy(f"a{i}", 90) for i in range(20)]
    assert at(build(base + [buy("a0", 0)])["repeat"], 90)["again"] == 1
    base = [buy(f"a{i}", 91) for i in range(20)]
    assert at(build(base + [buy("a0", 0)])["repeat"], 90)["again"] == 0


def test_a_small_group_gives_no_figure():
    r = build([buy(f"a{i}", 200) for i in range(19)], spend=100)
    assert all(x["pct"] is None for x in r["repeat"]) and all(x["sales"] is None for x in r["value"]) and r["estimate"] is None
    assert all(v is None for v in r["cohorts"][0]["again_pct"]) and r["cohorts"][0]["again_pct"]


def test_customers_from_before_the_history_are_left_out():
    orders = [buy(f"a{i}", 30) for i in range(25)] + [buy("a1", 20, sold=False)]
    life = {f"a{i}": 1 for i in range(25)} | {"a0": 7, "a1": 2}  # a1's second order was refunded: seen, so not older
    r = build(orders, lifetime=life)
    assert r["older_customers"] == 1 and r["customers"] == 24 and r["first_order_certain"]
    assert not build(orders)["first_order_certain"]


def test_what_a_new_customer_costs():
    new = [buy(f"n{i}", 10) for i in range(20)]
    c = build(new + [buy(None, 5)] * 5 + [buy(f"o{i}", 200) for i in range(30)], spend=1000)["cac"]
    assert (c["value"], c["low"], c["new_customers"], c["orders_without_customer"]) == (50.0, 40.0, 20, 5)
    assert (date.fromisoformat(c["end"]) - date.fromisoformat(c["start"])).days == 89 and not c["may_include_old"]
    assert build(new, spend=1000, start=LAST - timedelta(days=40))["cac"]["may_include_old"]
    for r, why in ((build(new), "spend_unknown"), (build(new, spend=0), "no_spend"), (build(new[:19], spend=9), "few_customers")):
        assert r["cac"]["value"] is None and r["cac"]["reason"] == why and r["payback"] is None


def test_when_the_cost_is_earned_back():
    first = [buy(f"a{i}", 80, kept=30) for i in range(20)]
    later = [buy(f"a{i}", 40, kept=30) for i in range(20)]
    assert build(first, spend=600)["payback"]["days"] == 0
    assert build(first + later, spend=1000)["payback"]["days"] == 60  # 30 kept, 60 after the second order; cost 50
    assert build(first + later, spend=5000)["payback"] == {"days": None, "watched_days": 60}


def test_the_estimate_is_the_newest_first_orders_grown_like_earlier_ones():
    old = [buy(f"a{i}", 200, 100) for i in range(20)] + [buy(f"a{i}", 100, 50) for i in range(20)]
    e = build(old + [buy(f"n{i}", 5, 200) for i in range(20)])["estimate"]
    assert (e["days"], e["first_order"], e["growth"], e["sales"], e["based_on"], e["for_customers"]) == (180, 200, 1.5, 300, 20, 20)


def test_a_month_that_is_not_over_has_no_rate():
    r = build([buy(f"a{i}", 45) for i in range(20)] + [buy(f"a{i}", 20) for i in range(4)] + [buy(f"b{i}", 1) for i in range(20)])
    dec, nov = r["cohorts"]
    assert dec["month"] == "2026-12" and dec["again_pct"] == [] and dec["partial"]
    assert nov["month"] == "2026-11" and nov["again_pct"] == []
    later = ci.build([buy(f"a{i}", 45) for i in range(20)] + [buy(f"a{i}", 20) for i in range(4)], today=date(2027, 1, 1), history_start=date(2026, 1, 1))
    assert later["cohorts"][0]["again_pct"] == [20.0]


def test_no_orders_or_no_customers_is_said_and_not_shown_as_zero():
    assert build([]) == {"available": False, "reason": "no_orders", "orders": 0, "orders_without_customer": 0}
    assert build([buy(None, 3)])["reason"] == "no_customers"


def _shopify(n, ago, cid, email):
    day = (datetime.now(timezone.utc) - timedelta(days=ago)).strftime("%Y-%m-%dT10:00:00Z")
    return ShopifyClient._map_order({
        "legacyResourceId": str(n), "name": f"#{n}", "createdAt": day, "displayFinancialStatus": "PAID", "displayFulfillmentStatus": "FULFILLED", "email": email,
        "customer": {"legacyResourceId": cid, "email": email} if cid else None, "totalPriceSet": money(100), "subtotalPriceSet": money(100), "totalTaxSet": money(0),
        "currentTotalTaxSet": money(0), "taxesIncluded": False, "totalRefundedSet": money(0),
        "lineItems": {"nodes": [{"title": "K", "quantity": 1, "currentQuantity": 1, "sku": "K1", "requiresShipping": True, "originalUnitPriceSet": money(100)}]}})


def _overview(orders, customers=None, **kw):
    frame = DataTransformer.orders_to_dataframe(orders)
    frame["channel"] = "shopify"
    return compute_live_profit_and_cohorts(frame, None, [], [], currency="USD", raw_customers=customers, **kw)


def test_the_same_customer_with_a_new_address_is_one_and_no_person_is_in_the_result():
    p = _overview([_shopify(1, 50, "77", "old@example.com"), _shopify(2, 10, "77", "new@example.com"), _shopify(3, 9, "78", "x@example.com")])
    i = p["customer_insights"]
    assert i["customers"] == 2 and p["ltv_summary"]["repeat_rate_pct"] == 50.0
    text = json.dumps(i)
    assert "@" not in text and '"77"' not in text and "id:" not in text


def test_registering_is_not_buying():
    listed = [{"id": 900 + n, "email": f"r{n}@example.com", "orders_count": 0, "total_spent": "0", "created_at": "2025-03-01T00:00:00Z"} for n in range(8)]
    listed.append({"id": 77, "email": "a@example.com", "orders_count": 5, "total_spent": "700", "created_at": "2024-01-01T00:00:00Z"})
    listed.append({"id": 950, "email": "gone@example.com", "orders_count": 3, "total_spent": "300", "created_at": "2025-02-01T00:00:00Z"})
    p = _overview([_shopify(1, 5, "77", "a@example.com"), _shopify(2, 4, "78", "b@example.com")], listed)
    assert {c["cohort_month"][:4] for c in p["cohorts"]}.isdisjoint({"2024", "2025"}), "a registration month is no purchase month"
    assert p["customer_insights"]["older_customers"] == 1
    assert p["ltv_summary"]["repeat_rate_pct"] == 66.7  # 2 of 3 buyers, not of 11 names
    assert all("_id" not in c for c in p.get("customers", []))


def test_without_the_permission_nothing_is_claimed():
    p = _overview([_shopify(1, 5, "77", "a@example.com")], customers_auth_ok=False)
    assert p["customer_insights"] == {"available": False, "reason": "no_permission"} and p["ltv_summary"]["repeat_rate_pct"] is None


def test_no_ad_spend_is_no_return_and_not_a_return_of_zero():
    s = main._build_ads_overview([])["summary"]
    assert s["roas"] is None
    p = _overview([_shopify(1, 5, "77", "a@example.com")])["pnl"]
    assert p["mer"] is None and p["channel_roas"] is None
