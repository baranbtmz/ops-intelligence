"""The payment fee is what Shopify says it kept. Without that it is an estimate, and says so."""
import pytest
import requests

import data_layer
from data_layer import ShopifyClient, ShopifyConfig
from profit_digest import compute_live_profit_and_cohorts
from test_shopify_reconciliation import codes
from test_stock_and_shares import CFG, order

RATE = [{**CFG[0], "gateway_fee_pct": 2.9, "gateway_fee_fixed": 0.3}]


def pay(amount=None, kind="SALE", gateway="shopify_payments", status="SUCCESS", cur="USD"):
    return {"kind": kind, "status": status, "gateway": gateway, "fees": [] if amount is None else [{"amount": {"amount": str(amount), "currencyCode": cur}}]}


@pytest.mark.parametrize("done,fee", [
    ([pay(2.05)], 2.05),
    ([pay(kind="AUTHORIZATION"), pay(1.1, "CAPTURE"), pay(0.9, "CAPTURE")], 2.0),
    ([pay(9, status="FAILURE"), pay(2.05), pay(kind="REFUND")], 2.05),   # a refund returns no fee
    ([pay(gateway="gift_card"), pay(1.75)], 1.75),
    ([pay()], None),                                    # not stated yet
    ([pay(2.05), pay(gateway="paypal")], None),         # a part Shopify knows nothing about
    ([pay(gateway="manual")], None),
    ([pay(2.05, cur="EUR")], None),                     # never mixed with the store's currency
    ([pay(1)] * 20, None),                              # there may be more than were read
    ([], None),
])
def test_a_fee_counts_only_when_shopify_states_all_of_it(done, fee):
    assert data_layer._stated_fee({"currencyCode": "USD", "transactions": done}) == fee


def client(monkeypatch, orders, fees):
    c = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1))
    asked = []

    def answer(q, v=None):
        if "FetchPaymentFees" not in q:
            return {"orders": {"nodes": orders, "pageInfo": {}}}
        asked.append(v)
        if isinstance(fees, Exception):
            raise fees
        return {"orders": {"nodes": fees, "pageInfo": {}}}
    monkeypatch.setattr(c, "_graphql", answer)
    return c.fetch_orders(), asked


def result(raw):
    rows = []
    lp = compute_live_profit_and_cohorts(data_layer.DataTransformer.orders_to_dataframe(raw), None, RATE, [], shop_domain="s", currency="USD", order_rows=rows)
    return lp, {r["ref"]: r for r in rows}


OWN = {"paymentGatewayNames": ["shopify_payments"]}


def test_stated_fees_replace_the_rate_and_the_rest_stays_an_estimate(monkeypatch):
    orders = [{**order(1, 9, price=100), **OWN}, {**order(2, 8, price=100), "paymentGatewayNames": ["manual"]},
              {**order(3, 7, price=100, status="REFUNDED", refunded=100), **OWN}]
    raw, asked = client(monkeypatch, orders, [{"legacyResourceId": str(i), "currencyCode": "USD", "transactions": [p]} for i, p in ((1, pay(2.05)), (2, pay(gateway="manual")), (3, pay(1.95)))])
    lp, rows = result(raw)
    p = lp["pnl"]
    assert len(asked) == 1 and (p["total_gateway"], p["fees_stated"], p["fees_assumed"]) == (7.2, 4.0, 3.2)
    assert [rows[f"#{i}"]["fees_basis"] for i in (1, 2, 3)] == ["stated", "assumed", "stated"]
    assert "3.20 USD" in next(n for n in lp["data_notes"] if n["code"] == "fees_assumed")["en"]
    assert lp["channel_breakdown"][0]["total_fees"] == 7.2


def test_a_failed_fee_read_leaves_the_orders_and_the_estimate(monkeypatch):
    raw, asked = client(monkeypatch, [{**order(1, 9, price=100), **OWN}], requests.HTTPError("Shopify GraphQL error: no"))
    lp, _ = result(raw)
    assert len(asked) == 1 and lp["pnl"]["total_gateway"] == lp["pnl"]["fees_assumed"] == 3.2 and "fees_assumed" in codes(lp)


def test_a_store_without_shopify_payments_is_not_asked(monkeypatch):
    raw, asked = client(monkeypatch, [{**order(1, 9), "paymentGatewayNames": ["manual"]}], [])
    assert len(raw) == 1 and asked == []


def test_a_busy_shopify_is_waited_for(monkeypatch):
    class Answer:
        status_code, headers = 200, {}
        def __init__(self, body): self.body = body
        def json(self): return self.body
        def raise_for_status(self): pass
    busy = Answer({"errors": [{"message": "Throttled", "extensions": {"code": "THROTTLED"}}]})
    left, waits = [busy, Answer({"data": {"ok": 1}})], []
    monkeypatch.setattr(data_layer.requests, "post", lambda *a, **k: left.pop(0))
    monkeypatch.setattr(data_layer.time, "sleep", waits.append)
    c = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1))
    assert c._graphql("query") == {"ok": 1} and len(waits) == 1
