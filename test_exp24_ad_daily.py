"""Daily ad spend per channel: fetched, stored with the dates it covers, and used only for those dates."""
from datetime import date, timedelta
import json

import pytest

import ad_daily
import main
import ops_hq_v2
from test_exp24_ad_period import SALES, SYNCED
from test_exp24_engine_contract import CFG, PRODUCTS, _ask, _day
from data_layer import DataTransformer, ShopifyClient
from profit_digest import compute_live_profit_and_cohorts

MAIL = "daily@ops.test"
TODAY = ad_daily._today()


@pytest.fixture(autouse=True)
def _clean():
    ops_hq_v2._MEM_STATE.clear()
    ad_daily._last_try.clear()


class _Resp:
    def __init__(self, body, code=200):
        self.body, self.status_code = body, code

    def json(self):
        return self.body


INFO = lambda: {"currency": "TRY", "time_zone": "UTC"}


def _state(first=400, until=1, spend=10.0, revenue=30.0):
    return {"account": "a", "currency": "TRY", "time_zone": "UTC", "since": _day(first), "until": _day(until), "days": {_day(n): {"spend": spend, "revenue": revenue} for n in range(until, min(first, 90) + 1)}}


def _lp(daily, ads=SYNCED):
    orders = DataTransformer.orders_to_dataframe([ShopifyClient._map_order(n) for n in SALES])
    return {**compute_live_profit_and_cohorts(orders, DataTransformer.products_to_dataframe(PRODUCTS), CFG, list(ads), shop_domain="s", ad_daily_state=daily), "connected": True, "data_source": "live_sync"}


def test_daily_spend_brings_back_net_profit_for_every_period():
    lp = _lp({"meta": _state()})
    assert lp["pnl"]["ad_spend"] == 700 and lp["pnl"]["channel_roas"] == 3  # 70 days with sales, not the 900 period total on top
    for p in (lp["current_period_pnl"], lp["previous_pnl"]):
        assert p["net_profit"] == 28 * (60 - 10)
    months = lp["demand_forecast"]["monthly_series"]
    assert sum(m["net_profit"] for m in months) == lp["pnl"]["net_profit"] == 70 * 50
    y = lp["yesterday_pnl"]
    assert (y["net_profit"], y["ad_spend"], y["roas"]) == (50, 10, 3)


def test_days_after_the_last_sync_stay_unknown():
    lp = _lp({"meta": _state(until=10)})
    assert lp["current_period_pnl"]["net_profit"] is None and lp["yesterday_pnl"]["net_profit"] is None
    assert lp["previous_pnl"]["net_profit"] == 28 * 50
    assert "has not arrived yet" in str(_ask("What changed compared to last month?", lp))


def test_one_channel_without_daily_data_keeps_the_period_unknown():
    lp = _lp({"meta": _state()}, ads=SYNCED + [{"spend": 5, "revenue": 0, "period_date": _day(1), "source": "tiktok_live", "channel": "tiktok"}])
    assert lp["current_period_pnl"]["net_profit"] is None


def test_first_sync_reads_a_year_and_later_ones_only_recent_days():
    seen = []

    def fetch(a, b):
        seen.append((a, b))
        return {a.isoformat(): {"spend": 1.0, "revenue": 0.0}, b.isoformat(): {"spend": 2.0, "revenue": 0.0}}

    assert ad_daily.sync(None, MAIL, "meta", "act_1", fetch, INFO) and ad_daily.sync(None, MAIL, "meta", "act_1", fetch, INFO)
    assert seen == [(TODAY - timedelta(days=365), TODAY), (TODAY - timedelta(days=35), TODAY)]
    s = ad_daily.load(None, MAIL)["meta"]
    assert (s["since"], s["until"]) == (_day(365), _day(1)) and _day(365) in s["days"] and len(s["days"]) == 3


def test_a_failed_sync_keeps_known_days_but_never_another_accounts():
    ad_daily.sync(None, MAIL, "meta", "act_1", lambda a, b: {_day(3): {"spend": 7.0, "revenue": 0.0}}, INFO)

    def broken(a, b):
        raise RuntimeError("Meta daily report answered 400")

    assert not ad_daily.sync(None, MAIL, "meta", "act_1", broken, INFO)
    assert ad_daily.load(None, MAIL)["meta"]["days"][_day(3)]["spend"] == 7
    assert not ad_daily.sync(None, MAIL, "meta", "act_2", broken, INFO)
    assert "meta" not in ad_daily.load(None, MAIL)
    assert ad_daily.load(None, "other@ops.test") == {}


def test_refresh_is_tried_once_per_window_and_not_when_up_to_date():
    assert not ad_daily.due(MAIL, "meta", _state(until=1))
    assert ad_daily.due(MAIL, "meta", _state(until=2)) and not ad_daily.due(MAIL, "meta", _state(until=2))


def test_meta_reads_every_page(monkeypatch):
    calls = []

    def get(url, params=None, timeout=0):
        calls.append((url, params))
        if len(calls) == 1:
            return _Resp({"data": [{"date_start": "2026-12-01", "spend": "12.5", "action_values": [{"action_type": "omni_purchase", "value": "40"}]}], "paging": {"next": "https://next"}})
        return _Resp({"data": [{"date_start": "2026-12-02", "spend": "3"}]})

    monkeypatch.setattr(ad_daily.req_lib, "get", get)
    days = ad_daily.fetch_meta("1", "t", date(2026, 12, 1), date(2026, 12, 2), main._extract_meta_purchase_revenue)
    assert days == {"2026-12-01": {"spend": 12.5, "revenue": 40.0}, "2026-12-02": {"spend": 3.0, "revenue": 0.0}}
    assert "/act_1/insights" in calls[0][0] and calls[0][1]["time_increment"] == 1 and calls[1] == ("https://next", None)


def test_google_adds_up_chunks_and_uses_a_living_version(monkeypatch):
    sent = {}

    def post(url, headers=None, json=None, timeout=0):
        sent.update(url=url, query=json["query"])
        row = {"segments": {"date": "2026-12-01"}, "metrics": {"costMicros": "2500000", "conversionsValue": 9}}
        return _Resp([{"results": [row]}, {"results": [row]}, {}])

    monkeypatch.setattr(ad_daily.req_lib, "post", post)
    assert ad_daily.fetch_google("123-456", "t", "d", date(2026, 12, 1), date(2026, 12, 2)) == {"2026-12-01": {"spend": 5.0, "revenue": 18.0}}
    assert "/customers/123456/" in sent["url"] and "/v18/" not in sent["url"] and "BETWEEN '2026-12-01' AND '2026-12-02'" in sent["query"]


def test_tiktok_asks_for_at_most_30_days_at_once(monkeypatch):
    spans = []

    def get(url, headers=None, params=None, timeout=0):
        spans.append((params["start_date"], params["end_date"]))
        assert json.loads(params["dimensions"]) == ["advertiser_id", "stat_time_day"]
        return _Resp({"code": 0, "data": {"list": [{"dimensions": {"stat_time_day": params["start_date"] + " 00:00:00"}, "metrics": {"spend": "4", "complete_payment": "2", "value_per_complete_payment": "5"}}]}})

    monkeypatch.setattr(ad_daily.req_lib, "get", get)
    days = ad_daily.fetch_tiktok("9", "t", date(2026, 1, 1), date(2026, 3, 5))
    assert spans == [("2026-01-01", "2026-01-30"), ("2026-01-31", "2026-03-01"), ("2026-03-02", "2026-03-05")]
    assert days["2026-01-31"] == {"spend": 4.0, "revenue": 10.0}


def test_an_error_answer_is_a_failure_not_zero_spend(monkeypatch):
    monkeypatch.setattr(ad_daily.req_lib, "get", lambda *a, **k: _Resp({"code": 40105, "message": "expired"}))
    with pytest.raises(RuntimeError):
        ad_daily.fetch_tiktok("9", "t", TODAY, TODAY)
    monkeypatch.setattr(ad_daily.req_lib, "get", lambda *a, **k: _Resp({}, 400))
    with pytest.raises(RuntimeError):
        ad_daily.fetch_meta("9", "t", TODAY, TODAY, lambda v: 0)
