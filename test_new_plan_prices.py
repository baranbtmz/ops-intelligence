import pytest

import main


@pytest.mark.parametrize("plan", ["starter", "growth", "scale"])
def test_configured_price_identifies_plan(monkeypatch, plan):
    monkeypatch.setenv("STRIPE_PRICE_" + plan.upper(), "price_" + plan)
    subscription = {"items": {"data": [{"price": {"id": "price_" + plan}}]}}
    assert main.stripe_plan_from_subscription(subscription) == plan


def test_unknown_price_and_metadata_do_not_grant_plan(monkeypatch):
    for name in ("STARTER", "GROWTH", "SCALE"):
        monkeypatch.delenv("STRIPE_PRICE_" + name, raising=False)
    subscription = {"metadata": {"plan": "scale"}, "items": {"data": [{"price": {"id": "price_other"}}]}}
    assert main.stripe_plan_from_subscription(subscription) == ""
    assert all(not value for value in main.stripe_price_ids().values())
