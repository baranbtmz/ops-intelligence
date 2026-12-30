"""Founder panel figures: only paid, real customers count and nothing unmeasured is filled in."""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace as NS

from fastapi.testclient import TestClient
import pytest
import stripe

import ai_client
import main
import ops_hq_founder as hq
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

NOW = datetime(2026, 12, 30, 12, tzinfo=timezone.utc)
FOUNDER = "founder@opsintelligence.org"


def customer(i, plan="free", evidence=False, status="free", days=10, **extra):
    return {"email": f"c{i}@brand.com", "plan": plan, "payment_evidence": evidence, "billing_status": status, "billing_channel": "stripe" if evidence else "free",
            "created_at": (NOW - timedelta(days=days)).isoformat(), "account_segment": "real", "stores": [], "marketplaces": [], **extra}


@pytest.fixture
def db(tmp_path):
    ops_hq_v2._MEM_STATE.clear()
    return SQLiteSupabaseDB(str(tmp_path / "hq.sqlite3"))


@pytest.fixture
def client(monkeypatch, db):
    monkeypatch.setenv("ADMIN_EMAILS", FOUNDER)
    monkeypatch.setattr(main, "JWT_SECRET", "test-only-long-secret-key-32-bytes-minimum")
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    return TestClient(main.app)


def pulse(rows, db, readable=True, canceled=0):
    return hq.build_founder_pulse(rows, db=db, payments_readable=readable, canceled_last_30d=canceled, now=NOW)


def test_mrr_needs_payment_evidence_and_uses_the_billed_amount(db):
    rows = [
        customer(1, "growth", True, "active"),
        customer(2, "scale", True, "canceling", subscription_monthly_usd=82.5),
        customer(3, "scale"),                              # plan set by hand
        customer(4, "growth", True, "trialing"),
        customer(5, "starter", True, "past_due"),
        customer(6, "growth", True, "active", account_segment="test"),
    ]
    rev = pulse(rows, db)["revenue"]
    assert rev["mrr_usd"] == 131.5 and rev["arr_usd"] == 1578 and rev["paying"] == 2 and rev["arpa_usd"] == 65.75
    assert [c["email"] for c in rev["unverified"]] == ["c3@brand.com"]
    assert rev["trialing"] == 1 and rev["at_risk_usd"] == 101.5


def test_unreadable_payments_give_no_total_and_no_history(db):
    p = pulse([customer(1, "growth", True, "active")], db, readable=False, canceled=None)
    assert p["revenue"]["mrr_usd"] is None and p["revenue"]["confirmed_mrr_usd"] == 49
    assert p["mrr_history"] == [] and p["unit_economics"]["new_paying_30d"] is None


def test_empty_company_has_no_invented_figures(db):
    p = pulse([], db)
    assert p["revenue"]["mrr_usd"] == 0 and p["revenue"]["arpa_usd"] is None
    assert p["acquisition"]["change_pct"] is None
    assert not p["forecast"]["ready"] and p["forecast"]["measured"] == {"new_per_month": 0, "conversion_pct": None, "churn_pct": None, "arpa_usd": None}
    assert not p["ideal_customer"]["ready"] and all(g["rate_pct"] is None for g in p["ideal_customer"]["groups"])
    assert p["ai_cost"]["cost_usd"] is None and p["unit_economics"]["cac_usd"] is None


def test_forecast_follows_measured_rates(db):
    rows = [customer(i, "growth", True, "active", days=10) for i in range(5)] + [customer(i, days=40) for i in range(5, 10)]
    f = pulse(rows, db, canceled=0)["forecast"]
    assert f["ready"] and [h["days"] for h in f["horizons"]] == [30, 60, 90]
    assert f["horizons"][0]["same"] == {"accounts": 15, "paying": 8, "mrr_usd": 368}  # 5 + 5*0.5 = 7.5
    assert f["horizons"][2]["faster"]["paying"] > f["horizons"][2]["same"]["paying"]


def test_mrr_history_starts_when_first_seen_and_survives(db):
    rows = [customer(1, "growth", True, "active")]
    pulse(rows, db)
    later = hq.build_founder_pulse(rows + [customer(2, "starter", True, "active")], db=db, payments_readable=True, canceled_last_30d=0, now=NOW + timedelta(days=1))
    assert [(p["day"], p["mrr_usd"]) for p in later["mrr_history"]] == [("2026-12-30", 49), ("2026-12-31", 68)]


def test_app_store_installs_are_customers_and_the_development_store_is_not():
    assert ops_hq_v2.classify_account_segment({"email": "shopify-nice-shop.myshopify.com@ops.local"}) == "real"
    assert ops_hq_v2.classify_account_segment({"email": "shopify-ops-intelligence.myshopify.com@ops.local"}) == "test"
    assert ops_hq_v2.classify_account_segment({"email": "qa-reviewer@ops-verify.local"}) == "test"


def test_unit_economics_from_founder_inputs():
    rev = {"mrr_usd": 100}
    inputs = {"monthly_marketing_usd": 200, "monthly_fixed_cost_usd": 50, "cash_usd": 1500}
    ue = hq.build_unit_economics(inputs, rev, 4, None)
    assert ue["cac_usd"] == 50 and ue["monthly_net_usd"] == -150 and ue["runway_months"] == 10
    assert hq.build_unit_economics({**inputs, "monthly_fixed_cost_usd": None}, rev, 0, None) == {
        "cac_usd": None, "new_paying_30d": 0, "monthly_costs_usd": None, "monthly_net_usd": None, "ai_cost_included": False, "runway_months": None, "self_sustaining": None}


def test_ai_cost_from_reported_tokens(db):
    day = datetime.now(timezone.utc)
    chat = NS(model="gpt-4o-mini-2024-07-18", usage=NS(prompt_tokens=1_000_000, completion_tokens=100_000, prompt_tokens_details=NS(cached_tokens=200_000)))
    unknown = NS(model="future-model", usage=NS(input_tokens=10, output_tokens=5))
    for feature, resp in (("assistant", chat), ("analysis", unknown)):
        db.table("ai_usage_events").insert(hq.usage_row(feature, resp, day)).execute()
    cost = hq.build_ai_cost(db, day)
    assert cost["calls"] == 2 and cost["cost_usd"] == pytest.approx(0.8 * 0.15 + 0.2 * 0.075 + 0.1 * 0.6)
    assert cost["unpriced_models"] == ["future-model"]
    assert hq.usage_row("x", NS(model="m", usage=None), day) is None


def test_usage_recording_never_breaks_an_answer(monkeypatch):
    def broken(*_):
        raise RuntimeError("database down")
    monkeypatch.setattr(ai_client, "on_usage", broken)
    ai_client.report_usage("assistant", object())


def test_stripe_lookup_reads_every_page_and_says_when_it_could_not(monkeypatch):
    monkeypatch.delenv("STRIPE_SECRET_KEY", raising=False)
    assert main._fetch_stripe_subscriptions_by_email() is None
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_x")
    monkeypatch.setenv("STRIPE_PRICE_GROWTH", "price_x")

    def sub(i, interval, amount):
        return stripe.Subscription.construct_from({
            "id": f"s{i}", "status": "active", "created": 1790000000, "cancel_at_period_end": False, "customer": {"id": f"cu{i}", "object": "customer", "email": f"c{i}@brand.com"},
            "items": {"object": "list", "data": [{"id": "si", "quantity": 1, "current_period_end": 1799000000, "price": {
                "id": "price_x", "unit_amount": amount, "currency": "usd", "recurring": {"interval": interval, "interval_count": 1}}}]}}, "k")
    monkeypatch.setattr(stripe.Subscription, "list", lambda **kw: NS(auto_paging_iter=lambda: iter([sub(1, "month", 4900), sub(2, "year", 46800)])))
    got = main._fetch_stripe_subscriptions_by_email()
    assert got["c1@brand.com"]["monthly_usd"] == 49 and got["c2@brand.com"]["monthly_usd"] == 39
    assert got["c1@brand.com"]["plan"] == "growth"
    assert got["c1@brand.com"]["current_period_end"].startswith("2027-")

    def down(**kw):
        raise RuntimeError("network")
    monkeypatch.setattr(stripe.Subscription, "list", down)
    assert main._fetch_stripe_subscriptions_by_email() is None


def test_every_founder_route_rejects_everyone_else(client):
    routes = [(m, r.path) for r in main.app.routes if getattr(r, "path", "").startswith(("/admin/", "/ops-hq/")) for m in r.methods - {"HEAD", "OPTIONS"}]
    assert ("POST", "/ops-hq/inputs") in routes and ("GET", "/admin/customers") in routes
    merchant = {"Authorization": f"Bearer {main.create_token('merchant@brand.com', 'scale')}"}
    for method, path in routes:
        url = path.replace("{task_id}", "P0-1").replace("{defect_id}", "d1")
        assert client.request(method, url, json={}).status_code in (401, 403), path
        assert client.request(method, url, json={}, headers=merchant).status_code == 403, path


def test_founder_inputs_are_private_validated_and_durable(client):
    body = {"monthly_marketing_usd": 120, "monthly_fixed_cost_usd": 30, "cash_usd": 900}
    merchant = {"Authorization": f"Bearer {main.create_token('merchant@brand.com', 'scale')}"}
    founder = {"Authorization": f"Bearer {main.create_token(FOUNDER, 'scale')}"}
    assert client.post("/ops-hq/inputs", json=body).status_code in (401, 403)
    assert client.post("/ops-hq/inputs", json=body, headers=merchant).status_code == 403
    assert client.post("/ops-hq/inputs", json={**body, "cash_usd": -1}, headers=founder).status_code == 400
    assert client.post("/ops-hq/inputs", json=body, headers=founder).json()["durable"] is True
    p = client.get("/admin/customers", headers=founder).json()["founder_pulse"]
    assert p["inputs"]["cash_usd"] == 900 and p["unit_economics"]["monthly_costs_usd"] == 150
