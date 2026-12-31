"""Tax estimates, readable numbers and language of what the merchant reads."""
import re
from datetime import date

import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
import profit_digest
import tax_model


def _calc(country, btype, net, year=2026, **answers):
    return tax_model.compute_tax_summary({"country": country, "business_type": btype, "revenue_ytd": net, "tax_year": year, **answers})["calculations"]


def _due(country, btype, net, year=2026, **answers):
    return _calc(country, btype, net, year, **answers)["estimated_tax_due"]


@pytest.mark.parametrize("country,btype,net,expected", [
    # Cumulative tax at the bracket limits, as published with the 2026 tariff.
    ("TR", "sole", 190_000, 28_500), ("TR", "sole", 400_000, 70_500), ("TR", "sole", 1_000_000, 232_500), ("TR", "sole", 5_300_000, 1_737_500),
    ("TR", "sole", 6_300_000, 2_137_500), ("TR", "ltd", 1_000_000, 250_000),
    ("UK", "ltd", 50_000, 9_500), ("UK", "ltd", 150_000, 36_000), ("UK", "ltd", 250_000, 62_500),
    ("UK", "sole", 12_570, 0), ("UK", "sole", 50_270, 7_540 + 2_262), ("UK", "sole", 125_140, 42_516 + 2_262 + 1_497.4),
    ("US", "c_corp", 100_000, 21_000), ("US", "sole", 0, 0),
])
def test_tax_is_calculated_bracket_by_bracket(country, btype, net, expected):
    assert _due(country, btype, net) == pytest.approx(expected, abs=.01)


@pytest.mark.parametrize("country,btype", [("TR", "sole"), ("TR", "ltd"), ("UK", "sole"), ("UK", "ltd"), ("US", "sole"), ("DE", "sole")])
def test_earning_one_more_never_costs_more_than_it_brings(country, btype):
    last = 0.0
    for net in range(0, 1_500_000, 500):
        due = _due(country, btype, net)
        assert 0 <= due - last < 500, (country, btype, net)
        last = due


def test_self_employment_tax_is_included_for_a_us_sole_trader():
    # 100,000: SE tax 14,129.55; taxable 100,000 - 7,064.78 - 16,100 = 76,835.22; income tax 5,800 + 22% of 26,435.22 = 11,615.75
    assert _due("US", "sole", 100_000) == pytest.approx(14_129.55 + 11_615.75, abs=.05)


def test_preview_and_saved_profile_give_the_same_estimate():
    r = TestClient(main.app).post("/tax/preview?lang=de", json={"country": "TR", "business_type": "sole", "revenue_ytd": 900000, "expenses_ytd": 100000, "currency": "USD"})
    assert r.status_code == 200
    assert r.json()["profile"]["currency"] == "TRY"
    assert r.json()["calculations"] == main._compute_tax_summary({"country": "TR", "revenue_ytd": 900000, "expenses_ytd": 100000})["calculations"]


def test_corporate_and_income_tax_returns_have_their_own_dates():
    dates = lambda b: [d["due_date"] for d in tax_model.upcoming_tax_dates("TR", b, today=date(2026, 12, 30))]
    assert "2027-03-31" in dates("sole") and "2027-04-30" in dates("ltd")
    assert "2027-02-17" in dates("ltd")  # the fourth advance-tax period is back since 2026 (Law 7566)


@pytest.mark.parametrize("lang", ["en", "de"])
def test_tax_texts_follow_the_language(lang):
    for country in ("TR", "DE", "UK", "US"):
        for btype in tax_model.BUSINESS_TYPES:
            s = tax_model.compute_tax_summary({"country": country, "business_type": btype, "revenue_ytd": 900_000}, lang)
            text = " ".join([*s["guidance_notes"], s["disclaimer"], *(d["title"] + d["kind"] for d in s["upcoming_dates"])]).replace("Geçici", "")
            assert not re.search("[ığşİĞŞ]", text), text


@pytest.mark.parametrize("lang,sales,gap", [("tr", "2.406.217 TRY", "54.089 TRY"), ("en", "2,406,217 TRY", "54,089 TRY"), ("de", "2.406.217 TRY", "54.089 TRY")])
def test_daily_brief_reads_like_a_sentence(lang, sales, gap):
    brief = ops_hq_v2.build_daily_brief(
        "a@example.com", lang=lang,
        live_profit={"connected": True, "currency": "TRY", "pnl": {"net_sales": 2406217.0, "net_profit": 964158.63, "net_margin_pct": 40.07, "orders": 2891}},
        tax_summary={"profile": {"currency": "TRY", "reserve_saved": 114900.0}, "calculations": {"estimated_tax_due": 168989.45, "reserve_gap": 54089.45}},
    )
    text = " ".join(f"{i['title']} {i['what_happened']}" for i in brief["items"])
    assert sales in text and gap in text
    assert not re.search(r"\d{4,}", text), text


@pytest.mark.parametrize("lang", ["en", "de"])
def test_memory_and_circle_labels_follow_the_language(lang):
    ov = ops_hq_v2.build_living_memory_overview("a@example.com", [{"id": "m1", "title": "Rule", "category": "financial_targets", "provenance": "merchant_provided", "tags": ["status:approved"]}], True, lang)
    assert ov["impact_changes"][0]["rule"] == "Rule" and ov["impact_changes"][0]["next_adjustment"]
    circle = ops_hq_v2.get_circle_bundle(None, "a@example.com", lang=lang)
    text = " ".join([ov["learned_facts"][0]["benefit_summary"], ov["learned_facts"][0]["source_friendly"], ov["impact_changes"][0]["next_adjustment"],
                     *(s["label"] for s in circle["sectors"]), *(c["title"] + c["desc"] + c["period"] for c in circle["challenges"])])
    assert not re.search("[ığşİĞŞ]", text), text
    assert circle["sectors"][0]["name"] == "Kozmetik & Bakım"  # the stored key stays


def test_order_references_have_one_hash():
    assert profit_digest._order_ref({"order_number": "#1001"}) == profit_digest._order_ref({"order_number": 1001}) == "#1001"


def test_market_simulator_and_report_insights_use_the_stores_own_figures():
    import analytics_ie_engine as ie
    lp = {"connected": True, "currency": "TRY", "channel_breakdown": [{"channel": "shopify", "gross_revenue": 750, "net_margin_pct": 58.4}, {"channel": "trendyol", "gross_revenue": 250, "net_margin_pct": 33.9}],
          "pnl": {"net_sales": 1000, "total_cogs": 500, "total_shipping": 60, "total_gateway": 40, "net_profit": 300, "orders": 12}}
    insight = lambda d, x=lp: ie.build_domain_insight_interpretation(d, live_profit=x, lang="tr")
    assert "Shopify %75 · Trendyol %25" in insight("market")["what_happened"]
    # 40 of every 100 remain. At 90 the remainder is 30, so 40/30 - 1 = 33% more units are needed.
    assert insight("simulator")["metrics"]["uplift_needed_at_10pct_discount"] == 33.3
    assert "12 siparişi" in insight("reports")["what_happened"]
    thin = {**lp, "pnl": {**lp["pnl"], "total_cogs": 850}}
    assert insight("simulator", thin)["metrics"]["uplift_needed_at_10pct_discount"] is None


@pytest.mark.parametrize("lang,sales,profit,whole", [("tr", "2.324,68", "1.352,14", "2.357"), ("en", "2,324.68", "1,352.14", "2,357")])
def test_measured_amounts_keep_their_cents_in_a_sentence(lang, sales, profit, whole):
    # 2,324.68 USD told as "2,325 USD" and then shown in lira differed from the sales card by about 13 lira.
    from commerce_model import fmt_sum
    assert fmt_sum(2324.68, lang) == sales and fmt_sum(1352.1400001, lang) == profit
    assert fmt_sum(2357.0, lang) == whole and fmt_sum(None, lang) == "0"
