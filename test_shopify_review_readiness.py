"""Shopify App Store review: no store address asked, everything deleted on shop/redact, a supported API version, the shop's language."""
import base64
import hashlib
import hmac
import json
import time

import pytest
import requests
from fastapi.testclient import TestClient

import data_layer
import main
import ops_hq_v2
import shop_redaction
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

SHOP, OTHER = "leaving-shop.myshopify.com", "staying-shop.myshopify.com"
GENERATED, OWNER, NEIGHBOUR = shop_redaction.generated_email(SHOP), "owner@example.invalid", "neighbour@example.invalid"
SECRET = "test-shopify-hmac-secret-123"


class _Answer:
    def __init__(self, status, body=None):
        self.status_code, self._body = status, body or {}

    def json(self):
        return self._body


def _store(domain, **extra):
    return {"platform": "shopify", "domain": domain, "status": "uninstalled", **extra}


def _rows(db, table, email):
    return db.table(table).select("*").eq("user_email", email).execute().data


@pytest.fixture
def db(tmp_path, monkeypatch):
    base = SQLiteSupabaseDB(str(tmp_path / "redact.db"))
    monkeypatch.setattr(main, "get_supabase", lambda: base)
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", SECRET)
    for email, stores in ((GENERATED, [_store(SHOP)]), (OWNER, [_store(SHOP)]), (NEIGHBOUR, [_store(OTHER, status="connected")])):
        base.table("users").insert({"email": email, "name": "n", "stores": stores}).execute()
        shop = OTHER if email == NEIGHBOUR else SHOP
        base.table("analyses").insert({"user_email": email, "shop_name": shop, "health_score": 1, "total_revenue": 5}).execute()
        base.table("profit_sku_configs").insert({"user_email": email, "shop_domain": shop, "sku_key": "SKU-1", "unit_cost": 3}).execute()
        base.table("ops_conversations").insert({"id": f"c-{email}", "user_email": email, "title": "t", "messages": []}).execute()
        base.table("ops_actions").insert({"id": ops_hq_v2._tenant_id(email, "act-brief-profit"), "user_email": email, "category": "c", "title": "t", "description": "d"}).execute()
        base.table("ops_journal_notes").insert({"id": f"j-{email}", "user_email": email, "title": "my note", "body": "b", "target_date": "2026-12-30"}).execute()
        for kind, tags in (("auto", ["auto_learned", "source:live_store"]), ("own", [])):
            base.table("ops_business_memory").insert({"id": f"{kind}-{email}", "user_email": email, "category": "c", "title": "t", "value_text": "v", "tags": tags}).execute()
    return base


def _redact(client=None):
    body = json.dumps({"shop_domain": SHOP}).encode()
    signature = base64.b64encode(hmac.new(SECRET.encode(), body, hashlib.sha256).digest()).decode()
    return (client or TestClient(main.app)).post("/shopify/webhooks/privacy", content=body, headers={
        "Content-Type": "application/json", "X-Shopify-Hmac-Sha256": signature, "X-Shopify-Topic": "shop/redact"})


def test_shop_redact_deletes_all_of_the_stores_own_account(db):
    assert _redact().status_code == 200
    assert not db.table("users").select("*").eq("email", GENERATED).execute().data
    for table in shop_redaction.ACCOUNT_TABLES:
        assert not _rows(db, table, GENERATED), table


def test_every_account_table_is_on_the_deletion_list(db):
    """A table added later must be put on the list, or kept on purpose."""
    conn = db._conn()
    tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
    owned = {t for t in tables if "user_email" in {c[1] for c in conn.execute(f"PRAGMA table_info({t})").fetchall()}}
    assert owned - set(shop_redaction.ACCOUNT_TABLES) == {"refund_requests"}


def test_shop_redact_keeps_what_the_owner_wrote_and_every_other_account(db):
    before = {t: _rows(db, t, NEIGHBOUR) for t in shop_redaction.ACCOUNT_TABLES}
    assert _redact().status_code == 200
    assert db.table("users").select("*").eq("email", OWNER).execute().data[0]["stores"] == []
    for table in ("analyses", "profit_sku_configs", "ops_conversations", "ops_actions"):
        assert not _rows(db, table, OWNER), table
    assert [r["id"] for r in _rows(db, "ops_business_memory", OWNER)] == [f"own-{OWNER}"]
    assert len(_rows(db, "ops_journal_notes", OWNER)) == 1
    assert {t: _rows(db, t, NEIGHBOUR) for t in shop_redaction.ACCOUNT_TABLES} == before
    assert _redact().json()["redacted_users"] == 0  # a repeated delivery is harmless


def test_an_account_with_another_store_keeps_that_stores_figures(db):
    db.table("users").update({"stores": [_store(SHOP), _store(OTHER, status="connected")]}).eq("email", GENERATED).execute()
    db.table("analyses").insert({"user_email": GENERATED, "shop_name": OTHER, "health_score": 1, "total_revenue": 5}).execute()
    assert _redact().status_code == 200
    assert [s["domain"] for s in db.table("users").select("*").eq("email", GENERATED).execute().data[0]["stores"]] == [OTHER]
    assert [r["shop_name"] for r in _rows(db, "analyses", GENERATED)] == [OTHER]


@pytest.mark.parametrize("answer,status,kept", [(200, 200, True), (401, 200, False), (403, 503, True), (503, 503, True), (None, 503, True)])
def test_shop_redact_never_deletes_a_store_that_came_back(db, monkeypatch, answer, status, kept):
    live = _store(SHOP, status="connected", access_token="t", refresh_token="r", token_expires_at=time.time() + 3000)
    db.table("users").update({"stores": [live]}).eq("email", GENERATED).execute()

    def post(*_a, **_k):
        if answer is None:
            raise requests.ConnectionError("down")
        return _Answer(answer)

    monkeypatch.setattr(main.requests, "post", post)
    assert _redact().status_code == status
    assert bool(_rows(db, "analyses", GENERATED)) is kept
    assert bool(db.table("users").select("*").eq("email", GENERATED).execute().data) is kept


def test_a_failed_deletion_is_reported_so_shopify_sends_it_again(db, monkeypatch):
    real = shop_redaction._delete

    def broken(base, table, **where):
        if table == "ops_journal_notes":
            raise RuntimeError("database down")
        real(base, table, **where)

    monkeypatch.setattr(shop_redaction, "_delete", broken)
    assert _redact(TestClient(main.app, raise_server_exceptions=False)).status_code == 500
    monkeypatch.setattr(shop_redaction, "_delete", real)
    assert _redact().json()["redacted_users"] == 2
    assert not _rows(db, "ops_journal_notes", GENERATED)


def test_uninstall_forgets_every_token(db):
    live = _store(SHOP, status="connected", access_token="t", refresh_token="r", token_expires_at=1, refresh_token_expires_at=2)
    db.table("users").update({"stores": [live]}).eq("email", OWNER).execute()
    main.disconnect_shopify_store(SHOP)
    store = db.table("users").select("*").eq("email", OWNER).execute().data[0]["stores"][0]
    assert store["status"] == "uninstalled" and not [k for k in store if "token" in k]


def test_install_without_a_store_address_never_asks_for_one(monkeypatch):
    client = TestClient(main.app)
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "k")
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "s")
    monkeypatch.setattr(main, "SHOPIFY_APP_LISTING_URL", "")
    assert client.get("/shopify/install?plan=growth", follow_redirects=False).headers["location"].endswith("/app.html?auth=register")
    monkeypatch.setattr(main, "SHOPIFY_APP_LISTING_URL", "https://apps.shopify.com/example")
    assert client.get("/shopify/install?plan=growth", follow_redirects=False).headers["location"] == "https://apps.shopify.com/example"
    assert "<input" not in open("checkout.js", encoding="utf-8").read()


def test_api_version_is_current_everywhere():
    assert main.SHOPIFY_API_VERSION >= "2026-10"
    assert data_layer.ShopifyConfig().api_version == "2026-10"
    assert 'api_version = "2026-10"' in open("shopify.app.toml", encoding="utf-8").read()


# ── 2.3.1: installed from Shopify only; a store already held may renew its permission ──
def test_only_a_held_store_can_renew_its_permission_from_the_website(db, monkeypatch):
    monkeypatch.setattr(main, "SHOPIFY_API_KEY", "k")
    monkeypatch.setattr(main, "SHOPIFY_API_SECRET", "s" * 32)
    db.table("users").update({"stores": [_store(SHOP, status="connected", access_token="t")]}).eq("email", OWNER).execute()
    hdr = {"Authorization": f"Bearer {main.create_token(OWNER, 'growth')}"}
    client = TestClient(main.app)
    held = client.post("/shopify/connect/start", json={"shop": SHOP}, headers=hdr)
    assert held.status_code == 200 and held.json()["install_url"].startswith(f"https://{SHOP}/admin/oauth/authorize?")
    new = client.post("/shopify/connect/start", json={"shop": "brand-new.myshopify.com", "lang": "en"}, headers=hdr)
    assert new.status_code == 409 and "Shopify admin" in new.json()["detail"]
    main.disconnect_shopify_store(SHOP)
    assert client.post("/shopify/connect/start", json={"shop": SHOP}, headers=hdr).status_code == 409  # a reinstall starts at Shopify too
    page = open("account-connect.js", encoding="utf-8").read()
    assert 'name="shop"' not in page and "your-store.myshopify.com" not in page


def test_a_session_opened_in_the_admin_ends_with_the_uninstall(db, monkeypatch):
    from urllib.parse import parse_qs, urlparse
    db.table("users").update({"stores": [_store(SHOP, status="connected", access_token="t")]}).eq("email", OWNER).execute()
    monkeypatch.setattr(main, "sync_user_shopify_billing", lambda email, row=None, force=False: row)
    main._WEB_SHOP_OPEN.clear()
    client = TestClient(main.app)
    went = client.get(f"/shopify/app/launch?shop={SHOP}&app_token={main.create_shopify_embedded_token(OWNER, SHOP)}", follow_redirects=False)
    hdr = {"Authorization": "Bearer " + parse_qs(urlparse(went.headers["location"]).fragment)["token"][0]}
    assert client.get("/shopify/status", headers=hdr).status_code == 200
    main.disconnect_shopify_store(SHOP)
    assert client.get("/shopify/status", headers=hdr).status_code == 401  # at once, not after the minute a check is kept for


@pytest.mark.parametrize("before,mails", [("free", 1), ("growth", 0)])
def test_the_public_return_address_mails_only_a_plan_that_changed(db, monkeypatch, before, mails):
    sent = []

    async def mail(*a):
        sent.append(a)

    db.table("users").update({"plan": before, "stores": [_store(SHOP, status="connected", access_token="t")]}).eq("email", OWNER).execute()
    monkeypatch.setattr(main, "sync_shopify_active_subscription", lambda *a: "growth")
    monkeypatch.setattr(main, "send_subscription_welcome_email", mail)
    assert TestClient(main.app).get(f"/shopify/billing/return?shop={SHOP}", follow_redirects=False).status_code == 307
    assert len(sent) == mails
