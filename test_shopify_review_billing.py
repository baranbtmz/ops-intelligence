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
