from types import SimpleNamespace
from unittest.mock import Mock

import pytest
import main
import shopify_partner


SHOP = 'ops-intelligence.myshopify.com'
EMAIL = f'shopify-{SHOP}@ops.local'


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv('SHOPIFY_PARTNER_SANDBOX_ENABLED', 'true')
    monkeypatch.setattr(shopify_partner, 'fetch_current_subscription', Mock(return_value={'items': [{'handle': 'growth'}]}))
    db = Mock()
    db.table.return_value = db
    db.update.return_value = db
    db.eq.return_value = db
    db.execute.return_value = SimpleNamespace(data=[])
    monkeypatch.setattr(main, 'get_supabase', lambda: db)
    connected = {'user': {'email': EMAIL, 'plan': 'free', 'stores': [{'domain': SHOP, 'platform': 'shopify', 'access_token': 'test'}]}}
    return connected, db


def test_verified_growth_updates_only_the_sandbox_account(setup):
    connected, db = setup
    assert main.reconcile_sandbox_growth(SHOP, connected)
    db.eq.assert_called_once_with('email', EMAIL)
    changes = db.update.call_args.args[0]
    assert changes['plan'] == 'growth' and changes['stores'][0]['billing_status'] == 'active'


def test_other_account_and_other_shop_are_not_changed(setup):
    connected, db = setup
    assert not main.reconcile_sandbox_growth('different.myshopify.com', connected)
    connected['user']['email'] = 'other@example.invalid'
    assert not main.reconcile_sandbox_growth(SHOP, connected)
    db.update.assert_not_called()


def test_unverified_or_missing_subscription_does_not_change_account(setup, monkeypatch):
    connected, db = setup
    monkeypatch.setattr(shopify_partner, 'fetch_current_subscription', lambda *args: None)
    assert not main.reconcile_sandbox_growth(SHOP, connected)
    db.update.assert_not_called()


def test_verified_cancellation_clears_only_a_sandbox_grant(setup, monkeypatch):
    connected, db = setup
    connected['user']['plan'] = 'growth'
    connected['user']['stores'][0].update({'billing_provider': 'shopify', 'billing_plan': 'growth', 'billing_status': 'active'})
    monkeypatch.setattr(shopify_partner, 'fetch_current_subscription', lambda *args: None)
    assert main.reconcile_sandbox_growth(SHOP, connected)
    changes = db.update.call_args.args[0]
    assert changes['plan'] == 'free' and changes['stores'][0]['billing_status'] == 'inactive'


def test_disabled_sandbox_never_calls_shopify(setup, monkeypatch):
    connected, db = setup
    monkeypatch.delenv('SHOPIFY_PARTNER_SANDBOX_ENABLED')
    assert not main.reconcile_sandbox_growth(SHOP, connected)
    shopify_partner.fetch_current_subscription.assert_not_called()
    db.update.assert_not_called()
