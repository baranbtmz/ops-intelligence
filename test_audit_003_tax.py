"""Audit 003, A003-01 and A003-02: tax figures against the official tariffs, and nothing assumed in silence.

The expected amounts are worked out by hand from the sources named at the top of tax_model.py.
"""
from datetime import date

import pytest
from fastapi.testclient import TestClient

import ask_ops_answers
import analytics_ie_engine as ie
import main
import ops_hq_v2
import tax_model
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB
from test_exp24_tax_and_text import _calc, _due

TODAY = date(2026, 12, 30)


def _parts(*a, **k):
    return {p["key"]: p["amount"] for p in _calc(*a, **k)["breakdown"]}


# Germany

@pytest.mark.parametrize("taxable,tax", [
    (12_348, 0), (12_349, 0), (17_799, 1_034), (17_800, 1_035), (69_878, 18_213), (69_879, 18_213), (100_000, 30_864), (277_825, 105_550), (300_000, 115_529),
])
def test_german_income_tax_follows_section_32a(taxable, tax):
    assert tax_model.german_income_tax(taxable) == tax


def test_a_gmbh_pays_tax_from_the_first_euro():
    # The audit's example: 20,000 used to give 0 because the personal allowances were applied to a company.
    assert _parts("DE", "ltd", 20_000) == {"corporate_tax": 3_000, "solidarity_surcharge": 165, "trade_tax": 2_800}
    assert _calc("DE", "ltd", 20_000)["exemption_limit"] == 0


def test_a_german_sole_trader_gets_the_allowance_and_the_trade_tax_credit():
    assert _parts("DE", "sole", 20_000)["trade_tax"] == 0 and _due("DE", "sole", 20_000) == 1_570
    p = _parts("DE", "sole", 100_000)
    assert p["trade_tax"] == pytest.approx(75_500 * .035 * 4)
    assert p["income_tax"] == pytest.approx(30_864 - 75_500 * .035 * 4)  # at 400% the whole trade tax is credited


def test_the_trade_tax_credit_stops_at_four_times_the_base_amount():
    p = _parts("DE", "sole", 100_000, trade_tax_multiplier=490)
    assert p["trade_tax"] == pytest.approx(75_500 * .035 * 4.9) and p["income_tax"] == pytest.approx(30_864 - 75_500 * .035 * 4)


def test_vat_exempt_status_changes_vat_only():
    small, sole = _calc("DE", "ecommerce_micro", 60_000), _calc("DE", "sole", 60_000)
    assert small["estimated_tax_due"] == sole["estimated_tax_due"] > 0
    assert small["vat_threshold"] == {"limit": 100_000, "previous_year_limit": 25_000, "sales": 60_000, "remaining": 40_000}


def test_the_assumed_multiplier_is_named_until_the_real_one_is_entered():
    assert _calc("DE", "ltd", 20_000)["assumed_trade_tax_multiplier"] == 400
    own = _calc("DE", "ltd", 20_000, trade_tax_multiplier=490)
    assert own["assumed_trade_tax_multiplier"] is None and own["breakdown"][2]["amount"] == pytest.approx(3_430)
    assert _calc("DE", "ltd", 20_000, trade_tax_multiplier=100)["breakdown"][2]["amount"] == pytest.approx(1_960)  # § 16 GewStG: at least 280%


# Turkey

def test_the_young_entrepreneur_exemption_needs_a_confirmation():
    assert _due("TR", "ecommerce_micro", 500_000) == _due("TR", "sole", 500_000) == 97_500
    assert _due("TR", "ecommerce_micro", 500_000, young_founder_confirmed=True) == 15_000
    assert _due("TR", "ecommerce_micro", 400_000, young_founder_confirmed=True) == 0
    assert _due("TR", "ecommerce_micro", 590_000, young_founder_confirmed=True) == 28_500
    assert _due("TR", "sole", 500_000, young_founder_confirmed=True) == 97_500  # the answer counts only for that business type


# United States

def test_us_filing_status_and_year_choose_the_tariff():
    assert _due("US", "sole", 100_000, filing_status="joint") < _due("US", "sole", 100_000)
    assert _due("US", "sole", 100_000, 2027) < _due("US", "sole", 100_000, 2026)  # wider brackets
    assert _calc("US", "sole", 100_000, 2027)["tariff_status"] == "official"


def test_social_security_stops_at_the_wage_base_of_the_year():
    for year, base in ((2026, 184_500), (2027, 192_300)):
        assert _parts("US", "sole", 400_000, year)["self_employment_tax"] == pytest.approx(base * .124 + 400_000 * .9235 * .029, abs=.01)


def test_additional_medicare_tax_starts_at_the_threshold_of_the_filing_status():
    assert _parts("US", "sole", 216_000)["additional_medicare"] == 0  # 216,000 x 0.9235 is below 200,000
    assert _parts("US", "sole", 300_000)["additional_medicare"] == pytest.approx((300_000 * .9235 - 200_000) * .009, abs=.01)
    assert _parts("US", "sole", 300_000, filing_status="joint")["additional_medicare"] == pytest.approx((300_000 * .9235 - 250_000) * .009, abs=.01)


@pytest.mark.parametrize("btype,share", [("llc_single", .20), ("llc_multi", .22), ("s_corp", .21)])
def test_a_reserve_for_owners_is_not_called_tax(btype, share):
    c = _calc("US", btype, 100_000)
    assert c["basis"] == "suggested_reserve" and c["breakdown"] == [{"key": "suggested_reserve", "amount": 100_000 * share}]


# Year

def test_a_year_without_a_tariff_says_which_rates_were_used():
    s = tax_model.compute_tax_summary({"country": "TR", "revenue_ytd": 500_000, "tax_year": 2027}, "en")
    assert (s["calculations"]["tax_year"], s["calculations"]["tariff_year"], s["calculations"]["tariff_status"]) == (2027, 2026, "carried_over")
    assert "2027 tariff is not published yet" in " ".join(s["guidance_notes"]) and "2026" in s["disclaimer"]


def test_the_uk_tax_year_starts_in_april():
    year = lambda c, *d: tax_model.tax_year_for(c, date(*d))
    assert (year("UK", 2027, 4, 5), year("UK", 2027, 4, 6), year("TR", 2027, 1, 1)) == (2026, 2027, 2027)


def test_breakdown_adds_up_to_the_total():
    for country in ("TR", "DE", "UK", "US"):
        for btype in tax_model.BUSINESS_TYPES:
            for net in (0, 15_000, 80_000, 400_000):
                c = _calc(country, btype, net)
                assert sum(p["amount"] for p in c["breakdown"]) == pytest.approx(c["estimated_tax_due"], abs=.03)


# Currency

def test_amounts_in_another_currency_give_no_tax_figure_anywhere():
    s = tax_model.compute_tax_summary({"country": "DE", "revenue_ytd": 500_000, "reserve_saved": 9, "currency": "TRY"}, "en", TODAY)
    c = s["calculations"]
    assert c["estimated_tax_due"] is c["reserve_gap"] is c["effective_rate_pct"] is c["reserve_progress_pct"] is None and c["breakdown"] == []
    assert s["profile"]["currency"] == "TRY" and "enter sales and costs again in EUR" in " ".join(s["guidance_notes"])
    out = ie.build_domain_insight_interpretation("tax", live_profit={}, tax_summary=s, lang="en")
    assert out["data_state"] == "unavailable" and out["metrics"]["estimated_tax_due"] is None
    ops_hq_v2.build_experience_2_bundle(None, email="x@ops.test", live_profit={}, tax_summary=s)


@pytest.fixture
def client(monkeypatch, tmp_path):
    db = SQLiteSupabaseDB(str(tmp_path / "tax.db"))
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    c = TestClient(main.app)

    def call(method, path, mail="tax@ops.test", **kw):
        return c.request(method, path, headers={"Authorization": f"Bearer {main.create_token(mail, 'growth')}"}, **kw)

    return call


def _save(client, **body):
    return client("POST", "/tax/profile?lang=en", json=body)


def test_a_saved_currency_must_belong_to_the_country(client):
    r = _save(client, country="DE", revenue_ytd=500_000, currency="TRY")
    assert r.status_code == 422 and "EUR" in r.json()["detail"]
    assert client("GET", "/tax/overview").json()["profile"]["revenue_ytd"] == 0


def test_a_reserve_never_changes_currency(client):
    _save(client, country="TR", revenue_ytd=500_000, reserve_saved=5_000)
    assert _save(client, country="DE", revenue_ytd=40_000).json()["profile"]["reserve_saved"] == 0  # was 5,000 EUR
    assert _save(client, country="DE", revenue_ytd=40_000, reserve_delta=300).json()["profile"]["reserve_saved"] == 300
    assert _save(client, country="TR", revenue_ytd=500_000).json()["profile"]["reserve_saved"] == 5_000
    assert _save(client, country="DE", revenue_ytd=40_000).json()["profile"]["reserve_saved"] == 300


def test_answers_are_kept_and_belong_to_one_account(client):
    _save(client, country="TR", business_type="ecommerce_micro", revenue_ytd=500_000, tax_year=2026, young_founder_confirmed=True)
    c = _save(client, country="TR", business_type="ecommerce_micro", revenue_ytd=500_000, reserve_delta=10).json()["calculations"]
    assert c["estimated_tax_due"] == 15_000
    assert client("GET", "/tax/overview").json()["calculations"]["estimated_tax_due"] == 15_000
    other = client("GET", "/tax/overview", mail="other@ops.test").json()["profile"]
    assert other["young_founder_confirmed"] is False and other["revenue_ytd"] == 0
