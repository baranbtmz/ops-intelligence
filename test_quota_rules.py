"""Package B: every deep analysis takes one right on every channel, viewing takes none, and paid AI stops with the last right."""
import json
import os
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("JWT_SECRET", "local-test-secret-minimum-32-characters-long")

import main
import ops_credit
import plan_rights
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

ME = "sahip@shop.test"
SHOP = "a.myshopify.com"


def sample_report():
    return main.run_pipeline(main.ShopifyConfig(shop_domain="a", access_token="", use_mock=True, mock_order_count=50))


@pytest.fixture
def acc(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "q.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.setattr(main, "get_admin_emails", lambda: set())
    monkeypatch.setattr(main, "analysis_limit_for_plan", lambda plan: 2)
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    paid = []
    state = SimpleNamespace(ai_works=True)

    def analyze(self, report):
        if self.config.use_mock_ai:
            return {"success": True, "analysis": {"overall_health_score": 50, "executive_summary": "kural"}, "model": "rules"}
        paid.append("analysis")
        return {"success": True, "analysis": {"overall_health_score": 80, "executive_summary": "ai"}, "model": "ai"} if state.ai_works else {"success": False, "error": "down"}
    monkeypatch.setattr(main.AIAnalysisEngine, "analyze", analyze)
    monkeypatch.setattr(main.AIAnalysisEngine, "__init__", lambda self, config: setattr(self, "config", config))
    monkeypatch.setattr(main, "run_marketplace_pipeline", lambda *a: sample_report())
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda cfg: sample_report())
    monkeypatch.setattr(main, "get_connected_shop", lambda *a: {"domain": SHOP, "access_token": "x"})
    db.table("users").insert({"email": ME, "name": "Sahip", "plan": "growth"}).execute()
    db.table("marketplace_connections").insert({"id": "m1", "user_email": ME, "channel": "etsy", "store_identifier": "9", "store_label": "E", "credentials_json": {}, "status": "connected"}).execute()
    c = TestClient(main.app, headers={"Authorization": f"Bearer {main.create_token(ME, 'growth')}"})
    return SimpleNamespace(
        db=db, c=c, paid=paid, state=state,
        me=lambda: db.table("users").select("*").eq("email", ME).execute().data[0],
        market=lambda **b: c.post("/marketplaces/m1/analyze", json=b),
        shopify=lambda **b: c.post("/analysis/run", json={"platform": "shopify", "connected_shop": SHOP, **b}),
        rights=lambda: c.get("/auth/analysis-rights").json(),
        spend=lambda: [ops_credit.finish_analysis(db, ME, ops_credit.reserve_analysis(db, ME, 2, "analysis")["id"], True) for _ in range(2)])


def test_marketplace_and_shopify_analyses_share_one_quota(acc):
    assert acc.market(request_id="k").json()["counted"] is True
    assert acc.market(request_id="k").status_code == 409  # a second click is not a second right
    assert acc.shopify().status_code == 200
    assert (acc.market().status_code, acc.shopify().status_code) == (429, 429)
    assert acc.paid == ["analysis"] * 2 and acc.me()["analyses_this_month"] == 2


def test_a_marketplace_that_does_not_answer_gives_the_right_back(acc, monkeypatch):
    monkeypatch.setattr(main, "run_marketplace_pipeline", lambda *a: (_ for _ in ()).throw(RuntimeError("Etsy kapalı")))
    assert acc.market().status_code == 400
    assert acc.me()["analyses_this_month"] == 0 and acc.rights()["history"][0]["status"] == "released"


@pytest.mark.parametrize("channel", ["market", "shopify"])
def test_when_the_ai_fails_the_rules_answer_and_the_right_comes_back(acc, channel):
    acc.state.ai_works = False
    got = getattr(acc, channel)().json()
    assert got["analysis"]["executive_summary"] == "kural" and got["counted"] is False and "iade" in got["warning"] and "ai_failed" not in got
    assert acc.me()["analyses_this_month"] == 0 and ops_credit.check(acc.db) == []


def test_failed_attempts_have_their_own_hourly_ceiling(acc, monkeypatch):
    monkeypatch.setattr(main.ops_hq_v2, "take_usage_slots", lambda db, limits, *a: not limits[0][0].startswith("analysis:"))
    assert acc.market().json()["counted"] is False and acc.paid == []


def test_sample_data_never_reaches_the_paid_ai(acc):
    got = acc.shopify(use_mock=True).json()
    assert got["success"] and "ai_failed" not in got and acc.paid == [] and acc.me()["analyses_this_month"] == 0


def test_viewing_and_refreshing_cost_nothing(acc, monkeypatch):
    monkeypatch.setattr(main, "_build_exp2_bundle", lambda *a, **k: {})
    for path in ("/auth/me", "/auth/analysis-rights", "/marketplaces/status", "/exp2/bundle", "/ledger/items"):
        assert acc.c.get(path).status_code == 200, path
    assert acc.db.table("ops_usage_ledger").select("*").execute().data == [] and acc.paid == []


def test_the_check_inside_shopify_goes_on_uncounted_for_an_account_that_paid_before_the_plan_rules(acc, monkeypatch):
    plan_rights.begin(acc.db)
    main.app.dependency_overrides[main.verify_shopify_session_token] = lambda: {"shop": SHOP}
    try:
        check = lambda: acc.c.post("/shopify/app/analyze", json={"shop": SHOP, "app_token": main.create_shopify_embedded_token(ME, SHOP), "lang": "en"}).json()
        assert [check()["counted"] for _ in range(2)] == [True, True] and len(acc.paid) == 2
        ops_credit.grant(acc.db, ME, 3, "award", "g", limited=False)
        third = check()
        assert third["counted"] is False and "without AI" in third["warning"] and len(acc.paid) == 2
        assert acc.me()["bonus_analyses"] == 3 and acc.me()["analyses_this_month"] == 2
    finally:
        main.app.dependency_overrides.clear()


def test_the_check_inside_shopify_stops_with_the_last_right_and_says_so(acc, monkeypatch):
    main.app.dependency_overrides[main.verify_shopify_session_token] = lambda: {"shop": SHOP}
    try:
        check = lambda: acc.c.post("/shopify/app/analyze", json={"shop": SHOP, "app_token": main.create_shopify_embedded_token(ME, SHOP), "lang": "en"})
        assert [check().json()["counted"] for _ in range(2)] == [True, True]
        ops_credit.grant(acc.db, ME, 3, "award", "g", limited=False)
        third = check()
        assert third.status_code == 429 and "2 of 2" in third.json()["detail"] and "last result" in third.json()["detail"]
        assert len(acc.paid) == 2 and acc.me()["bonus_analyses"] == 3 and acc.me()["analyses_this_month"] == 2
    finally:
        main.app.dependency_overrides.clear()


def test_paid_helpers_pause_with_the_last_right_and_come_back_with_a_bonus(acc, monkeypatch):
    calls = []
    import openai
    reply = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps({"headline": "ai"})))], usage=None, model="m")
    monkeypatch.setattr(openai, "OpenAI", lambda **k: SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=lambda **k: calls.append(1) or reply))))
    monkeypatch.setattr(main, "create_json_response", lambda **k: calls.append(1) or ({"answer": "ai"}, SimpleNamespace(model="m")))
    monkeypatch.setattr(main.oah, "scan_invoice_document", lambda b, n, t, r, key: calls.append(1) if key else {"source": "heuristic"})
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", lambda *a, **k: {})
    workspace = lambda mode, **p: acc.c.post("/api/ai/workspace", json={"mode": mode, "payload": p, "language": "en"})
    chat = lambda: acc.c.post("/api/chat", json={"messages": [{"role": "user", "content": "hi"}], "language": "en"})
    ask = lambda: acc.c.post("/ai/ask", json={"question": "stock?", "context": {}})
    scan = lambda: acc.c.post("/finance/scan-invoice", data={"raw_text": "Kargo 120 TL"})

    acc.spend()
    entry = workspace("parse_entry", text="4500 TL reklam").json()
    assert entry["source"] == "computed" and entry["ai_paused"] is True
    unanswered = workspace("forecast")  # OPS has no figures to compute it from
    assert unanswered.status_code == 429 and "1st" in unanswered.json()["detail"]
    assert chat().status_code == 429 and ask().status_code == 200 and scan().json()["invoice"]["source"] == "heuristic"
    assert calls == []
    assert TestClient(main.app).post("/api/chat", json={"messages": [{"role": "user", "content": "hi"}]}).status_code == 200  # a visitor's question stays open
    calls.clear()

    ops_credit.grant(acc.db, ME, 1, "award", "g", limited=False)
    assert workspace("parse_entry", text="4500 TL reklam").json().get("ai_paused") is None and chat().status_code == 200
    assert ask().json()["answer"] == "ai" and scan().status_code == 200 and len(calls) == 4
    assert acc.me()["analyses_this_month"] == 2 and acc.me()["bonus_analyses"] == 1  # the helpers themselves cost nothing


def test_rights_show_the_plan_the_bonus_the_cost_and_the_history(acc):
    acc.market()
    ops_credit.grant(acc.db, ME, 5, "referral", "r", note="by yonetici@x.test", limited=False)
    r = acc.rights()
    assert (r["plan"], r["plan_limit"], r["plan_used"], r["plan_left"], r["bonus_left"], r["left"]) == ("growth", 2, 1, 1, 5, 6)
    assert r["costs"] == {"analysis": 1, "marketplace": 1, "upload": 1, "shopify_check": 1} and r["renews_on"].endswith("-01")
    assert {(h["type"], h.get("kind") or h.get("reason")) for h in r["history"]} == {("use", "marketplace"), ("bonus", "referral")}
    assert "yonetici" not in json.dumps(r)


def test_after_a_smaller_plan_the_bonus_stays_usable(acc):
    acc.db.table("users").update({"analyses_this_month": 40, "usage_period": ops_credit._period(), "bonus_analyses": 3}).eq("email", ME).execute()
    assert (acc.rights()["plan_left"], acc.rights()["left"]) == (0, 3) and acc.market().status_code == 200


def test_a_history_that_cannot_be_read_is_unknown_not_empty(acc, monkeypatch):
    real = acc.db.table
    monkeypatch.setattr(acc.db, "table", lambda n: (_ for _ in ()).throw(RuntimeError("x")) if n.endswith("_ledger") else real(n))
    assert acc.rights()["history"] is None and acc.rights()["left"] == 2


def test_the_demo_and_a_visitor(acc):
    demo = TestClient(main.app).post("/demo/session").json()
    assert TestClient(main.app).get("/auth/analysis-rights", headers={"Authorization": f"Bearer {demo['token']}"}).json()["is_demo"] is True
    assert TestClient(main.app).get("/auth/analysis-rights").status_code in (401, 403)
