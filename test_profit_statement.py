"""2.4.2 package 05: regular fixed costs and the profit statement built on the store's own profit figures."""
import pytest

import analytics_ie_engine as ie
from test_exp24_persistence import A, B, _hdr, _restart, env  # noqa: F401  (same isolated database)

PNL = {"orders": 40, "gross_revenue": 10500.0, "refunded_amount": 500.0, "net_sales": 10000.0, "total_cogs": 4000.0, "total_shipping": 800.0,
       "total_gateway": 200.0, "ad_spend": 1000.0, "net_profit": 4000.0}
LP = {"connected": True, "currency": "TRY", "sales_window_days": 73, "pnl": PNL, "skus": [{"cost_source": "estimated", "units_sold": 3}, {"cost_source": "estimated", "units_sold": 0}]}
RENT = {"id": "1", "name": "Kira", "amount": 1000.0, "every": "month", "currency": "TRY"}


def lines(s):
    return {x["key"]: x["amount"] for x in s["lines"]}


def test_the_statement_adds_up_and_spreads_fixed_costs_over_the_same_days():
    s = ie.build_profit_statement(LP, [RENT, {**RENT, "amount": 12000.0, "every": "year"}, {**RENT, "amount": 1500.0, "every": "quarter"}])
    v = lines(s)
    assert v["gross_revenue"] + v["refunds"] == v["net_sales"] == 10000.0
    assert v["net_sales"] + v["product_costs"] + v["shipping"] + v["payment_fees"] + v["ads"] == v["contribution"] == PNL["net_profit"]
    assert s["fixed_monthly"] == 2500.0  # 1000 + 12000/12 + 1500/3
    assert v["fixed_costs"] == -6000.0  # 30000 a year for 73 of 365 days
    assert v["after_fixed"] == -2000.0
    assert s["sales_to_cover_fixed_month"] == 6250.0 and s["estimated_costs"] == 1


def test_missing_costs_stay_unknown():
    s = ie.build_profit_statement(LP, [])
    assert lines(s)["fixed_costs"] is None and lines(s)["after_fixed"] is None and lines(s)["contribution"] == 4000.0
    v = lines(ie.build_profit_statement({**LP, "pnl": {**PNL, "net_profit": None}}, [RENT]))
    assert v["ads"] is None and v["contribution"] is None and v["after_fixed"] is None and v["fixed_costs"] == -2400.0
    assert ie.build_profit_statement({"connected": False}, [RENT])["available"] is False


def test_another_currency_is_named_and_never_added():
    s = ie.build_profit_statement(LP, [RENT, {**RENT, "name": "Hosting", "currency": "USD"}])
    assert s["left_out"] == ["Hosting"] and s["fixed_monthly"] == 1000.0 and lines(s)["after_fixed"] is None and s["sales_to_cover_fixed_month"] is None


def test_no_number_of_sales_covers_fixed_costs_when_sales_lose_money():
    assert ie.build_profit_statement({**LP, "pnl": {**PNL, "net_profit": -100.0}}, [RENT])["sales_to_cover_fixed_month"] is None


def test_fixed_costs_survive_a_restart_and_belong_to_one_account(env):
    c, _, ctx = env
    ctx["live"] = LP
    kpis = c.get("/exp2/bundle", headers=_hdr(A)).json()["kpis"]
    made = c.post("/exp2/fixed-costs", headers=_hdr(A), json={"name": "Kira", "amount": 1000}).json()
    cid = made["fixed_costs"][0]["id"]
    _restart()
    got = c.get("/exp2/profit-statement", headers=_hdr(A)).json()
    assert got["fixed_costs"][0]["currency"] == "TRY" and lines(got["statement"])["after_fixed"] == 1600.0
    assert c.get("/exp2/profit-statement", headers=_hdr(B)).json()["fixed_costs"] == []
    assert c.delete("/exp2/fixed-costs/" + cid, headers=_hdr(B)).status_code == 404
    assert c.post("/exp2/fixed-costs", headers=_hdr(B), json={"id": cid, "name": "x", "amount": 1}).status_code == 404
    for bad in ({"name": "", "amount": 5}, {"name": "x", "amount": 0}, {"name": "x", "amount": -5}, {"name": "x", "amount": 5, "every": "day"}):
        assert c.post("/exp2/fixed-costs", headers=_hdr(A), json=bad).status_code == 400
    assert c.post("/exp2/fixed-costs", headers=_hdr(A), json={"id": cid, "name": "Kira", "amount": 2000}).json()["fixed_costs"][0]["amount"] == 2000.0
    assert c.get("/exp2/bundle", headers=_hdr(A)).json()["kpis"] == kpis
    assert c.delete("/exp2/fixed-costs/" + cid, headers=_hdr(A)).json()["fixed_costs"] == []
