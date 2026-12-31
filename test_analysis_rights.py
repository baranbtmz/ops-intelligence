"""The web side of A003-05: an analysis is counted once, a failed one is not, and no credit is lost or paid twice."""
import os
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("JWT_SECRET", "local-test-secret-minimum-32-characters-long")

import main
import ops_credit
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

ME = "sahip@shop.test"
CSV = "order_id,date,customer_email,product,quantity,price,total\n" + "".join(f"{i},2026-12-{i % 28 + 1:02d},m{i % 7}@x.test,Kupa,1,100,100\n" for i in range(1, 40))


@pytest.fixture
def shop(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "a.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.setattr(main, "get_admin_emails", lambda: set())
    monkeypatch.setattr(main, "analysis_limit_for_plan", lambda plan: 2)
    db.table("users").insert({"email": ME, "name": "Sahip", "plan": "free"}).execute()
    c = TestClient(main.app, headers={"Authorization": f"Bearer {main.create_token(ME, 'free')}"})
    upload = lambda body=CSV, **data: c.post("/analysis/upload", files={"file": ("a.csv", body, "text/csv")}, data=data)
    me = lambda: db.table("users").select("*").eq("email", ME).execute().data[0]
    return SimpleNamespace(db=db, c=c, upload=upload, me=me)


def test_uploads_count_once_use_credits_after_the_plan_and_stop_at_the_limit(shop):
    ops_credit.grant(shop.db, ME, 1, "award", "g", limited=False)
    assert shop.upload(request_id="click").status_code == 200
    assert shop.upload(request_id="click").status_code == 409
    seen = shop.c.get("/auth/me").json()
    assert (seen["user"]["analyses_this_month"], seen["analysis_limit"], seen["user"]["bonus_analyses"]) == (1, 3, 1)
    assert [shop.upload().status_code for _ in range(3)] == [200, 200, 429]
    assert shop.me()["bonus_analyses"] == 0 and shop.me()["analyses_this_month"] == 3 and shop.me()["last_analysis"]
    assert ops_credit.check(shop.db) == []


def test_a_file_that_cannot_be_read_costs_nothing(shop):
    assert shop.upload("bu bir tablo değil", request_id="r").status_code == 400
    assert shop.me()["analyses_this_month"] == 0
    assert shop.upload(request_id="r").status_code == 200  # the same click may be sent again after a failure


def test_a_failed_live_analysis_gives_the_right_back(shop, monkeypatch):
    monkeypatch.setattr(main, "get_connected_shop", lambda *a: {"domain": "a.myshopify.com", "access_token": "x"})
    body = {"platform": "shopify", "connected_shop": "a.myshopify.com", "request_id": "r1"}

    def broken(*a, **k):
        assert shop.me()["analyses_this_month"] == 1  # taken before the work starts
        raise RuntimeError("Shopify kapalı")
    monkeypatch.setattr(main, "run_shopify_live_pipeline", broken)
    assert shop.c.post("/analysis/run", json=body).status_code == 502
    assert shop.me()["analyses_this_month"] == 0
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda cfg: main.run_pipeline(main.ShopifyConfig(shop_domain="a", access_token="", use_mock=True, mock_order_count=50)))
    assert shop.c.post("/analysis/run", json=body).status_code == 200
    assert shop.c.post("/analysis/run", json=body).status_code == 409
    assert shop.me()["analyses_this_month"] == 1


def test_the_sample_analysis_is_free(shop):
    assert shop.c.post("/analysis/run", json={"use_mock": True, "fast_ai": True}).status_code == 200
    assert shop.me()["analyses_this_month"] == 0


def test_an_analysis_does_not_start_when_the_right_cannot_be_stored(shop, monkeypatch):
    monkeypatch.setitem(ops_credit._LOCAL, "ops_analysis_reserve", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("down")))
    monkeypatch.setattr(main, "build_report_from_upload", lambda *a: pytest.fail("work started without a right"))
    assert shop.upload().status_code == 503


def test_an_invitation_pays_once_and_stripe_repeats_what_failed(shop, monkeypatch):
    import stripe
    shop.db.table("users").insert({"email": "davet@shop.test", "name": "D", "plan": "free"}).execute()
    shop.db.table("referrals").insert({"referrer_email": ME, "referral_code": "OPS-1", "referred_email": "davet@shop.test"}).execute()
    event = {"type": "checkout.session.completed", "data": {"object": {"customer_email": "davet@shop.test", "metadata": {"plan": "starter"}}}}
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_x")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_x")
    monkeypatch.setattr(stripe.Webhook, "construct_event", lambda *a: event)
    mails = []

    async def welcome(*a, **k):
        mails.append(a)
    monkeypatch.setattr(main, "send_subscription_welcome_email", welcome)
    real = ops_credit._LOCAL["ops_credit_grant"]
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", lambda *a, **k: (_ for _ in ()).throw(RuntimeError("down")))
    assert shop.c.post("/payments/webhook", content="{}").status_code == 503 and mails == []
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", real)
    for _ in range(2):
        assert shop.c.post("/payments/webhook", content="{}").status_code == 200
    assert shop.me()["bonus_analyses"] == 15 and shop.db.table("referrals").select("*").execute().data[0]["reward_granted"]


def test_joining_the_benchmark_pays_once_also_after_leaving(shop):
    shop.db.table("users").update({"plan": "scale"}).eq("email", ME).execute()  # the benchmark comes with Scale
    body = {"consent_accepted": True, "industry": "general", "revenue_band": "5k_25k", "profit_margin": 20, "repeat_rate": 25, "refund_rate": 4, "ad_spend_ratio": 15}
    assert shop.c.post("/cobuild/benchmark/consent", json=body).json()["bonus_awarded"] == 5
    shop.c.post("/cobuild/benchmark/withdraw")
    assert shop.db.table("store_benchmarks").select("*").execute().data == []
    assert shop.c.post("/cobuild/benchmark/consent", json=body).json()["bonus_awarded"] == 0
    assert shop.me()["bonus_analyses"] == 5 and ops_credit.check(shop.db) == []


def test_the_page_can_ask_which_step_its_own_analysis_reached(shop, monkeypatch):
    other = {"Authorization": f"Bearer {main.create_token('baskasi@shop.test', 'free')}"}
    monkeypatch.setattr(main, "get_connected_shop", lambda *a: {"domain": "a.myshopify.com", "access_token": "x"})
    step = lambda rid="r1", **kw: shop.c.get("/analysis/step", params={"request_id": rid}, **kw).json()["step"]
    seen = []

    def read(cfg):
        seen.append((step(), step("r2"), step(headers=other)))
        return main.run_pipeline(main.ShopifyConfig(shop_domain="a", access_token="", use_mock=True, mock_order_count=50))
    finish = main.run_extended_analysis
    monkeypatch.setattr(main, "run_shopify_live_pipeline", read)
    monkeypatch.setattr(main, "run_extended_analysis", lambda report: (seen.append((step(), step("r2"), step(headers=other))), finish(report))[1])
    assert step() is None
    assert shop.c.post("/analysis/run", json={"platform": "shopify", "connected_shop": "a.myshopify.com", "request_id": "r1"}).status_code == 200
    assert seen == [("read", None, None), ("finish", None, None)]
    assert step() is None  # nothing is kept once it is done
    assert TestClient(main.app).get("/analysis/step", params={"request_id": "r1"}).status_code in (401, 403)
    assert shop.me()["analyses_this_month"] == 1


def test_a_failed_analysis_leaves_no_step_behind(shop, monkeypatch):
    monkeypatch.setattr(main, "get_connected_shop", lambda *a: {"domain": "a.myshopify.com", "access_token": "x"})
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda cfg: (_ for _ in ()).throw(RuntimeError("kapalı")))
    assert shop.c.post("/analysis/run", json={"platform": "shopify", "connected_shop": "a.myshopify.com", "request_id": "r9"}).status_code == 502
    assert shop.c.get("/analysis/step", params={"request_id": "r9"}).json() == {"step": None}
