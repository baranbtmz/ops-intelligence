"""Shopify protected customer data: what is asked for, how long it stays, what leaves OPS, and what the documents promise."""
import base64
import hashlib
import hmac
import json
import logging
import os
import re
import threading
import time
import tomllib
from types import SimpleNamespace

import openai
import pandas as pd
import pytest
from fastapi.testclient import TestClient

import ai_client
import ai_engine
import data_layer
import main
import ops_circle
import ops_hq_v2
import profit_digest

ROOT = os.path.dirname(os.path.abspath(__file__))
BUYER, BUYER_NAME = "ada.buyer@example.invalid", "Ada Buyer"


def _read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as f:
        return f.read()


def _client_queries(monkeypatch):
    seen = []
    monkeypatch.setattr(data_layer.ShopifyClient, "_graphql", lambda _s, q, _v=None: seen.append(q) or {})
    client = data_layer.ShopifyClient(data_layer.ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", use_mock=False))
    client.fetch_orders(), client.fetch_customers(), client.fetch_products(), client.fetch_shop()
    return seen


def test_queries_ask_for_no_address_country_or_phone(monkeypatch):
    queries = _client_queries(monkeypatch)
    assert len(queries) == 4
    for q in queries:
        # displayName is on the list because Shopify fills it with the e-mail address or phone number when the name is empty.
        assert not re.search(r"address|country|phone|displayName|\bnote\b", q, re.I), q


def test_name_is_only_a_fallback_label_and_guests_stay_unknown():
    node = {"id": "gid://shopify/Order/1", "legacyResourceId": "1", "customer": {"legacyResourceId": "7", "firstName": " Ada ", "lastName": None}}
    order = data_layer.ShopifyClient._map_order(node)
    assert order["customer"]["display_name"] == "Ada"
    assert "billing_address" not in order and "shipping_address" not in order


@pytest.fixture
def caches():
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    main._LIVE_MARKETPLACE_CACHE.clear()
    yield
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    main._LIVE_MARKETPLACE_CACHE.clear()


def test_customer_records_are_dropped_without_any_request(caches):
    now = time.time()
    main._LIVE_SHOPIFY_PROFIT_CACHE["a::old"] = (now - 44.5, {})
    main._LIVE_SHOPIFY_PROFIT_CACHE["a::new"] = (now, {})
    main._LIVE_MARKETPLACE_CACHE["a::etsy::1"] = (now - 301, {})
    stop = threading.Event()
    sweeper = threading.Thread(target=main._customer_cache_sweeper, args=(stop, 0.02), daemon=True)
    sweeper.start()
    deadline = time.time() + 3
    while ("a::old" in main._LIVE_SHOPIFY_PROFIT_CACHE or main._LIVE_MARKETPLACE_CACHE) and time.time() < deadline:
        time.sleep(0.02)
    stop.set()
    sweeper.join(2)
    assert list(main._LIVE_SHOPIFY_PROFIT_CACHE) == ["a::new"]
    assert not main._LIVE_MARKETPLACE_CACHE


def test_the_server_starts_the_sweeper_itself():
    assert main._start_customer_cache_sweeper in main.app.router.on_startup
    main._start_customer_cache_sweeper()
    main._start_customer_cache_sweeper()
    assert sum(t.name == "customer-cache-sweeper" for t in threading.enumerate()) == 1


def test_access_log_lines_really_reach_the_output():
    """They were written at INFO level with no level and no handler set, so production logged none of them."""
    assert main.logger.isEnabledFor(logging.INFO)
    assert any(h.level <= logging.INFO for h in main.logger.handlers)


def _webhook(topic, monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "test-secret")
    body = json.dumps({"shop_domain": "s.myshopify.com", "customer": {"id": 7, "email": BUYER, "phone": "+15550100"}, "orders_requested": [1]}).encode()
    sign = base64.b64encode(hmac.new(b"test-secret", body, hashlib.sha256).digest()).decode()
    return TestClient(main.app).post("/shopify/webhooks/privacy", content=body, headers={"X-Shopify-Hmac-Sha256": sign, "X-Shopify-Topic": topic})


def test_privacy_webhooks_answer_without_data_and_only_redact_clears(monkeypatch, caches):
    for topic, stays in (("customers/data_request", True), ("customers/redact", False)):
        main._LIVE_SHOPIFY_PROFIT_CACHE["m@example.invalid::s.myshopify.com"] = (time.time(), {})
        answer = _webhook(topic, monkeypatch)
        assert answer.status_code == 200 and answer.json() == {"success": True}
        assert bool(main._LIVE_SHOPIFY_PROFIT_CACHE) is stays


def test_order_and_customer_events_carry_no_personal_fields():
    subs = tomllib.loads(_read("shopify.app.toml"))["webhooks"]["subscriptions"]
    personal = [s for s in subs if any(t.startswith(("orders/", "customers/")) for t in s.get("topics", []))]
    assert personal and all(s.get("include_fields") == ["id", "updated_at"] for s in personal)


def _orders():
    now = pd.Timestamp.now(tz="UTC")
    return pd.DataFrame([{"order_id": i, "customer_email": BUYER if i % 2 else f"{BUYER_NAME} (#7)", "created_at": now - pd.Timedelta(days=i * 20),
                          "total_price": 10.0 * (i + 1)} for i in range(6)])


def test_churn_analysis_names_nobody():
    churn = ai_engine.run_churn_prediction(_orders())
    assert churn["total_customers"] == 2 and churn["top_at_risk"] is not None
    assert BUYER not in json.dumps(churn, default=str) and BUYER_NAME not in json.dumps(churn, default=str)


@pytest.fixture
def sent(monkeypatch):
    """Everything handed to the AI provider."""
    out = []

    def create(**kw):
        out.append(json.dumps(kw, ensure_ascii=False, default=str))
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps({"message": "Hi {{name}},\nthank you", "segment": "x"})))])

    monkeypatch.setattr(openai, "OpenAI", lambda **_k: SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create))))
    monkeypatch.setenv("OPENAI_API_KEY", "test")
    monkeypatch.setattr(main, "_guard_ai_usage", lambda *_a: None)
    monkeypatch.setattr(ai_client, "on_usage", None)
    return out


@pytest.mark.parametrize("label,greeting", [(f"{BUYER_NAME} (#7)", f"Hi {BUYER_NAME},"), (BUYER, "Hi,"), ("Shopify Customer #7", "Hi,")])
def test_outreach_reaches_the_ai_without_the_customer(sent, label, greeting):
    res = TestClient(main.app).post("/api/ai/workspace", json={"mode": "customer_outreach", "language": "en", "payload": {"name": label, "orders": "3", "spent": "90", "status": "VIP"}})
    assert res.status_code == 200 and res.json()["result"]["message"].startswith(greeting)
    assert len(sent) == 1 and BUYER not in sent[0] and BUYER_NAME not in sent[0] and "#7" not in sent[0]


def test_segment_campaign_sends_a_count_not_the_customer_list(sent):
    rows = [{"name": BUYER, "orders": "1"}, {"name": BUYER_NAME, "orders": "2"}]
    TestClient(main.app).post("/api/ai/workspace", json={"mode": "cohort_campaign", "language": "en", "payload": {"segment": "VIP", "customers": rows, "recent_items": [{"description": f"refund {BUYER}"}]}})
    assert len(sent) == 1 and "customer_count" in sent[0]
    assert BUYER not in sent[0] and BUYER_NAME not in sent[0]


def test_ask_ops_strips_customers_from_an_older_saved_analysis(monkeypatch):
    seen = {}

    def fake(**kw):
        seen.update(kw)
        return {"answer": "ok"}, SimpleNamespace(model="m")

    monkeypatch.setenv("OPENAI_API_KEY", "test")
    monkeypatch.setattr(main, "create_json_response", fake)
    main.app.dependency_overrides[main.verify_token] = lambda: {"sub": "m@example.invalid", "plan": "scale"}
    try:
        res = TestClient(main.app).post("/ai/ask", json={"question": f"What did {BUYER} buy?", "context": {"extended": {"churn": {"churn_rate": 5, "top_at_risk": [{"customer_email": f"{BUYER_NAME} (#7)"}]}}}})
    finally:
        main.app.dependency_overrides.pop(main.verify_token, None)
    assert res.status_code == 200 and "churn_rate" in seen["user"]
    assert BUYER not in seen["user"] and BUYER_NAME not in seen["user"]


def test_memory_and_circle_receive_no_customer_from_live_figures():
    orders = _orders().assign(line_items=[[{"title": "Tee", "sku": "T", "quantity": 1, "price": "10"}]] * 6, financial_status="paid", fulfillment_status="fulfilled", refunded_amount=0, order_number="#1")
    live = profit_digest.compute_live_profit_and_cohorts(orders, None, [], [], shop_domain="s.myshopify.com", currency="USD")
    live["connected"] = True
    assert any(c["email"] == BUYER for c in live["customers"])  # the merchant still sees their own customer
    learned = ops_hq_v2.sync_living_memory_from_context(None, "pcd@example.invalid", live_profit=live, lang="en")
    shared = ops_circle.own_ratios({"live_profit": live})
    for out in (learned, shared):
        assert out and BUYER not in json.dumps(out, default=str) and BUYER_NAME not in json.dumps(out, default=str)
    with pytest.raises(ValueError):
        ops_hq_v2.upsert_coo_memory("pcd@example.invalid", "business_profile", "VIP", f"Call {BUYER}")


def test_documents_name_one_operator_and_match_the_code():
    for name in ("privacy.html", "legal.html", "support.html", "SECURITY.md"):
        text = _read(name)
        assert "Aurellia LLC" in text and "OPS Intelligence LLC" not in text, name
    assert "customer country" not in _read("privacy.html").lower()
    # Erased data stays in the daily encrypted backups (backup/ops_backup.py) for a while; every document says for how long.
    import ast
    kept = next(n.value.value for n in ast.parse(_read("backup/ops_backup.py")).body if isinstance(n, ast.Assign) and n.targets[0].id == "KEEP_DAYS")
    legal = _read("legal.html")
    for phrase in (f"normalde {kept} güne kadar", f"normally for up to {kept} days", f"in der Regel bis zu {kept} Tage"):
        assert legal.count(phrase) == 1, phrase
    assert f"normally for up to {kept} days" in _read("privacy.html") and f"up to {kept} days" in _read("SECURITY.md")
    assert "backups are encrypted" not in _read("legal.html") and "automated backups at rest" not in _read("SECURITY.md")
