"""2.4.2 package 05B1: demand forecast, tried on past weeks against "same as last week", with a range."""
import random
from datetime import timedelta

import pytest

import analytics_ie_engine as ie
from test_stock_and_shares import order, product, sku, store


def test_worked_by_hand():
    f = ie.forecast_demand([2.0] * 28, 30)  # steady, too short to be tested
    assert (f["status"], f["method"], f["expected"], f["low"], f["high"], f["confidence"]) == ("untested", "all_days", 60.0, 60.0, 60.0, "low")
    week = [0, 0, 1, 1, 1, 2, 2]  # 7 a week, always the same week
    f = ie.forecast_demand(week * 10, 30)
    assert f["expected"] == pytest.approx(30) and f["error_pct"] == f["baseline_error_pct"] == 0 and f["tested_weeks"] == 6
    grow = ie.forecast_demand([float(d) for d in range(70)], 28)  # one more each day: the next 28 days bring 28 * 83.5 = 2338
    assert grow["method"] == "trend" and grow["error_pct"] < grow["baseline_error_pct"]
    assert grow["expected"] == pytest.approx(28 * (69 + 14)) and grow["low"] <= 2338 <= grow["high"]


def test_no_sales_or_a_short_history_give_no_figure():
    for series in ([], [3.0] * 13, [0.0] * 60, None):
        f = ie.forecast_demand(series)
        assert f["status"] == "insufficient_history" and f["expected"] is None and f["low"] is None


def test_a_way_is_never_worse_on_the_test_weeks_than_last_week_repeated():
    rnd = random.Random(4)
    for _ in range(200):
        f = ie.forecast_demand([rnd.choice([0, 0, 1, 2, 5]) * rnd.random() for _ in range(rnd.randint(56, 91))])
        if f["tested_weeks"]:
            assert f["method"] and f["error_pct"] <= f["baseline_error_pct"] and f["low"] <= f["expected"] <= f["high"]


def test_the_test_never_sees_the_future():
    past = [float(x % 4) for x in range(60)]
    ways, longer = ie._paces(past), ie._paces(past + [500.0] * 20)
    for name in ways:
        for t in range(1, 61):
            assert ways[name](t) == pytest.approx(longer[name](t)), name


def test_the_range_holds_about_eight_times_in_ten_while_demand_is_steady():
    rnd, hit, runs = random.Random(7), 0, 600
    for _ in range(runs):
        chance = rnd.uniform(.05, .6)
        days = [float(sum(rnd.random() < chance for _ in range(6))) for _ in range(120)]
        f = ie.forecast_demand(days[:90], 30)
        hit += f["low"] <= sum(days[90:]) <= f["high"]
    assert .76 <= hit / runs <= .93


def test_a_product_that_stopped_selling_is_not_planned_on_its_old_average():
    lp = store([order(i, 90 - i) for i in range(45)] + [order(900 + i, 45 - i * 9, qty=1) for i in range(5)], [product("A", 2)])
    a = sku(lp, "A")
    assert a["demand"]["tested_weeks"] >= 4 and a["daily_velocity"] < 50 / 90 and a["suggested_reorder_qty"] < 50 / 90 * 30 - 2


def test_one_quiet_week_does_not_mean_that_nothing_sells_any_more():
    f = ie.forecast_demand([1.0] * 60 + [0.0] * 7)
    assert f["method"] != "last_week" and f["expected"] > 0
    gone = ie.forecast_demand([1.0] * 50 + [0.0] * 30)
    assert gone["expected"] < 12 and gone["confidence"] == "low"


def test_days_without_stock_do_not_count_as_days_without_demand():
    orders = [order(i, 40 - i) for i in range(30)]  # one a day, then nothing for ten days
    empty, full = sku(store(orders, [product("A", 0)]), "A"), sku(store(orders, [product("A", 9)]), "A")
    assert empty["demand"]["sold_out_days_left_out"] >= 9 and empty["daily_velocity"] == pytest.approx(1, abs=.04)
    assert full["demand"]["sold_out_days_left_out"] == 0 and full["daily_velocity"] < .8


def test_a_new_product_waits_two_weeks_and_an_old_shop_does_not_thin_it_out():
    old = [order(i, 80 - i, "B") for i in range(75)]
    young = sku(store(old + [order(200 + i, 9 - i) for i in range(6)], [product("A", 5), product("B", 5)]), "A")
    assert young["pace_basis"] == "insufficient_history" and young["suggested_reorder_qty"] == 0 and young["demand"] is None
    ready = sku(store(old + [order(200 + i, 20 - i) for i in range(20)], [product("A", 5), product("B", 5)]), "A")
    assert ready["daily_velocity"] == pytest.approx(1, abs=.06)


def test_every_screen_gives_the_same_advice_and_the_same_outlook():
    lp = store([order(i, 85 - i, qty=1 + i % 3) for i in range(84)], [product("A", 4)])
    a, d = sku(lp, "A"), lp["demand_forecast"]
    row = d["sku_demand"][0]
    assert row["recommended_buy_qty"] == a["suggested_reorder_qty"] and row["stock_coverage_days"] == a["days_of_stock_left"]
    assert row["forecast_30d_low"] <= row["forecast_30d_units"] <= row["forecast_30d_high"]
    seen = ie.forecast_sales_outlook([x["revenue"] for x in d["daily_actuals"]], 30)
    assert d["horizons"][0]["projected_revenue"] == pytest.approx(seen["projected_horizon_total"], abs=.05)
    assert d["horizons"][0]["revenue_low"] == pytest.approx(seen["projected_low"], abs=.05)


def test_the_report_uses_the_same_forecast_and_invents_nothing():
    import ai_engine
    from data_layer import DataTransformer, ShopifyClient
    frame = lambda orders: DataTransformer.orders_to_dataframe([ShopifyClient._map_order(o) for o in orders])
    few = ai_engine.run_seasonal_forecast(frame([order(i, i + 1) for i in range(3)]))  # it said 500 a day or a thirtieth of the sales
    assert few["status"] == "insufficient_history" and few["total_predicted_revenue"] is None and few["forecast_30_days"] == []
    sparse = ai_engine.run_seasonal_forecast(frame([order(i, 80 - i * 4) for i in range(20)]))  # 10 every fourth day, not 10 a day
    assert sparse["total_predicted_revenue"] == pytest.approx(75, rel=.12)
    assert sum(d["predicted_revenue"] for d in sparse["forecast_30_days"]) == pytest.approx(sparse["total_predicted_revenue"], abs=.2)
