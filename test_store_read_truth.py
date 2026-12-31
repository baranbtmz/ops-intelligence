"""What OPS says about a store's last read: the result of the customer query, its time, and orders with and without refunds."""
import re

import pytest
import requests

import main
from data_layer import ShopifyClient, ShopifyConfig, run_shopify_live_pipeline
from test_shopify_reconciliation import order, store


def _customer(n):
    return {"legacyResourceId": str(n), "firstName": "T", "lastName": str(n), "email": f"t{n}@example.test", "numberOfOrders": "0", "createdAt": "2026-05-24T21:13:44Z", "amountSpent": {"amount": "0"}}


def _read(monkeypatch, refuse=lambda q: False, more=False):
    def answer(self, q, v=None):
        if "FetchCustomers" in q:
            if refuse(q):
                raise requests.HTTPError("Shopify GraphQL error: This app is not approved")
            return {"customers": {"nodes": [_customer(n) for n in (1, 2, 3)], "pageInfo": {"hasNextPage": more, "endCursor": "x"}}}
        if "FetchOrders" in q:
            return {"orders": {"nodes": [order(1, 1)], "pageInfo": {}}}
        return {"shop": {"currencyCode": "USD"}, "products": {"nodes": [], "pageInfo": {}}}
    monkeypatch.setattr(ShopifyClient, "_graphql", answer)
    return run_shopify_live_pipeline(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1))


def test_the_customer_read_says_what_shopify_answered(monkeypatch):
    named = _read(monkeypatch)
    assert named["customers_read"] == "named" and len(named["raw_customers"]) == 3 and named["customers_auth_ok"]
    counts = _read(monkeypatch, refuse=lambda q: "email" in q)
    assert counts["customers_read"] == "counts_only" and len(counts["raw_customers"]) == 3 and counts["customers_auth_ok"]
    refused = _read(monkeypatch, refuse=lambda q: True)
    assert refused["customers_read"] == "refused" and refused["raw_customers"] == [] and refused["customers_auth_ok"] is False
    assert "customers" in _read(monkeypatch, more=True)["sync_status"]["cut_short"]


@pytest.mark.parametrize("refused", [False, True])
def test_the_screen_gets_the_last_read_and_its_time_not_the_granted_permission(monkeypatch, caplog, refused):
    report = _read(monkeypatch, refuse=lambda q: refused)
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda *a, **k: report)
    monkeypatch.setattr(main, "get_connected_shop", lambda *a, **k: {"domain": "s.myshopify.com", "access_token": "t", "scope": "read_orders,read_products,read_customers"})
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    with caplog.at_level("INFO"):
        read = main._compute_user_live_profit_sync(None, "o@example.test", force_refresh=True)["shopify_read"]
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    assert (read["domain"], read["customers"], read["customers_count"]) == ("s.myshopify.com", "refused" if refused else "named", None if refused else 3)
    assert read["at"].endswith("Z")
    line = next(r.getMessage() for r in caplog.records if "SHOPIFY_CUSTOMERS_READ" in r.getMessage())
    assert ("outcome=refused records=0" if refused else "outcome=named records=3") in line and "@" not in line


def test_saving_a_connection_is_not_a_sync_and_stored_times_are_utc():
    st = main.public_store({"platform": "shopify", "status": "connected", "scope": "read_customers", "connected_at": "2026-05-24T21:13:44.1", "updated_at": "2026-12-31T08:12:03.123456"})
    assert st["last_synced_at"] == "" and st["updated_at"] == "2026-12-31T08:12:03.123456Z" and st["connected_at"].endswith("Z")
    for known in ("2026-12-31T08:12:03Z", "2026-12-31T11:12:03+03:00"):
        assert main.public_store({"last_synced_at": known})["last_synced_at"] == known
    assert main.public_store({})["updated_at"] == "" and main.public_store({"connected_at": "2026-05-24"})["connected_at"] == "2026-05-24"


def test_all_orders_and_orders_that_were_not_refunded_are_two_numbers():
    """Baran's store on 31 December 2026: three orders in Shopify, one of them paid back in full."""
    back = order(3, 1.2, price=300)
    back.update(displayFinancialStatus="REFUNDED", totalRefundedSet={"shopMoney": {"amount": back["totalPriceSet"]["shopMoney"]["amount"]}})
    lp = store([order(1, 1.2, price=100), order(2, 1.2, price=200), back], [])
    pnl = lp["pnl"]
    assert (pnl["total_orders"], pnl["orders"], pnl["refunded_orders"], pnl["net_sales"]) == (3, 2, 1, 300)
    assert (lp["yesterday_pnl"]["total_orders"], lp["yesterday_pnl"]["orders"]) == (3, 2)
    day = lp["demand_forecast"]["daily_actuals"][-1]
    assert (day["total_orders"], day["orders"]) == (3, 2)
    channel = lp["channel_breakdown"][0]
    assert (channel["total_orders"], channel["orders"]) == (3, 2)


@pytest.mark.parametrize("lang,said", [("tr", "3 (2 iade edilmemiş)"), ("en", "3 (2 not refunded)"), ("de", "3 (2 nicht erstattet)")])
def test_a_sentence_names_both_order_numbers_only_when_they_differ(lang, said):
    from commerce_model import order_count
    assert order_count({"orders": 2, "total_orders": 3}, lang) == said
    assert order_count({"orders": 3, "total_orders": 3}, lang) == "3" and order_count({"orders": 3}, lang) == "3"
