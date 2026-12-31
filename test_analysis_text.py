"""The written analysis: the store's own currency, the merchant's language, no invented figures, and nobody waits for it but its owner."""
import asyncio
import json
import time

import pytest

import ai_engine
import main
import pdf_report


def report(currency="USD", **revenue):
    r = main.run_pipeline(main.ShopifyConfig(shop_domain="a", access_token="", use_mock=True, mock_order_count=50))
    r["orders_df"] = r["orders_df"].drop(columns=["currency"], errors="ignore")
    r["shop"] = {"currency": currency}
    r["revenue"] = {**r["revenue"], "total_revenue": 1657.68, "aov": 414.42, **revenue}
    return r


@pytest.mark.parametrize("lang,amount,word", [("tr", "1.657,68 USD", "sipariş"), ("en", "1,657.68 USD", "orders"), ("de", "1.657,68 USD", "Bestellungen")])
def test_the_rules_write_in_the_merchants_language_and_currency(lang, amount, word):
    out = ai_engine.build_data_driven_analysis(report(), lang)
    text = json.dumps(out, ensure_ascii=False)
    assert amount in out["executive_summary"] and word in out["executive_summary"]
    assert "€" not in text and "EUR" not in text
    assert len(out["findings"]) == 3 and all(f["title"] and f["root_cause"] and f["recommendation"] for f in out["findings"])


def test_a_currency_nobody_stated_is_left_out_not_guessed():
    out = ai_engine.build_data_driven_analysis(report(currency=""), "en")
    assert "1,657.68," in out["executive_summary"] and "€" not in json.dumps(out, ensure_ascii=False)


@pytest.mark.parametrize("lang,name", [("tr", "Turkish"), ("de", "German"), ("en", "English")])
def test_the_ai_is_told_the_currency_and_the_language(monkeypatch, lang, name):
    sent = {}

    def answer(**kw):
        sent.update(kw)
        raise ValueError("stop here")
    monkeypatch.setattr(ai_engine, "create_json_response", answer)
    engine = ai_engine.AIAnalysisEngine(ai_engine.AIConfig(api_key="sk-test", use_mock_ai=False, language=lang))
    assert engine.analyze(report("TRY"))["success"] is False
    assert f"Language: {name}" in sent["system"]
    assert "1,657.68 TRY" in sent["user"] and "414.42 TRY" in sent["user"] and "€" not in sent["user"] and "EU" not in sent["user"]


def test_an_answer_without_ai_states_no_figure_it_does_not_have():
    ctx = main.compact_ai_context({"currency": "USD", "metrics": {"revenue": {"total": 100, "aov": 50, "refund_rate": 9}, "fulfillment": {"mean": 5}}})
    for lang, question in (("tr", "iade neden yüksek"), ("en", "why so many refunds"), ("tr", "sepet"), ("en", "aov")):
        text = main.fallback_ops_answer(question, ctx, "x", lang)["answer"]
        assert "€" not in text and "1,200" not in text and "1.200" not in text
    assert "50.00 USD" in main.fallback_ops_answer("aov", ctx, "x", "en")["answer"]


def test_the_pdf_writes_the_currency_of_the_analysis():
    make = lambda c: pdf_report.PDFReportGenerator({"analysis": {}, "currency": c}, None, "S")._money(1234.5)
    assert make("USD") == "USD 1,234.50" and make("") == "1,234.50"


def test_reading_a_store_does_not_hold_up_other_requests(monkeypatch):
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda cfg: (time.sleep(.4), report())[1])

    async def go():
        ticks, work = 0, asyncio.create_task(main._timed("shop_read", main.run_shopify_live_pipeline, None))
        while not work.done():
            await asyncio.sleep(.02)
            ticks += 1
        return ticks
    assert asyncio.run(go()) > 8  # the loop kept answering
    source = open("main.py", encoding="utf-8").read()
    assert "report = run_shopify_live_pipeline(ShopifyConfig(" not in source  # both async routes use _timed
