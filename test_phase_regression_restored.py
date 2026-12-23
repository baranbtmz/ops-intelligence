import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os

from fastapi.testclient import TestClient
import jwt

from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

import analytics_ie_engine
import commerce_model
import main
import ops_hq_v2


def _tok(email: str, plan: str = "scale", purpose: str = "") -> str:
    payload = {"sub": email, "plan": plan, "exp": datetime.now(timezone.utc) + timedelta(hours=1)}
    if purpose:
        payload["purpose"] = purpose
    return jwt.encode(payload, main.validate_jwt_secret(), algorithm=main.JWT_ALGORITHM)


def test_ops_hq_strict_admin_isolation_and_review_gate(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    ops_hq_v2._MEM_HQ_OVERRIDES.clear()
    client = TestClient(main.app)

    assert client.get("/ops-hq/overview").status_code in (401, 403)
    assert client.get("/ops-hq/export/review-package").status_code in (401, 403)

    merchant_hdr = {"Authorization": f"Bearer {_tok('merchant@example.com')}"}
    team_hdr = {"Authorization": f"Bearer {_tok('merchant@example.com', purpose='team_access')}"}
    for hdr in (merchant_hdr, team_hdr):
        assert client.get("/ops-hq/overview", headers=hdr).status_code in (401, 403)
        assert client.post("/ops-hq/tasks/EXP-200", headers=hdr, json={"status": "Approved", "actor_role": "founder"}).status_code in (401, 403)

    admin_hdr = {"Authorization": f"Bearer {_tok('founder@opsintelligence.org')}"}
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    r_ov = client.get("/ops-hq/overview", headers=admin_hdr)
    assert r_ov.status_code == 200
    hq = r_ov.json()["ops_hq"]
    assert len(hq["modules"]) == 11
    assert all(c["weighted_score"] is None for c in hq["competitors"])
    assert hq["financial_scenarios"]["matrix"]

    r_self = client.post(
        "/ops-hq/tasks/EXP-200",
        headers=admin_hdr,
        json={"status": "Approved", "actor_role": "agent"},
    )
    assert r_self.status_code == 403


def test_shopify_webhook_hmac_verification_and_privacy_redact(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "test-shopify-hmac-secret-123")
    monkeypatch.setattr(main, "get_supabase", lambda: SQLiteSupabaseDB(str(tmp_path / "webhook.db")))
    client = TestClient(main.app)

    body = json.dumps({"shop_domain": "replay-test.myshopify.com"}).encode("utf-8")
    sig = base64.b64encode(hmac.new(b"test-shopify-hmac-secret-123", body, hashlib.sha256).digest()).decode("utf-8")

    # Invalid HMAC rejected
    r_bad = client.post("/shopify/webhooks/privacy", content=body, headers={"X-Shopify-Hmac-Sha256": "invalid", "X-Shopify-Topic": "shop/redact"})
    assert r_bad.status_code == 401

    headers = {
        "Content-Type": "application/json",
        "X-Shopify-Hmac-Sha256": sig,
        "X-Shopify-Topic": "shop/redact",
        "X-Shopify-Webhook-Id": "wh-replay-guard-001",
    }
    r1 = client.post("/shopify/webhooks/privacy", content=body, headers=headers)
    assert r1.status_code == 200
    assert r1.json()["success"] is True


def test_normalized_commerce_model_preserves_unknown_cost_as_none():
    order = commerce_model.normalize_shopify_order(
        {
            "id": "ord-1",
            "total_price": "150.00",
            "line_items": [{"sku": "NO-COST-1", "title": "Unknown Cost Product", "price": "50.00", "quantity": 3, "unit_cost": None}],
        },
        "test-store.myshopify.com",
    )
    assert len(order.line_items) == 1
    assert order.line_items[0].cost_known is False
    assert order.line_items[0].unit_cost is None


def test_action_priority_formula_and_ie_controls():
    score = ops_hq_v2.compute_action_priority_score(impact=80, urgency=60, confidence=80, ease=40)
    expected = round(0.35 * 80 + 0.25 * 60 + 0.25 * 80 + 0.15 * 40, 1)
    assert score == expected

    inv = analytics_ie_engine.compute_inventory_controls(
        avg_daily_demand=10.0,
        demand_std_daily=2.0,
        lead_time_days=7,
        annual_demand=3650.0,
        order_setup_cost=50.0,
        holding_cost_per_unit_year=12.0,
    )
    assert inv["smart_restock_reorder_point"] > 0
    assert inv["inventory_protection_safety_stock"] > 0
    assert inv["eoq"] > 0

    whatif = analytics_ie_engine.run_what_if_scenario(
        unit_price=100.0,
        unit_cost=60.0,
        variable_cost_per_order=0.0,
        fixed_monthly_costs=4000.0,
        price_change_pct=-20.0,
    )
    assert whatif["adjusted_unit_price"] == 80.0
    assert whatif["contribution_margin_per_unit"] == 20.0
    assert whatif["break_even_units"] == 200

    unknown_cost_sim = analytics_ie_engine.run_what_if_scenario(
        unit_price=100.0,
        unit_cost=None,
        variable_cost_per_order=0.0,
        fixed_monthly_costs=4000.0,
    )
    assert unknown_cost_sim["status"] == "unknown_unit_cost"


def test_exp2_design_system_tokens_and_docs_restored():
    root = os.path.dirname(__file__)
    for rel in (
        "docs/MASTER_PLAN_AND_TASK_REGISTRY.md",
        "docs/SECURITY_AUDIT.md",
        "docs/SHOPIFY_COMPLIANCE_MATRIX.md",
        "design-system.css",
        "ops-exp2.js",
        "app.html",
    ):
        assert os.path.isfile(os.path.join(root, rel)), f"Missing {rel}"

    with open(os.path.join(root, "design-system.css"), "r", encoding="utf-8") as f:
        css = f.read().lower()
    assert "#faf7f2" in css
    assert "#141310" in css
    assert "#c9963a" in css

    with open(os.path.join(root, "ops-exp2.js"), "r", encoding="utf-8") as f:
        js = f.read()
    assert "Understand. Act. Grow." in js
