from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import jwt
import pytest
import requests
from fastapi.testclient import TestClient

import main
from data_layer import DataTransformer, ShopifyClient, ShopifyConfig


def _db_with_user(user_row):
    db = Mock()
    db.table.return_value = db
    db.select.return_value = db
    db.update.return_value = db
    db.eq.return_value = db
    db.execute.return_value = SimpleNamespace(data=[user_row] if user_row is not None else [])
    return db


def test_shopify_client_uses_graphql_only_for_orders_and_products(monkeypatch):
    client = ShopifyClient(ShopifyConfig(shop_domain="test.myshopify.com", access_token="tok", use_mock=False))
    assert client.graphql_url == "https://test.myshopify.com/admin/api/2026-01/graphql.json"

    orders_resp = Mock(status_code=200)
    orders_resp.json.return_value = {
        "data": {
            "orders": {
                "pageInfo": {"hasNextPage": False, "endCursor": None},
                "nodes": [{
                    "id": "gid://shopify/Order/101",
                    "legacyResourceId": "101",
                    "name": "#1001",
                    "createdAt": "2026-12-01T10:00:00Z",
                    "cancelledAt": None,
                    "displayFinancialStatus": "PAID",
                    "displayFulfillmentStatus": "FULFILLED",
                    "tags": ["vip"],
                    "totalPriceSet": {"shopMoney": {"amount": "120.00"}},
                    "subtotalPriceSet": {"shopMoney": {"amount": "110.00"}},
                    "totalShippingPriceSet": {"shopMoney": {"amount": "10.00"}},
                    "fulfillments": [{"createdAt": "2026-12-01T14:00:00Z"}],
                    "lineItems": {
                        "nodes": [{
                            "title": "Serum",
                            "quantity": 2,
                            "sku": "SRM-1",
                            "originalUnitPriceSet": {"shopMoney": {"amount": "55.00"}},
                            "product": {"id": "gid://shopify/Product/1", "legacyResourceId": "1"},
                            "variant": {"id": "gid://shopify/ProductVariant/11", "legacyResourceId": "11"},
                        }]
                    },
                }],
            }
        }
    }
    post_mock = Mock(return_value=orders_resp)
    monkeypatch.setattr("data_layer.requests.post", post_mock)
    orders = client.fetch_orders()
    assert len(orders) == 1
    assert orders[0]["name"] == "#1001"
    assert post_mock.call_args.args[0].endswith("/admin/api/2026-01/graphql.json")
    df = DataTransformer.orders_to_dataframe(orders)
    assert float(df.iloc[0]["total_price"]) == 120.0


def test_fetch_products_falls_back_when_inventory_cost_scope_denied(monkeypatch):
    client = ShopifyClient(ShopifyConfig(shop_domain="test.myshopify.com", access_token="tok", use_mock=False))
    err = requests.HTTPError("Shopify GraphQL error: Access denied for inventoryItem")
    fallback_page = {
        "products": {
            "pageInfo": {"hasNextPage": False, "endCursor": None},
            "nodes": [{
                "id": "gid://shopify/Product/2",
                "legacyResourceId": "2",
                "title": "Cream",
                "productType": "Skincare",
                "createdAt": "2026-12-01T00:00:00Z",
                "featuredMedia": None,
                "variants": {
                    "nodes": [{
                        "id": "gid://shopify/ProductVariant/22",
                        "legacyResourceId": "22",
                        "title": "Default Title",
                        "sku": "CRM-1",
                        "price": "35.00",
                        "inventoryQuantity": 8,
                        "media": {"nodes": []},
                    }]
                },
            }],
        }
    }
    graphql_mock = Mock(side_effect=[err, fallback_page])
    monkeypatch.setattr(client, "_graphql", graphql_mock)
    products = client.fetch_products()
    assert len(products) == 1
    assert products[0]["variants"][0]["cost"] is None


def test_fetch_shop_profile_uses_graphql(monkeypatch):
    resp = Mock(status_code=200)
    resp.json.return_value = {"data": {"shop": {"id": "gid://shopify/Shop/1", "name": "Aurellia"}}}
    post_mock = Mock(return_value=resp)
    monkeypatch.setattr(main.requests, "post", post_mock)
    profile = main.fetch_shop_profile("test.myshopify.com", "tok")
    assert profile["name"] == "Aurellia"
    assert post_mock.call_args.args[0].endswith("/graphql.json")


@pytest.mark.parametrize("plan", ["starter", "growth", "pro", "scale"])
def test_paid_plans_recognized_in_billing_state_and_handles(monkeypatch, plan):
    assert main.plan_from_shopify_handle(f"OPS {plan.title()}") == plan
    db = _db_with_user({"email": "u@example.invalid", "plan": plan, "stores": []})
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    state = main.get_user_billing_state("u@example.invalid")
    assert state["plan"] == plan
    assert state["billing_provider"] == "stripe"


def test_shopify_embedded_billing_never_returns_external_fallback(monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "client-id")
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "test-secret")
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setattr(main, "SHOPIFY_BILLING_MODE", "billing_api")
    monkeypatch.setattr(main, "SHOPIFY_BILLING_ENABLED", False)
    monkeypatch.setattr(main, "get_connected_shop", lambda *a: {"domain": "test-shop.myshopify.com", "access_token": "tok"})

    now = datetime.now(timezone.utc)
    session_token = jwt.encode(
        {
            "aud": "client-id",
            "iss": "https://test-shop.myshopify.com/admin",
            "dest": "https://test-shop.myshopify.com",
            "nbf": now,
            "exp": now + timedelta(minutes=1),
        },
        "test-secret",
        algorithm="HS256",
    )
    app_token = main.create_shopify_embedded_token("shopify-test-shop.myshopify.com@ops.local", "test-shop.myshopify.com")
    response = TestClient(main.app).post(
        "/shopify/app/billing",
        json={"shop": "test-shop.myshopify.com", "plan": "growth", "app_token": app_token},
        headers={"Authorization": "Bearer " + session_token},
    )
    assert response.status_code == 503
    assert "fallback_url" not in response.text


def test_sync_shopify_active_subscription_reads_graphql(monkeypatch):
    resp = Mock(status_code=200)
    resp.json.return_value = {
        "data": {
            "currentAppInstallation": {
                "activeSubscriptions": [{"id": "gid://shopify/AppSubscription/1", "name": "OPS Growth", "status": "ACTIVE"}]
            }
        }
    }
    monkeypatch.setattr(main.requests, "post", Mock(return_value=resp))
    marked = Mock()
    monkeypatch.setattr(main, "mark_shopify_billing", marked)
    plan = main.sync_shopify_active_subscription("u@example.invalid", "test-shop.myshopify.com", "tok")
    assert plan == "growth"
    marked.assert_called_once_with("u@example.invalid", "test-shop.myshopify.com", "growth", "active")


def test_embedded_oauth_callback_redirects_to_shopify_admin(monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "client-id")
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "test-secret")
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setattr(main, "verify_shopify_hmac", lambda *_: True)
    token_resp = Mock(status_code=200)
    token_resp.json.return_value = {"access_token": "shpat_test", "scope": "read_orders"}
    monkeypatch.setattr(main.requests, "post", Mock(return_value=token_resp))
    monkeypatch.setattr(main, "ensure_shopify_user", lambda *a: {"email": "shopify-test-shop.myshopify.com@ops.local"})

    state = main.create_shopify_state("shopify:test-shop.myshopify.com", "test-shop.myshopify.com", mode="embedded")
    response = TestClient(main.app).get(
        f"/shopify/callback?shop=test-shop.myshopify.com&code=abc&state={state}&hmac=ok",
        follow_redirects=False,
    )
    assert response.status_code in (302, 303, 307, 308)
    assert response.headers["location"] == "https://admin.shopify.com/store/test-shop/apps/client-id"


def test_manual_shopify_connect_and_manual_token_analysis_are_disabled(monkeypatch):
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    main.app.dependency_overrides[main.verify_token] = lambda: {"sub": "user@example.invalid", "plan": "starter"}
    monkeypatch.setattr(main, "get_supabase", lambda: _db_with_user({
        "email": "user@example.invalid",
        "plan": "starter",
        "analyses_this_month": 0,
        "stores": [],
    }))
    try:
        client = TestClient(main.app)
        connect_res = client.post("/shopify/connect/start", json={"shop": "test-shop.myshopify.com"})
        assert connect_res.status_code == 404

        analyze_res = client.post("/analysis/run", json={
            "use_mock": False,
            "platform": "shopify",
            "shopify_domain": "test-shop.myshopify.com",
            "shopify_token": "shpat_manual_token",
        })
        assert analyze_res.status_code == 400
    finally:
        main.app.dependency_overrides.clear()
