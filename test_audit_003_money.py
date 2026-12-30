"""Audit 003, A003-03 and A003-04: one currency per total, the account's own days, honest names, customers are people."""
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

import ad_daily
import analytics_ie_engine as ie
import fx_rates
import main
import ops_hq_v2
import workspace_rules
from data_layer import DataTransformer, ShopifyClient
from profit_digest import build_daily_digest_html, build_daily_digest_text, compute_live_profit_and_cohorts
from test_exp24_ad_daily import TODAY, _Resp, _state
from test_exp24_ad_period import SALES
from test_exp24_engine_contract import CFG, PRODUCTS, _ask, _day, _engine, _node

FX = lambda a, b, day: 1.0 if a == b else {("USD", "TRY"): 50.0}.get((a, b))


def _lp(daily=None, ads=(), nodes=SALES, fx=FX, **kw):
    orders = DataTransformer.orders_to_dataframe([ShopifyClient._map_order(n) for n in nodes])
    return {**compute_live_profit_and_cohorts(orders, DataTransformer.products_to_dataframe(PRODUCTS), CFG, list(ads), shop_domain="s", ad_daily_state=daily, fx=fx, **kw), "connected": True, "data_source": "live_sync"}


def _codes(lp):
    return [n["code"] for n in lp["data_notes"]]


# Currency

def test_dollar_ads_are_converted_before_they_meet_lira_sales():
    lp = _lp({"meta": {**_state(spend=.2, revenue=.6), "currency": "USD"}})
    assert lp["pnl"]["ad_spend"] == 700 and lp["pnl"]["net_profit"] == 70 * 50 and lp["pnl"]["channel_roas"] == 3
    assert lp["yesterday_pnl"]["ad_spend"] == 10 and "ads_converted" in _codes(lp)


def test_ads_without_a_rate_make_profit_unknown_everywhere():
    lp = _lp({"meta": {**_state(), "currency": "JPY"}})
    p = lp["pnl"]
    assert p["net_profit"] is p["ad_spend"] is p["net_margin_pct"] is p["mer"] is p["channel_roas"] is None
    assert p["profit_before_ads"] == 70 * 60 and "ads_without_rate" in _codes(lp)
    assert lp["yesterday_pnl"]["net_profit"] is None and lp["current_period_pnl"]["net_profit"] is None
    assert lp["demand_forecast"]["horizons"][0]["projected_net_profit"] is None
    # No reader may crash on it or print a zero profit.
    for domain in ("financial", "product", "inventory", "customer", "marketing", "market", "forecasting", "simulator", "tax", "reports"):
        ie.build_domain_insight_interpretation(domain, live_profit=lp, lang="en")
    k = ops_hq_v2.build_experience_2_bundle(None, email="fx@ops.test", live_profit=lp)["kpis"]
    assert k["net_profit"] is None and k["profit_basis"] == "contribution"
    _ask("What is my profit?", lp)
    fig = workspace_rules.store_figures(lp)
    assert fig["net_profit"] == 70 * 60 and not fig["after_ads"]
    assert "(before ads)" in workspace_rules.answer("overview_brief", fig, {}, "en")["summary"]
    a = {"shop_domain": "s", "pnl": p, "yesterday_pnl": lp["yesterday_pnl"], "top_skus": lp["skus"], "currency": "TRY", "window_days": 70}
    for out in (build_daily_digest_html(user_name="A", **a), build_daily_digest_text(**a)):
        assert "4.200 TRY" in out and "None" not in out


def test_campaign_totals_in_two_currencies_are_not_added_raw(monkeypatch):
    monkeypatch.setattr(fx_rates, "rate", FX)
    rows = [{"channel": "meta", "spend": 10_000, "revenue": 30_000, "currency": "TRY"}, {"channel": "google", "spend": 100, "revenue": 400, "currency": "USD"}]
    s = main._build_ads_overview(rows)
    assert (s["summary"]["currency"], s["summary"]["total_spend"], s["summary"]["roas"]) == ("TRY", 15_000, round(50_000 / 15_000, 2))
    s = main._build_ads_overview([rows[0], {**rows[1], "currency": "JPY"}])["summary"]
    assert s["total_spend"] == 10_000 and s["currencies_without_rate"] == ["JPY"]


def test_orders_are_converted_at_the_rate_of_their_own_day():
    orders = DataTransformer.orders_to_dataframe([
        {"id": n, "created_at": f"2026-0{n}-10T09:00:00Z", "total_price": 10, "refunded_amount": 1, "financial_status": "paid", "line_items": [{"title": "x", "price": 10, "quantity": 1}]} for n in (1, 2, 3)])
    fx = lambda a, b, day: {1: 40.0, 2: 50.0}.get(day.month)
    out, left = fx_rates.convert_orders(orders, "USD", "TRY", fx)
    assert list(out["total_price"]) == [400, 500] and list(out["refunded_amount"]) == [40, 50] and left == 1
    assert out.iloc[1]["line_items"][0]["price"] == 500 and orders.iloc[0]["total_price"] == 10


def test_a_rate_is_the_last_published_one_and_never_invented(monkeypatch):
    calls = []

    def fetch(a, b, start):
        calls.append(start)
        return {"2026-12-24": 51.0, "2026-12-28": 52.0}

    monkeypatch.setattr(fx_rates, "_fetch", fetch)
    assert fx_rates.rate("USD", "TRY", date(2026, 12, 27)) == 51 and fx_rates.rate("usd", "TRY", date(2026, 12, 30)) == 52
    assert fx_rates.rate("USD", "TRY", date(2026, 12, 1)) is None and len(calls) == 1
    assert fx_rates.rate("USD", "", date(2026, 12, 1)) is None and fx_rates.rate("TRY", "TRY", date(1999, 1, 1)) == 1


def test_the_store_currency_wins_over_the_profit_setting():
    lp = _lp(currency="USD")
    assert lp["currency"] == lp["config"]["currency"] == "USD" and _codes(lp) == ["currency_setting"]
    note = lp["data_notes"][0]
    assert "TRY" in note["tr"] and "TRY" in note["en"] and "TRY" in note["de"]


def test_shopify_says_its_currency_and_time_zone(monkeypatch):
    c = ShopifyClient.__new__(ShopifyClient)
    monkeypatch.setattr(c, "_graphql", lambda q, v=None: {"shop": {"currencyCode": "EUR", "ianaTimezone": "Europe/Berlin"}}, raising=False)
    assert c.fetch_shop() == {"currency": "EUR", "time_zone": "Europe/Berlin"}


# Days

def test_a_day_is_the_stores_own_day():
    """An order at 23:30 UTC belongs to the next day in Istanbul."""
    late = {**_node(1, 0), "createdAt": f"{_day(3)}T23:30:00Z"}
    days = lambda **kw: {d["date"]: d["orders"] for d in _lp(nodes=[late, _node(2, 5)], **kw)["demand_forecast"]["daily_actuals"]}
    assert days()[_day(3)] == 1 and days(time_zone="Europe/Istanbul")[_day(2)] == 1


def test_different_closing_hours_are_said():
    lp = _lp({"meta": {**_state(), "time_zone": "America/Los_Angeles"}}, time_zone="Europe/Istanbul")
    assert "zones_differ" in _codes(lp) and "zones_differ" not in _codes(_lp({"meta": _state()}, time_zone="UTC"))


def test_an_account_closes_its_day_in_its_own_time_zone(monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime(2026, 12, 30, 5, 0, tzinfo=timezone.utc).astimezone(tz)

    monkeypatch.setattr(ad_daily, "datetime", Clock)
    ad_daily.sync(None, "zone@ops.test", "meta", "a", lambda a, b: {}, lambda: {"currency": "USD", "time_zone": "America/Los_Angeles"})
    s = ad_daily.load(None, "zone@ops.test")["meta"]
    assert (s["until"], s["currency"]) == ("2026-12-28", "USD")  # still the 29th there
    assert not ad_daily.covers(s, date(2026, 12, 1), date(2026, 12, 29), date(2026, 12, 29))


def test_an_account_without_currency_is_not_stored():
    assert not ad_daily.sync(None, "nocur@ops.test", "meta", "a", lambda a, b: {}, lambda: {"time_zone": "UTC"})
    assert ad_daily.load(None, "nocur@ops.test") == {}


# Answers that are not complete

@pytest.mark.parametrize("body", [{}, {"data": None}, {"error": {"message": "x"}}])
def test_meta_without_rows_is_a_failure(monkeypatch, body):
    monkeypatch.setattr(ad_daily.req_lib, "get", lambda *a, **k: _Resp(body))
    with pytest.raises(RuntimeError):
        ad_daily.fetch_meta("9", "t", TODAY, TODAY, lambda v: 0)


def test_google_error_in_the_stream_is_a_failure(monkeypatch):
    monkeypatch.setattr(ad_daily.req_lib, "post", lambda *a, **k: _Resp([{"results": []}, {"error": {"code": 13}}]))
    with pytest.raises(RuntimeError):
        ad_daily.fetch_google("9", "t", "d", TODAY, TODAY)


def test_tiktok_reads_every_page(monkeypatch):
    def get(url, headers=None, params=None, timeout=0):
        row = {"dimensions": {"stat_time_day": f"2026-12-0{params['page']}"}, "metrics": {"spend": "4"}}
        return _Resp({"code": 0, "data": {"list": [row], "page_info": {"total_page": 2}}})

    monkeypatch.setattr(ad_daily.req_lib, "get", get)
    assert set(ad_daily.fetch_tiktok("9", "t", date(2026, 12, 1), date(2026, 12, 5))) == {"2026-12-01", "2026-12-02"}


def test_accounts_say_currency_and_time_zone(monkeypatch):
    monkeypatch.setattr(ad_daily.req_lib, "get", lambda url, **k: _Resp(
        {"code": 0, "data": {"list": [{"currency": "EUR", "timezone": "Europe/Berlin"}]}} if "tiktok" in url else {"currency": "GBP", "timezone_name": "Europe/London"}))
    monkeypatch.setattr(ad_daily.req_lib, "post", lambda *a, **k: _Resp([{"results": [{"customer": {"currencyCode": "TRY", "timeZone": "Europe/Istanbul"}}]}]))
    assert ad_daily.account_meta("1", "t") == {"currency": "GBP", "time_zone": "Europe/London"}
    assert ad_daily.account_tiktok("1", "t") == {"currency": "EUR", "time_zone": "Europe/Berlin"}
    assert ad_daily.account_google("1", "t", "d") == {"currency": "TRY", "time_zone": "Europe/Istanbul"}


# Connecting an ad account

class _Db:
    def __init__(self):
        self.rows = []

    def table(self, name):
        self.name = name
        return self

    def __getattr__(self, name):
        def step(*a, **k):
            if name in ("insert", "update"):
                self.rows.append((self.name, a[0]))
            return self
        return step

    @property
    def data(self):
        return []


@pytest.mark.parametrize("channel", ["google", "tiktok"])
def test_the_oauth_callback_stores_the_accounts_own_currency(monkeypatch, channel):
    """Both callbacks failed on every call: they used a module that was never imported."""
    db = _Db()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "_ad_account_info", lambda *a, **k: {"currency": "EUR", "time_zone": "UTC"})
    monkeypatch.setattr(main.req_lib, "post", lambda *a, **k: _Resp({"access_token": "tok", "refresh_token": "r", "data": {"access_token": "tok", "advertiser_ids": ["77"]}}))
    monkeypatch.setattr(main.req_lib, "get", lambda *a, **k: _Resp({"resourceNames": ["customers/77"]}))
    row = {"campaign_name": "C", "spend": 5, "revenue": 10}
    monkeypatch.setattr(main, "fetch_google_ads_insights", lambda *a: [row])
    monkeypatch.setattr(main, "fetch_tiktok_ads_insights", lambda *a: [row])
    state = main.jwt.encode({"sub": "ads@ops.test", "purpose": f"{channel}_ads_oauth", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)}, main.JWT_SECRET, algorithm=main.JWT_ALGORITHM)
    r = TestClient(main.app).get(f"/ads/{channel}/callback?code=c&auth_code=c&state={state}", follow_redirects=False)
    assert f"{channel}_connected=1" in r.headers["location"]
    assert {v["currency"] for _, v in db.rows if "currency" in v} == {"EUR"}


def test_a_google_token_can_be_renewed(monkeypatch):
    monkeypatch.setattr(main.req_lib, "post", lambda *a, **k: _Resp({"access_token": "fresh"}))
    assert main._google_ads_fresh_token("r") == "fresh"


# Names

def test_sales_over_ad_spend_is_mer_and_roas_is_what_the_ads_report():
    p = _lp({"meta": _state()})["pnl"]
    assert p["mer"] == round(70 * 100 / 700, 2) and p["channel_roas"] == 3 and p["profit_basis"] == "contribution"


# Customers

def _customers(**ltv):
    nodes = ie.compute_business_mind_nodes(live_profit={"connected": True, "orders_count": 2892, "ltv_summary": ltv})["nodes"]
    return next(n for n in nodes if n["id"] == "customers")


def test_the_mind_map_counts_people_not_orders():
    assert _customers(total_unique_customers=1310, data_available=True)["metric"] == "1310"
    hidden = _customers(total_unique_customers=0, data_available=False)
    assert hidden["metric"] == "—" and hidden["status"] == "neutral"
    twice = [_node(i, i, email="same@example.test") for i in (1, 2, 3)]
    nodes = ops_hq_v2.build_experience_2_bundle(None, email="mind@ops.test", live_profit=_engine(twice))["business_mind"]["nodes"]
    assert next(n for n in nodes if n["id"] == "customers")["metric"] == "1"
