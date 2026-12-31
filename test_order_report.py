"""Plan 05C1: every figure of the profit statement can be followed to its orders, with the rate and the estimates named."""
from datetime import date

import pandas as pd
import pytest

import fx_rates
import order_report
import tax_model
from data_layer import DataTransformer, ShopifyClient
from profit_digest import compute_live_profit_and_cohorts
from test_exp24_persistence import A, _hdr, env  # noqa: F401
from test_shopify_reconciliation import money


def order(name, total, **more):
    node = {"legacyResourceId": name.strip("#"), "name": name, "createdAt": "2026-12-20T10:00:00Z", "displayFinancialStatus": "PAID", "displayFulfillmentStatus": "FULFILLED",
            "totalPriceSet": money(total), "subtotalPriceSet": money(total), "totalTaxSet": money(0), "currentTotalTaxSet": money(0), "taxesIncluded": False, "totalRefundedSet": money(0),
            "lineItems": {"nodes": [{"title": "Kremi", "quantity": 1, "currentQuantity": 1, "sku": "K1", "requiresShipping": True, "originalUnitPriceSet": money(total)}]}}
    node.update(more)
    return ShopifyClient._map_order(node)


def report(orders, products=None, currency="USD", **kw):
    rows = []
    frame = orders if isinstance(orders, pd.DataFrame) else DataTransformer.orders_to_dataframe(orders)
    if "channel" not in frame:
        frame["channel"] = "shopify"
    lp = compute_live_profit_and_cohorts(frame, products, [], [], currency=currency, order_rows=rows)
    lp["connected"] = True
    return order_report.build(rows, lp, **kw), lp


def test_the_orders_add_up_to_the_statement_and_the_statement_does_not_change():
    orders = [order("#1", 100), order("#2", 60.33, totalTaxSet=money(10.05), currentTotalTaxSet=money(10.05)), order("#3", 80, totalRefundedSet=money(20), displayFinancialStatus="PARTIALLY_REFUNDED"),
              order("#4", 45, totalRefundedSet=money(45), displayFinancialStatus="REFUNDED")]
    r, lp = report(orders)
    p = lp["pnl"]
    assert r["matches_statement"] and r["gaps"] == {} and r["orders"] == 4
    assert r["totals"]["gross"] == p["gross_revenue"] and r["totals"]["refund"] == p["refunded_amount"] == 65 and r["totals"]["net"] == p["net_sales"]
    assert r["totals"]["kept"] == p["profit_before_ads"]
    by = {x["ref"]: x for x in r["rows"]}
    assert by["#2"]["tax"] == 10.05 and by["#2"]["net"] == 50.28 and by["#3"]["state"] == "partly_refunded" and by["#4"]["state"] == "refunded"
    plain = compute_live_profit_and_cohorts(DataTransformer.orders_to_dataframe(orders).assign(channel="shopify"), None, [], [], currency="USD")
    assert plain["pnl"] == p


def test_a_foreign_payment_keeps_what_was_paid_and_the_rate_that_was_used():
    # Figures of a real test order: 2370.40 CAD became 1644.85 USD at Shopify.
    paid = {**money(1644.85), "presentmentMoney": {"amount": "2370.4", "currencyCode": "CAD"}}
    r, _ = report([order("#1003", 1644.85, totalPriceSet=paid), order("#1002", 50, totalPriceSet={**money(50), "presentmentMoney": {"amount": "50.0", "currencyCode": "USD"}})], show="currency")
    assert r["count"] == 1 and r["counts"]["all"] == 2
    row = r["rows"][0]
    assert (row["paid_currency"], row["paid_amount"], row["rate"], row["rate_source"]) == ("CAD", 2370.4, 0.693912, "shopify")
    assert row["gross"] == 1644.85  # already in the shop's currency, never converted twice


def test_a_marketplace_order_names_the_reference_rate():
    frame = DataTransformer.orders_to_dataframe([order("#9", 1000)]).assign(channel="trendyol")
    out, left = fx_rates.convert_orders(frame, "TRY", "USD", lambda *a: 0.02)
    r, _ = report(out)
    assert left == 0 and r["matches_statement"]
    assert {k: r["rows"][0][k] for k in ("paid_currency", "paid_amount", "rate", "rate_source", "gross")} == {"paid_currency": "TRY", "paid_amount": 1000.0, "rate": 0.02, "rate_source": "ecb", "gross": 20.0}


def test_estimates_and_unknowns_are_marked_per_order():
    products = pd.DataFrame([{"product_id": "1", "variant_id": "1", "sku": "K1", "title": "Kremi", "price": 100, "cost": 30, "inventory": 5}])
    known, _ = report([order("#1", 100)], products)
    assert known["rows"][0]["cost_guessed"] is False and known["rows"][0]["cogs"] == 30 and known["shipping_unknown"] == 1
    guessed, _ = report([order("#1", 100, totalTaxSet=None, currentTotalTaxSet=None)], show="guessed")
    assert guessed["rows"][0]["cost_guessed"] is True and guessed["rows"][0]["tax"] is None and guessed["tax_unknown"] == 1


def test_pages_filters_and_an_empty_shop():
    r, _ = report([order(f"#{i}", 10 + i) for i in range(1, 8)], size=3, page=99)
    assert (r["pages"], r["page"], len(r["rows"]), r["count"]) == (3, 3, 1, 7)
    assert report([order("#1", 10)], show="nonsense")[0]["show"] == "all"
    assert order_report.build([], {"connected": False})["available"] is False


def test_the_route_needs_an_account_and_names_no_buyer(env):  # noqa: F811
    client = env if hasattr(env, "get") else env[0]
    assert client.get("/exp2/order-report").status_code in (401, 403)
    r = client.get("/exp2/order-report", headers=_hdr(A))
    assert r.status_code == 200 and r.json()["report"]["available"] is False


# Tax reserve under the reader's own assumptions
TR = {"country": "TR", "business_type": "ltd", "revenue_ytd": 1_000_000, "expenses_ytd": 600_000, "tax_year": 2026}
CASE = lambda out, key: next(c for c in out["cases"] if c["key"] == key)  # noqa: E731


def test_the_rest_of_the_year_runs_at_the_pace_so_far():
    out = tax_model.compute_tax_scenarios(TR, {}, today=date(2026, 7, 2))  # day 183 of 365
    assert out["mode"] == "year_end" and (out["days_elapsed"], out["days_left"]) == (183, 182)
    assert CASE(out, "entered")["tax"] == 100_000
    assert CASE(out, "same_pace")["tax"] == pytest.approx(400_000 * 365 / 183 * .25, abs=.01)
    assert CASE(out, "changed") == {**CASE(out, "same_pace"), "key": "changed"}


def test_changes_touch_only_the_days_to_come():
    out = tax_model.compute_tax_scenarios(TR, {"cost_change_pct": 10, "fx_change_pct": 20, "foreign_cost_share_pct": 50}, today=date(2026, 7, 2))
    assert CASE(out, "changed")["costs"] == pytest.approx(600_000 + 600_000 * 182 / 183 * 1.1 * 1.1, abs=.01)
    assert CASE(out, "changed")["sales"] == CASE(out, "same_pace")["sales"]
    fewer = tax_model.compute_tax_scenarios(TR, {"sales_change_pct": -50}, today=date(2026, 7, 2))
    assert CASE(fewer, "changed")["sales"] == pytest.approx(1_000_000 * (1 + 182 / 183 / 2), abs=.01)


def test_a_finished_year_is_the_pattern_for_the_next_and_the_missing_tariff_is_said():
    for today in (date(2026, 12, 31), date(2027, 1, 5)):
        out = tax_model.compute_tax_scenarios(TR, {"cost_change_pct": 50}, today=today)
        assert out["mode"] == "next_year" and out["target_year"] == 2027
        assert CASE(out, "same_pace")["sales"] == 1_000_000 and CASE(out, "same_pace")["tariff_status"] == "carried_over"
        assert CASE(out, "changed")["profit"] == 100_000 and CASE(out, "changed")["tax"] == 25_000
    assert CASE(tax_model.compute_tax_scenarios(TR, {"cost_change_pct": 300}, today=date(2027, 1, 5)), "changed")["tax"] == 0  # a loss


def test_a_reserve_is_never_used_for_two_years():
    saved = {**TR, "reserve_saved": 30_000}
    out = tax_model.compute_tax_scenarios(saved, {}, today=date(2027, 1, 5))
    assert CASE(out, "entered")["reserve_gap"] == 70_000 and CASE(out, "same_pace")["reserve_gap"] == 100_000
    out = tax_model.compute_tax_scenarios(saved, {}, today=date(2026, 7, 2))
    assert CASE(out, "same_pace")["reserve_gap"] == pytest.approx(CASE(out, "same_pace")["tax"] - 30_000, abs=.01)


def test_no_basis_no_scenario():
    assert tax_model.compute_tax_scenarios({**TR, "tax_year": None}, {}, today=date(2027, 1, 5))["reason"] == "too_early"
    assert tax_model.compute_tax_scenarios({"country": "US"}, {}, today=date(2026, 7, 2))["reason"] == "no_figures"
    uk = tax_model.compute_tax_scenarios({**TR, "country": "UK", "tax_year": None}, {}, today=date(2026, 4, 20))
    assert uk["reason"] == "too_early" and uk["from"] == "2026-05-05"


def test_the_past_rate_change_is_a_reference_and_never_applied_by_itself():
    rate = lambda a, b, d: 40.0 if d.year == 2026 else 32.0  # noqa: E731
    out = tax_model.compute_tax_scenarios(TR, {}, today=date(2026, 7, 2), rate=rate)
    assert out["fx"] == {"pair": "USD/TRY", "rate": 40.0, "change_12m_pct": 25.0, "source": "ECB"}
    assert CASE(out, "changed")["tax"] == CASE(out, "same_pace")["tax"]
    assert tax_model.compute_tax_scenarios(TR, {}, today=date(2026, 7, 2), rate=lambda *a: None)["fx"] is None
