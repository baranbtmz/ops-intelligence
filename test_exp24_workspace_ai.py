"""The workspace AI buttons: answers from the store's own figures in the demo and when AI is down."""
import re

import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
import ops_demo
import workspace_rules
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

MODES = ("overview_brief", "action_plan", "finance_audit", "cashflow_guard", "forecast", "ad_roas_coach", "risk_radar", "report_narrative")


@pytest.fixture()
def demo(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "demo.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    ops_demo._DEMO_WORKSPACES.clear()
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setenv("OPENAI_API_KEY", "must-not-be-used")
    ops_hq_v2._MEM_USAGE_SLOTS.clear()
    ops_hq_v2._MEM_USAGE_SLOTS.clear()

    import openai

    def _paid(**_kwargs):
        raise AssertionError("the demo reached a paid AI service")
    monkeypatch.setattr(openai, "OpenAI", _paid)
    client = TestClient(main.app)
    token = client.post("/demo/session").json()["token"]
    return client, {"Authorization": f"Bearer {token}"}


def _ask(client, headers, mode, lang="tr", **payload):
    return client.post("/api/ai/workspace", json={"mode": mode, "payload": payload, "language": lang}, headers=headers)


@pytest.mark.parametrize("lang", ["tr", "en", "de"])
def test_every_button_answers_in_the_demo_without_paid_ai(demo, lang):
    client, headers = demo
    for mode in MODES:
        res = _ask(client, headers, mode, lang)
        assert res.status_code == 200, (mode, res.text)
        body = res.json()
        assert body["source"] == "computed"
        text = str(body["result"])
        assert not re.search(r"\b(None|nan)\b", text), (mode, text)
    for mode, payload in (("customer_outreach", {"name": "Deniz", "orders": "4"}), ("cohort_campaign", {"segment": "Loyal", "customers": [{}, {}]}),
                          ("pricing_optimizer", {"unit_price": 690, "cogs": 195, "shipping_and_ads": 120}), ("parse_entry", {"text": "4500 TL Meta"})):
        assert _ask(client, headers, mode, lang, **payload).status_code == 200


def test_answers_match_the_profit_engine(demo):
    client, headers = demo
    pnl = client.get("/profit/overview", headers=headers).json()["pnl"]
    res = _ask(client, headers, "report_narrative").json()["result"]
    for key in ("net_sales", "net_profit"):
        assert f"{pnl[key]:,.0f}".replace(",", ".") in res["executive_summary"]
    coach = _ask(client, headers, "ad_roas_coach").json()["result"]
    # Break-even: sales divided by what they leave before advertising.
    be = pnl["net_sales"] / (pnl["net_profit"] + pnl["ad_spend"])
    assert coach["target_roas"].startswith(f"{be:.2f}".replace(".", ","))


def test_pricing_answer_is_arithmetic():
    out = workspace_rules.answer("pricing_optimizer", {}, {"unit_price": 100, "cogs": 40, "shipping_and_ads": 40, "currency": "TRY"}, "en")
    assert out["unit_margin_pct"] == "20%"
    assert out["break_even_roas"] == "1.67×"
    assert out["recommended_price"] == "₺114"  # 80 / 0.70
    assert workspace_rules.answer("pricing_optimizer", {}, {"unit_price": 0}, "tr") is None


@pytest.mark.parametrize("text,amount,currency,kind", [
    ("4500 TL Meta reklamı", 4500, "TRY", "expense"),
    ("12.500,50 TL toptan satış", 12500.5, "TRY", "income"),
    ("$1,200 Shopify sales", 1200, "USD", "income"),
    ("Kargo faturası 850", 850, "EUR", "expense"),
])
def test_entry_text_is_read_correctly(text, amount, currency, kind):
    out = workspace_rules.parse_entry(text, "EUR", "tr")
    assert (out["amount"], out["currency"], out["type"]) == (amount, currency, kind)
    assert out["description"] and not re.search(r"\d", out["description"])


def test_no_store_data_means_no_made_up_answer(monkeypatch):
    for mode in MODES:
        assert workspace_rules.answer(mode, {}, {"revenue": "₺285.000"}, "tr") is None
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    assert TestClient(main.app).post("/api/ai/workspace", json={"mode": "forecast", "payload": {}}).status_code == 503


def test_visitors_cannot_spend_ai_budget_without_limit(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test")
    ops_hq_v2._MEM_USAGE_SLOTS.clear()
    calls = []

    class _Fake:
        def __init__(self, **_k):
            create = lambda **_kw: calls.append(1) or type("R", (), {"choices": [type("C", (), {"message": type("M", (), {"content": '{"headline":"ok"}'})()})()]})()  # noqa: E731
            self.chat = type("Chat", (), {"completions": type("Co", (), {"create": staticmethod(create)})()})()

    import openai
    monkeypatch.setattr(openai, "OpenAI", _Fake)
    client = TestClient(main.app)
    codes = [client.post("/api/ai/workspace", json={"mode": "forecast", "payload": {}}).status_code for _ in range(31)]
    assert codes[:30] == [200] * 30 and codes[30] == 429
    # A forged address does not open an unlimited budget: visitors share one ceiling.
    ops_hq_v2._MEM_USAGE_SLOTS["visitors"] = [main.time.time()] * 600
    assert client.post("/api/chat", json={"messages": [{"role": "user", "content": "hi"}]}, headers={"x-forwarded-for": "9.9.9.9"}).status_code == 429
    assert len(calls) == 30
    ops_hq_v2._MEM_USAGE_SLOTS.clear()
