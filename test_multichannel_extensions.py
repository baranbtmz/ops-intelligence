from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
import pandas as pd
from fastapi.testclient import TestClient

import main


def _tok(email: str) -> str:
    return jwt.encode(
        {"sub": email, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.JWT_SECRET,
        algorithm=main.JWT_ALGORITHM,
    )


class _MemTbl:
    def __init__(self, rows):
        self._rows = rows
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, *_a, **_kw):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def order(self, *_a, **_kw):
        return self

    def limit(self, *_a, **_kw):
        return self

    def _matches(self, row):
        return all(str(row.get(c)) == str(v) for c, v in self._filters)

    def execute(self):
        matched = [r for r in self._rows if self._matches(r)]
        if self._op == "insert":
            rec = dict(self._payload)
            rec.setdefault("id", f"id-{len(self._rows) + 1}")
            self._rows.append(rec)
            return SimpleNamespace(data=[rec])
        if self._op == "update":
            out = []
            for r in matched:
                r.update(self._payload)
                out.append(dict(r))
            return SimpleNamespace(data=out)
        if self._op == "delete":
            self._rows[:] = [r for r in self._rows if not self._matches(r)]
            return SimpleNamespace(data=matched)
        return SimpleNamespace(data=[dict(r) for r in matched])


class _ExtFakeDB:
    def __init__(self, plan="growth"):
        self.tables = {
            "users": [
                {
                    "email": "seller@example.com",
                    "name": "Multi Seller",
                    "plan": plan,
                    "stores": [],
                    "analyses_this_month": 0,
                    "bonus_analyses": 0,
                }
            ],
            "marketplace_connections": [],
            "profit_sku_configs": [],
            "ad_campaigns_expenses": [],
            "tax_profiles": [
                {"user_email": "seller@example.com", "country": "TR", "business_type": "sole", "revenue_ytd": 100000, "expenses_ytd": 40000, "reserve_saved": 5000, "currency": "TRY"}
            ],
        }

    def table(self, name):
        return _MemTbl(self.tables.setdefault(name, []))


def test_unified_channel_quota_allows_any_channel_up_to_plan_limit(monkeypatch):
    db = _ExtFakeDB(plan="starter")
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "run_marketplace_pipeline", lambda ch, sid, creds, region, currency: {
        "channel": ch, "orders_count": 3, "products_count": 2, "metrics": {}, "orders_df": pd.DataFrame(), "products_df": pd.DataFrame(),
    })

    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('seller@example.com')}"}

    # Starter has 1 slot total and can pick Trendyol (no Shopify required)
    r1 = client.post("/marketplaces/connect", headers=hdr, json={
        "channel": "trendyol",
        "store_label": "Trendyol Mağazam",
        "credentials": {"seller_id": "111", "api_key": "k1", "api_secret": "s1"},
    })
    assert r1.status_code == 200

    st = client.get("/marketplaces/status", headers=hdr).json()
    assert st["quota"] == {"plan": "starter", "used": 1, "shopify_count": 0, "marketplace_count": 1, "max_stores": 1, "can_add_store": False}

    # Trying to add a 2nd marketplace on Starter returns 402
    r2 = client.post("/marketplaces/connect", headers=hdr, json={
        "channel": "etsy",
        "store_label": "Etsy Shop",
        "credentials": {"shop_id": "222", "api_key": "ek", "access_token": "et"},
    })
    assert r2.status_code == 402

    # Re-updating the existing Trendyol store still succeeds without eating a new slot
    r1_up = client.post("/marketplaces/connect", headers=hdr, json={
        "channel": "trendyol",
        "store_label": "Trendyol Güncel",
        "credentials": {"seller_id": "111", "api_key": "k1", "api_secret": "s1"},
    })
    assert r1_up.status_code == 200


def test_channel_fee_profile_arbitrage_and_return_bleed(monkeypatch):
    db = _ExtFakeDB(plan="growth")
    db.tables["marketplace_connections"].append({
        "id": "mp-tr-1",
        "user_email": "seller@example.com",
        "channel": "trendyol",
        "store_label": "Trendyol TR",
        "store_identifier": "111",
        "region": "TR",
        "currency": "TRY",
        "credentials_json": {},
    })

    shopify_orders = pd.DataFrame([
        {
            "order_id": 1,
            "order_number": "SH-101",
            "created_at": pd.Timestamp("2026-12-10T10:00:00Z"),
            "financial_status": "paid",
            "fulfillment_status": "fulfilled",
            "total_price": 1000.0,
            "shipping_cost": 40.0,
            "channel": "shopify",
            "line_items": [{"sku": "SKU-CREAM", "title": "Night Cream", "quantity": 1, "price": "1000.0", "total_discount": "0"}],
            "product_title": "Night Cream",
        }
    ])
    trendyol_orders = pd.DataFrame([
        {
            "order_id": 2,
            "order_number": "TY-201",
            "created_at": pd.Timestamp("2026-12-11T10:00:00Z"),
            "financial_status": "paid",
            "fulfillment_status": "fulfilled",
            "total_price": 1000.0,
            "shipping_cost": 0.0,
            "channel": "trendyol",
            "line_items": [{"sku": "SKU-CREAM", "title": "Night Cream", "quantity": 1, "price": "1000.0", "total_discount": "0"}],
            "product_title": "Night Cream",
        },
        {
            "order_id": 3,
            "order_number": "TY-202",
            "created_at": pd.Timestamp("2026-12-12T10:00:00Z"),
            "financial_status": "refunded",
            "fulfillment_status": "cancelled",
            "total_price": 1000.0,
            "shipping_cost": 0.0,
            "channel": "trendyol",
            "line_items": [{"sku": "SKU-CREAM", "title": "Night Cream", "quantity": 1, "price": "1000.0", "total_discount": "0"}],
            "product_title": "Night Cream",
        },
    ])
    products_df = pd.DataFrame([
        {"product_id": 1, "variant_id": 10, "sku": "SKU-CREAM", "title": "Night Cream", "price": 1000.0, "cost": 300.0, "inventory": 20, "image_url": ""}
    ])

    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "get_connected_shop", lambda *_a: {"domain": "demo.myshopify.com", "access_token": "tok"})
    monkeypatch.setattr(main, "_get_live_shopify_dfs", lambda *_a, **_kw: (shopify_orders, products_df, ""))
    monkeypatch.setattr(main, "_get_live_marketplace_dfs", lambda *_a, **_kw: (trendyol_orders, pd.DataFrame(), ""))

    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('seller@example.com')}"}

    # Customize Trendyol commission (22%) + withholding (1%) + fixed (10) + shipping (90)
    res_prof = client.post("/profit/channel-profile", headers=hdr, json={
        "channel": "trendyol",
        "commission_pct": 22.0,
        "withholding_pct": 1.0,
        "fixed_fee": 10.0,
        "shipping_per_order": 90.0,
    })
    assert res_prof.status_code == 200
    data = res_prof.json()

    # Channel breakdown: Shopify net margin >> Trendyol net margin
    bd = {b["channel"]: b for b in data["channel_breakdown"]}
    assert bd["shopify"]["net_margin_pct"] > bd["trendyol"]["net_margin_pct"]
    assert bd["trendyol"]["refunded_orders"] == 1
    assert bd["trendyol"]["return_rate_pct"] == 50.0

    # Live multi-channel SKU arbitrage detected
    arb = data["channel_arbitrage"][0]
    assert arb["mode"] == "live_multi"
    assert arb["best_channel"] == "shopify"
    assert arb["worst_channel"] == "trendyol"
    assert arb["margin_gap_pct"] > 20
    assert arb["suggested_price_hike_pct"] > 0

    # Return bleed radar tracks roundtrip shipping loss (90 * 2 = 180)
    assert data["total_return_bleed"] == 180.0
    assert len(data["return_bleed_skus"]) == 1
    assert data["return_bleed_skus"][0]["refunded_units"] == 1
    assert data["return_bleed_skus"][0]["return_rate_pct"] == 33.3


def test_scale_read_only_accountant_invite_and_revoke(monkeypatch):
    db = _ExtFakeDB(plan="growth")
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "get_connected_shop", lambda *_a: None)

    async def fake_mail(*_a):
        return True

    monkeypatch.setattr(main, "send_email", fake_mail)

    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('seller@example.com')}"}

    # Blocked on Growth -> 402
    r_block = client.post("/team/invite", headers=hdr, json={"member_email": "mali@musavir.com"})
    assert r_block.status_code == 402

    # Upgrade to Scale
    db.tables["users"][0]["plan"] = "scale"
    r_inv = client.post("/team/invite", headers=hdr, json={"member_email": "mali@musavir.com", "member_name": "SMMM Ahmet", "role": "accountant"})
    assert r_inv.status_code == 200
    link = r_inv.json()["invite_link"]
    assert "team_token=" in link
    team_token = link.split("team_token=", 1)[1]
    from urllib.parse import unquote
    team_hdr = {"Authorization": f"Bearer {unquote(team_token)}"}

    # Read-only endpoints work cleanly for the accountant
    assert client.get("/auth/me", headers=team_hdr).json()["team_access"]["is_team_member"] is True
    assert client.get("/tax/overview", headers=team_hdr).status_code == 200
    assert client.get("/profit/overview", headers=team_hdr).status_code == 200

    # Mutation endpoints strictly reject read-only token with 403
    assert client.post("/tax/profile", headers=team_hdr, json={"country": "TR", "revenue_ytd": 999999}).status_code == 403
    assert client.post("/profit/sku", headers=team_hdr, json={"sku_key": "X", "unit_cost": 1}).status_code == 403

    # Owner revokes access -> immediate 403 on next read
    r_rev = client.delete("/team/members?member_email=mali@musavir.com", headers=hdr)
    assert r_rev.status_code == 200
    assert client.get("/tax/overview", headers=team_hdr).status_code == 403
