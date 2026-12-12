import pytest
import main

@pytest.mark.parametrize('value', ['', 'short', 'ops-intelligence-secret-2025', 'a' * 31])
def test_unsafe_signing_secret_is_rejected(monkeypatch, value):
    monkeypatch.setattr(main, 'JWT_SECRET', value)
    with pytest.raises(RuntimeError, match='JWT_SECRET'):
        main.validate_jwt_secret()

def test_valid_signing_secret_allows_account_token(monkeypatch):
    monkeypatch.setattr(main, 'JWT_SECRET', 'test-only-long-secret-key-32-bytes-minimum')
    token = main.create_token('test@example.invalid', 'free')
    assert token

def test_startup_rejects_missing_secret_before_loading_fonts(monkeypatch):
    import asyncio
    monkeypatch.setattr(main, 'JWT_SECRET', '')
    with pytest.raises(RuntimeError, match='JWT_SECRET'):
        asyncio.run(main.download_fonts())

def test_billing_return_never_activates_plan_from_url(monkeypatch):
    from fastapi.testclient import TestClient
    from unittest.mock import Mock
    activate = Mock()
    monkeypatch.setattr(main, 'mark_shopify_billing', activate)
    monkeypatch.setattr(main, 'find_shopify_store_by_domain', lambda _: {'user': {'email': 'test@example.invalid'}, 'store': {'billing_pending_plan': 'pro'}})
    client = TestClient(main.app)
    response = client.get('/shopify/billing/return?shop=test-shop.myshopify.com&plan=pro', follow_redirects=False)
    assert response.status_code in (302, 303, 307, 308)
    activate.assert_not_called()

def test_managed_pricing_webhook_does_not_change_entitlements(monkeypatch):
    from fastapi.testclient import TestClient
    from unittest.mock import Mock
    monkeypatch.setattr(main, 'SHOPIFY_BILLING_MODE', 'shopify_app_pricing')
    monkeypatch.setattr(main, 'verify_shopify_webhook', lambda *_: True)
    activate = Mock()
    clear = Mock()
    monkeypatch.setattr(main, 'mark_shopify_billing', activate)
    monkeypatch.setattr(main, 'clear_shopify_billing', clear)
    client = TestClient(main.app)
    for status in ('ACTIVE', 'CANCELLED'):
        response = client.post('/shopify/webhooks/app-subscriptions-update',
                               headers={'X-Shopify-Shop-Domain': 'test-shop.myshopify.com'},
                               json={'app_subscription': {'status': status, 'name': 'pro'}})
        assert response.status_code == 200
        assert response.json()['ignored'] == 'partner_subscription_verification_required'
    activate.assert_not_called()
    clear.assert_not_called()
