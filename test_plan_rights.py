"""What each package opens (approved 2026-12-31). The server decides; the screen only explains."""
from datetime import datetime, timedelta, timezone
import json

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import main
import ops_demo
import plan_rights
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

ME, SHOP = "sahip@shop.test", "gercek.myshopify.com"


def orders(ages):
    now = datetime.now(timezone.utc)
    return pd.DataFrame([{
        "order_id": str(i), "id": str(i), "name": f"#{i}", "created_at": (now - timedelta(days=age)).isoformat(), "total_price": 100.0, "subtotal_price": 100.0, "total_refunded": 0.0,
        "financial_status": "paid", "customer_id": "c1", "email": "alici@example.com", "customer_email": "alici@example.com",
        "line_items": [{"product_id": "p1", "variant_id": "v1", "title": "Mavi Kupa", "sku": "KUPA", "quantity": 1, "price": "100.0"}],
    } for i, age in enumerate(ages)])


@pytest.fixture
def w(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "p.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.setattr(main, "get_admin_emails", lambda: set())
    store = {"platform": "shopify", "domain": SHOP, "status": "connected", "access_token": "t", "scope": "read_orders"}
    db.table("users").insert({"email": ME, "name": "Sahip", "plan": "free", "stores": [store]}).execute()
    monkeypatch.setattr(main, "get_connected_shop", lambda email, shop=None: store)
    products = pd.DataFrame([{"product_id": "p1", "variant_id": "v1", "title": "Mavi Kupa", "sku": "KUPA", "price": 100.0, "inventory_quantity": 5}])

    def read(email, domain, token, force_refresh=False):
        main._LIVE_SHOPIFY_PROFIT_CACHE[f"{email}::{domain}"] = (datetime.now().timestamp(), {"shop": {"currency": "TRY", "time_zone": "Europe/Istanbul"}, "raw_customers": [{"id": "c1", "email": "alici@example.com", "orders_count": 3}], "customers_auth_ok": True})
        return orders([0, 5, 20, 45, 200]), products, ""
    monkeypatch.setattr(main, "_get_live_shopify_dfs", read)
    c = TestClient(main.app, headers={"Authorization": f"Bearer {main.create_token(ME, 'free')}"})
    c.db, c.plan = db, lambda p: db.table("users").update({"plan": p}).eq("email", ME).execute()
    yield c
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()


GATED = [
    ("starter", "POST", "/ledger/items", {"description": "x", "type": "income", "amount": 5, "currency": "TRY"}),
    ("starter", "POST", "/profit/sku", {"sku_key": "v1", "unit_cost": 10}), ("starter", "POST", "/exp2/actions", {"title": "x"}),
    ("starter", "POST", "/v2/coo/memory", {"title": "x"}), ("starter", "POST", "/v2/coo/journal", {"body": "x"}), ("starter", "POST", "/tax/profile", {}),
    ("starter", "GET", "/exp2/insights/financial", None), ("starter", "GET", "/exp2/insights/customer", None), ("starter", "GET", "/exp2/insights/inventory", None),
    ("starter", "GET", "/exp2/profit-statement", None), ("starter", "GET", "/exp2/order-report", None), ("starter", "POST", "/exp2/ask", {"question": "kaç?"}),
    ("starter", "POST", "/report/pdf", {}), ("starter", "POST", "/analysis/pdf", {}), ("starter", "PUT", "/exp2/logo", {}), ("starter", "POST", "/digest/send-now", {}),
    ("growth", "GET", "/exp2/insights/forecasting", None), ("growth", "GET", "/exp2/insights/simulator", None), ("growth", "POST", "/exp2/plan", {}), ("growth", "POST", "/exp2/scenarios", {}),
    ("scale", "GET", "/exp2/insights/market", None), ("scale", "GET", "/cobuild/benchmark", None), ("scale", "GET", "/v2/circle/compare", None),
    ("scale", "POST", "/cobuild/automations", {}), ("scale", "POST", "/cobuild/automations/evaluate", {}),
]


@pytest.mark.parametrize("need,method,path,body", GATED, ids=lambda v: str(v)[:40])
def test_a_function_is_refused_below_its_package_and_not_from_it_on(w, need, method, path, body):
    for plan in plan_rights.ORDER:
        w.plan(plan)
        r = w.request(method, path, json=body, headers={"Accept-Language": "en"})
        refused = r.status_code == 403 and r.json().get("code") == "plan_required"
        assert refused == (plan_rights.level(plan) < plan_rights.level(need)), (plan, r.status_code, r.text[:200])
        if refused:
            assert r.json()["plan"] == need and need.capitalize() in r.json()["detail"] and "records stay" in r.json()["detail"]


@pytest.mark.parametrize("mode,need", [(m, plan_rights.NEEDS[f]) for m, f in plan_rights.AI_MODES.items()])
def test_ai_helpers_follow_the_same_table(w, monkeypatch, mode, need):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    for plan in plan_rights.ORDER:
        w.plan(plan)
        r = w.post("/api/ai/workspace", json={"mode": mode, "payload": {}, "language": "tr"})
        assert (r.status_code == 403 and r.json().get("code") == "plan_required") == (plan_rights.level(plan) < plan_rights.level(need)), (plan, r.text[:150])


def test_standard_gets_thirty_days_of_its_own_sales_and_no_profit_product_or_buyer(w):
    raw = w.get("/exp2/bundle?lang=tr")
    b = raw.json()
    assert raw.status_code == 200 and b["connected"]
    assert (b["kpis"]["revenue"], b["kpis"]["orders"], b["currency"]) == (300.0, 3, "TRY")
    assert b["kpis"]["net_profit"] is None and b["kpis"]["margin_pct"] is None and b["kpis"]["revenue_delta_pct"] is None
    assert b["top_product"] == {"title": "Mavi Kupa", "units": 3} and b["missing_costs"] == 1 and b["refunds"] == {"amount": 0.0, "orders": 0}
    assert b["rights"]["window_days"] == 30 and b["rights"]["closed"]["profit"] == "starter"
    seen = raw.text + w.get("/profit/overview").text + w.get("/v2/coo/state").text + w.get("/alerts/live").text
    assert "alici@" not in seen
    over = w.get("/profit/overview").json()
    assert over["skus"] == [] and over["customers"] == [] and not ({"total_cogs", "profit_before_ads"} & set(over["pnl"]))
    w.plan("starter")
    b = w.get("/exp2/bundle?lang=tr").json()
    assert b["kpis"]["revenue"] == 500.0 and b["kpis"]["net_profit"] is not None and b["rights"]["window_days"] is None and "simulator" in b["rights"]["closed"]


def test_the_first_day_counted_follows_the_stores_own_calendar():
    zone = "Pacific/Kiritimati"  # fourteen hours ahead
    now = datetime.now(timezone.utc)
    today = pd.Timestamp(now).tz_convert(zone).normalize()
    frame = pd.DataFrame({"created_at": [(today - pd.Timedelta(days=29)).isoformat(), (today - pd.Timedelta(days=29, seconds=1)).isoformat(), "bozuk"]})
    assert list(plan_rights.recent_orders(frame, zone).index) == [0]


def test_reading_downloading_and_deleting_stay_open_after_a_step_down(w):
    w.plan("growth")
    item = w.post("/ledger/items", json={"description": "Kira", "type": "expense", "amount": 50, "currency": "TRY"}).json()
    note = w.post("/v2/coo/journal", json={"body": "Not", "title": "Not"}).json()
    w.plan("free")
    assert "Kira" in w.get("/ledger/items").text and "Not" in w.get("/v2/coo/journal").text
    assert w.get("/account/export").status_code == 200 and "Kira" in w.get("/account/export").text
    ident = (item.get("item") or item).get("id")
    assert w.delete(f"/ledger/items/{ident}").status_code == 200 and note
    assert w.post("/exp2/preferences", json={"preferred_language": "de", "preferred_theme": "dark"}).status_code == 200
    assert w.post("/exp2/preferences", json={"my_ops": {"name": "Atölye"}}).status_code == 200
    assert w.post("/exp2/preferences", json={"my_ops": {"hidden": ["goals"]}}).status_code == 403
    assert w.post("/digest/settings", json={"enabled": False}).status_code == 200 and w.post("/digest/settings", json={"enabled": True}).status_code == 403


def test_accounts_paying_at_the_start_keep_what_they_had_while_they_stay(w):
    w.plan("starter")
    assert plan_rights.begin(w.db) == 1 and plan_rights.begin(w.db) == 0
    assert w.get("/exp2/insights/market").status_code == 200 and w.get("/exp2/bundle").json()["rights"]["closed"] == {}
    w.plan("growth")
    assert w.get("/exp2/insights/market").status_code == 403 and w.get("/exp2/insights/simulator").status_code == 200
    w.plan("free")
    assert w.get("/exp2/insights/financial").status_code == 403
    w.db.table("users").insert({"email": "yeni@shop.test", "name": "Y", "plan": "starter"}).execute()
    assert plan_rights.begin(w.db) == 0 and not plan_rights.of(w.db, "yeni@shop.test").kept


def test_the_sample_store_shows_everything(w):
    demo = w.post("/demo/session", headers={"Authorization": ""}).json()["token"]
    head = {"Authorization": f"Bearer {demo}"}
    assert w.get("/exp2/bundle", headers=head).json()["rights"]["closed"] == {}
    assert w.get("/exp2/insights/market", headers=head).status_code == 200


def test_every_function_in_the_table_is_guarded_somewhere():
    used = {f for _, _, f in plan_rights.ROUTES} | set(plan_rights.INSIGHTS.values()) | set(plan_rights.AI_MODES.values()) | {"history", "channels", "daily_mail", "layout"}
    assert used == set(plan_rights.NEEDS) == set(plan_rights._NAMES)


def test_every_guarded_address_exists():
    have = {(m, r.path) for r in main.app.routes if hasattr(r, "methods") for m in r.methods}
    for method, pattern, _ in plan_rights.ROUTES:
        assert any(m == method and pattern.match(p.replace("{", "").replace("}", "")) for m, p in have), pattern.pattern


def test_the_comparison_table_promises_what_the_server_opens():
    rows = {r["feature"]: r["from"] for r in main.plans.CATALOG["compare"] if r.get("feature")}
    assert rows == plan_rights.NEEDS


def test_an_unknown_profit_is_never_told_as_zero(w):
    for lang in ("tr", "en", "de"):
        b = w.get(f"/exp2/bundle?lang={lang}").json()
        said = json.dumps([b["daily_brief"]["items"], b["actions"]], ensure_ascii=False) + w.get(f"/exp2/insights/reports?lang={lang}").text
        assert "300" in said and "30" in b["daily_brief"]["items"][0]["what_happened"]
        assert not [x for x in ("katkı kârı", "contribution profit", "Deckungsbeitrag", "Katkı kârı") if x in said]
        assert b["actions"] == []
