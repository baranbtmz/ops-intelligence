"""Package C: a store joins a workspace only with a code from that workspace and Shopify's own session, and never sits in two accounts."""
import os
import time
from types import SimpleNamespace

import pandas as pd
import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("JWT_SECRET", "local-test-secret-minimum-32-characters-long")

import fx_rates
import main
import store_link
import store_view
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

A, B, C = "ana-magaza.myshopify.com", "ikinci-magaza.myshopify.com", "ucuncu.myshopify.com"
OWNER = f"shopify-{A}@ops.local"
HOME_B = f"shopify-{B}@ops.local"


def shop(domain, plan="", **extra):
    paid = {"billing_provider": "shopify", "billing_status": "active", "billing_plan": plan} if plan else {}
    return {"platform": "shopify", "domain": domain, "status": "connected", "access_token": f"t-{domain}", "token_expires_at": time.time() + 9999, "scope": "read_orders", **paid, **extra}


@pytest.fixture
def w(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "s.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.setattr(main, "get_admin_emails", lambda: set())
    monkeypatch.delenv("STRIPE_SECRET_KEY", raising=False)
    monkeypatch.setattr(main, "fetch_shop_profile", lambda domain, token: {"myshopifyDomain": domain} if token else {})
    db.table("users").insert({"email": OWNER, "name": "Ana", "plan": "growth", "stores": [shop(A, "growth")]}).execute()
    db.table("users").insert({"email": HOME_B, "name": "İkinci", "plan": "free", "stores": [shop(B)]}).execute()
    c = TestClient(main.app)
    session = SimpleNamespace(shop=B)
    main.app.dependency_overrides[main.verify_shopify_session_token] = lambda: {"shop": session.shop, "sub": "1"}

    def inside(path, domain=B, account=HOME_B, **body):
        session.shop = body.pop("session_shop", domain)
        return c.post(f"/shopify/app/{path}", json={"shop": domain, "app_token": main.create_shopify_embedded_token(account, domain), **body})
    auth = lambda email: {"Authorization": f"Bearer {main.create_token(email, 'free')}"}
    yield SimpleNamespace(
        db=db, c=c, inside=inside, auth=auth,
        code=lambda email=OWNER: c.post("/workspace/store-link-code", headers=auth(email)).json()["code"],
        user=lambda email: db.table("users").select("*").eq("email", email).execute().data[0],
        put=lambda email, **v: db.table("users").update(v).eq("email", email).execute(),
        shops=lambda email: [s["domain"] for s in db.table("users").select("*").eq("email", email).execute().data[0]["stores"]])
    main.app.dependency_overrides.pop(main.verify_shopify_session_token, None)


def test_a_store_joins_with_the_code_and_only_after_the_merchant_confirms(w):
    code = w.code()
    look = w.inside("link", code=code.lower().replace("-", " ")).json()
    assert look["linked"] is False and look["stores"] == [A] and (look["used"], look["room"]) == (1, 3)
    assert w.shops(HOME_B) == [B] and w.shops(OWNER) == [A]
    assert w.inside("link", code=code, confirm=True).json()["linked"] is True
    assert w.shops(OWNER) == [A, B] and w.shops(HOME_B) == [] and store_link.holders(w.db, B) == [OWNER]
    assert w.user(OWNER)["plan"] == "growth" and w.user(OWNER)["stores"][1]["access_token"] == f"t-{B}"
    # The next opening from store B lands in the shared workspace, for a shorter session than the owner's own.
    assert main.find_shopify_store_by_domain(B)["user"]["email"] == OWNER
    opened = w.c.get(f"/shopify/app/launch?shop={B}&app_token={main.create_shopify_embedded_token(OWNER, B)}", follow_redirects=False).headers["location"]
    claims = main.verify_token(SimpleNamespace(credentials=opened.split("token=")[1].split("&")[0]))
    assert claims["sub"] == OWNER and claims["exp"] - time.time() < 13 * 3600


def test_a_code_works_once_and_not_after_ten_minutes(w, monkeypatch):
    code = w.code()
    w.inside("link", code=code, confirm=True)
    w.db.table("users").insert({"email": f"shopify-{C}@ops.local", "name": "Üç", "plan": "free", "stores": [shop(C)]}).execute()
    third = dict(domain=C, account=f"shopify-{C}@ops.local")
    assert w.inside("link", **third, code=code, confirm=True).status_code == 400
    old, now = w.code(), time.time()
    monkeypatch.setattr(store_link, "time", SimpleNamespace(time=lambda: now + 601))
    assert w.inside("link", **third, code=old, confirm=True).status_code == 400
    assert w.shops(OWNER) == [A, B]


def test_the_code_itself_is_never_stored_and_guessing_stops(w):
    code = w.code().replace("-", "")
    assert code not in str(w.db.table("ops_user_state").select("*").execute().data)
    assert [w.inside("link", code="AAAAAAAAAA").status_code for _ in range(13)][-1] == 429


def test_an_equal_email_address_joins_nothing(w):
    w.put(HOME_B, name="Ana")
    assert w.inside("link", code="").status_code == 400 and w.inside("link", code=OWNER, confirm=True).status_code == 400
    assert w.shops(OWNER) == [A]


def test_the_store_must_prove_itself_through_shopify(w, monkeypatch):
    code = w.code()
    assert w.inside("link", code=code, confirm=True, session_shop=C).status_code == 401  # another store's session
    assert w.inside("link", code=code, confirm=True, account="yabanci@shop.test").status_code == 409  # a page of another account
    monkeypatch.setattr(main, "fetch_shop_profile", lambda *a: {})  # Shopify no longer accepts the store's token
    assert w.inside("link", code=code, confirm=True).status_code == 409
    assert w.shops(OWNER) == [A] and w.shops(HOME_B) == [B]


def test_team_members_and_the_demo_cannot_make_a_code(w):
    team = main.create_team_access_token(OWNER, "ekip@shop.test", "ops", "x", access_mode="editor", perms=["connections"])
    assert w.c.post("/workspace/store-link-code", headers={"Authorization": f"Bearer {team}"}).status_code == 403
    assert w.c.post("/workspace/store-link-code", headers=w.auth(main.ops_demo.new_demo_email())).status_code == 403


def test_the_store_limit_counts_every_channel_and_the_best_plan(w):
    for i in (1, 2):
        w.db.table("marketplace_connections").insert({"id": f"m{i}", "user_email": OWNER, "channel": "etsy", "store_identifier": str(i)}).execute()
    full = w.inside("link", code=w.code(), confirm=True)
    assert full.status_code == 409 and "3" in full.json()["detail"] and w.shops(HOME_B) == [B]
    w.put(HOME_B, plan="scale", stores=[shop(B, "scale")])  # the store brings a bigger plan with it
    assert w.inside("link", code=w.code(), confirm=True).json()["plan"] == "scale"
    assert w.user(HOME_B)["plan"] == "free"


def test_a_workspace_paid_on_the_website_is_refused(w, monkeypatch):
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_x")
    monkeypatch.setattr(main, "has_active_stripe_subscription", lambda *a: True)
    w.put(OWNER, stores=[shop(A)])
    assert w.inside("link", code=w.code(), confirm=True).status_code == 409 and w.shops(HOME_B) == [B]


def test_a_store_that_leads_its_own_workspace_is_not_moved(w):
    w.put(HOME_B, stores=[shop(B), shop(C)])
    assert w.inside("link", code=w.code(), confirm=True).status_code == 409


def test_a_failed_write_leaves_the_store_in_one_account(w, monkeypatch):
    real, seen = w.db.table, []

    class Breaks:
        def __init__(self, t): self.t = t
        def __getattr__(self, name): return getattr(self.t, name)
        def update(self, values):
            seen.append(values)
            if len(seen) == 2:
                raise RuntimeError("write lost")
            return self.t.update(values)
    monkeypatch.setattr(w.db, "table", lambda name: Breaks(real(name)) if name == "users" else real(name))
    with pytest.raises(RuntimeError):
        store_link.move(w.db, B, HOME_B, OWNER, main._paid_shopify_plan, True)
    monkeypatch.setattr(w.db, "table", real)
    assert store_link.holders(w.db, B) == [HOME_B] and w.shops(OWNER) == [A]


def test_costs_travel_with_the_store_and_come_back(w):
    add = lambda email, key, cost, domain="": w.db.table("profit_sku_configs").insert({"user_email": email, "sku_key": key, "unit_cost": cost, "shop_domain": domain}).execute()
    add(OWNER, "MUM", 10, A), add(HOME_B, "MUM", 4), add(HOME_B, "__PREFS__", 0)
    rows = lambda email: {(r["shop_domain"], r["sku_key"]): r["unit_cost"] for r in w.db.table("profit_sku_configs").select("*").eq("user_email", email).execute().data}
    w.inside("link", code=w.code(), confirm=True)
    assert rows(OWNER) == {(A, "MUM"): 10, (B, "MUM"): 4}
    assert w.c.post("/workspace/stores/detach", json={"shop": B}, headers=w.auth(OWNER)).status_code == 200
    assert rows(OWNER) == {(A, "MUM"): 10} and rows(HOME_B)[(B, "MUM")] == 4
    assert w.shops(OWNER) == [A] and w.shops(HOME_B) == [B] and "linked_at" not in w.user(HOME_B)["stores"][0]


def test_a_store_can_leave_from_its_own_admin_and_takes_its_plan_along(w):
    w.put(OWNER, plan="free", stores=[shop(A)])
    w.put(HOME_B, plan="growth", stores=[shop(B, "growth")])
    w.inside("link", code=w.code(), confirm=True)
    # The free workspace holds one store, but the arriving store pays for three.
    assert w.user(OWNER)["plan"] == "growth" and w.user(HOME_B)["plan"] == "free"
    assert w.inside("unlink", account=OWNER).status_code == 200
    assert w.user(OWNER)["plan"] == "free" and w.user(HOME_B)["plan"] == "growth"
    old = w.c.get(f"/shopify/app/launch?shop={B}&app_token={main.create_shopify_embedded_token(OWNER, B)}", follow_redirects=False)
    assert "token=" not in old.headers["location"]  # a page left open before does not open the workspace any more
    assert w.inside("unlink").status_code == 409  # its own workspace


def test_only_the_owner_can_detach(w):
    w.inside("link", code=w.code(), confirm=True)
    assert w.c.post("/workspace/stores/detach", json={"shop": B}, headers=w.auth(HOME_B)).status_code == 409
    assert w.c.post("/workspace/stores/detach", json={"shop": B}, headers=w.auth("yabanci@shop.test")).status_code == 404
    assert w.shops(OWNER) == [A, B]


# ── One store, one account ──
def test_a_connected_store_is_refused_in_a_second_account(w, monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "k"), monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "s" * 32)
    w.db.table("users").insert({"email": "web@shop.test", "name": "Web", "plan": "growth", "stores": []}).execute()
    start = w.c.post("/shopify/connect/start", json={"shop": B, "lang": "en"}, headers=w.auth("web@shop.test"))
    assert start.status_code == 409 and "another OPS account" in start.json()["detail"]
    with pytest.raises(main.HTTPException) as e:
        main.save_shopify_store("web@shop.test", B, "t", "read_orders")
    assert e.value.status_code == 409 and store_link.holders(w.db, B) == [HOME_B]
    main.save_shopify_store(HOME_B, B, "new", "read_orders")  # its own account renews as before
    monkeypatch.setattr(main, "verify_shopify_hmac", lambda p: True)
    monkeypatch.setattr(main.requests, "post", lambda *a, **k: pytest.fail("no token may be asked for"))
    back = w.c.get(f"/shopify/callback?shop={B}&code=x&state={main.create_shopify_state('web@shop.test', B)}", follow_redirects=False)
    assert "store_in_other_account" in back.headers["location"]


def test_renewing_the_token_keeps_the_link(w):
    w.inside("link", code=w.code(), confirm=True)
    main.save_shopify_store(OWNER, B, "renewed", "read_orders")
    assert w.user(OWNER)["stores"][1]["linked_at"] and w.user(OWNER)["stores"][1]["access_token"] == "renewed"


def test_a_marketplace_store_is_refused_in_a_second_account(w, monkeypatch):
    monkeypatch.setattr(main, "run_marketplace_pipeline", lambda *a: {"orders_count": 0, "products_count": 0, "metrics": {}})
    w.db.table("users").insert({"email": "web@shop.test", "name": "Web", "plan": "growth", "stores": []}).execute()
    body = {"channel": "etsy", "credentials": {"shop_id": "77", "api_key": "k", "access_token": "t"}}
    assert w.c.post("/marketplaces/connect", json=body, headers=w.auth(OWNER)).status_code == 200
    assert w.c.post("/marketplaces/connect", json=body, headers=w.auth(OWNER)).status_code == 200  # again in the same account: an update
    assert w.c.post("/marketplaces/connect", json=body, headers=w.auth("web@shop.test")).status_code == 409


# ── Plans with several stores ──
def test_the_highest_active_plan_counts_and_a_store_without_one_takes_nothing_away(w):
    w.put(OWNER, plan="scale", stores=[shop(A, "scale"), shop(B)])
    main.clear_shopify_billing(OWNER, B, "inactive")
    assert w.user(OWNER)["plan"] == "scale"
    main.mark_shopify_billing(OWNER, B, "starter")
    assert w.user(OWNER)["plan"] == "scale" and store_link.second_payments(w.user(OWNER)["stores"]) == [A, B]
    main.clear_shopify_billing(OWNER, A, "cancelled")
    assert w.user(OWNER)["plan"] == "starter"
    main.clear_shopify_billing(OWNER, B, "cancelled")
    assert w.user(OWNER)["plan"] == "free"


def test_a_plan_from_elsewhere_survives_a_store_that_never_paid(w):
    w.db.table("users").insert({"email": "web@shop.test", "name": "Web", "plan": "scale", "stores": [shop(C)]}).execute()
    main.clear_shopify_billing("web@shop.test", C, "inactive")
    main.disconnect_shopify_store(C)
    assert w.user("web@shop.test")["plan"] == "scale" and w.user("web@shop.test")["stores"][0]["status"] == "uninstalled"


# ── All stores in one view ──
def orders(shop_no, sku, price, n=2):
    return pd.DataFrame([{"order_id": f"#{shop_no}{i}", "created_at": pd.Timestamp.now(tz="UTC") - pd.Timedelta(days=i + 2), "total_price": price, "total_tax": 0.0, "current_tax": 0.0, "financial_status": "paid",
                          "fulfillment_status": "fulfilled", "channel": "shopify", "customer_id": f"{shop_no}{i}", "refunded_amount": 0.0,
                          "line_items": [{"sku": sku, "variant_id": f"v{shop_no}", "title": f"Mum {shop_no}", "quantity": 1, "price": price}]} for i in range(n)])


def products(shop_no, sku, price, stock):
    return pd.DataFrame([{"product_id": f"p{shop_no}", "variant_id": f"v{shop_no}", "sku": sku, "sku_shared": False, "title": f"Mum {shop_no}", "price": price, "cost": None, "inventory": stock, "inventory_known": True, "on_sale": True, "gift_card": False}])


@pytest.fixture
def two(w, monkeypatch):
    w.put(OWNER, stores=[shop(A, "growth"), shop(B)])
    data = {A: (orders(1, "MUM", 100.0), products(1, "MUM", 100.0, 5), "TRY"), B: (orders(2, "MUM", 10.0), products(2, "MUM", 10.0, 7), "USD")}
    broken = set()

    def read(email, domain, token, force_refresh=False):
        if domain in broken:
            return None, None, "HTTP 500"
        o, p, cur = data[domain]
        main._LIVE_SHOPIFY_PROFIT_CACHE[f"{email}::{domain}"] = (time.time(), {"shop": {"currency": cur, "time_zone": "Europe/Istanbul"}, "raw_customers": [], "customers_auth_ok": True})
        return o, p, ""
    monkeypatch.setattr(main, "_get_live_shopify_dfs", read)
    rate = SimpleNamespace(value=40.0)
    fake = lambda a, b, day: 1.0 if a == b else (rate.value and (rate.value if (a, b) == ("USD", "TRY") else 1 / rate.value))
    monkeypatch.setattr(fx_rates, "rate", fake)
    for f in (fx_rates.convert_orders, fx_rates.convert_products, store_view.in_currency, store_view.costs, main.compute_live_profit_and_cohorts):
        d = list(f.__defaults__)
        monkeypatch.setattr(f, "__defaults__", tuple(fake if callable(x) else x for x in d))
    yield SimpleNamespace(w=w, rate=rate, broken=broken, see=lambda key=None: main._compute_user_live_profit_sync(w.db, OWNER, key))
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()


def test_all_stores_add_up_in_one_currency_and_each_can_be_seen_alone(two):
    all_ = two.see()
    assert all_["currency"] == "TRY" and all_["pnl"]["net_sales"] == 1000.0 and all_["pnl"]["orders"] == 4  # 2 x 100 TRY + 2 x 10 USD at 40
    assert [c["key"] for c in all_["connected_channels"]] == [f"shopify:{A}", f"shopify:{B}"]
    parts = {b["key"]: b["gross_revenue"] for b in all_["store_breakdown"]}
    assert parts == {f"shopify:{A}": 200.0, f"shopify:{B}": 800.0}
    assert any(n["code"] == "orders_converted" and B in n["tr"] for n in all_["data_notes"])
    alone = two.see(f"shopify:{B}")
    assert alone["currency"] == "USD" and alone["pnl"]["net_sales"] == 20.0
    assert two.see(f"{A} + {B}")["pnl"]["net_sales"] == 1000.0  # a joined label is not a store


def test_the_same_code_in_two_stores_stays_two_products(two):
    stock = {s["sku_key"]: s["inventory"] for s in two.see()["skus"]}
    assert stock == {"MUM#v1": 5, "MUM#v2": 7}


def test_without_a_rate_the_other_store_is_left_out_and_named(two):
    two.rate.value = None
    got = two.see()
    assert got["pnl"]["net_sales"] == 200.0 and any(n["code"] == "orders_left_out" and B in n["en"] for n in got["data_notes"])


def test_a_store_that_does_not_answer_is_named_and_the_other_still_counts(two):
    two.broken.add(B)
    got = two.see()
    assert got["pnl"]["net_sales"] == 200.0 and B in got["sync_error"]


def test_each_store_keeps_its_own_cost_for_a_shared_code(two):
    save = lambda domain, cost, **b: two.w.c.post("/profit/sku", json={"shop_domain": domain, "sku_key": "MUM", "unit_cost": cost, **b}, headers=two.w.auth(OWNER))
    assert save(A, 30, view=f"shopify:{A}").status_code == 200 and save(B, 2, view=f"shopify:{B}").json()["currency"] == "USD"
    assert {s["sku_key"]: s["unit_cost"] for s in two.see()["skus"]} == {"MUM#v1": 30, "MUM#v2": 80.0}
    assert two.see(f"shopify:{A}")["skus"][0]["unit_cost"] == 30
    # Entered while all stores are on screen, in the currency of that screen.
    two.w.c.post("/profit/sku", json={"shop_domain": f"{A} + {B}", "sku_key": "MUM#v2", "unit_cost": 120, "currency": "TRY", "view": ""}, headers=two.w.auth(OWNER))
    assert {s["sku_key"]: s["unit_cost"] for s in two.see()["skus"]} == {"MUM#v1": 30, "MUM#v2": 120}
    assert two.see(f"shopify:{B}")["skus"][0]["unit_cost"] == 3.0


def test_the_summary_can_show_one_store_only_of_the_own_workspace(two):
    get = lambda q: two.w.c.get(f"/exp2/bundle?lang=tr{q}", headers=two.w.auth(OWNER)).json()
    assert get("")["kpis"]["revenue"] == 1000.0 and get(f"&shop=shopify:{A}")["kpis"]["revenue"] == 200.0
    assert get(f"&shop=shopify:{C}")["connected"] is False


def test_hand_entered_records_never_stand_as_one_stores_sales(two, monkeypatch):
    ledger = [{"id": "1", "description": "Pazar satışı", "type": "income", "amount": 58300.0, "currency": "TRY", "date": "2026-12-01"}]
    real = main._collect_exp2_context_sync
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda *a, **kw: {**real(*a, **kw), "ledger_items": ledger, "live_profit": {"connected": False}})
    assert main._build_exp2_bundle(OWNER, "tr")["kpis"]["revenue"] == 58300.0
    assert not main._build_exp2_bundle(OWNER, "tr", shop=f"shopify:{A}")["kpis"].get("revenue")
