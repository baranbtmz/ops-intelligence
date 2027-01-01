"""Experience 2.4 (#20) — the demo runs the product on a private sample workspace and nothing else."""
import re

import pytest
from datetime import date
from fastapi.testclient import TestClient

import main
import ops_demo
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB


@pytest.fixture
def env(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "demo.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    ops_hq_v2._MEM_USAGE_SLOTS.clear()
    ops_demo._DEMO_WORKSPACES.clear()
    yield TestClient(main.app, raise_server_exceptions=False), db
    ops_demo._DEMO_WORKSPACES.clear()


def _start(c):
    d = c.post("/demo/session").json()
    return {"Authorization": f"Bearer {d['token']}"}, d["user"]["email"]


def test_every_figure_agrees_across_screens(env):
    c, _ = env
    h, _ = _start(c)
    live = c.get("/profit/overview", headers=h).json()
    b = c.get("/exp2/bundle?lang=tr", headers=h).json()
    p = live["pnl"]
    assert b["is_demo"] and b["kpis"]["revenue"] == p["net_sales"] and b["kpis"]["orders"] == p["orders"] > 1000
    assert len(b["monthly_series"]) == 12
    assert sum(m["revenue"] for m in b["monthly_series"]) == pytest.approx(p["net_sales"], abs=1)
    assert sum(m["net_profit"] for m in b["monthly_series"]) == pytest.approx(p["net_profit"], abs=1)
    assert sum(ch["orders"] for ch in live["channel_breakdown"]) == p["orders"] and len(live["channel_breakdown"]) == 2
    assert p["net_profit"] == pytest.approx(p["net_sales"] - p["total_cogs"] - p["total_shipping"] - p["total_gateway"] - p["ad_spend"], abs=0.05)
    assert 5 < p["net_margin_pct"] < 45
    assert c.get("/ads/overview", headers=h).json()["summary"]["total_spend"] == pytest.approx(p["ad_spend"], abs=0.05)
    assert b["kpis"]["period_comparison_available"] is True


def test_a_change_the_visitor_makes_moves_the_figures(env):
    c, _ = env
    h, _ = _start(c)
    before = c.get("/profit/overview", headers=h).json()
    assert before["estimated_sku_count"] == 1  # one cost is left open for the visitor to fill in
    r = c.post("/profit/sku", headers=h, json={"sku_key": "AUR-MASK-SET", "unit_cost": 500, "product_title": "Gece Maskesi Seti"})
    assert r.status_code == 200, r.text
    after = c.get("/profit/overview", headers=h).json()
    assert after["estimated_sku_count"] == 0 and after["pnl"]["net_profit"] < before["pnl"]["net_profit"]


def test_whole_action_loop_works_in_the_demo(env):
    c, _ = env
    h, _ = _start(c)
    aid = c.post("/exp2/actions", headers=h, json={"title": "Temizleyici siparişi", "target_page": "insights"}).json()["action"]["id"]
    for st in ("In Progress", "Completed"):
        assert c.post(f"/v2/coo/actions/{aid}", headers=h, json={"status": st}).status_code == 200
    # The visitor can try the whole loop, but the evidence says that it is sample data.
    r = c.post(f"/v2/coo/actions/{aid}", headers=h, json={"status": "Verified", "actual_outcome": "ok", "measurement_source": "live_sync"})
    assert r.status_code == 200, r.text
    act = r.json()["action"]
    assert act["evidence_type"] == "sample" and act["verified_measurement"].startswith("Örnek veri: ")
    ask = c.post("/exp2/ask", headers=h, json={"question": "Hangi üründen sipariş vermeliyim?", "lang": "tr"}).json()["reply"]
    assert ask["grounding"]["is_demo"] and "Örnek" in ask["summary"]


def test_circle_reactions_stay_inside_one_demo(env):
    c, db = env
    h1, _ = _start(c)
    h2, _ = _start(c)
    feed = c.get("/v2/circle", headers=h1).json()
    assert feed["is_demo"] and len(feed["posts"]) == 6 and all("Örnek" in p["author_name"] for p in feed["posts"])
    liked = c.post("/v2/circle/posts/demo-post-1/react", headers=h1, json={"action": "like"}).json()["post"]
    assert liked["liked_by_me"] and liked["likes_count"] == 4
    c.post("/v2/circle/posts", headers=h1, json={"title": "Benim paylaşımım", "body": "Deneme metni"})
    assert len(c.get("/v2/circle", headers=h2).json()["posts"]) == 6
    assert db.table("ops_circle_posts").select("*").execute().data == []


def test_an_address_does_not_open_someone_elses_demo(env):
    c, _ = env
    h, email = _start(c)
    other = c.post(f"/demo/session?existing_email={email}").json()
    assert other["user"]["email"] != email and other["resumed"] is False
    again = c.post("/demo/session", headers=h).json()
    assert again["user"]["email"] == email and again["resumed"] is True


def test_demo_survives_a_restart_and_resets(env):
    c, db = env
    h, email = _start(c)
    c.post("/ledger/items", headers=h, json={"description": "Fuar gideri", "type": "expense", "amount": 99})
    ops_demo._DEMO_WORKSPACES.clear()  # a deploy
    assert "Fuar gideri" in [i["description"] for i in c.get("/ledger/items", headers=h).json()["items"]]
    assert [r["user_email"] for r in db.table("ops_user_state").select("*").execute().data] == [email]
    assert c.post("/demo/reset", headers=h).status_code == 200
    assert "Fuar gideri" not in [i["description"] for i in c.get("/ledger/items", headers=h).json()["items"]]


def test_only_old_demo_workspaces_are_cleaned_up(env):
    c, db = env
    t = db.table("ops_user_state")
    old = "2026-01-01T00:00:00+00:00"
    t.upsert({"user_email": "a@ops-demo.local", "state_key": ops_demo.STATE_KEY, "value_json": {}, "updated_at": old}).execute()
    db.table("ops_user_state").upsert({"user_email": "real@shop.com", "state_key": "blocked_authors", "value_json": {}, "updated_at": old}).execute()
    _, email = _start(c)
    assert sorted(r["user_email"] for r in db.table("ops_user_state").select("*").execute().data) == sorted([email, "real@shop.com"])


def test_starting_demos_is_rate_limited_and_a_workspace_is_bounded(env, monkeypatch):
    c, _ = env
    h, _ = _start(c)
    monkeypatch.setattr(ops_demo, "MAX_ROWS_PER_TABLE", 6)
    codes = [c.post("/ledger/items", headers=h, json={"description": "x", "type": "income", "amount": 1}).status_code for _ in range(3)]
    assert codes[0] == 200 and codes[-1] == 429
    monkeypatch.setattr(main, "MAX_DEMO_STARTS_PER_HOUR", 2)
    assert [c.post("/demo/session").status_code for _ in range(2)] == [200, 429]


def _sample_value(name):
    return {"title": "Örnek başlık", "body": "Örnek metin gövdesi", "question": "Marjım nasıl?", "message": "Örnek geri bildirim", "country": "TR", "channel": "meta", "type": "income", "kind": "feedback"}.get(name)


def test_no_route_lets_a_demo_token_reach_the_real_database_or_the_outside(env, monkeypatch):
    """Call every route of the API with a demo token. Whatever it answers, the real client is never created."""
    c, _ = env
    h, email = _start(c)
    leaks, where = [], [""]

    def _real():
        leaks.append(where[0])
        raise RuntimeError("real database requested")

    def _outside(*a, **kw):
        leaks.append(f"{where[0]} (outbound)")
        raise RuntimeError("outbound call")

    monkeypatch.setattr(main, "_real_supabase", _real)
    monkeypatch.setattr(ops_demo, "store_save", None)
    monkeypatch.setattr(ops_demo, "store_load", None)
    monkeypatch.setattr(main, "send_email", _outside)
    import requests
    monkeypatch.setattr(requests.Session, "request", _outside)
    errors, seen = [], 0
    for route in main.app.routes:
        if not hasattr(route, "dependant") or route.path == "/api/fx":  # public exchange rates, no account data
            continue
        path = re.sub(r"\{[^}]*\}", "1", route.path)
        body = None
        if route.body_field is not None:
            fields = getattr(route.body_field.type_, "model_fields", {}) if hasattr(route.body_field, "type_") else {}
            body = {}
            for n, f in fields.items():
                if f.is_required():
                    v = _sample_value(n)
                    body[n] = v if v is not None else (1 if f.annotation in (int, float) else (False if f.annotation is bool else "ornek-deger"))
        for method in route.methods - {"HEAD", "OPTIONS"}:
            where[0] = f"{method} {route.path}"
            r = c.request(method, path, headers=h, json=body, follow_redirects=False)
            seen += 1
            if r.status_code == 500:
                errors.append(where[0])
    assert seen > 120
    assert leaks == []
    assert errors == []


READS = ["/exp2/bundle", "/profit/overview?refresh=0", "/ads/overview", "/ledger/items", "/v2/coo/journal", "/v2/coo/memory", "/marketplaces/status", "/shopify/status", "/alerts/live", "/auth/me"]


@pytest.mark.parametrize("lang,name,product", [("en", "Demo User", "Peptide Serum 30 ml"), ("de", "Demo-Nutzer", "Peptid-Serum 30 ml")])
def test_the_sample_store_speaks_the_visitors_language(env, lang, name, product):
    c, _ = env
    d = c.post("/demo/session", headers={"Accept-Language": lang}).json()
    h = {"Authorization": f"Bearer {d['token']}"}
    assert d["user"]["name"] == name
    seen = ""
    for path in READS:  # none of them names the language, and the browser's own is another one
        r = c.get(path, headers={**h, "Accept-Language": "tr"})
        if r.status_code == 200:
            seen += r.text
            assert not [k for k in ops_demo.SAMPLE_TEXT if k in r.text], path
            assert not [k for k in ops_demo._CATEGORY_TEXT if f'"{k}"' in r.text], path
    assert product in seen and "Meta" in seen
    # Only words differ: the figures are those of the Turkish reader, who is asked for next and remembered.
    live = c.get("/profit/overview?refresh=0", headers=h).json()
    turkish = c.get("/profit/overview?refresh=0&lang=tr", headers=h).json()
    assert live["pnl"] == turkish["pnl"] and [s["sku"] for s in live["skus"]] == [s["sku"] for s in turkish["skus"]]
    assert "Peptit Serum 30 ml" in c.get("/profit/overview?refresh=0", headers=h).text
    c.get(f"/exp2/bundle?lang={lang}", headers=h)
    c.post("/demo/reset", headers=h)
    assert product in c.get("/profit/overview?refresh=0", headers=h).text


def test_every_sample_text_has_both_languages_and_a_real_account_is_never_rewritten(env):
    c, _ = env
    assert all(len(v) == 2 and all(v) and v[0] != k for k, v in {**ops_demo.SAMPLE_TEXT, **ops_demo._CATEGORY_TEXT}.items())
    assert {p[1] for p in ops_demo.PRODUCTS} <= set(ops_demo.SAMPLE_TEXT)
    body = '{"a":"Güneş gözlüğü","b":"Güneş","c":"Mineral Güneş Kremi SPF 50"}'
    assert ops_demo.in_reader_language(body, "en") == '{"a":"Güneş gözlüğü","b":"Sun Care","c":"Mineral Sunscreen SPF 50"}'
    assert ops_demo.in_reader_language(body, "tr") == body
    assert main._demo_email_from_scope({"headers": [(b"authorization", f"Bearer {main.create_token('merchant@example.test', 'growth')}".encode())]}) == ""


@pytest.mark.parametrize("today,year", [("2026-12-31", 2026), ("2027-01-01", 2026), ("2027-01-29", 2026), ("2027-01-30", 2027), ("2027-06-15", 2027)])
def test_the_sample_books_are_never_empty_at_the_turn_of_the_year(today, year):
    assert ops_demo.tax_books_year(date.fromisoformat(today)) == year


def test_the_sample_tax_screen_has_figures_on_any_day(env):
    tables = ops_demo._seed_tables("x@ops-demo.local")
    answers = next(r for r in tables["ops_user_state"] if r["state_key"] == "tax_answers")["value_json"]
    assert answers["tax_year"] == ops_demo.tax_books_year(ops_demo._utc_today())
    assert tables["tax_profiles"][0]["revenue_ytd"] > 1000 and tables["tax_profiles"][0]["reserve_saved"] > 0
