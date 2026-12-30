from datetime import datetime, timedelta, timezone
import json
import os
import subprocess

from fastapi.testclient import TestClient
import jwt

import main
import ops_hq_v2
import profit_digest


def _tok(email: str, plan: str = "scale") -> str:
    return jwt.encode(
        {"sub": email, "plan": plan, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.validate_jwt_secret(),
        algorithm=main.JWT_ALGORITHM,
    )


def test_p0_tax_vault_never_shows_100_when_zero_reserved_or_no_tax_due():
    # Positive tax target with 0 reserved -> MUST be 0.0%, status="empty" (never 100%)
    s_empty = main._compute_tax_summary({
        "country": "US",
        "business_type": "sole",
        "revenue_ytd": 48500.0,
        "expenses_ytd": 29800.0,
        "reserve_saved": 0.0,
        "currency": "USD",
    })
    calc1 = s_empty["calculations"]
    assert calc1["estimated_tax_due"] > 0
    assert calc1["reserve_progress_pct"] == 0.0
    assert calc1["reserve_progress_status"] == "empty"

    # Zero tax due with 0 reserved -> MUST be None / no_tax_due (never 100% funded)
    s_none = main._compute_tax_summary({
        "country": "US",
        "business_type": "sole",
        "revenue_ytd": 5300.0,  # a US sole trader owes self-employment tax from $400 of profit
        "expenses_ytd": 5000.0,
        "reserve_saved": 0.0,
        "currency": "USD",
    })
    calc2 = s_none["calculations"]
    assert calc2["estimated_tax_due"] == 0.0
    assert calc2["reserve_progress_pct"] is None
    assert calc2["reserve_progress_status"] == "no_tax_due"


def test_p0_connection_health_detects_missing_or_expired_customer_scope():
    st_missing_cust = main.public_store({
        "platform": "shopify",
        "domain": "merchant-test.myshopify.com",
        "scope": "read_orders,read_products",
        "status": "connected",
    })
    assert st_missing_cust["has_customer_scope"] is False
    assert st_missing_cust["needs_reauth"] is True
    assert st_missing_cust["connection_health_pct"] < 100

    st_expired_cust = main.public_store({
        "platform": "shopify",
        "domain": "merchant-test.myshopify.com",
        "scope": "read_orders,read_products,read_customers",
        "status": "connected",
        "customers_auth_ok": False,
    })
    assert st_expired_cust["needs_reauth"] is True
    assert st_expired_cust["connection_health_pct"] < 100

    out = profit_digest.compute_live_profit_and_cohorts(None, None, [], [], shop_domain="", customers_auth_ok=False)
    assert out["ltv_summary"]["total_unique_customers"] == 0
    assert out["ltv_summary"]["data_available"] is False
    assert out["ltv_summary"]["repeat_rate_pct"] is None
    assert out["ltv_summary"]["avg_ltv"] is None


def test_p0_ledger_persistence_and_tenant_isolation():
    main._MEM_LEDGER_STORE.clear()
    client = TestClient(main.app)
    hdr_a = {"Authorization": f"Bearer {_tok('merchant-a@shop.test')}"}
    hdr_b = {"Authorization": f"Bearer {_tok('merchant-b@shop.test')}"}

    assert client.get("/ledger/items").status_code in (401, 403)

    r_add = client.post("/ledger/items", headers=hdr_a, json={
        "description": "Kargo Ödemesi",
        "type": "expense",
        "amount": 1250.5,
        "currency": "TRY",
        "date": "22.12.2026",
    })
    assert r_add.status_code == 200
    created_id = r_add.json()["item"]["id"]

    list_a = client.get("/ledger/items", headers=hdr_a).json()["items"]
    list_b = client.get("/ledger/items", headers=hdr_b).json()["items"]
    assert any(x["id"] == created_id for x in list_a)
    assert len(list_b) == 0

    client.delete(f"/ledger/items/{created_id}", headers=hdr_b)
    assert any(x["id"] == created_id for x in client.get("/ledger/items", headers=hdr_a).json()["items"])

    client.delete(f"/ledger/items/{created_id}", headers=hdr_a)
    assert len(client.get("/ledger/items", headers=hdr_a).json()["items"]) == 0


def test_v2_coo_state_memory_actions_momentum_and_founder_hq_rbac(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_GOALS.clear()
    ops_hq_v2._MEM_STATE.clear()

    client = TestClient(main.app)
    hdr_a = {"Authorization": f"Bearer {_tok('merchant-a@shop.test')}"}
    hdr_b = {"Authorization": f"Bearer {_tok('merchant-b@shop.test')}"}
    hdr_admin = {"Authorization": f"Bearer {_tok('founder@opsintelligence.org')}"}

    st_a = client.get("/v2/coo/state", headers=hdr_a).json()
    assert st_a["success"] is True
    assert st_a["philosophy"] == "Understand. Act. Grow."
    assert len(st_a["daily_brief"]["items"]) >= 1
    assert len(st_a["actions"]) >= 1

    # Memory tenant isolation
    mem_r = client.post("/v2/coo/memory", headers=hdr_a, json={
        "category": "operational_constraints",
        "title": "Secret Supplier Lead Time",
        "value_text": "21 days sea freight",
        "provenance": "merchant_provided",
    })
    assert mem_r.status_code == 200
    st_b = client.get("/v2/coo/state", headers=hdr_b).json()
    assert all("Secret Supplier Lead Time" not in m["title"] for m in st_b["memory"])

    # Founder-only OPS HQ & self-approval block
    assert client.get("/ops-hq/overview", headers=hdr_a).status_code == 403
    assert client.post("/ops-hq/tasks/P0-1", headers=hdr_admin, json={"status": "Approved", "actor_role": "agent"}).status_code == 403
    assert client.post("/ops-hq/tasks/P0-1", headers=hdr_admin, json={"status": "Approved", "actor_role": "founder"}).status_code == 200

    assert ops_hq_v2.classify_account_segment({"email": "reviewer-a@ops-review.local", "name": "Reviewer"}) == "test"
    assert ops_hq_v2.classify_account_segment({"email": "founder@realbrand.com", "stores": [{"status": "connected"}]}) == "real"


def test_v2_frontend_preservation_and_trust_layer_js():
    root = os.path.dirname(os.path.abspath(__file__))
    app_html = open(os.path.join(root, "app.html"), encoding="utf-8").read()
    idx_html = open(os.path.join(root, "index.html"), encoding="utf-8").read()
    adm_html = open(os.path.join(root, "admin.html"), encoding="utf-8").read()
    enh_js = open(os.path.join(root, "ops-v2-enhancements.js"), encoding="utf-8").read()

    assert "design-system.css" in app_html
    assert "ops-trust-layer.js" in app_html
    assert "ops-exp2.js" in app_html
    assert "stripe" not in idx_html.lower()
    assert "marketplaces.html" not in idx_html.lower()
    assert 'id="segmentFilter"' in adm_html and 'data-tab="opshq"' in adm_html

    # Preserves all 13 original dashboard routes in grouped navigation
    for page_id in ("overview", "insights", "finance", "sku-profit", "tax", "customers", "ads", "connections", "benchmark", "reports", "cobuild", "plans", "personalize"):
        assert f"'{page_id}'" in enh_js

    # Run Node check executing ops-trust-layer.js & validating JS syntax of all V2 / Exp 2.0 modules
    node_bin = "/usr/local/bin/node"
    js_script = """
    const fs = require('fs');
    const vm = require('vm');
    for (const f of ['ops-trust-layer.js', 'ops-exp2.js', 'ops-v2-enhancements.js', 'visual-3d.js', 'charts.js', 'ads-tax.js', 'profit-cohort.js', 'account-connect.js']) {
      new Function(fs.readFileSync(f, 'utf8'));
    }
    const ctx = { window: {}, localStorage: { getItem: () => 'tr' } };
    vm.runInNewContext(fs.readFileSync('ops-trust-layer.js', 'utf8'), ctx);
    const T = ctx.window.OPS_TRUST;
    const z1 = T.resolveTaxProgress(0, 21140, null);
    if (z1.pct !== 0 || z1.status !== 'empty') throw new Error('Expected 0% empty on 0/21140, got ' + JSON.stringify(z1));
    const z2 = T.resolveTaxProgress(0, 0, 100);
    if (z2.pct !== null || z2.status !== 'no_tax_due') throw new Error('Expected null no_tax_due when due=0, got ' + JSON.stringify(z2));
    const ch0 = T.computeConnectionHealth({ stores: [], marketplaces: [] });
    if (ch0.overallPct !== 0) throw new Error('Expected 0% when unconnected');
    const chBad = T.computeConnectionHealth({ stores: [{ status: 'connected', scope: 'read_orders,read_products' }], marketplaces: [] });
    if (chBad.overallPct >= 100 || !chBad.needsReauth) throw new Error('Expected <100% and needsReauth when customer scope missing');
    console.log('V2_TRUST_JS_OK');
    """
    proc = subprocess.run([node_bin, "-e", js_script], cwd=root, capture_output=True, text=True, check=True)
    assert "V2_TRUST_JS_OK" in proc.stdout
