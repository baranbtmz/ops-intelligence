"""Experience 2.4 (#14) — the analytics layer must read what the profit engine really emits.

Earlier fixtures used invented field names, so these screens passed their tests and showed blanks or zeros live."""
from datetime import datetime, timedelta, timezone

import pytest

import analytics_ie_engine as ie
import main
import ops_hq_v2
from data_layer import DataTransformer, ShopifyClient
from profit_digest import compute_live_profit_and_cohorts

TODAY = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)


def _node(i, days_ago, total=100.0, sku="A-1", qty=1, status="PAID", refunded=0, email="c@example.test"):
    return {
        "legacyResourceId": str(i), "name": f"#{i}", "createdAt": (TODAY - timedelta(days=days_ago) + timedelta(hours=0)).isoformat(),
        "displayFinancialStatus": status, "displayFulfillmentStatus": "FULFILLED", "email": email,
        "totalPriceSet": {"shopMoney": {"amount": str(total)}}, "subtotalPriceSet": {"shopMoney": {"amount": str(total)}},
        "totalTaxSet": {"shopMoney": {"amount": "0"}}, "currentTotalTaxSet": {"shopMoney": {"amount": "0"}}, "taxesIncluded": False,
        "totalRefundedSet": {"shopMoney": {"amount": str(refunded)}},
        "lineItems": {"nodes": [{"title": f"Product {sku}", "quantity": qty, "sku": sku, "originalUnitPriceSet": {"shopMoney": {"amount": str(total / qty)}}}]},
    }


PRODUCTS = [{"id": i, "title": f"Product {sku}", "product_type": "x", "variants": [{"id": i, "sku": sku, "price": 100, "inventory_quantity": stock, "cost": 40}]}
            for i, (sku, stock) in enumerate([("A-1", 5), ("B-2", 5000)], 1)]
CFG = [{"sku_key": "__STORE_DEFAULTS__", "shipping_per_order": 0, "gateway_fee_pct": 0, "gateway_fee_fixed": 0, "default_cogs_pct": 40, "currency": "TRY"}]


def _engine(nodes, ads=(), cfg=CFG):
    orders = DataTransformer.orders_to_dataframe([ShopifyClient._map_order(n) for n in nodes])
    lp = compute_live_profit_and_cohorts(orders, DataTransformer.products_to_dataframe(PRODUCTS), cfg, list(ads), shop_domain="s")
    return {**lp, "connected": True, "data_source": "live_sync"}


def _day(n):
    return (TODAY - timedelta(days=n)).strftime("%Y-%m-%d")


def _ask(q, lp, ads=None, tax=None, lang="en"):
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    return ops_hq_v2.run_ask_ops_turn(None, email="engine@ops.test", question=q, live_profit=lp, ads_summary=ads, tax_summary=tax, lang=lang)


def test_daily_series_keeps_zero_days_and_feeds_the_forecast():
    lp = _engine([_node(1, 20), _node(2, 20), _node(3, 10), _node(4, 0)])
    daily = lp["demand_forecast"]["daily_actuals"]
    assert len(daily) == 20 and daily[0] == {"date": _day(20), "revenue": 200.0, "orders": 2, "kept": 120.0}
    assert sum(1 for d in daily if d["revenue"] == 0) == 18
    assert daily[-1]["date"] == _day(1)  # today is still running
    assert ie.build_domain_insight_interpretation("forecasting", live_profit=lp)["metrics"]["days_available"] == 20


def test_a_store_without_sales_gets_no_validated_forecast():
    f = ie.forecast_sales_outlook([0.0] * 40)
    assert f["status"] == "insufficient_history" and f["projected_daily_avg"] is None


def test_daily_rates_use_the_real_span_of_a_long_history():
    lp = _engine([_node(i, i) for i in range(0, 361)])
    assert 360.0 <= lp["sales_window_days"] <= 361.0  # first order until now
    assert lp["demand_forecast"]["daily_avg_revenue"] == pytest.approx(100, rel=0.01)  # was 401 with the 90-day cap
    months = lp["demand_forecast"]["monthly_series"]
    assert len(months) == 12 and months[-1]["month"] == TODAY.strftime("%Y-%m")


def test_period_comparison_uses_equal_periods_and_only_when_both_exist():
    recent = [_node(i, d) for i, d in enumerate(range(1, 29), 1)]
    older = [_node(100 + i, d) for i, d in enumerate(range(29, 57, 2), 1)] + [_node(900, 56)]
    lp = _engine(recent + older, ads=[{"spend": 280, "revenue": 0, "period_date": _day(5)}])
    cur, prev = lp["current_period_pnl"], lp["previous_pnl"]
    assert (cur["orders"], prev["orders"]) == (28, 15)
    assert cur["net_profit"] == 28 * 60 - 280 and prev["net_profit"] == 15 * 60
    assert _engine(recent)["previous_pnl"] is None
    b = ops_hq_v2.build_experience_2_bundle(None, email="engine@ops.test", live_profit=lp)
    assert b["kpis"]["revenue_delta_pct"] == pytest.approx((2800 / 1500 - 1) * 100, abs=0.1)
    assert b["kpis"]["revenue"] == 4300 and b["monthly_series"]


def test_ad_spend_before_the_first_synced_order_is_not_charged_to_this_period():
    lp = _engine([_node(1, 10), _node(2, 1)], ads=[{"spend": 500, "revenue": 0, "period_date": _day(200)}, {"spend": 30, "revenue": 90, "period_date": _day(3)}])
    assert lp["pnl"]["ad_spend"] == 30 and lp["pnl"]["net_profit"] == 200 - 80 - 30


def test_partial_refund_leaves_revenue_but_keeps_the_cost():
    lp = _engine([_node(1, 3, total=100, status="PARTIALLY_REFUNDED", refunded=25), _node(2, 2)])
    p = lp["pnl"]
    assert (p["net_sales"], p["refunded_amount"], p["gross_revenue"], p["total_cogs"]) == (175.0, 25.0, 200.0, 80.0)


def test_insights_read_the_real_field_names():
    lp = _engine([_node(i, i % 9 + 1, sku="A-1" if i % 3 else "B-2") for i in range(1, 40)])
    abc = ie.build_domain_insight_interpretation("product", live_profit=lp)["how_calculated"]["abc_pareto"]
    assert abc["status"] == "computed" and abc["total_revenue"] == 3900
    ads = main._build_ads_overview([{"channel": "meta", "spend": 100, "revenue": 340}])
    m = ie.build_domain_insight_interpretation("marketing", live_profit=lp, ads_summary=ads)
    assert m["metrics"]["ad_spend"] == 100 and m["metrics"]["roas"] == 3.4
    tax = main._compute_tax_summary({"country": "TR", "business_type": "ltd", "revenue_ytd": 100000, "expenses_ytd": 20000, "reserve_saved": 5000})
    ops = next(n for n in ie.compute_business_mind_nodes(live_profit={"connected": True}, tax_summary=tax)["nodes"] if n["id"] == "operations")
    assert ops["metric"] == "%25" and ops["status"] == "warning"


def test_ask_ops_treats_the_engines_source_as_live():
    r = _ask("How is my profit?", _engine([_node(1, 3), _node(2, 1)]))
    assert r["grounding"]["live_connected"] is True and r["grounding"]["data_mode"] == "live_grounded"


@pytest.mark.parametrize("lang,q,must", [
    ("en", "Can I run a 20% discount?", ["needs at least 50% more", "Product A-1"]),
    ("tr", "%60 indirim yapabilir miyim?", ["zararına"]),
    ("en", "What should I restock?", ["Reorder Product A-1 first"]),
    ("tr", "Reklamlarım kâr ettiriyor mu?", ["ROAS 1,00", "başabaş 1,67", "zarar ettiriyor"]),
    ("en", "Which product earns the most?", ["Product A-1"]),
    ("de", "Wie hoch ist mein Gewinn?", ["Deckungsbeitrag"]),
    ("en", "What is my forecast?", ["not enough sales history"]),
    ("tr", "Vergi kasam yeterli mi?", ["15.000 TRY eksik"]),
])
def test_ask_ops_answers_with_the_merchants_figures(lang, q, must):
    lp = _engine([_node(i, i % 9 + 1, sku="A-1" if i % 3 else "B-2") for i in range(1, 40)])
    ads = main._build_ads_overview([{"channel": "meta", "spend": 100, "revenue": 100}])
    tax = main._compute_tax_summary({"country": "TR", "business_type": "ltd", "revenue_ytd": 100000, "expenses_ytd": 20000, "reserve_saved": 5000, "currency": "TRY"})
    r = _ask(q, lp, ads, tax, lang)["reply"]
    text = f"{r['headline']} {r['summary']}"
    assert all(m in text for m in must), text


def test_ask_ops_does_not_answer_from_figures_it_does_not_have():
    r = _ask("What is my net profit?", {"connected": False, "data_source": "unavailable", "pnl": {"net_sales": 0, "net_profit": 0}})
    assert "No live store" in r["reply"]["headline"]
