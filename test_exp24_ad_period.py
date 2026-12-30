"""An ad platform reports one total per period, so no figure may pretend to know a single day's or month's spend."""
import re

import ops_hq_v2
from profit_digest import build_daily_digest_html, build_daily_digest_text
from test_exp24_engine_contract import _ask, _day, _engine, _node
import analytics_ie_engine as ie

SALES = [_node(i, d, email=f"c{i}@example.test") for i, d in enumerate(range(1, 71), 1)]
SYNCED = [{"spend": 900, "revenue": 2700, "period_date": _day(1), "source": "meta_live", "channel": "meta"}]


def _digest(lp):
    a = {"shop_domain": "s", "pnl": lp["pnl"], "yesterday_pnl": lp["yesterday_pnl"], "top_skus": lp["skus"], "currency": "TRY", "window_days": lp["sales_window_days"]}
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", build_daily_digest_html(user_name="A", **a))), build_daily_digest_text(**a)


def test_a_synced_total_is_not_charged_to_yesterday():
    y = _engine(SALES, ads=SYNCED)["yesterday_pnl"]
    assert y["profit_before_ads"] == 60  # was 60 - 900
    assert y["net_profit"] is None and y["ad_spend"] is None and y["roas"] is None


def test_without_ads_yesterdays_net_profit_is_known():
    y = _engine(SALES)["yesterday_pnl"]
    assert (y["net_profit"], y["ad_spend"], y["roas"]) == (60, 0.0, None)


def test_a_synced_total_does_not_fake_a_profit_drop():
    lp = _engine(SALES, ads=SYNCED)
    assert lp["pnl"]["net_profit"] == 70 * 60 - 900  # the whole period is known
    for p in (lp["current_period_pnl"], lp["previous_pnl"]):
        assert p["net_profit"] is None and p["net_margin_pct"] is None and p["profit_before_ads"] == 28 * 60
    assert all(m["net_profit"] is None for m in lp["demand_forecast"]["monthly_series"])
    k = ops_hq_v2.build_experience_2_bundle(None, email="engine@ops.test", live_profit=lp)["kpis"]
    assert k["profit_delta_pct"] is None and k["margin_delta_pp"] is None and k["revenue_delta_pct"] == 0


def test_ask_ops_names_the_missing_daily_spend():
    lp = _engine(SALES, ads=SYNCED)
    text = str(_ask("What changed compared to last month?", lp))
    assert "cannot be calculated" in text and "has not arrived yet" in text


def test_digest_says_before_ads_and_uses_the_real_window():
    lp = _engine(SALES, ads=SYNCED)
    for out in _digest(lp):
        assert "Dünkü reklam öncesi kâr" in out and "Günlük reklam tutarı bilinmiyor" in out
        assert "Reklam ROAS: 3,00x" in out and "3.300 TRY" in out
        assert "Blended" not in out and "Dünkü katkı kârı" not in out and "-840" not in out
        assert f"on {int(lp['sales_window_days'])} gün" in out
    for out in _digest(_engine(SALES)):
        assert "Dünkü katkı kârı" in out and "ROAS:" not in out


def test_customer_page_counts_every_customer_not_the_listed_ones():
    lp = _engine(SALES)
    assert len(lp["customers"]) == 60 and lp["ltv_summary"]["total_unique_customers"] == 70
    r = ie.build_domain_insight_interpretation("customer", live_profit=lp, lang="tr")
    assert r["metrics"]["customers_count"] == 70 and r["what_happened"].startswith("70 müşteri")
