from unittest.mock import Mock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import main


def test_stripe_webhook_without_signing_secret_is_rejected(monkeypatch):
    monkeypatch.delenv('STRIPE_WEBHOOK_SECRET', raising=False)
    billing = Mock()
    monkeypatch.setattr(main, 'get_user_billing_state', billing)
    response = TestClient(main.app).post('/payments/webhook', json={'type': 'checkout.session.completed'})
    assert response.status_code == 503
    billing.assert_not_called()


def test_stripe_webhook_with_invalid_signature_is_rejected(monkeypatch):
    monkeypatch.setenv('STRIPE_WEBHOOK_SECRET', 'whsec_test')
    billing = Mock()
    monkeypatch.setattr(main, 'get_user_billing_state', billing)
    response = TestClient(main.app).post('/payments/webhook',
                                         headers={'stripe-signature': 'invalid'},
                                         json={'type': 'checkout.session.completed'})
    assert response.status_code == 400
    billing.assert_not_called()


def test_stripe_failure_never_permits_duplicate_checkout():
    stripe = Mock()
    stripe.Customer.list.side_effect = RuntimeError('upstream unavailable')
    with pytest.raises(HTTPException) as error:
        main.has_active_stripe_subscription(stripe, 'test@example.invalid')
    assert error.value.status_code == 503
