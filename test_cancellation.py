from types import SimpleNamespace
from unittest.mock import Mock
import asyncio

import pytest
import stripe
from fastapi import HTTPException

import main


@pytest.fixture
def billing(monkeypatch):
    monkeypatch.setenv('STRIPE_SECRET_KEY', 'test-secret')
    monkeypatch.setattr(main, 'get_user_billing_state', lambda _: {'plan': 'starter', 'shopify_billing_active': False})
    monkeypatch.setattr(stripe.Customer, 'list', Mock(return_value=SimpleNamespace(data=[SimpleNamespace(id='cus_test')])))
    monkeypatch.setattr(stripe.Subscription, 'list', Mock(side_effect=[
        SimpleNamespace(data=[SimpleNamespace(id='sub_test')], has_more=False),
        SimpleNamespace(data=[], has_more=False),
    ]))
    modify = Mock()
    monkeypatch.setattr(stripe.Subscription, 'modify', modify)
    db = Mock(side_effect=AssertionError('Cancellation must not immediately change the stored plan'))
    monkeypatch.setattr(main, 'get_supabase', db)
    return modify, db


def test_cancellation_schedules_end_of_period_without_downgrade(billing):
    modify, db = billing
    result = asyncio.run(main.cancel_subscription_for_user({'sub': 'test@example.invalid'}))
    assert result['success'] is False and result['plan'] == 'starter' and result['cancel_at_period_end']
    modify.assert_called_once_with('sub_test', cancel_at_period_end=True)
    db.assert_not_called()


def test_failed_cancellation_reports_failure_without_downgrade(billing):
    modify, db = billing
    modify.side_effect = RuntimeError('upstream failed')
    with pytest.raises(HTTPException) as error:
        asyncio.run(main.cancel_subscription_for_user({'sub': 'test@example.invalid'}))
    assert error.value.status_code == 503
    db.assert_not_called()


def test_shopify_cancellation_is_managed_in_shopify(monkeypatch):
    monkeypatch.setattr(main, 'get_user_billing_state', lambda _: {
        'plan': 'pro', 'shopify_billing_active': True, 'shopify_pricing_url': 'https://shopify.example.invalid'})
    result = asyncio.run(main.cancel_subscription_for_user({'sub': 'test@example.invalid'}))
    assert result['success'] is False and result['billing_provider'] == 'shopify'
