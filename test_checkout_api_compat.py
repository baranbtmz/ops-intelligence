from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

import main


@pytest.mark.parametrize('plan', ['starter', 'growth', 'scale'])
def test_checkout_uses_configured_price_and_supported_parameters(monkeypatch, plan):
    import stripe
    monkeypatch.setenv('STRIPE_SECRET_KEY', 'sk_test_only')
    monkeypatch.setenv('STRIPE_PRICE_' + plan.upper(), 'price_' + plan)
    monkeypatch.setattr(main, 'get_user_billing_state', lambda email: {'has_shopify_store': False})
    monkeypatch.setattr(main, 'has_active_stripe_subscription', lambda stripe_module, email: False)
    create = Mock(return_value=Mock(url='https://checkout.stripe.com/example'))
    monkeypatch.setattr(stripe.checkout.Session, 'create', create)
    main.app.dependency_overrides[main.verify_token] = lambda: {'sub': 'user@example.invalid'}
    try:
        response = TestClient(main.app).post('/payments/create-checkout', json={
            'plan': plan,
            'success_url': 'https://opsintelligence.org/?payment=returned',
            'cancel_url': 'https://opsintelligence.org/?payment=cancelled',
        })
    finally:
        main.app.dependency_overrides.clear()
    assert response.status_code == 200
    params = create.call_args.kwargs
    assert params['line_items'] == [{'price': 'price_' + plan, 'quantity': 1}]
    assert 'payment_method_types' not in params
    assert params['mode'] == 'subscription'
