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
