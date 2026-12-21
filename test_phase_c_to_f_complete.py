from datetime import datetime, timedelta, timezone
import os
import re

from fastapi.testclient import TestClient
import jwt

import analytics_ie_engine
import commerce_model
import main
import ops_hq


def _tok(email: str) -> str:
    return jwt.encode(
        {"sub": email, "plan": "growth", "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.validate_jwt_secret(),
        algorithm=main.JWT_ALGORITHM,
    )


# ─── PHASE C: INDUSTRIAL ENGINEERING & MODEL EVALUATION TESTS ───

def test_phase_c_forecast_validation_and_short_history():
    # Insufficient history (<14 periods) must NOT fake extrapolate
    short = analytics_ie_engine.forecast_sales_outlook([100, 120, 0, 80, 90])
    assert short["status"] == "insufficient_history"
    assert short["projected_horizon_total"] is None
    assert short["zero_demand_days"] == 1

    # Validated series >= 14 days reports real MAE, RMSE, WAPE
    series = [100, 110, 95, 105, 0, 120, 130, 115, 100, 110, 125, 135, 140, 120, 115, 130, 125, 140]
    ok = analytics_ie_engine.forecast_sales_outlook(series, horizon_days=30, window=5)
    assert ok["status"] == "validated"
    assert ok["label"] == "Sales Outlook"
    assert ok["zero_demand_days"] == 1
    assert ok["validation_metrics"]["mae"] is not None
    assert ok["validation_metrics"]["rmse"] is not None
    assert ok["validation_metrics"]["wape"] is not None


def test_phase_c_inventory_abc_rfm_what_if_and_drift(monkeypatch):
    # Safety stock, ROP, EOQ
    inv = analytics_ie_engine.compute_inventory_controls(
        avg_daily_demand=10.0,
        demand_std_daily=2.0,
        lead_time_days=9.0,
        service_level_z=1.65,
        annual_demand=3650.0,
        order_setup_cost=50.0,
        holding_cost_per_unit_year=4.0,
    )
    assert inv["inventory_protection_safety_stock"] == 9.9
    assert inv["smart_restock_reorder_point"] == 99.9
    assert inv["eoq_status"] == "calculated"
    assert inv["eoq"] == 302.1

    # ABC Pareto
    abc = analytics_ie_engine.compute_abc_pareto([
        {"sku": "TOP1", "revenue": 8000},
        {"sku": "MID2", "revenue": 1500},
        {"sku": "LOW3", "revenue": 500},
    ])
    assert abc["counts"]["A"] == 1
    assert abc["items"][0]["sku"] == "TOP1"

    # RFM statistical honesty guard (NOT a validated churn probability)
    rfm = analytics_ie_engine.compute_rfm_loyalty([
        commerce_model.NormalizedCustomer("c1", "a@b.com", 4, 400.0, "USD"),
        commerce_model.NormalizedCustomer("c2", "c@d.com", 1, 50.0, "USD"),
    ])
    assert "NOT trained churn probabilities" in rfm["statistical_caveat"]

    # What-If must reject unknown unit_cost=None rather than treating cost as 0
    unk = analytics_ie_engine.run_what_if_scenario(unit_price=50.0, unit_cost=None, variable_cost_per_order=5.0, fixed_monthly_costs=500.0)
    assert unk["status"] == "unknown_unit_cost"
    sim = analytics_ie_engine.run_what_if_scenario(unit_price=50.0, unit_cost=20.0, variable_cost_per_order=5.0, fixed_monthly_costs=500.0, price_change_pct=10.0, baseline_units=100)
    assert sim["adjusted_unit_price"] == 55.0
    assert sim["contribution_margin_per_unit"] == 30.0
    assert sim["break_even_units"] == 17
    assert "confounding variables" in sim["confounding_warning"]

    # Model promotion gate prevents auto-swap on insufficient samples
    assert analytics_ie_engine.evaluate_model_promotion_gate(25.0, 20.0, sample_count=5)["promote"] is False
    assert analytics_ie_engine.evaluate_model_promotion_gate(25.0, 20.0, sample_count=20)["promote"] is True

    # Endpoint integration test
    monkeypatch.setattr(main, "get_supabase", lambda: (_ for _ in ()).throw(RuntimeError("no_db")))
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('ie@shop.test')}"}
    r_ie = client.post("/coo/analytics/ie", headers=hdr, json={
        "daily_revenues": [100] * 16,
        "orders": [{"id": "1", "total_price": "100", "line_items": [{"sku": "S1", "title": "T", "quantity": 1, "price": "100"}]}],
    })
    assert r_ie.status_code == 200
    assert r_ie.json()["analytics"]["sales_outlook"]["status"] == "validated"

    # Log pre-outcome prediction -> evaluate actual -> detect drift
    p_res = client.post("/coo/analytics/predictions/log", headers=hdr, json={
        "model_name": "sales_outlook",
        "model_version": "v1",
        "metric_name": "30d_rev",
        "predicted_value": 1000.0,
    }).json()["prediction"]
    ev = client.post("/coo/analytics/predictions/evaluate", headers=hdr, json={
        "prediction_id": p_res["prediction_id"],
        "actual_value": 500.0,
    }).json()["evaluation"]
    assert ev["mae"] == 500.0
    assert ev["drift_detected"] is True


# ─── PHASE D: OPS HQ DEEP MODULES CRUD & RBAC ───

def test_phase_d_ops_hq_crm_financials_knowledge_decisions(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    ops_hq._MEM_HQ_STORE.clear()
    client = TestClient(main.app)
    admin_hdr = {"Authorization": f"Bearer {_tok('founder@opsintelligence.org')}"}
    merch_hdr = {"Authorization": f"Bearer {_tok('other@shop.test')}"}

    for mod in ("crm", "financials", "knowledge", "decisions", "experiments", "risks", "market", "campaigns"):
        assert client.post(f"/ops-hq/records/{mod}/k1", headers=merch_hdr, json={}).status_code == 403

    r_crm = client.post("/ops-hq/records/crm/lead-1", headers=admin_hdr, json={"brand": "Nordic Skin", "stage": "Trial", "mrr_eur": 49})
    assert r_crm.status_code == 200
    r_fin = client.post("/ops-hq/records/financials/2026-12", headers=admin_hdr, json={"ai_api_cost": 42, "hosting_cost": 20})
    assert r_fin.status_code == 200
    ov = client.get("/ops-hq/overview", headers=admin_hdr).json()["ops_hq"]
    assert len(ov["crm_pipeline"]) == 1
    assert len(ov["knowledge_base"]) >= 4


# ─── PHASE E & F: PUBLIC WEBSITE COO REDESIGN, RESPONSIVE & ACCESSIBILITY AUDIT ───

def test_phase_e_f_public_website_coo_redesign_responsive_and_a11y():
    root = os.path.dirname(__file__)
    html = open(os.path.join(root, "index.html"), encoding="utf-8").read()
    lower = html.lower()

    # Exact Shopify & directive copy checks
    assert "Your store deserves" in html and "a COO." in html
    assert "Understand. Act. Grow." in html
    assert "Your business. Your progress. Your OPS." in html
    assert "Illustrative Sample" in html
    assert "marketplaces.html" not in lower
    assert "stripe" not in lower
    assert 'class="cta"' in html  # Preserves pricing.js anchor hook

    # 13 structured homepage sections / anchors & FAQs
    for anchor in (
        'id="value-proposition"', 'id="demo"', 'id="problems"', 'id="how"',
        'id="daily-brief-demo"', 'id="action-center-demo"', 'id="business-memory"',
        'id="ozellikler"', 'id="evidence"', 'id="security"', 'id="faq"', 'class="cta"'
    ):
        assert anchor in html, f"Missing homepage section {anchor}"

    # Responsive & accessibility essentials across core HTML pages
    for page in ("index.html", "app.html", "admin.html", "legal.html"):
        txt = open(os.path.join(root, page), encoding="utf-8").read()
        assert '<meta name="viewport"' in txt, f"Missing viewport meta in {page}"
        assert "@media" in txt, f"Missing responsive @media CSS in {page}"
        assert re.search(r"<html[^>]+lang=", txt), f"Missing lang attribute in {page}"


def test_design_first_and_continuous_deployment_architecture(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    root = os.path.dirname(os.path.abspath(__file__))
    css = open(os.path.join(root, "design-system.css"), encoding="utf-8").read()
    assert ':root[data-theme="dark"]' in css
    assert "--ops-bg" in css and "--ops-surface" in css and "--ops-text" in css
    assert ".ops-theme-btn" in css

    for page in ("index.html", "app.html"):
        txt = open(os.path.join(root, page), encoding="utf-8").read()
        assert "design-system.css" in txt
        assert "ops-theme" in txt

    idx = open(os.path.join(root, "index.html"), encoding="utf-8").read()
    assert "data-theme-toggle" in idx
    assert "Sorunlar" in idx and "Probleme" in idx
    assert "ops-language-change" in idx
    assert "stripe" not in idx.lower()
    assert "marketplaces.html" not in idx.lower()

    adm = open(os.path.join(root, "admin.html"), encoding="utf-8").read()
    assert "hqDesignCenterBox" in adm
    assert "design_and_experience_center" in adm
    assert "deployment_status" in adm and "visual_quality_status" in adm

    client = TestClient(main.app)
    admin_hdr = {"Authorization": f"Bearer {_tok('founder@opsintelligence.org')}"}
    hq = client.get("/ops-hq/overview", headers=admin_hdr).json()["ops_hq"]
    dc = hq.get("design_and_experience_center", {})
    assert dc.get("directive_task_id") == "DESIGN-001"
    assert len(dc.get("modules", [])) == 9
    design_task = next(t for t in hq["tasks"] if t["task_id"] == "DESIGN-001")
    for k in (
        "implementation_status",
        "deployment_status",
        "functional_test_status",
        "visual_quality_status",
        "review_status",
        "founder_approval_status",
    ):
        assert k in design_task and design_task[k]

