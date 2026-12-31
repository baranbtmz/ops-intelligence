"""An approval is not proof, an estimate is not strong evidence, and the owner's export holds their records and no keys."""
import json

import pytest
from fastapi.testclient import TestClient

import account_export
import analytics_ie_engine as ie
import main
import ops_hq_v2 as hq
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

ME, OTHER = "owner@example.test", "neighbour@example.test"


@pytest.fixture
def db(tmp_path, monkeypatch):
    base = SQLiteSupabaseDB(str(tmp_path / "m.db"))
    monkeypatch.setattr(main, "get_supabase", lambda: base)
    for email in (ME, OTHER):
        base.table("users").insert({"email": email, "name": "n", "plan": "free", "password_hash": "$2b$12$abc", "stores": [{"platform": "shopify", "domain": "s.myshopify.com", "access_token": "shpat_0123456789abcdef", "refresh_token": "r"}]}).execute()
    return base


def store(margin=55.1, **quality):
    return {"connected": True, "currency": "USD", "pnl": {"net_sales": 1657.68, "net_margin_pct": margin, "cogs_estimated": 0.0, "fees_assumed": 0.0, "shipping_assumed": 0.0, **quality}}


def learn(db, lp):
    rows = hq.sync_living_memory_from_context(db, ME, raw_mem=hq._safe_db_select(db, "ops_business_memory", ME), live_profit=lp, lang="en")
    return next((hq._decorate_memory_record(r, "en") for r in rows if "fact_key:obs_store_margin_baseline" in r["tags"]), None)


@pytest.mark.parametrize("quality,confidence,word", [
    ({}, "high", None), ({"cogs_estimated": 566.94}, "low", "product costs"), ({"restock_unknown_orders": 1}, "low", "refunded goods"),
    ({"fees_assumed": 139.51}, "medium", "payment fees"), ({"shipping_assumed": 37.84}, "medium", "shipping"),
])
def test_a_margin_is_as_strong_as_what_it_rests_on(db, quality, confidence, word):
    got = learn(db, store(**quality))
    assert got["confidence"] == confidence and got["approval_status"] == "pending_review"
    assert ("Estimated" in got["title"]) == bool(word) and (word or "margin") in got["value_text"]


def test_a_statement_that_does_not_say_is_not_strong_either(db):
    lp = store()
    del lp["pnl"]["cogs_estimated"]
    assert learn(db, lp)["confidence"] == "medium"
    assert hq.margin_evidence({**lp, "estimated_sku_count": 3})["confidence"] == "low"


def test_an_approval_covers_what_was_seen_and_makes_nothing_more_certain(db):
    first = learn(db, store(cogs_estimated=500))
    said = hq.decide_coo_memory(ME, first["id"], "approve", db=db)
    assert (said["approval_status"], said["confidence"]) == ("approved", "low")
    small = learn(db, store(margin=57.0, cogs_estimated=500))
    assert (small["approval_status"], small["value_text"]) == ("approved", first["value_text"])  # not rewritten under the old approval
    moved = learn(db, store(margin=40.3, cogs_estimated=700))
    assert moved["approval_status"] == "pending_review" and "40.3" in moved["value_text"]
    hq.decide_coo_memory(ME, first["id"], "approve", db=db)
    assert learn(db, store(margin=40.3))["approval_status"] == "pending_review"  # now on real costs: another statement


def test_a_record_from_before_this_rule_is_asked_again(db):
    db.table("ops_business_memory").insert({"id": "old", "user_email": ME, "category": "financial_targets", "title": "t", "value_text": "margin 55", "provenance": "observed",
                                            "confidence": "high", "tags": ["auto_learned", "fact_key:obs_store_margin_baseline", "source:live_store", "status:approved"]}).execute()
    got = learn(db, store(cogs_estimated=500))
    assert (got["id"], got["approval_status"], got["confidence"]) == ("old", "pending_review", "low")


def test_what_the_owner_refused_or_wrote_stays(db):
    first = learn(db, store())
    hq.decide_coo_memory(ME, first["id"], "reject", db=db)
    assert learn(db, store(margin=10))["approval_status"] == "rejected"
    hq.decide_coo_memory(ME, first["id"], "edit", value_text="At least 25%", db=db)
    assert learn(db, store(margin=10))["value_text"] == "At least 25%"


def test_learning_switched_off_creates_nothing(db):
    db.table("users").update({"plan": "starter"}).eq("email", ME).execute()
    hq.set_auto_learn_enabled(db, ME, False)
    assert learn(db, store()) is None
    api = TestClient(main.app).post("/v2/coo/memory/sync", headers={"Authorization": f"Bearer {main.create_token(ME, 'free')}"}, json={})
    assert api.status_code == 200 and not api.json()["living_memory"]["pending_suggestions"]


def test_every_line_says_what_it_rests_on():
    lp = {"connected": True, "currency": "USD", "config": {"default_cogs_pct": 35, "gateway_fee_pct": 2.9, "gateway_fee_fixed": .3}, "estimated_sku_count": 21,
          "pnl": {"gross_revenue": 4702.43, "refunded_amount": 3044.75, "net_sales": 1657.68, "total_cogs": 811.92, "cogs_estimated": 811.92, "cogs_lost": 244.98, "total_shipping": 37.84,
                  "shipping_assumed": 37.84, "total_gateway": 139.51, "fees_assumed": 139.51, "fees_stated": 0, "ad_spend": 0.0, "net_profit": 668.41, "net_margin_pct": 40.3}}
    how = ie.build_domain_insight_interpretation("financial", live_profit=lp, lang="tr")["how_calculated"]
    lines = {x["key"]: x for x in how["lines"]}
    n = lambda k: lines[k]["amount"]
    assert round(n("net_sales") - n("product_costs") - n("shipping") - n("payment_fees") - n("ads"), 2) == n("contribution") == 668.41
    assert round(n("gross_revenue") - n("refunds"), 2) == n("net_sales")
    assert [lines[k]["basis"] for k in ("product_costs", "shipping", "payment_fees", "ads", "contribution")] == ["estimated", "estimated", "estimated", "unknown", "estimated"]
    text = " ".join(lines["product_costs"]["notes"])
    assert "%35" in text and "244,98 USD" in text
    lp["pnl"].update(cogs_estimated=0, shipping_assumed=0, fees_assumed=0, fees_stated=139.51, ad_spend=10.0)
    assert {x["basis"] for x in ie.profit_lines(lp, "USD", "en", lambda t, e, d: e)} == {"exact"}


def test_the_account_file_is_whole_and_holds_no_keys_and_nobody_else(db):
    db.table("ad_channel_connections").insert({"user_email": ME, "channel": "meta", "account_name": "My ads", "access_token": "EAAsecretsecret", "refresh_token": "zzz"}).execute()
    db.table("daily_digest_settings").insert({"user_email": ME, "recipient_email": ME, "slack_webhook_url": "https://hooks.example/T1", "telegram_bot_token": "123:abc"}).execute()
    db.table("referrals").insert({"referrer_email": ME, "referral_code": "X", "referred_email": OTHER}).execute()
    for i in range(3):
        db.table("ledger_entries").insert({"user_email": ME, "description": f"Rent {i}, ask {OTHER}", "entry_type": "expense", "amount": 5, "currency": "USD", "entry_date": "2026-12-01", "source": "manual"}).execute()
    db.table("ledger_entries").insert({"user_email": OTHER, "description": "not mine", "entry_type": "expense", "amount": 9, "currency": "USD", "entry_date": "2026-12-01", "source": "manual"}).execute()
    c = TestClient(main.app)
    r = c.get("/account/export", headers={"Authorization": f"Bearer {main.create_token(ME, 'free')}"})  # open on the free plan
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
    body = r.json()
    assert body["scope"]["rows"]["ledger_entries"] == len(body["records"]["ledger_entries"]) == 3
    assert body["records"]["ad_channel_connections"][0]["account_name"] == "My ads" and body["account"]["email"] == ME
    assert "orders" in body["scope"]["read_live_not_stored"] and body["stores"][0]["domain"] == "s.myshopify.com"
    for hidden in ("shpat_", "EAAsecret", "hooks.example", "123:abc", "$2b$", OTHER, "not mine", "zzz"):
        assert hidden not in r.text
    assert c.get("/account/export").status_code in (401, 403)


def test_rows_past_one_page_are_all_read(db, monkeypatch):
    monkeypatch.setattr(account_export, "PAGE", 2)
    for i in range(5):
        db.table("ops_journal_notes").insert({"id": f"j{i}", "user_email": ME, "title": str(i), "body": "b", "target_date": "2026-12-30"}).execute()
    assert [r["title"] for r in account_export.build(db, ME)["records"]["ops_journal_notes"]] == list("01234")


def test_a_table_that_cannot_be_read_stops_the_export(db, monkeypatch):
    real = db.table
    monkeypatch.setattr(db, "table", lambda name: (_ for _ in ()).throw(RuntimeError("connection reset")) if name == "ledger_entries" else real(name))
    r = TestClient(main.app, raise_server_exceptions=False).get("/account/export", headers={"Authorization": f"Bearer {main.create_token(ME, 'free')}"})
    assert r.status_code == 503 and "records" not in r.text
