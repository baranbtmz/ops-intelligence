import asyncio
import json
from unittest.mock import Mock
import pytest
import main


def test_shopify_billing_failure_never_returns_external_checkout():
    response = main.shopify_billing_fallback_response('test.myshopify.com', 'unused', 'Unavailable')
    body = json.loads(response.body)
    assert response.status_code == 409
    assert 'fallback_url' not in body
    assert 'stripe' not in json.dumps(body).lower()


@pytest.mark.parametrize('plan', ['starter', 'growth', 'scale'])
def test_plan_selection_uses_shopify_hosted_pricing(monkeypatch, plan):
    monkeypatch.setattr(main, 'SHOPIFY_BILLING_MODE', 'shopify_app_pricing')
    monkeypatch.setattr(main, 'verify_shopify_embedded_token', lambda *_: {'sub': 'user@example.invalid'})
    monkeypatch.setattr(main, 'get_connected_shop', lambda *_: {'access_token': 'unused'})
    intent = Mock()
    monkeypatch.setattr(main, 'mark_shopify_billing_intent', intent)
    monkeypatch.setattr(main, 'build_shopify_app_pricing_url', lambda _: 'https://admin.shopify.com/store/test/charges/ops/pricing_plans')
    req = main.ShopifyBillingRequest(shop='test.myshopify.com', plan=plan, app_token='unused')
    out = asyncio.run(main.shopify_embedded_billing(req, {'shop': 'test.myshopify.com'}))
    assert out['plan'] == plan
    assert out['confirmation_url'].startswith('https://admin.shopify.com/')
    intent.assert_not_called()


def test_legacy_api_never_creates_charge(monkeypatch):
    monkeypatch.setattr(main, 'SHOPIFY_BILLING_MODE', 'billing_api')
    monkeypatch.setattr(main, 'SHOPIFY_BILLING_ENABLED', True)
    monkeypatch.setattr(main, 'verify_shopify_embedded_token', lambda *_: {'sub': 'user@example.invalid'})
    monkeypatch.setattr(main, 'get_connected_shop', lambda *_: {'access_token': 'unused'})
    post = Mock()
    monkeypatch.setattr(main.requests, 'post', post)
    req = main.ShopifyBillingRequest(shop='test.myshopify.com', plan='starter', app_token='unused')
    out = asyncio.run(main.shopify_embedded_billing(req, {'shop': 'test.myshopify.com'}))
    assert out.status_code == 409
    post.assert_not_called()


def test_uninstall_and_reinstall_resets_plan_for_fresh_approval(monkeypatch):
    user_row = {
        'email': 'merchant@example.com',
        'plan': 'scale',
        'stores': [{
            'platform': 'shopify',
            'domain': 'demo-shop.myshopify.com',
            'status': 'connected',
            'billing_provider': 'shopify',
            'billing_plan': 'scale',
            'billing_status': 'active',
        }],
    }
    updates = []

    class FakeQuery:
        def __init__(self):
            self._eq_email = None
            self._update_payload = None

        def select(self, *_):
            return self

        def update(self, payload):
            self._update_payload = payload
            return self

        def eq(self, _col, val):
            self._eq_email = val
            return self

        def execute(self):
            if self._update_payload is not None and self._eq_email == user_row['email']:
                user_row.update(self._update_payload)
                updates.append(dict(self._update_payload))
                return type('Resp', (), {'data': [user_row]})()
            return type('Resp', (), {'data': [user_row]})()

    class FakeDb:
        def table(self, _name):
            return FakeQuery()

    monkeypatch.setattr(main, 'get_supabase', lambda: FakeDb())
    main.disconnect_shopify_store('demo-shop.myshopify.com')
    assert user_row['plan'] == 'free'
    assert user_row['stores'][0]['status'] == 'uninstalled'
    assert user_row['stores'][0]['billing_status'] == 'cancelled'

    main.save_shopify_store('merchant@example.com', 'demo-shop.myshopify.com', 'new-tok', 'read_orders')
    assert user_row['stores'][0]['status'] == 'connected'
    assert user_row['stores'][0].get('billing_status') is None


def test_public_pricing_and_shopify_lock_have_no_stripe_copy():
    with open('pricing.js', 'r', encoding='utf-8') as f:
        pricing_src = f.read().lower()
    with open('checkout.js', 'r', encoding='utf-8') as f:
        checkout_src = f.read().lower()
    with open('workspace-ai.js', 'r', encoding='utf-8') as f:
        ws_src = f.read().lower()

    assert 'stripe' not in pricing_src
    assert 'stripe' not in checkout_src
    assert 'marketplaces.html' not in pricing_src
    assert 'marketplaces.html' not in checkout_src
    assert '/shopify/install' in checkout_src
    assert 'stripe ile web' not in ws_src
    assert 'stripe web checkout' not in ws_src
    assert 'stripe-webzahlungen' not in ws_src

    with open('index.html', 'r', encoding='utf-8') as f:
        index_src = f.read().lower()
    with open('marketplaces.html', 'r', encoding='utf-8') as f:
        mp_src = f.read().lower()
    assert 'marketplaces.html' not in index_src
    assert '/payments/create-checkout' in mp_src


def test_auth_me_syncs_active_starter_plan_from_shopify_graphql(monkeypatch):
    from fastapi.testclient import TestClient

    user_row = {
        'email': 'shopify-demo-shop.myshopify.com@ops.local',
        'name': 'Demo Shop',
        'plan': 'free',
        'analyses_this_month': 0,
        'bonus_analyses': 0,
        'referral_code': 'OPS-TEST01',
        'referred_by': '',
        'stores': [{
            'platform': 'shopify',
            'domain': 'demo-shop.myshopify.com',
            'status': 'connected',
            'access_token': 'shpat_live',
        }],
    }

    class FakeQuery:
        def __init__(self):
            self._update_payload = None

        def select(self, *_):
            return self

        def update(self, payload):
            self._update_payload = payload
            return self

        def eq(self, *_):
            return self

        def execute(self):
            if self._update_payload is not None:
                user_row.update(self._update_payload)
                return type('Resp', (), {'data': [dict(user_row)]})()
            return type('Resp', (), {'data': [dict(user_row)]})()

    class FakeDb:
        def table(self, _name):
            return FakeQuery()

    monkeypatch.setattr(main, 'get_supabase', lambda: FakeDb())
    monkeypatch.setattr(main, 'refresh_shopify_store', lambda _email, store: store)
    gql_resp = Mock(status_code=200)
    gql_resp.json.return_value = {
        'data': {
            'currentAppInstallation': {
                'activeSubscriptions': [{
                    'id': 'gid://shopify/AppSubscription/999',
                    'name': 'STARTER',
                    'status': 'ACTIVE',
                    'lineItems': [{
                        'plan': {
                            'pricingDetails': {
                                '__typename': 'AppRecurringPricing',
                                'planHandle': 'starter',
                                'price': {'amount': '19.0', 'currencyCode': 'USD'},
                            }
                        }
                    }],
                }]
            }
        }
    }
    monkeypatch.setattr(main.requests, 'post', Mock(return_value=gql_resp))

    token = main.create_token(user_row['email'], 'free')
    res = TestClient(main.app).get('/auth/me', headers={'Authorization': f'Bearer {token}'})
    assert res.status_code == 200
    body = res.json()
    assert body['user']['plan'] == 'starter'
    assert body['billing']['plan'] == 'starter'
    assert body['billing']['billing_provider'] == 'shopify'


def test_out_of_order_cancelled_webhook_never_wipes_active_starter_plan(monkeypatch):
    from fastapi.testclient import TestClient

    user_row = {
        'email': 'shopify-demo-shop.myshopify.com@ops.local',
        'name': 'Demo Shop',
        'plan': 'starter',
        'analyses_this_month': 0,
        'stores': [{
            'platform': 'shopify',
            'domain': 'demo-shop.myshopify.com',
            'status': 'connected',
            'access_token': 'shpat_live',
            'billing_provider': 'shopify',
            'billing_plan': 'starter',
            'billing_status': 'active',
        }],
    }

    class FakeQuery:
        def __init__(self):
            self._update_payload = None

        def select(self, *_):
            return self

        def update(self, payload):
            self._update_payload = payload
            return self

        def eq(self, *_):
            return self

        def execute(self):
            if self._update_payload is not None:
                user_row.update(self._update_payload)
                return type('Resp', (), {'data': [dict(user_row)]})()
            return type('Resp', (), {'data': [dict(user_row)]})()

    class FakeDb:
        def table(self, _name):
            return FakeQuery()

    monkeypatch.setattr(main, 'get_supabase', lambda: FakeDb())
    monkeypatch.setattr(main, 'verify_shopify_webhook', lambda *_: True)
    monkeypatch.setattr(main, 'refresh_shopify_store', lambda _email, store: store)

    gql_resp = Mock(status_code=200)
    gql_resp.json.return_value = {
        'data': {
            'currentAppInstallation': {
                'activeSubscriptions': [{
                    'id': 'gid://shopify/AppSubscription/2',
                    'name': 'Starter',
                    'status': 'ACTIVE',
                }]
            }
        }
    }
    monkeypatch.setattr(main.requests, 'post', Mock(return_value=gql_resp))

    # Simulate Shopify sending a CANCELLED webhook for an old subscription after Starter became active
    res = TestClient(main.app).post(
        '/shopify/webhooks/app-subscriptions-update',
        headers={'X-Shopify-Shop-Domain': 'demo-shop.myshopify.com', 'X-Shopify-Hmac-Sha256': 'ok'},
        json={'app_subscription': {'name': 'Growth', 'status': 'CANCELLED'}},
    )
    assert res.status_code == 200
    assert user_row['plan'] == 'starter'
    assert user_row['stores'][0]['billing_status'] == 'active'


def test_embedded_shopify_app_suite_and_no_stripe_copy(monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, 'JWT_SECRET', 'test-only-long-secret-key-32-bytes-minimum')
    monkeypatch.setattr(main, 'refresh_shopify_store', lambda _e, s: s)
    monkeypatch.setattr(main, 'sync_shopify_active_subscription', lambda *_a: 'growth')
    monkeypatch.setattr(main, 'reconcile_sandbox_growth', lambda *_a: False)
    monkeypatch.setattr(main, 'find_shopify_store_by_domain', lambda shop: {
        'user': {'email': f'shopify-{shop}@ops.local', 'plan': 'growth', 'analyses_this_month': 2},
        'store': {'platform': 'shopify', 'domain': shop, 'status': 'connected', 'scope': 'read_orders,read_products', 'access_token': 'tok'},
    })

    session = main.create_shopify_embedded_token('shopify-demo.myshopify.com@ops.local', 'demo.myshopify.com')
    res = TestClient(main.app).get(f'/shopify/app?shop=demo.myshopify.com&session={session}&locale=en')
    assert res.status_code == 200
    html = res.text
    assert 'stripe' not in html.lower()
    assert 'SKU Profit &amp; Stock Radar' in html or 'SKU Profit & Stock Radar' in html
    assert "openOpsDashboard('sku-profit')" in html
    assert "startBilling('starter')" in html
    assert 'Shopify App Pricing' in html
    # Embedded module launcher must stay inside Shopify Admin iframe (never _top breakout)
    fn_block = html.split('function openOpsDashboard')[1].split('function readApiError')[0]
    assert 'window.location.assign' in fn_block
    assert 'leaveShopifyFrame' not in fn_block


def test_legacy_pro_normalizes_to_growth_and_embedded_launch_preserves_embedded(monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, 'JWT_SECRET', 'test-only-long-secret-key-32-bytes-minimum')
    assert main.normalize_plan_key('pro') == 'growth'
    assert 'pro' not in main.PAID_PLANS

    class FakeQ:
        def select(self, *_): return self
        def eq(self, *_): return self
        def execute(self): return type('R', (), {'data': [{'plan': 'pro'}]})()

    monkeypatch.setattr(main, 'get_supabase', lambda: type('DB', (), {'table': lambda *_: FakeQ()})())
    monkeypatch.setattr(main, 'sync_user_shopify_billing', lambda *_a, **_k: None)

    app_tok = main.create_shopify_embedded_token('owner@example.com', 'demo.myshopify.com')
    res = TestClient(main.app).get(
        f'/shopify/app/launch?shop=demo.myshopify.com&app_token={app_tok}&section=sku-profit&embedded=1',
        follow_redirects=False,
    )
    assert res.status_code in (302, 307)
    loc = res.headers['location']
    assert 'embedded=1' in loc
    assert 'section=sku-profit' in loc


def test_shopify_fetch_orders_customer_fallback_and_zero_order_sync(monkeypatch):
    import data_layer
    import profit_digest

    cfg = data_layer.ShopifyConfig(shop_domain='review-store.myshopify.com', access_token='shpat_x', use_mock=False)
    client = data_layer.ShopifyClient(cfg)

    calls = []
    def fake_graphql(query, _vars=None):
        calls.append(query)
        if 'customer {' in query:
            raise data_layer.requests.HTTPError('Shopify GraphQL error: Access denied for customer field')
        return {'orders': {'pageInfo': {'hasNextPage': False, 'endCursor': None}, 'nodes': []}}

    monkeypatch.setattr(client, '_graphql', fake_graphql)
    orders = client.fetch_orders()
    assert orders == []
    assert len(calls) == 3 and 'customer {' in calls[0] and 'customer {' in calls[1] and 'customer {' not in calls[2]

    # When both orders & products return empty cleanly (no permission warnings), live pipeline must succeed with 0 counts.
    monkeypatch.setattr(data_layer.ShopifyClient, 'fetch_orders', lambda _self: [])
    monkeypatch.setattr(data_layer.ShopifyClient, 'fetch_products', lambda _self: [])
    report = data_layer.run_shopify_live_pipeline(cfg, allow_partial=True)
    assert report['record_counts'] == {'orders': 0, 'products': 0}

    live_zero = profit_digest.compute_live_profit_and_cohorts(
        report['orders_df'],
        report['products_df'],
        [],
        [],
        shop_domain='review-store.myshopify.com',
    )
    assert live_zero['customers'] == []
    assert live_zero['cohorts'] == []
    assert live_zero['ltv_summary']['total_unique_customers'] == 0
    assert live_zero['transactions'] == []


def test_shopify_orders_with_customer_sync_customers_and_cohorts_consistently(monkeypatch):
    import data_layer
    import profit_digest

    cfg = data_layer.ShopifyConfig(shop_domain='real-store.myshopify.com', access_token='shpat_x', use_mock=False)
    monkeypatch.setattr(data_layer.ShopifyClient, '_graphql', lambda _self, q, _v=None: {
        'orders': {
            'pageInfo': {'hasNextPage': False, 'endCursor': None},
            'nodes': [
                {
                    'id': 'gid://shopify/Order/501',
                    'legacyResourceId': '501',
                    'name': '#1001',
                    'email': '',
                    'customer': {'id': 'gid://shopify/Customer/77', 'legacyResourceId': '77', 'firstName': 'Ada', 'lastName': 'Lovelace', 'email': ''},
                    'createdAt': '2026-11-10T10:00:00Z',
                    'displayFinancialStatus': 'PAID',
                    'displayFulfillmentStatus': 'FULFILLED',
                    'totalPriceSet': {'shopMoney': {'amount': '120.00'}},
                    'subtotalPriceSet': {'shopMoney': {'amount': '110.00'}},
                    'totalShippingPriceSet': {'shopMoney': {'amount': '10.00'}},
                    'lineItems': {'nodes': [{'title': 'Serum', 'quantity': 1, 'sku': 'SER-1', 'originalUnitPriceSet': {'shopMoney': {'amount': '110.00'}}}]},
                },
                {
                    'id': 'gid://shopify/Order/502',
                    'legacyResourceId': '502',
                    'name': '#1002',
                    'email': 'bob@shop.test',
                    'customer': {'id': 'gid://shopify/Customer/88', 'legacyResourceId': '88', 'firstName': 'Bob', 'lastName': 'Builder', 'email': 'bob@shop.test'},
                    'createdAt': '2026-12-05T12:00:00Z',
                    'displayFinancialStatus': 'PAID',
                    'displayFulfillmentStatus': 'FULFILLED',
                    'totalPriceSet': {'shopMoney': {'amount': '80.00'}},
                    'subtotalPriceSet': {'shopMoney': {'amount': '75.00'}},
                    'totalShippingPriceSet': {'shopMoney': {'amount': '5.00'}},
                    'lineItems': {'nodes': [{'title': 'Serum', 'quantity': 1, 'sku': 'SER-1', 'originalUnitPriceSet': {'shopMoney': {'amount': '75.00'}}}]},
                },
            ],
        }
    })
    orders_raw = data_layer.ShopifyClient(cfg).fetch_orders()
    orders_df = data_layer.DataTransformer().orders_to_dataframe(orders_raw)
    out = profit_digest.compute_live_profit_and_cohorts(orders_df, None, [], [], shop_domain='real-store.myshopify.com')
    assert out['ltv_summary']['total_unique_customers'] == 2
    assert len(out['customers']) == 2
    names = [c['email'] for c in out['customers']]
    assert 'Ada Lovelace (#77)' in names
    assert 'bob@shop.test' in names
    assert sum(c['customers'] for c in out['cohorts']) == 2


def test_shopify_id_only_and_direct_customers_merge(monkeypatch):
    import data_layer
    import profit_digest

    cfg = data_layer.ShopifyConfig(shop_domain='id-store.myshopify.com', access_token='shpat_x', use_mock=False)
    client = data_layer.ShopifyClient(cfg)

    def fake_gql(q, _v=None):
        if 'firstName' in q and 'orders(' in q:
            raise data_layer.requests.HTTPError('Shopify GraphQL error: Access denied for email/firstName')
        if 'orders(' in q:
            return {
                'orders': {
                    'pageInfo': {'hasNextPage': False, 'endCursor': None},
                    'nodes': [{
                        'id': 'gid://shopify/Order/901',
                        'legacyResourceId': '901',
                        'name': '#2001',
                        'customer': {'id': 'gid://shopify/Customer/42', 'legacyResourceId': '42'},
                        'createdAt': '2026-12-01T10:00:00Z',
                        'displayFinancialStatus': 'PAID',
                        'displayFulfillmentStatus': 'FULFILLED',
                        'totalPriceSet': {'shopMoney': {'amount': '50.00'}},
                        'subtotalPriceSet': {'shopMoney': {'amount': '50.00'}},
                        'totalShippingPriceSet': {'shopMoney': {'amount': '0.00'}},
                        'lineItems': {'nodes': [{'title': 'Tee', 'quantity': 1, 'sku': 'TEE-1', 'originalUnitPriceSet': {'shopMoney': {'amount': '50.00'}}}]},
                    }],
                }
            }
        return {
            'customers': {
                'pageInfo': {'hasNextPage': False, 'endCursor': None},
                'nodes': [
                    {'id': 'gid://shopify/Customer/42', 'legacyResourceId': '42', 'firstName': 'tester', 'lastName': '74', 'email': 't74@test.com', 'numberOfOrders': 1, 'createdAt': '2026-12-01T10:00:00Z', 'amountSpent': {'amount': '50.00'}},
                    {'id': 'gid://shopify/Customer/43', 'legacyResourceId': '43', 'firstName': 'John', 'lastName': 'Tester', 'email': '', 'numberOfOrders': 0, 'createdAt': '2026-12-02T10:00:00Z', 'amountSpent': {'amount': '0.00'}},
                ],
            }
        }

    monkeypatch.setattr(client, '_graphql', fake_gql)
    orders_raw = client.fetch_orders()
    custs_raw = client.fetch_customers()
    orders_df = data_layer.DataTransformer().orders_to_dataframe(orders_raw)
    assert orders_df.iloc[0]['customer_email'] == 'Shopify Customer #42'

    out = profit_digest.compute_live_profit_and_cohorts(orders_df, None, [], [], shop_domain='id-store.myshopify.com', raw_customers=custs_raw)
    emails = [c['email'] for c in out['customers']]
    assert 't74@test.com' in emails
    assert 'John Tester (#43)' in emails
    assert out['ltv_summary']['total_unique_customers'] == 2


def test_shopify_data_sync_webhook_invalidates_cache_and_verifies_hmac(monkeypatch):
    from fastapi.testclient import TestClient
    import os

    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    main._LIVE_SHOPIFY_PROFIT_CACHE['u1@test.com::demo-shop.myshopify.com'] = (1e12, {'orders_df': None})
    main._LIVE_SHOPIFY_PROFIT_CACHE['u2@test.com::other-shop.myshopify.com'] = (1e12, {'orders_df': None})

    monkeypatch.setattr(main, 'verify_shopify_webhook', lambda _b, sig: sig == 'valid-hmac')

    client = TestClient(main.app)
    bad = client.post(
        '/shopify/webhooks/data-sync',
        headers={'X-Shopify-Shop-Domain': 'demo-shop.myshopify.com', 'X-Shopify-Topic': 'orders/create', 'X-Shopify-Hmac-Sha256': 'bad'},
        json={'id': 1},
    )
    assert bad.status_code == 401
    assert 'u1@test.com::demo-shop.myshopify.com' in main._LIVE_SHOPIFY_PROFIT_CACHE

    ok = client.post(
        '/shopify/webhooks/data-sync',
        headers={'X-Shopify-Shop-Domain': 'demo-shop.myshopify.com', 'X-Shopify-Topic': 'orders/create', 'X-Shopify-Hmac-Sha256': 'valid-hmac'},
        json={'id': 1},
    )
    assert ok.status_code == 200
    assert ok.json()['cache_cleared'] == 1
    assert 'u1@test.com::demo-shop.myshopify.com' not in main._LIVE_SHOPIFY_PROFIT_CACHE
    assert 'u2@test.com::other-shop.myshopify.com' in main._LIVE_SHOPIFY_PROFIT_CACHE

    toml_txt = open(os.path.join(os.path.dirname(__file__), 'shopify.app.toml')).read()
    for topic in ('orders/create', 'orders/updated', 'products/update', 'refunds/create'):
        assert topic in toml_txt
    assert '/shopify/webhooks/data-sync' in toml_txt


def test_data_protection_safeguards_password_cache_audit_and_legal_docs(monkeypatch):
    from fastapi.testclient import TestClient
    import logging
    import os
    import time

    # 1. Strong password validation on register & reset
    client = TestClient(main.app)
    for bad_pw in ('123456', 'short1', 'onlyletters', '12345678'):
        res_reg = client.post('/auth/register', json={'email': 'pw@test.com', 'password': bad_pw, 'name': 'Pw Test'})
        assert res_reg.status_code == 400
        res_rst = client.post('/auth/reset-password', json={'token': 'dummy-token', 'new_password': bad_pw})
        assert res_rst.status_code == 400

    main.validate_strong_password('StrongPass1')

    # 2. Proactive 45s TTL cache pruning
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    now_ts = time.time()
    main._LIVE_SHOPIFY_PROFIT_CACHE['stale@test.com::s1.myshopify.com'] = (now_ts - 60.0, {'orders_df': None})
    main._LIVE_SHOPIFY_PROFIT_CACHE['fresh@test.com::s2.myshopify.com'] = (now_ts - 5.0, {'orders_df': None})
    pruned = main._prune_expired_shopify_cache(45.0)
    assert pruned == 1
    assert 'stale@test.com::s1.myshopify.com' not in main._LIVE_SHOPIFY_PROFIT_CACHE
    assert 'fresh@test.com::s2.myshopify.com' in main._LIVE_SHOPIFY_PROFIT_CACHE

    # 3. Audit log records hashed actor reference without raw email PII
    captured = []
    class ListHandler(logging.Handler):
        def emit(self, record):
            captured.append(self.format(record))

    handler = ListHandler()
    main.logger.addHandler(handler)
    old_level = main.logger.level
    main.logger.setLevel(logging.INFO)
    try:
        main._audit_pii_access('merchant@secretshop.com', 'secretshop.myshopify.com', 'live_profit_customers_sync', 3)
    finally:
        main.logger.removeHandler(handler)
        main.logger.setLevel(old_level)
    assert any('AUDIT_DATA_ACCESS' in msg and 'merchant@secretshop.com' not in msg and 'records=3' in msg for msg in captured)

    # 4. legal.html & SECURITY.md completeness (no draft placeholders, no stripe copy)
    root = os.path.dirname(__file__)
    legal_html = open(os.path.join(root, 'legal.html'), encoding='utf-8').read()
    lowered = legal_html.lower()
    for forbidden in ('[doldurulacak]', '[to be completed]', 'incomplete', 'stripe'):
        assert forbidden not in lowered
    for required in ('#privacy', '#dpa', '#terms', 'info@opsintelligence.org', 'data-lang="tr"', 'data-lang="en"', 'data-lang="de"'):
        assert required in legal_html
    assert os.path.exists(os.path.join(root, 'SECURITY.md'))


