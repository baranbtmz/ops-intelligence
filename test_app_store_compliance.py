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
    assert client.graphql_url == "https://test.myshopify.com/admin/api/2026-10/graphql.json"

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
    assert post_mock.call_args.args[0].endswith("/admin/api/2026-10/graphql.json")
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
    expected = "growth" if plan == "pro" else plan
    assert main.plan_from_shopify_handle(f"OPS {plan.title()}") == expected
    db = _db_with_user({"email": "u@example.invalid", "plan": plan, "stores": []})
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    state = main.get_user_billing_state("u@example.invalid")
    assert state["plan"] == expected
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
    assert response.status_code == 409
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
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "test-client-id")
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "test-client-secret")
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
        # 2.3.1: a store this account does not hold is never installed from an address sent here.
        assert connect_res.status_code == 409 and connect_res.headers["x-ops-reason"] == "install_from_shopify"
        assert "install_url" not in connect_res.text

        analyze_res = client.post("/analysis/run", json={
            "use_mock": False,
            "platform": "shopify",
            "shopify_domain": "test-shop.myshopify.com",
            "shopify_token": "shpat_manual_token",
        })
        assert analyze_res.status_code == 400
    finally:
        main.app.dependency_overrides.clear()


def test_forgot_and_reset_password_flow_single_use(monkeypatch):
    from urllib.parse import parse_qs, urlparse
    import re

    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setattr(main, "FRONTEND_PUBLIC_URL", "https://opsintelligence.org")
    monkeypatch.setattr(main, "get_user_billing_state", lambda email: {"plan": "free", "billing_source": "free"})

    users = {
        "owner@example.com": {
            "email": "owner@example.com",
            "name": "Owner User",
            "plan": "free",
            "analyses_this_month": 0,
            "is_active": True,
            "password_hash": main.hash_password("oldpassword1"),
        }
    }

    class _FakeTable:
        def __init__(self):
            self._email = None
            self._updates = None

        def select(self, *_args):
            return self

        def update(self, updates):
            self._updates = updates
            return self

        def eq(self, _col, val):
            self._email = val
            return self

        def execute(self):
            class _Resp:
                def __init__(self, data):
                    self.data = data

            row = users.get(self._email)
            if self._updates is not None:
                if row:
                    row.update(self._updates)
                    return _Resp([dict(row)])
                return _Resp([])
            return _Resp([dict(row)] if row else [])

    class _FakeDB:
        def table(self, name):
            assert name == "users"
            return _FakeTable()

    sent_emails = []

    async def _fake_send_email(to_email, subject, html):
        sent_emails.append((to_email, subject, html))

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    monkeypatch.setattr(main, "send_email", _fake_send_email)

    client = TestClient(main.app)

    # Unknown email returns generic 200 without sending email
    unknown_res = client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
    assert unknown_res.status_code == 200
    assert sent_emails == []

    # Known email triggers reset link email
    forgot_res = client.post("/auth/forgot-password", json={"email": "owner@example.com"})
    assert forgot_res.status_code == 200
    assert len(sent_emails) == 1
    match = re.search(r'href="([^"]+)"', sent_emails[0][2])
    assert match is not None
    reset_url = match.group(1)
    assert reset_url.startswith("https://opsintelligence.org/app.html?")
    qs = parse_qs(urlparse(reset_url).query)
    assert qs.get("auth") == ["reset"]
    reset_token = qs["reset_token"][0]

    # Password reset token must not work as an API Bearer session token
    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {reset_token}"})
    assert me_res.status_code == 401

    # Complete password reset
    reset_res = client.post("/auth/reset-password", json={"token": reset_token, "new_password": "newpassword2"})
    assert reset_res.status_code == 200

    # Reusing the same reset token is rejected
    reuse_res = client.post("/auth/reset-password", json={"token": reset_token, "new_password": "thirdpassword3"})
    assert reuse_res.status_code == 400

    # Old password fails, new password logs in cleanly
    old_login = client.post("/auth/login", json={"email": "owner@example.com", "password": "oldpassword1"})
    assert old_login.status_code == 401
    new_login = client.post("/auth/login", json={"email": "owner@example.com", "password": "newpassword2"})
    assert new_login.status_code == 200
    assert new_login.json()["token"]


def test_public_fx_endpoint_normalizes_and_caches(monkeypatch):
    monkeypatch.setattr(main, "_FX_CACHE", {"data": None, "fetched_at": 0.0})

    class _FakeResp:
        status_code = 200

        def json(self):
            return {"base": "EUR", "date": "2026-12-12", "rates": {"USD": 1.08, "TRY": 38.5}}

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url):
            return _FakeResp()

    monkeypatch.setattr(main.httpx, "AsyncClient", _FakeAsyncClient)
    client = TestClient(main.app)
    res = client.get("/api/fx")
    assert res.status_code == 200
    body = res.json()
    assert body["date"] == "2026-12-12"
    assert body["rates"]["USD"] == 1.08
    assert body["rates"]["TRY"] == 38.5


def test_public_chat_endpoint_returns_answer(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-openai-key")
    captured = {}

    class _FakeChoice:
        message = type("Msg", (), {"content": "Starter plan is $19/month."})()

    class _FakeCompletions:
        def create(self, **kwargs):
            captured.update(kwargs)
            return type("Resp", (), {"choices": [_FakeChoice()]})()

    class _FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = type("Chat", (), {"completions": _FakeCompletions()})()

    import openai
    monkeypatch.setattr(openai, "OpenAI", _FakeOpenAI)

    client = TestClient(main.app)
    res = client.post("/api/chat", json={"messages": [{"role": "user", "content": "What plans exist?"}], "language": "en"})
    assert res.status_code == 200
    assert res.json()["answer"] == "Starter plan is $19/month."
    assert any(m["content"] == "What plans exist?" for m in captured["messages"])


def test_admin_customers_requires_admin_and_returns_metrics(monkeypatch):
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setenv("ADMIN_EMAILS", "founder@example.com")

    users_rows = [
        {
            "id": 1,
            "email": "merchant@example.com",
            "name": "Merchant Co",
            "plan": "growth",
            "created_at": "2026-10-01T10:00:00Z",
            "analyses_this_month": 4,
            "last_analysis": "2026-12-10T12:00:00Z",
            "is_active": True,
            "password_hash": "secret-hash-must-not-leak",
            "stores": [
                {
                    "platform": "shopify",
                    "domain": "merchant-shop.myshopify.com",
                    "status": "connected",
                    "access_token": "shpat_secret_must_not_leak",
                    "connected_at": "2026-10-02T10:00:00Z",
                    "billing_provider": "shopify",
                    "billing_status": "active",
                    "billing_plan": "growth",
                    "billing_updated_at": "2026-11-01T09:00:00Z",
                    "scope": "read_orders,read_products",
                }
            ],
        },
        {
            "id": 2,
            "email": "stripeuser@example.com",
            "name": "Stripe SaaS",
            "plan": "starter",
            "created_at": "2026-11-15T08:00:00Z",
            "analyses_this_month": 1,
            "last_analysis": None,
            "is_active": True,
            "stores": [],
        },
    ]

    class _FakeAdminTable:
        def select(self, *_args):
            return self

        def execute(self):
            return type("Resp", (), {"data": users_rows})()

    class _FakeAdminDB:
        def table(self, name):
            assert name == "users"
            return _FakeAdminTable()

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeAdminDB())
    monkeypatch.setattr(main, "_fetch_stripe_subscriptions_by_email", lambda: {
        "stripeuser@example.com": {
            "subscription_id": "sub_123",
            "status": "active",
            "plan": "starter",
            "created_at": "2026-11-20T00:00:00Z",
            "current_period_end": "2026-12-20T00:00:00Z",
            "cancel_at_period_end": False,
        }
    })

    client = TestClient(main.app)

    # Non-admin receives 403
    non_admin_token = main.create_token("merchant@example.com", "growth")
    denied = client.get("/admin/customers", headers={"Authorization": f"Bearer {non_admin_token}"})
    assert denied.status_code == 403

    # Empty ADMIN_EMAILS rejects everyone
    monkeypatch.setenv("ADMIN_EMAILS", "")
    admin_token = main.create_token("founder@example.com", "scale")
    denied_empty = client.get("/admin/customers", headers={"Authorization": f"Bearer {admin_token}"})
    assert denied_empty.status_code == 403

    # Admin gets sanitized customer list & accurate summary
    monkeypatch.setenv("ADMIN_EMAILS", "founder@example.com")
    res = client.get("/admin/customers", headers={"Authorization": f"Bearer {admin_token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["total_customers"] == 2
    assert body["summary"]["paid_customers"] == 2
    assert body["summary"]["shopify_paid"] == 1
    assert body["summary"]["stripe_paid"] == 1
    assert body["summary"]["connected_shops"] == 1
    dumped = str(body)
    assert "shpat_secret_must_not_leak" not in dumped
    assert "secret-hash-must-not-leak" not in dumped

    by_email = {c["email"]: c for c in body["customers"]}
    assert by_email["merchant@example.com"]["billing_channel"] == "shopify"
    assert by_email["merchant@example.com"]["purchased_at"] == "2026-11-01T09:00:00Z"
    assert by_email["merchant@example.com"]["tenure_days"] >= 0
    assert by_email["stripeuser@example.com"]["billing_channel"] == "stripe"
    assert by_email["stripeuser@example.com"]["purchased_at"] == "2026-11-20T00:00:00Z"


def test_login_returns_is_admin_flag(monkeypatch):
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setenv("ADMIN_EMAILS", "founder@example.com")

    pw_hash = main.hash_password("StrongPass123!")
    rows_by_email = {
        "founder@example.com": {"email": "founder@example.com", "name": "Founder", "plan": "scale", "password_hash": pw_hash, "is_active": True, "stores": []},
        "merchant@example.com": {"email": "merchant@example.com", "name": "Merchant", "plan": "free", "password_hash": pw_hash, "is_active": True, "stores": []},
    }

    class _FakeLoginTable:
        def __init__(self):
            self._email = ""

        def select(self, *_args):
            return self

        def eq(self, col, val):
            if col == "email":
                self._email = val
            return self

        def execute(self):
            row = rows_by_email.get(self._email)
            return type("Resp", (), {"data": [row] if row else []})()

    class _FakeLoginDB:
        def table(self, name):
            assert name == "users"
            return _FakeLoginTable()

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeLoginDB())

    client = TestClient(main.app)
    res_admin = client.post("/auth/login", json={"email": "founder@example.com", "password": "StrongPass123!"})
    assert res_admin.status_code == 200
    assert res_admin.json()["user"]["is_admin"] is True

    res_user = client.post("/auth/login", json={"email": "merchant@example.com", "password": "StrongPass123!"})
    assert res_user.status_code == 200
    assert res_user.json()["user"]["is_admin"] is False


def test_expanded_plans_and_new_workspace_ai_modes(monkeypatch):
    # Starter stays unchanged; Growth & Scale carry richer capabilities
    assert main.PLANS["starter"]["price"] == 19
    assert main.PLANS["starter"]["max_stores"] == 1
    assert main.PLANS["starter"]["max_orders"] == 1000
    assert main.PLANS["growth"]["max_stores"] == 3
    assert main.PLANS["growth"]["forecast"] is True
    assert main.PLANS["scale"]["max_stores"] == 10
    assert main.PLANS["scale"]["priority_support"] is True

    monkeypatch.setenv("OPENAI_API_KEY", "test-openai-key")
    called_modes = []

    class _FakeCompletions:
        def create(self, **kwargs):
            called_modes.append(kwargs["messages"][0]["content"])
            msg = type("Msg", (), {"content": '{"headline": "Ok", "unit_margin_pct": "44%"}'})()
            choice = type("Choice", (), {"message": msg})()
            return type("Resp", (), {"choices": [choice]})()

    class _FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = type("Chat", (), {"completions": _FakeCompletions()})()

    import openai
    monkeypatch.setattr(openai, "OpenAI", _FakeOpenAI)

    client = TestClient(main.app)
    for mode in ("action_plan", "pricing_optimizer", "cashflow_guard", "cohort_campaign", "ad_roas_coach", "risk_radar", "report_narrative"):
        res = client.post("/api/ai/workspace", json={"mode": mode, "payload": {"revenue": "10000"}, "language": "tr"})
        assert res.status_code == 200
        assert res.json()["mode"] == mode
        assert res.json()["result"]["headline"] == "Ok"
    assert len(called_modes) == 7


def test_admin_manage_customer_and_enriched_summary(monkeypatch):
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setenv("ADMIN_EMAILS", "founder@example.com")

    updates_made = []
    users_rows = [
        {"id": 1, "email": "c1@example.com", "name": "C1", "plan": "growth", "created_at": "2026-11-01T00:00:00Z", "stores": [], "analyses_this_month": 9, "is_active": True}
    ]

    class _FakeTable:
        def __init__(self):
            self._upd = None

        def select(self, *_args):
            return self

        def eq(self, *_args):
            return self

        def update(self, payload):
            self._upd = payload
            updates_made.append(payload)
            return self

        def execute(self):
            return type("Resp", (), {"data": users_rows})()

    class _FakeDB:
        def table(self, name):
            assert name == "users"
            return _FakeTable()

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    monkeypatch.setattr(main, "_fetch_stripe_subscriptions_by_email", lambda: {})

    client = TestClient(main.app)
    adm_tok = main.create_token("founder@example.com", "scale")
    usr_tok = main.create_token("c1@example.com", "growth")

    res_summary = client.get("/admin/customers", headers={"Authorization": f"Bearer {adm_tok}"})
    assert res_summary.status_code == 200
    s = res_summary.json()["summary"]
    assert s["mrr_usd"] == 0  # a plan without a payment record is not revenue
    assert s["plan_breakdown"]["growth"] == 1

    denied = client.post("/admin/customers/manage", headers={"Authorization": f"Bearer {usr_tok}"}, json={"email": "c1@example.com", "plan": "scale"})
    assert denied.status_code == 403

    ok = client.post(
        "/admin/customers/manage",
        headers={"Authorization": f"Bearer {adm_tok}"},
        json={"email": "c1@example.com", "plan": "scale", "reset_analyses": True, "is_active": False},
    )
    assert ok.status_code == 200
    assert updates_made[-1] == {"plan": "scale", "is_active": False, "analyses_this_month": 0, "bonus_used_this_month": 0}


def test_refresh_shopify_store_falls_back_to_valid_legacy_offline_token(monkeypatch):
    store = {"platform": "shopify", "domain": "legacy.myshopify.com", "access_token": "shpat_legacy_valid", "status": "connected"}
    monkeypatch.setattr(main, "get_supabase", lambda: _db_with_user({"email": "owner@example.com", "plan": "growth", "stores": [store]}))

    def _fake_post(url, **_kwargs):
        if "/admin/oauth/access_token" in url:
            resp = Mock(status_code=400)
            resp.json.return_value = {"error": "invalid_request"}
            return resp
        resp = Mock(status_code=200)
        resp.json.return_value = {"data": {"shop": {"id": "gid://shopify/Shop/1"}}}
        return resp

    monkeypatch.setattr(main.requests, "post", _fake_post)
    result = main.refresh_shopify_store("owner@example.com", store)
    assert result["access_token"] == "shpat_legacy_valid"


def test_downgrade_plan_and_14_day_refund_flows(monkeypatch):
    import stripe
    from types import SimpleNamespace

    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_123")
    monkeypatch.setenv("STRIPE_PRICE_STARTER", "price_starter")
    monkeypatch.setenv("STRIPE_PRICE_GROWTH", "price_growth")
    monkeypatch.setenv("ADMIN_EMAILS", "")

    state = {"plan": "scale", "refund_rows": []}

    class _FakeTable:
        def __init__(self, name="users"):
            self._name = name
            self._updates = None
            self._insert = None

        def select(self, *_a):
            return self

        def insert(self, payload):
            self._insert = payload
            return self

        def update(self, u):
            self._updates = u
            return self

        def eq(self, *_a):
            return self

        def neq(self, *_a):
            return self

        def in_(self, *_a):
            return self

        def order(self, *_a, **_kw):
            return self

        def limit(self, *_a):
            return self

        def execute(self):
            if self._name == "refund_requests":
                if self._insert is not None:
                    row = {"id": len(state["refund_rows"]) + 1, **self._insert}
                    state["refund_rows"].append(row)
                    return SimpleNamespace(data=[row])
                if self._updates is not None and state["refund_rows"]:
                    state["refund_rows"][0].update(self._updates)
                    return SimpleNamespace(data=[state["refund_rows"][0]])
                return SimpleNamespace(data=list(state["refund_rows"]))
            if self._updates and "plan" in self._updates:
                state["plan"] = self._updates["plan"]
                return SimpleNamespace(data=[{"email": "saas@example.com", "plan": state["plan"]}])
            return SimpleNamespace(data=[{"email": "saas@example.com", "plan": state["plan"], "stores": []}])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    monkeypatch.setattr(stripe.Customer, "list", Mock(return_value=SimpleNamespace(data=[SimpleNamespace(id="cus_1")])))
    sub_obj = SimpleNamespace(
        id="sub_1",
        current_period_start=int(main.time.time()) - 86400,
        current_period_end=int(main.time.time()) + 29 * 86400,
        schedule=None,
        items=SimpleNamespace(data=[SimpleNamespace(id="si_1", price=SimpleNamespace(id="price_scale"))]),
    )
    monkeypatch.setattr(stripe.Subscription, "list", Mock(side_effect=[
        SimpleNamespace(data=[sub_obj], has_more=False),
        SimpleNamespace(data=[], has_more=False),
        SimpleNamespace(data=[sub_obj], has_more=False),
        SimpleNamespace(data=[], has_more=False),
        SimpleNamespace(data=[sub_obj], has_more=False),
        SimpleNamespace(data=[], has_more=False),
    ]))
    mod_mock = Mock()
    cancel_mock = Mock()
    refund_mock = Mock()
    sched_create_mock = Mock(return_value=SimpleNamespace(id="sub_sched_1"))
    sched_mod_mock = Mock()
    monkeypatch.setattr(stripe.Subscription, "modify", mod_mock)
    monkeypatch.setattr(stripe.Subscription, "cancel", cancel_mock)
    monkeypatch.setattr(stripe.Refund, "create", refund_mock)
    monkeypatch.setattr(stripe.SubscriptionSchedule, "create", sched_create_mock)
    monkeypatch.setattr(stripe.SubscriptionSchedule, "modify", sched_mod_mock)
    monkeypatch.setattr(stripe.Charge, "list", Mock(return_value=SimpleNamespace(data=[
        SimpleNamespace(id="ch_1", paid=True, refunded=False, amount=9900, currency="usd", created=int(main.time.time()) - 86400)
    ])))

    client = TestClient(main.app)
    tok = main.create_token("saas@example.com", "scale")

    # Paid downgrade from scale -> starter schedules change at period end without dropping plan early
    r_down = client.post("/payments/change-plan", json={"plan": "starter"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_down.status_code == 200
    down_body = r_down.json()
    assert down_body["scheduled_downgrade"] is True
    assert down_body["plan"] == "scale"
    assert down_body["scheduled_plan"] == "starter"
    assert state["plan"] == "scale"
    sched_create_mock.assert_called_once_with(from_subscription="sub_1")
    sched_mod_mock.assert_called_once()
    mod_mock.assert_not_called()

    # Downgrade to free schedules end-of-period cancellation without dropping plan early
    r_free = client.post("/payments/change-plan", json={"plan": "free"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_free.status_code == 200
    assert r_free.json()["cancel_at_period_end"] is True
    assert state["plan"] == "scale"

    # Refund within 14 days queues a founder-approval request instead of auto-refunding Stripe
    r_ref = client.post("/payments/refund", json={"reason": "Testing refund"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_ref.status_code == 200
    ref_body = r_ref.json()
    assert ref_body["queued"] is True
    assert ref_body["pending_approval"] is True
    assert ref_body["refunded"] is False
    assert state["plan"] == "scale"
    refund_mock.assert_not_called()
    cancel_mock.assert_not_called()

    # Founder approval executes actual Stripe refund, cancels subscription, and sets plan to free
    monkeypatch.setenv("ADMIN_EMAILS", "founder@example.com")
    admin_tok = main.create_token("founder@example.com", "scale")
    r_app = client.post(
        "/admin/customers/refund-approve",
        json={"request_id": state["refund_rows"][0]["id"], "email": "saas@example.com", "action": "approve"},
        headers={"Authorization": f"Bearer {admin_tok}"},
    )
    assert r_app.status_code == 200
    assert r_app.json()["refunded"] is True
    assert state["plan"] == "free"
    refund_mock.assert_called_once()
    cancel_mock.assert_called_once_with("sub_1")

    # Even if a Stripe subscriber later connected a Shopify store (without Shopify Billing active), queue still works
    monkeypatch.setattr(main, "get_user_billing_state", lambda _email: {
        "plan": "starter",
        "billing_provider": "stripe",
        "shopify_billing_active": False,
        "is_locked_to_shopify": True,
        "has_shopify_store": True,
    })
    stripe.Subscription.list = Mock(side_effect=[
        SimpleNamespace(data=[sub_obj], has_more=False),
        SimpleNamespace(data=[], has_more=False),
    ])
    r_hybrid = client.post("/payments/refund", json={"reason": "Hybrid refund"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_hybrid.status_code == 200
    assert r_hybrid.json()["queued"] is True
    assert r_hybrid.json()["pending_approval"] is True
    assert r_hybrid.json()["refunded"] is False


def test_workspace_ai_parse_entry_returns_structured_json(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-openai-key")

    class _FakeChoice:
        message = type("Msg", (), {"content": '{"description":"Meta Ads","type":"expense","amount":4500,"currency":"TRY"}'})()

    class _FakeCompletions:
        def create(self, **_kwargs):
            return type("Resp", (), {"choices": [_FakeChoice()]})()

    class _FakeOpenAI:
        def __init__(self, **_kwargs):
            self.chat = type("Chat", (), {"completions": _FakeCompletions()})()

    import openai
    monkeypatch.setattr(openai, "OpenAI", _FakeOpenAI)

    client = TestClient(main.app)
    res = client.post("/api/ai/workspace", json={"mode": "parse_entry", "payload": {"text": "4500 TL Meta reklami"}, "language": "tr"})
    assert res.status_code == 200
    assert res.json()["result"]["amount"] == 4500
    assert res.json()["result"]["type"] == "expense"


def test_welcome_email_and_referral_reward_on_checkout(monkeypatch):
    import stripe
    from types import SimpleNamespace

    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test")
    sent_emails = []
    monkeypatch.setattr(main, "send_email", lambda to, subj, html: sent_emails.append((to, subj, html)) or True)

    users = {
        "referrer@example.com": {"email": "referrer@example.com", "name": "Ref User", "plan": "growth", "referral_code": "OPS-REF1", "bonus_analyses": 0},
        "friend@example.com": {"email": "friend@example.com", "name": "Friend User", "plan": "free", "referred_by": "OPS-REF1", "bonus_analyses": 0},
    }
    referrals = [
        {"id": 1, "referrer_email": "referrer@example.com", "referred_email": "friend@example.com", "referral_code": "OPS-REF1", "reward_granted": False},
    ]

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._updates = None
            self._inserts = None

        def select(self, *_a):
            return self

        def update(self, u):
            self._updates = u
            return self

        def insert(self, payload):
            self._inserts = payload
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def limit(self, *_a):
            return self

        def execute(self):
            if self._name == "users":
                em = self._filters.get("email")
                row = users.get(em)
                if not row:
                    return SimpleNamespace(data=[])
                if self._updates:
                    row.update(self._updates)
                return SimpleNamespace(data=[dict(row)])
            if self._name == "referrals":
                if self._updates:
                    for r in referrals:
                        if all(r.get(k) == v for k, v in self._filters.items()):
                            r.update(self._updates)
                    return SimpleNamespace(data=referrals)
                rows = [dict(r) for r in referrals if all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=rows)
            return SimpleNamespace(data=[])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    event = {
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "customer_email": "friend@example.com",
                "metadata": {"email": "friend@example.com", "plan": "starter"},
            }
        },
    }
    monkeypatch.setattr(stripe.Webhook, "construct_event", lambda *_a, **_kw: event)

    client = TestClient(main.app)
    r = client.post("/payments/webhook", content=b"{}", headers={"stripe-signature": "sig"})
    assert r.status_code == 200
    assert users["friend@example.com"]["plan"] == "starter"
    assert users["referrer@example.com"]["bonus_analyses"] == 15
    assert referrals[0]["reward_granted"] is True
    assert len(sent_emails) >= 1
    assert any("ops-logo-dark.png" in html for _to, _subj, html in sent_emails)


def test_feedback_microtask_awards_bonus_once_and_referrals_me(monkeypatch, tmp_path):
    from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB
    community = SQLiteSupabaseDB(str(tmp_path / "community.db"))  # members, notices and the reward ledger use the real schema
    from types import SimpleNamespace

    users = {
        "builder@example.com": {"email": "builder@example.com", "name": "Builder", "plan": "starter", "bonus_analyses": 0, "referral_code": "OPS-BLDR"},
    }
    fb_rows = []
    ref_rows = []

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._updates = None
            self._inserts = None

        def select(self, *_a):
            return self

        def update(self, u):
            self._updates = u
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def limit(self, *_a):
            return self

        def order(self, *_a, **_kw):
            return self

        def execute(self):
            if self._name == "users":
                em = self._filters.get("email")
                row = users.get(em)
                if not row:
                    return SimpleNamespace(data=[])
                if self._updates:
                    row.update(self._updates)
                return SimpleNamespace(data=[dict(row)])
            if self._name == "feedback_submissions":
                if self._inserts is not None:
                    row = {"id": len(fb_rows) + 1, **self._inserts}
                    fb_rows.append(row)
                    return SimpleNamespace(data=[row])
                rows = [dict(r) for r in fb_rows if all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=rows)
            if self._name == "referrals":
                rows = [dict(r) for r in ref_rows if all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=rows)
            return SimpleNamespace(data=[])

    class _FakeDB:
        def table(self, name):
            return community.table(name) if name.startswith(("ops_circle", "ops_reward")) else _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    tok = main.create_token("builder@example.com", "starter")
    client = TestClient(main.app)

    r1 = client.post(
        "/feedback",
        json={"kind": "task", "category": "microtask", "task_id": "mt_ai_workflow", "title": "mt_ai_workflow", "message": "More daily margin alerts please."},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r1.status_code == 200
    assert r1.json()["bonus_awarded"] == 5
    assert r1.json()["bonus_analyses"] == 5

    # Repeating same task_id must not double-award
    r2 = client.post(
        "/feedback",
        json={"kind": "task", "category": "microtask", "task_id": "mt_ai_workflow", "title": "mt_ai_workflow", "message": "Duplicate attempt."},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r2.status_code == 200
    assert r2.json()["bonus_awarded"] == 0
    assert r2.json()["bonus_analyses"] == 5

    r_ref = client.get("/referrals/me", headers={"Authorization": f"Bearer {tok}"})
    assert r_ref.status_code == 200
    assert r_ref.json()["referral_code"] == "OPS-BLDR"
    assert r_ref.json()["bonus_analyses"] == 5


def test_five_mturk_self_service_mechanisms_end_to_end(monkeypatch, tmp_path):
    from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB
    community = SQLiteSupabaseDB(str(tmp_path / "community.db"))  # members, notices and the reward ledger use the real schema
    from types import SimpleNamespace

    monkeypatch.setenv("OPENAI_API_KEY", "test-openai-key")
    sent_alerts = []

    async def _fake_mail(to, subj, html):
        sent_alerts.append((to, subj, html))
        return True

    monkeypatch.setattr(main, "send_email", _fake_mail)

    tables = {
        "users": {
            "author@example.com": {"email": "author@example.com", "name": "Author", "plan": "scale", "bonus_analyses": 0},
            "peer1@example.com": {"email": "peer1@example.com", "name": "Peer One", "plan": "scale", "bonus_analyses": 0},
            "peer2@example.com": {"email": "peer2@example.com", "name": "Peer Two", "plan": "scale", "bonus_analyses": 0},
        },
        "feedback_submissions": [
            {
                "id": 101,
                "user_email": "author@example.com",
                "user_name": "Author",
                "kind": "task",
                "task_id": "mt_ai_workflow",
                "message": "Daily margin breakdown with shipping deduction.",
                "peer_status": "pending",
                "helpful_votes": 0,
                "unhelpful_votes": 0,
                "peer_reward_granted": False,
                "peer_voters": [],
            }
        ],
        "community_templates": [],
        "workspace_ai_memory": [],
        "automation_rules": [],
        "ops_user_state": [],
        "community_questions": [],
        "community_answers": [],
    }

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._updates = None
            self._inserts = None
            self._delete = False

        def select(self, *_a):
            return self

        def update(self, u):
            self._updates = u
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def delete(self):
            self._delete = True
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def limit(self, *_a):
            return self

        def order(self, *_a, **_kw):
            return self

        def execute(self):
            if self._name == "users":
                em = self._filters.get("email")
                row = tables["users"].get(em)
                if not row:
                    return SimpleNamespace(data=[])
                if self._updates:
                    row.update(self._updates)
                return SimpleNamespace(data=[dict(row)])

            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            if self._updates is not None:
                updated = []
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                        updated.append(dict(r))
                return SimpleNamespace(data=updated)
            rows = [dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())]
            return SimpleNamespace(data=rows)

    class _FakeDB:
        def table(self, name):
            return community.table(name) if name.startswith(("ops_circle", "ops_reward")) else _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())

    captured_prompts = []

    class _FakeChoice:
        message = type("Msg", (), {"content": '{"headline":"OK","score":88,"risks":["a","b"],"savings":["c","d"],"action":"go"}'})()

    class _FakeCompletions:
        def create(self, **kwargs):
            captured_prompts.append(kwargs.get("messages", []))
            return type("Resp", (), {"choices": [_FakeChoice()]})()

    class _FakeOpenAI:
        def __init__(self, **_kwargs):
            self.chat = type("Chat", (), {"completions": _FakeCompletions()})()

    import openai
    monkeypatch.setattr(openai, "OpenAI", _FakeOpenAI)

    client = TestClient(main.app)
    tok_author = main.create_token("author@example.com", "growth")
    tok_p1 = main.create_token("peer1@example.com", "starter")
    tok_p2 = main.create_token("peer2@example.com", "starter")

    # 1. Peer Review Queue + Auto-approval on 2 helpful votes
    q = client.get("/cobuild/peer-queue", headers={"Authorization": f"Bearer {tok_p1}"})
    assert q.status_code == 200 and len(q.json()["items"]) == 1
    pr1 = client.post("/cobuild/peer-review", json={"submission_id": 101, "decision": "helpful"}, headers={"Authorization": f"Bearer {tok_p1}"})
    assert pr1.status_code == 200 and pr1.json()["reviewer_bonus"] == 2
    pr2 = client.post("/cobuild/peer-review", json={"submission_id": 101, "decision": "helpful"}, headers={"Authorization": f"Bearer {tok_p2}"})
    assert pr2.status_code == 200 and pr2.json()["peer_status"] == "approved" and pr2.json()["author_bonus_granted"] == 5
    assert tables["users"]["author@example.com"]["bonus_analyses"] == 5

    # 2. UGC Templates Marketplace & +10 Clone Reward
    t_pub = client.post(
        "/cobuild/templates",
        json={"kind": "layout", "title": "Emerald Focus", "description": "Clean layout", "payload_json": {"theme": "emerald"}},
        headers={"Authorization": f"Bearer {tok_author}"},
    )
    assert t_pub.status_code == 200
    tpl_id = t_pub.json()["template"]["id"]
    t_clone = client.post(f"/cobuild/templates/{tpl_id}/clone", json={}, headers={"Authorization": f"Bearer {tok_p1}"})
    assert t_clone.status_code == 200 and t_clone.json()["author_rewarded"] is True and t_clone.json()["clones_count"] == 1
    assert tables["users"]["author@example.com"]["bonus_analyses"] == 15

    # 3. Human-in-the-Loop AI Memory injected into /api/ai/workspace
    mem = client.post(
        "/cobuild/ai-memory",
        json={"context_key": "finance_audit", "feedback_type": "edited", "user_correction": "Always deduct 18% VAT."},
        headers={"Authorization": f"Bearer {tok_author}"},
    )
    assert mem.status_code == 200 and mem.json()["bonus_analyses"] == 16
    ai_res = client.post(
        "/api/ai/workspace",
        json={"mode": "finance_audit", "payload": {"revenue": 1000}, "language": "en"},
        headers={"Authorization": f"Bearer {tok_author}"},
    )
    assert ai_res.status_code == 200
    assert "Always deduct 18% VAT." in captured_prompts[-1][0]["content"]

    # 4. No-Code If-Then Automation Builder & Evaluator
    ar = client.post(
        "/cobuild/automations",
        json={"name": "Margin Alert", "metric": "profit_margin", "operator": "<", "threshold": 20, "action_type": "email_alert"},
        headers={"Authorization": f"Bearer {tok_author}"},
    )
    assert ar.status_code == 200
    ev = client.post("/cobuild/automations/evaluate", json={"profit_margin": 14.5}, headers={"Authorization": f"Bearer {tok_author}"})
    assert ev.status_code == 200 and len(ev.json()["triggered"]) == 1
    assert len(sent_alerts) == 1

    # 5. Peer Q&A Bounty Pool
    q_post = client.post("/cobuild/qa/questions", json={"title": "How to calculate net ROAS?", "body": "Do you include returns?"}, headers={"Authorization": f"Bearer {tok_author}"})
    assert q_post.status_code == 200
    qid = q_post.json()["question"]["id"]
    a_post = client.post(f"/cobuild/qa/questions/{qid}/answers", json={"body": "Yes, subtract refunds and shipping before ROAS."}, headers={"Authorization": f"Bearer {tok_p1}"})
    assert a_post.status_code == 200
    aid = a_post.json()["answer"]["id"]
    acc = client.post(f"/cobuild/qa/answers/{aid}/accept", json={}, headers={"Authorization": f"Bearer {tok_author}"})
    assert acc.status_code == 200 and acc.json()["status"] == "solved" and acc.json()["bounty_granted"] == 5
    # peer1 had +2 from peer review +5 from Q&A bounty = 7
    assert tables["users"]["peer1@example.com"]["bonus_analyses"] == 7


def test_anonymous_benchmark_consent_reference_and_k_anonymity(monkeypatch):
    from types import SimpleNamespace

    tables = {
        "users": {
            "shop1@example.com": {"email": "shop1@example.com", "name": "Shop 1", "plan": "growth", "bonus_analyses": 0},
        },
        "store_benchmarks": [],
        "analyses": [],
        "feedback_submissions": [],
        "ops_reward_ledger": [],
        "community_questions": [
            {"id": 1, "title": "How to reduce iade / refund rate?", "status": "open", "bounty_analyses": 5, "author_name": "Peer"},
        ],
        "community_templates": [
            {"id": 1, "title": "Margin Guard Layout", "kind": "layout", "description": "Reduce refund losses", "clones_count": 3, "author_name": "Peer"},
        ],
    }

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._updates = None
            self._inserts = None
            self._delete = False

        def select(self, *_a):
            return self

        def update(self, u):
            self._updates = u
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def delete(self):
            self._delete = True
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def limit(self, *_a):
            return self

        def order(self, *_a, **_kw):
            return self

        def execute(self):
            if self._name == "users":
                em = self._filters.get("email")
                row = tables["users"].get(em)
                if not row:
                    return SimpleNamespace(data=[])
                if self._updates:
                    row.update(self._updates)
                return SimpleNamespace(data=[dict(row)])
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            if self._updates is not None:
                updated = []
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                        updated.append(dict(r))
                return SimpleNamespace(data=updated)
            rows = [dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())]
            return SimpleNamespace(data=rows)

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    tok = main.create_token("shop1@example.com", "growth")
    client = TestClient(main.app)

    # Reject opt-in without explicit consent checkbox
    r_bad = client.post(
        "/cobuild/benchmark/consent",
        json={"consent_accepted": False, "industry": "fashion", "revenue_band": "5k_25k", "profit_margin": 18, "repeat_rate": 22, "refund_rate": 14, "ad_spend_ratio": 25},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_bad.status_code == 400

    # Anti-gaming rejects impossible/inflated self-reported numbers
    r_fake = client.post(
        "/cobuild/benchmark/consent",
        json={"consent_accepted": True, "industry": "fashion", "revenue_band": "5k_25k", "profit_margin": 70, "repeat_rate": 80, "refund_rate": 0, "ad_spend_ratio": 35},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_fake.status_code == 400

    # Valid explicit consent grants +5 once and stays in industry_reference mode while <5 stores exist
    r_ok = client.post(
        "/cobuild/benchmark/consent",
        json={"consent_accepted": True, "industry": "fashion", "revenue_band": "5k_25k", "profit_margin": 18, "repeat_rate": 22, "refund_rate": 14, "ad_spend_ratio": 25},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_ok.status_code == 200
    body1 = r_ok.json()
    assert body1["opted_in"] is True and body1["bonus_awarded"] == 5
    assert body1["comparison"]["source"] == "industry_reference"
    assert body1["comparison"]["metric_cards"][0]["peer_avg"] is None
    assert body1["league_counts"] is None

    # Once 5 others opt in, hybrid live peer pool + league counts activate without leaking emails
    for i in range(2, 7):
        tables["store_benchmarks"].append({
            "id": i, "user_email": f"secret{i}@example.com", "consent_given": True, "industry": "fashion",
            "revenue_band": "5k_25k", "profit_margin": 26, "repeat_rate": 30, "refund_rate": 8, "ad_spend_ratio": 20, "benchmark_score": 70,
        })

    r_hyb = client.get("/cobuild/benchmark?industry=fashion", headers={"Authorization": f"Bearer {tok}"})
    assert r_hyb.status_code == 200
    body2 = r_hyb.json()
    assert body2["comparison"]["source"] == "hybrid"
    assert body2["comparison"]["peer_count"] == 5
    assert body2["comparison"]["metric_cards"][0]["peer_avg"] is not None
    assert body2["league_counts"] is not None
    assert "secret2@example.com" not in str(body2)
    assert len(body2["matched_qa"]) >= 1

    # Moderation blocks external links & report endpoint records flag
    r_spam = client.post("/cobuild/qa/questions", json={"title": "Buy cheap links", "body": "Visit https://spam.example.com right now"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_spam.status_code == 400
    r_rep = client.post("/cobuild/report", json={"target_type": "question", "target_id": 1, "reason": "Spam"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_rep.status_code == 200

    # Withdrawing consent deletes row completely
    r_wd = client.post("/cobuild/benchmark/withdraw", json={}, headers={"Authorization": f"Bearer {tok}"})
    assert r_wd.status_code == 200 and r_wd.json()["withdrawn"] is True and r_wd.json()["opted_in"] is False
    assert all(r["user_email"] != "shop1@example.com" for r in tables["store_benchmarks"])

    # When live Shopify analysis verified metrics exist, server locks and overrides spoofed fields
    tables["analyses"].append({
        "user_email": "shop1@example.com",
        "shop_name": "shop1.myshopify.com",
        "total_revenue": 42000,
        "findings": {"verified_metrics": {"revenue_band": "25k_100k", "refund_rate": 4.2, "repeat_rate": 31.0}},
    })
    r_ver = client.post(
        "/cobuild/benchmark/consent",
        json={"consent_accepted": True, "industry": "fashion", "revenue_band": "100k_plus", "profit_margin": 24, "repeat_rate": 80, "refund_rate": 0.1, "ad_spend_ratio": 22},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_ver.status_code == 200
    ver_body = r_ver.json()
    assert ver_body["verification_tier"] == "shopify_verified"
    assert set(ver_body["locked_fields"]) == {"revenue_band", "refund_rate", "repeat_rate"}
    assert ver_body["revenue_band"] == "25k_100k"
    stored = [r for r in tables["store_benchmarks"] if r["user_email"] == "shop1@example.com"][0]
    assert stored["refund_rate"] == 4.2 and stored["repeat_rate"] == 31.0


def test_ads_expenses_and_live_meta_graph_sync(monkeypatch):
    import requests as req_lib
    from types import SimpleNamespace

    tables = {"ad_campaigns_expenses": []}

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._inserts = None
            self._delete = False

        def select(self, *_a):
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def delete(self):
            self._delete = True
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def order(self, *_a, **_kw):
            return self

        def limit(self, *_a):
            return self

        def execute(self):
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            return SimpleNamespace(data=[dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    tok = main.create_token("ads@example.com", "growth")
    client = TestClient(main.app)

    # Manual Google Ads + Organic entries compute CPC / ROAS / blended summary
    r1 = client.post(
        "/ads/entry",
        json={"channel": "google", "campaign_name": "Google Brand", "spend": 200, "revenue": 700, "clicks": 400, "impressions": 10000, "currency": "USD"},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r1.status_code == 200
    assert r1.json()["created"]["cpc"] == 0.5
    assert r1.json()["created"]["roas"] == 3.5

    # Invalid Meta token must fail cleanly without fake fallback data
    monkeypatch.setattr(req_lib, "get", lambda *_a, **_kw: SimpleNamespace(status_code=400, json=lambda: {"error": {"message": "Invalid OAuth access token"}}))
    r_bad = client.post("/ads/meta/connect", json={"ad_account_id": "act_123", "access_token": "bad_token_value_1234"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_bad.status_code == 400 and "Meta API" in r_bad.json()["detail"]

    # Valid Meta Graph API response syncs live CPC, CTR, ROAS campaigns
    meta_payload = {
        "data": [
            {
                "campaign_name": "Meta Rose Serum Prospecting",
                "spend": "300.00",
                "impressions": "15000",
                "clicks": "600",
                "cpc": "0.50",
                "ctr": "4.0",
                "action_values": [{"action_type": "purchase", "value": "1200.00"}],
            }
        ]
    }
    monkeypatch.setattr(req_lib, "get", lambda *_a, **_kw: SimpleNamespace(status_code=200, json=lambda: meta_payload))
    r_meta = client.post("/ads/meta/connect", json={"ad_account_id": "12345", "access_token": "live_valid_token_xyz"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_meta.status_code == 200
    m_body = r_meta.json()
    assert m_body["synced_campaigns"] == 1
    assert m_body["summary"]["has_live_meta"] is True
    assert m_body["summary"]["total_spend"] == 500.0
    assert m_body["summary"]["total_revenue"] == 1900.0
    assert m_body["summary"]["roas"] == 3.8


def test_tax_accountant_vault_and_upcoming_dates(monkeypatch):
    from types import SimpleNamespace

    tables = {"tax_profiles": [], "ops_user_state": []}

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._inserts = None
            self._updates = None

        def select(self, *_a):
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def upsert(self, p, on_conflict=""):
            keys = on_conflict.split(",")
            tables[self._name] = [r for r in tables[self._name] if any(r[k] != p[k] for k in keys)]
            return self.insert(p)

        def update(self, u):
            self._updates = u
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def limit(self, *_a):
            return self

        def execute(self):
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._updates is not None:
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                return SimpleNamespace(data=lst)
            return SimpleNamespace(data=[dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    tok = main.create_token("tax@example.com", "growth")
    client = TestClient(main.app)

    # TR young-entrepreneur exemption: 400,000 TL in 2026 (330,000 was the 2025 figure)
    r1 = client.post(
        "/tax/profile",
        json={"country": "TR", "business_type": "ecommerce_micro", "revenue_ytd": 670000, "expenses_ytd": 200000, "currency": "TRY", "tax_year": 2026, "young_founder_confirmed": True},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r1.status_code == 200
    c1 = r1.json()["calculations"]
    assert c1["net_profit"] == 470000.0
    assert c1["exemption_limit"] == 400000.0
    assert c1["taxable_profit"] == 70000.0
    assert c1["estimated_tax_due"] == 10500.0
    assert len(r1.json()["upcoming_dates"]) >= 3

    # Reserve delta adds into the tax vault cleanly
    r2 = client.post(
        "/tax/profile",
        json={"country": "TR", "business_type": "ecommerce_micro", "revenue_ytd": 670000, "expenses_ytd": 200000, "reserve_delta": 3500, "currency": "TRY"},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r2.status_code == 200
    assert r2.json()["profile"]["reserve_saved"] == 3500.0
    assert r2.json()["calculations"]["reserve_gap"] == 7000.0


def test_meta_oauth_one_click_connect_sync_and_disconnect(monkeypatch):
    import requests as req_lib
    from urllib.parse import urlparse, parse_qs
    from types import SimpleNamespace

    tables = {"meta_connections": [], "ad_campaigns_expenses": []}

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._inserts = None
            self._updates = None
            self._delete = False

        def select(self, *_a):
            return self

        def insert(self, p):
            self._inserts = p
            return self

        def update(self, u):
            self._updates = u
            return self

        def delete(self):
            self._delete = True
            return self

        def eq(self, col, val):
            self._filters[col] = val
            return self

        def order(self, *_a, **_kw):
            return self

        def limit(self, *_a):
            return self

        def execute(self):
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            if self._updates is not None:
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                return SimpleNamespace(data=lst)
            return SimpleNamespace(data=[dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    tok = main.create_token("oauth@example.com", "growth")
    client = TestClient(main.app)

    # Without META_APP_ID / META_APP_SECRET configured, login cleanly returns 503
    monkeypatch.delenv("META_APP_ID", raising=False)
    monkeypatch.delenv("META_APP_SECRET", raising=False)
    r_unconf = client.get("/ads/meta/login", headers={"Authorization": f"Bearer {tok}"})
    assert r_unconf.status_code == 503

    # Once configured, /ads/meta/login returns official Facebook OAuth URL with signed state
    monkeypatch.setenv("META_APP_ID", "meta_app_123")
    monkeypatch.setenv("META_APP_SECRET", "meta_secret_456")
    r_login = client.get("/ads/meta/login", headers={"Authorization": f"Bearer {tok}"})
    assert r_login.status_code == 200
    auth_url = r_login.json()["auth_url"]
    assert f"facebook.com/{main.ad_daily.META_VERSION}/dialog/oauth" in auth_url
    state_param = parse_qs(urlparse(auth_url).query)["state"][0]

    def _fake_meta_get(url, params=None, **_kw):
        if "oauth/access_token" in url:
            if (params or {}).get("grant_type") == "fb_exchange_token":
                return SimpleNamespace(status_code=200, json=lambda: {"access_token": "long_lived_meta_tok"})
            return SimpleNamespace(status_code=200, json=lambda: {"access_token": "short_tok"})
        if "me/adaccounts" in url:
            return SimpleNamespace(
                status_code=200,
                json=lambda: {
                    "data": [
                        {"id": "act_closed_1", "name": "Old Closed", "currency": "TRY", "account_status": 101},
                        {"id": "act_999", "name": "Aurelia Ads", "currency": "TRY", "account_status": 1},
                    ]
                },
            )
        if "/insights" in url:
            preset = (params or {}).get("date_preset")
            if preset == "last_30d":
                return SimpleNamespace(status_code=200, json=lambda: {"data": []})
            return SimpleNamespace(status_code=200, json=lambda: {"data": [{"campaign_name": "Meta Auto Sync", "spend": "100", "impressions": "4000", "clicks": "200", "cpc": "0.50", "ctr": "5.0", "action_values": [{"action_type": "purchase", "value": "420"}]}]})
        return SimpleNamespace(status_code=404, json=lambda: {})

    monkeypatch.setattr(req_lib, "get", _fake_meta_get)
    r_cb = client.get(f"/ads/meta/callback?code=fb_code_1&state={state_param}", follow_redirects=False)
    assert r_cb.status_code in (302, 307)
    assert "#meta_connected=1" in r_cb.headers["location"]
    assert len(tables["meta_connections"]) == 1
    assert tables["ad_campaigns_expenses"][0]["campaign_name"] == "Meta Auto Sync"

    # oauth-status never exposes secret access_token
    r_st = client.get("/ads/meta/oauth-status", headers={"Authorization": f"Bearer {tok}"})
    assert r_st.status_code == 200
    st_json = r_st.json()
    assert st_json["connected"] is True and st_json["ad_account_id"] == "act_999"
    assert "long_lived_meta_tok" not in str(st_json)

    # 1-click refresh works without supplying any token
    r_sync = client.post("/ads/meta/sync", json={"ad_account_id": "act_999", "days": 30}, headers={"Authorization": f"Bearer {tok}"})
    assert r_sync.status_code == 200 and r_sync.json()["synced_campaigns"] == 1

    # Disconnect removes Meta OAuth connection
    r_disc = client.post("/ads/meta/disconnect", json={}, headers={"Authorization": f"Bearer {tok}"})
    assert r_disc.status_code == 200 and len(tables["meta_connections"]) == 0

    # Manual System User token connect persists to meta_connections for 1-click re-sync without Business Verification
    r_sys = client.post(
        "/ads/meta/connect",
        json={"ad_account_id": "999", "access_token": "sys_user_perm_tok_123", "date_preset": "last_30d"},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_sys.status_code == 200 and r_sys.json()["synced_campaigns"] == 1
    assert len(tables["meta_connections"]) == 1 and tables["meta_connections"][0]["ad_account_id"] == "act_999"
    r_resync = client.post("/ads/meta/sync", json={"ad_account_id": "act_999", "date_preset": "maximum"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_resync.status_code == 200 and r_resync.json()["synced_campaigns"] == 1


def test_live_sku_profit_cohorts_and_daily_digest(monkeypatch):
    import pandas as pd

    tables = {
        "users": [{"email": "profit@example.com", "name": "Baran", "plan": "growth"}],
        "profit_sku_configs": [],
        "ad_campaigns_expenses": [
            {"id": 1, "user_email": "profit@example.com", "channel": "meta", "campaign_name": "Meta Scale", "spend": 100.0, "revenue": 450.0, "currency": "USD", "period_date": "2026-12-12"},
        ],
        "daily_digest_settings": [],
    }

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._inserts = None
            self._updates = None
            self._delete = False

        def select(self, *_a): return self
        def insert(self, p): self._inserts = p; return self
        def update(self, p): self._updates = p; return self
        def delete(self): self._delete = True; return self
        def eq(self, col, val): self._filters[col] = val; return self
        def order(self, *_a, **_kw): return self
        def limit(self, *_a): return self

        def execute(self):
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            if self._updates is not None:
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                return SimpleNamespace(data=lst)
            return SimpleNamespace(data=[dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    orders_df = pd.DataFrame([
        {
            "order_id": 101,
            "order_number": "1001",
            "created_at": pd.Timestamp("2026-11-05T10:00:00Z"),
            "financial_status": "paid",
            "fulfillment_status": "fulfilled",
            "total_price": 500.0,
            "shipping_cost": 40.0,
            "line_items": [{"sku": "SKU-SERUM", "title": "Rose Serum", "quantity": 2, "price": "250.0", "total_discount": "0"}],
            "product_title": "Rose Serum",
            "product_titles": "Rose Serum",
            "customer_email": "alice@shop.com",
        },
        {
            "order_id": 102,
            "order_number": "1002",
            "created_at": pd.Timestamp("2026-12-10T11:00:00Z"),
            "financial_status": "paid",
            "fulfillment_status": "fulfilled",
            "total_price": 250.0,
            "shipping_cost": 40.0,
            "line_items": [{"sku": "SKU-SERUM", "title": "Rose Serum", "quantity": 1, "price": "250.0", "total_discount": "0"}],
            "product_title": "Rose Serum",
            "product_titles": "Rose Serum",
            "customer_email": "alice@shop.com",
        },
    ])
    products_df = pd.DataFrame([
        {"product_id": 1, "variant_id": 11, "sku": "SKU-SERUM", "title": "Rose Serum", "category": "Skincare", "price": 250.0, "cost": None, "inventory": 25, "image_url": "https://cdn.shopify.com/rose.jpg"},
    ])

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    monkeypatch.setattr(main, "get_connected_shop", lambda *_a: {"domain": "aurevia.myshopify.com", "access_token": "shpat_test"})
    monkeypatch.setattr(main, "_get_live_shopify_dfs", lambda *_a, **_kw: (orders_df, products_df, ""))

    sent_emails = []
    async def _fake_send_email(to, subject, html):
        sent_emails.append((to, subject, html))
        return True
    monkeypatch.setattr(main, "send_email", _fake_send_email)

    tok = main.create_token("profit@example.com", "growth")
    client = TestClient(main.app)

    r1 = client.get("/profit/overview", headers={"Authorization": f"Bearer {tok}"})
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["connected"] is True
    assert d1["pnl"]["net_sales"] == 750.0
    assert d1["pnl"]["ad_spend"] == 100.0
    assert d1["skus"][0]["image_url"] == "https://cdn.shopify.com/rose.jpg"
    assert d1["skus"][0]["unit_profit"] == 162.5
    assert d1["skus"][0]["daily_velocity"] > 0 and d1["skus"][0]["days_of_stock_left"] is not None
    assert len(d1["cohorts"]) == 1 and d1["cohorts"][0]["repeat_rate_pct"] == 100.0
    assert d1["ltv_summary"]["avg_ltv"] == 750.0

    # Save exact SKU unit cost -> overrides default 35% estimate
    r2 = client.post("/profit/sku", json={"shop_domain": "aurevia.myshopify.com", "sku_key": "SKU-SERUM", "product_title": "Rose Serum", "unit_cost": 60.0}, headers={"Authorization": f"Bearer {tok}"})
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["skus"][0]["cost_source"] == "manual"
    assert d2["pnl"]["total_cogs"] == 180.0

    # Bulk CSV COGS upload updates SKU unit cost cleanly
    r_bulk = client.post(
        "/profit/sku/bulk",
        json={"shop_domain": "aurevia.myshopify.com", "items": [{"sku_key": "SKU-SERUM", "product_title": "Rose Serum", "unit_cost": 50.0}]},
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r_bulk.status_code == 200 and r_bulk.json()["updated_count"] == 1
    assert r_bulk.json()["pnl"]["total_cogs"] == 150.0

    # Save multi-channel digest settings (Email + Telegram + Slack) and mask secrets cleanly on GET
    monkeypatch.setattr(main, "send_telegram_message", lambda *_a: True)
    monkeypatch.setattr(main, "send_slack_message", lambda *_a: True)
    r3 = client.post(
        "/digest/settings",
        json={
            "enabled": True,
            "recipient_email": "owner@aurevia.com",
            "send_hour_utc": 6,
            "channel_email": True,
            "channel_telegram": True,
            "channel_slack": True,
            "telegram_bot_token": "999888:SECRET_TG_TOKEN",
            "telegram_chat_id": "-100123456",
            "slack_webhook_url": "https://hooks.slack.com/services/T00/B00/SECRET_SL",
        },
        headers={"Authorization": f"Bearer {tok}"},
    )
    assert r3.status_code == 200 and r3.json()["telegram_configured"] is True and r3.json()["slack_configured"] is True
    r3_get = client.get("/digest/settings", headers={"Authorization": f"Bearer {tok}"}).json()
    assert "SECRET_TG_TOKEN" not in str(r3_get) and "SECRET_SL" not in str(r3_get)
    r4 = client.post("/digest/send-now", json={}, headers={"Authorization": f"Bearer {tok}"})
    assert r4.status_code == 200 and r4.json()["email_sent"] is True and r4.json()["telegram_sent"] is True and r4.json()["slack_sent"] is True
    assert len(sent_emails) == 1 and sent_emails[0][0] == "owner@aurevia.com"


def test_multichannel_google_and_tiktok_ads_connectors(monkeypatch):
    import requests as req_lib

    tables = {"ad_channel_connections": [], "ad_campaigns_expenses": [], "meta_connections": []}

    class _FakeTable:
        def __init__(self, name):
            self._name = name
            self._filters = {}
            self._inserts = None
            self._updates = None
            self._delete = False

        def select(self, *_a): return self
        def insert(self, p): self._inserts = p; return self
        def update(self, p): self._updates = p; return self
        def delete(self): self._delete = True; return self
        def eq(self, col, val): self._filters[col] = val; return self
        def order(self, *_a, **_kw): return self
        def limit(self, *_a): return self

        def execute(self):
            lst = tables[self._name]
            if self._inserts is not None:
                row = {"id": len(lst) + 1, **self._inserts}
                lst.append(row)
                return SimpleNamespace(data=[dict(row)])
            if self._delete:
                tables[self._name] = [r for r in lst if not all(r.get(k) == v for k, v in self._filters.items())]
                return SimpleNamespace(data=[])
            if self._updates is not None:
                for r in lst:
                    if all(r.get(k) == v for k, v in self._filters.items()):
                        r.update(self._updates)
                return SimpleNamespace(data=lst)
            return SimpleNamespace(data=[dict(r) for r in lst if all(r.get(k) == v for k, v in self._filters.items())])

    class _FakeDB:
        def table(self, name):
            return _FakeTable(name)

    monkeypatch.setattr(main, "get_supabase", lambda: _FakeDB())
    monkeypatch.delenv("GOOGLE_ADS_CLIENT_ID", raising=False)
    monkeypatch.delenv("TIKTOK_APP_ID", raising=False)

    tok = main.create_token("multiads@example.com", "growth")
    client = TestClient(main.app)

    r_st = client.get("/ads/channels/status", headers={"Authorization": f"Bearer {tok}"})
    assert r_st.status_code == 200
    assert r_st.json()["google"]["oauth_configured"] is False
    assert r_st.json()["tiktok"]["oauth_configured"] is False
    assert client.get("/ads/google/login", headers={"Authorization": f"Bearer {tok}"}).status_code == 503
    assert client.get("/ads/tiktok/login", headers={"Authorization": f"Bearer {tok}"}).status_code == 503

    monkeypatch.setattr(
        req_lib,
        "get",
        lambda *_a, **_kw: SimpleNamespace(
            status_code=200,
            json=lambda: {
                "code": 0,
                "data": {"list": [{"dimensions": {"campaign_id": "99"}, "metrics": {"campaign_name": "TT UGC Prospecting", "spend": "120", "clicks": "300", "impressions": "9000", "complete_payment": "6", "value_per_complete_payment": "80"}}]},
            },
        ),
    )
    r_tt = client.post("/ads/tiktok/connect", json={"advertiser_id": "71234", "access_token": "tt_token_abcdef_123", "currency": "USD"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_tt.status_code == 200 and r_tt.json()["synced_campaigns"] == 1
    assert tables["ad_channel_connections"][0]["channel"] == "tiktok"

    monkeypatch.setattr(
        req_lib,
        "post",
        lambda *_a, **_kw: SimpleNamespace(
            status_code=200,
            json=lambda: [{"results": [{"campaign": {"id": "55", "name": "Google Brand Search"}, "metrics": {"costMicros": "80000000", "clicks": "160", "impressions": "4000", "conversionsValue": "320"}}]}],
        ),
    )
    r_ga = client.post("/ads/google/connect", json={"customer_id": "123-456-7890", "access_token": "ya29.google_tok_1234", "developer_token": "dev_tok_xyz"}, headers={"Authorization": f"Bearer {tok}"})
    assert r_ga.status_code == 200 and r_ga.json()["synced_campaigns"] == 1
    assert r_ga.json()["summary"]["total_spend"] == 200.0
    assert r_ga.json()["summary"]["total_revenue"] == 800.0
    assert r_ga.json()["summary"]["roas"] == 4.0
