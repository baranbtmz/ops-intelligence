"""The OPS home inside Shopify Admin: who may read its figures, whose figures they are, and what it may store."""
import time

import jwt
import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
import shopify_home
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

OWNER, ONE, TWO = "owner@example.invalid", "one-shop.myshopify.com", "two-shop.myshopify.com"
KEY, SECRET = "test-key", "test-only-shopify-secret-32-bytes-min"
PROFIT = {ONE: 100.0, TWO: 900.0}


def _figures(db, email, shop=None, force=False):
    net = PROFIT[shop or ONE]
    return {"connected": True, "currency": "TRY", "order_count": 10, "estimated_sku_count": 0,
            "pnl": {"gross_revenue": 1000.0, "net_sales": 1000.0, "net_profit": net, "net_margin_pct": net / 10}}


@pytest.fixture
def api(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "home.db"))
    store = lambda d: {"platform": "shopify", "status": "connected", "domain": d}
    db.table("users").insert({"email": OWNER, "name": "Test", "plan": "growth", "stores": [store(ONE), store(TWO)]}).execute()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", KEY)
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", SECRET)
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", _figures)
    yield TestClient(main.app), db
    for name, val in list(vars(ops_hq_v2).items()):
        if name.startswith("_MEM_") and hasattr(val, "clear") and name != "_MEM_FUNNEL_SESSIONS":
            val.clear()


def _headers(shop):
    now = int(time.time())
    claims = {"iss": f"https://{shop}/admin", "dest": f"https://{shop}", "aud": KEY, "sub": "1", "nbf": now - 5, "iat": now - 5, "exp": now + 60}
    return {"Authorization": "Bearer " + jwt.encode(claims, SECRET, algorithm="HS256")}


def _ask(client, shop, token_shop=None, app_shop=None, headers=None):
    body = {"shop": shop, "app_token": main.create_shopify_embedded_token(OWNER, app_shop or shop), "lang": "en"}
    return client.post("/shopify/app/overview", json=body, headers=_headers(token_shop or shop) if headers is None else headers)


def test_figures_need_shopifys_token_and_ours_for_the_same_store(api):
    client, _ = api
    assert _ask(client, ONE).status_code == 200
    assert _ask(client, ONE, headers={}).status_code in (401, 403)
    assert _ask(client, ONE, token_shop=TWO).status_code == 401
    assert _ask(client, ONE, app_shop=TWO).status_code in (401, 403)


def test_each_store_shows_its_own_figures_and_only_what_the_page_needs(api):
    client, _ = api
    for shop in (ONE, TWO):
        out = _ask(client, shop).json()
        assert out["bundle"]["kpis"]["net_profit"] == PROFIT[shop] and out["bundle"]["currency"] == "TRY"
        assert len(out["bundle"]["steps"]) <= 3
        assert OWNER not in str(out) and "access_token" not in str(out)


def test_opening_one_store_does_not_rewrite_what_ops_learned_about_the_business(api):
    client, db = api
    learned = lambda: sorted(str(r["value_text"]) for r in db.table("ops_business_memory").select("*").eq("user_email", OWNER).execute().data)
    assert client.get("/exp2/bundle", headers={"Authorization": f"Bearer {main.create_token(OWNER, 'growth')}"}).status_code == 200
    before = learned()
    assert any("10" in v for v in before)
    assert _ask(client, TWO).status_code == 200
    assert learned() == before


def test_only_the_pages_own_files_are_served_and_every_link_works(api):
    client, _ = api
    for name in ("main.py", ".env", "users.json", "..%2Fmain.py", "app.html"):
        assert client.get(f"/shopify/app/static/{name}").status_code == 404
    for name, kind in shopify_home.ASSETS.items():
        res = client.get(shopify_home.asset_url(name))
        assert res.status_code == 200 and res.headers["content-type"].startswith(kind) and res.content


@pytest.mark.parametrize("lang", ["tr", "en", "de"])
def test_the_opening_screen_speaks_the_admins_language_and_escapes_what_it_shows(lang):
    page = shopify_home.render_bootstrap(ONE, KEY, lang)
    page = page if isinstance(page, str) else page.body.decode()
    assert f'<html lang="{lang}"' in page
    assert "<script>alert" not in str(shopify_home.render_bootstrap(ONE, '"><script>alert(1)</script>', lang))


def test_before_the_first_sale_the_brief_claims_no_sales_pace():
    lp = {"connected": True, "currency": "TRY", "critical_stock_skus": 6, "out_of_stock_skus": 6, "estimated_sku_count": 26, "skus": [],
          "pnl": {"orders": 0, "net_sales": 0.0, "net_profit": 0.0, "net_margin_pct": 0.0}}
    stock = lambda live, lang: next(i for i in ops_hq_v2.build_daily_brief(OWNER, live_profit=live, lang=lang)["items"] if i["id"] == "brief-stock")
    for lang, title in (("tr", "6 ürünün stok adedini kontrol et"), ("en", "Check the stock of 6 products"), ("de", "Bestand von 6 Produkten prüfen")):
        item = stock(lp, lang)
        assert item["action_title"] == title
        assert not any(w in str(item) for w in ("14", "sales pace", "satış hızı", "Reorder", "tükenmeden"))
    sold = {**lp, "pnl": {**lp["pnl"], "orders": 12}}
    assert stock({**sold, "out_of_stock_skus": 0}, "en")["action_title"] == "Consider reordering 6 products before they run out"
    assert "before they run out" not in stock(sold, "en")["action_title"]  # they already have


def test_store_facts_say_unknown_instead_of_zero():
    assert main._store_facts({"connected": False}) == {}
    facts = main._store_facts({"connected": True, "catalogue_products": 26, "cost_item_count": 26, "estimated_sku_count": 26, "critical_stock_skus": 6, "out_of_stock_skus": 4,
                               "pnl": {"orders": 0}, "customers_auth_ok": False, "ltv_summary": {"total_unique_customers": 0}})
    assert facts["products"] == 26 and facts["orders"] == 0 and (facts["stock_out"], facts["stock_low"]) == (4, 2)
    assert facts["customers"] is None and facts["read_at"] is None and facts["stock_unknown"] is None
    assert main._store_facts({"connected": True, "stock_watch": {"unknown": 3}})["stock_unknown"] == 3


def test_a_permission_that_is_missing_is_shown_as_missing():
    page = shopify_home.render_home(shop=ONE, api_key=KEY, app_token="t", install_url="/i", launch_url="/l", lang="en", plan_key="growth", used=2, limit=50, scope="read_orders,read_products")
    assert page.count("Not allowed</strong>") == 4 and page.count("Can be read</strong>") == 2
    assert page.count('data-t="activeTag"') == 1 and "Manage plan in Shopify" in page
