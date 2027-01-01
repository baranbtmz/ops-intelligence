"""Automated verification suite for OPS Experience 2.4 — Intelligent Workspace, Demo #20, Living Memory #18, Circle 2.0 #19, Sync & CI."""
import os
from pathlib import Path
from fastapi.testclient import TestClient

import main
import ops_demo
import ops_hq_v2


def _setup_isolated(monkeypatch):
    monkeypatch.setattr(main, "_real_supabase", lambda: None)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"founder@opsintelligence.org"})
    ops_demo._DEMO_WORKSPACES.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    ops_hq_v2._MEM_PREFS.clear()
    ops_hq_v2._MEM_ACTIONS.clear()
    ops_hq_v2._MEM_JOURNAL.clear()
    ops_hq_v2._MEM_GOALS.clear()
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    ops_hq_v2._MEM_TIMELINE.clear()
    ops_hq_v2._MEM_CIRCLE_POSTS.clear()
    ops_hq_v2._MEM_CIRCLE_PROFILES.clear()
    ops_hq_v2._MEM_CIRCLE_NOTIFS.clear()


def test_live_demo_session_isolation_reset_and_engines(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)

    # 1. Start demo session without any real Shopify store
    res = c.post("/demo/session")
    assert res.status_code == 200
    d = res.json()
    assert d["demo"] is True
    assert d["user"]["is_demo"] is True
    assert d["user"]["email"].endswith("@ops-demo.local")
    hdr = {"Authorization": f"Bearer {d['token']}"}

    # 2. Bundle returns 12-month synthetic store data powering Overview, Progress & Actions
    bun = c.get("/exp2/bundle?lang=tr", headers=hdr)
    assert bun.status_code == 200
    b = bun.json()
    assert b["is_demo"] is True
    assert b["connected"] is True
    assert len(b.get("monthly_series") or []) == 12
    assert (b["kpis"].get("revenue") or 0) > 100000
    assert b["kpis"].get("period_comparison_available") is True

    # 3. Deterministic engines run on demo store data across modules
    for dom in ["financial", "product", "inventory", "customer", "marketing", "tax", "forecasting"]:
        r = c.get(f"/exp2/insights/{dom}?lang=tr", headers=hdr)
        assert r.status_code == 200, f"Insight {dom} failed in demo"
        assert (r.json().get("insight") or {}).get("what_happened")

    # 4. Ask OPS works cleanly in Demo mode with zero raw fallback/english leakage in UI badge
    ask = c.post("/exp2/ask", headers=hdr, json={"question": "Kârım neden değişti?", "language": "tr"})
    assert ask.status_code == 200
    reply = ask.json()["reply"]
    badge = (reply.get("grounding") or {}).get("advisor_badge") or ""
    assert "demo" in badge.lower()
    assert "read_customers" not in reply.get("summary", "")

    # 5. Live external mutations strictly blocked in Demo (Shopify OAuth & Email Digests)
    assert c.post("/shopify/connect/start", headers=hdr, json={"shop": "real-store.myshopify.com"}).status_code == 403
    assert c.post("/digest/send-now", headers=hdr, json={}).status_code == 403

    # 6. OPS HQ belongs to the founder alone: a sample store sees nothing of it, not even a preview (owner, 2027-01-01)
    assert c.get("/demo/hq-preview", headers=hdr).status_code == 403
    assert "hq-preview" not in open("ops-exp2.js", encoding="utf-8").read()

    # 7. Ledger write in Demo succeeds locally and Demo Reset restores initial state
    add_l = c.post("/ledger/items", headers=hdr, json={
        "type": "expense", "description": "Temp Demo Expense", "amount": 999.0, "currency": "TRY", "date": "2026-12-20"
    })
    assert add_l.status_code == 200
    rst = c.post("/demo/reset", headers=hdr)
    assert rst.status_code == 200
    ledger_after = c.get("/ledger/items", headers=hdr).json()["items"]
    assert not any(it.get("description") == "Temp Demo Expense" for it in ledger_after)


def test_ask_ops_disconnected_honesty_and_living_memory_three_questions(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)
    tok = main.create_token("real-empty@example.com", "scale")
    hdr = {"Authorization": f"Bearer {tok}"}

    # Disconnected empty store must NEVER claim "operasyon doğrulandı"
    ask = c.post("/exp2/ask", headers=hdr, json={"question": "Kârım neden değişti?", "language": "tr"})
    assert ask.status_code == 200
    reply = ask.json()["reply"]
    assert "operasyon tablosu doğrulandı" not in (reply.get("headline", "") + reply.get("summary", "")).lower()
    assert "read_customers" not in str(reply.get("sources") or [])

    # Living Memory exposes 3 friendly questions & hides technical jargon
    c.post("/v2/coo/memory", headers=hdr, json={
        "category": "business_goals", "title": "Minimum Marj", "value_text": "En az %28 net marj hedefi"
    })
    bun = c.get("/exp2/bundle?lang=tr", headers=hdr).json()
    lm = bun.get("living_memory") or {}
    assert len(lm.get("impact_changes") or []) >= 1
    first_mem = (lm.get("visible_records") or [])[0]
    assert first_mem.get("benefit_summary")
    assert first_mem.get("source_friendly")


def test_cross_device_preferences_pin_dedup_and_circle_20_privacy(monkeypatch):
    _setup_isolated(monkeypatch)
    c = TestClient(main.app)
    tok_a = main.create_token("founder-alpha@example.com", "scale")
    hdr_a = {"Authorization": f"Bearer {tok_a}"}

    # Pin deduplication (ads -> marketing, sku-profit -> product) & cross-device pref sync
    up = c.post("/exp2/preferences", headers=hdr_a, json={
        "pinned_modules_json": ["ads", "marketing", "sku-profit", "product", "stage3d"],
        "preferred_theme": "dark",
        "preferred_language": "en",
        "hot_corner_enabled": False,
    })
    assert up.status_code == 200
    prefs = up.json()["preferences"]
    assert prefs["pinned_modules_json"] == ["marketing", "product", "stage3d"]
    assert prefs["preferred_theme"] == "dark"
    assert prefs["preferred_language"] == "en"
    assert prefs["hot_corner_enabled"] is False

    # Circle 2.0 PII block & default hide_financials
    bad_post = c.post("/v2/circle/posts", headers=hdr_a, json={
        "title": "Contact me", "body": "Email founder@secret.com or call +905551112233", "sector": "Genel E-Ticaret"
    })
    assert bad_post.status_code == 400

    ok_post = c.post("/v2/circle/posts", headers=hdr_a, json={
        "title": "Kargo maliyetini düşürdük",
        "body": "Toplu gönderi anlaşması sonrası birim kargo giderimiz düştü.",
        "sector": "Ev & Yaşam",
        "tag": "Ders",
        "metric_snippet": "+2.1 pp marj",
    })
    assert ok_post.status_code == 200
    post_obj = ok_post.json()["post"]
    assert post_obj["hide_financials"] is True

    # Real user feed must NOT include Demo posts even if demo posts exist
    demo_res = c.post("/demo/session").json()
    demo_hdr = {"Authorization": f"Bearer {demo_res['token']}"}
    c.post("/v2/circle/posts", headers=demo_hdr, json={
        "title": "Demo Post Only", "body": "Sentetik demo paylaşımı", "sector": "Moda & Giyim"
    })
    real_feed = c.get("/v2/circle?tab=feed", headers=hdr_a).json()
    assert all(p.get("id") != "demo-c-1" and p.get("title") != "Demo Post Only" for p in real_feed["posts"])


def test_pwa_sw_version_and_ci_jwt_strictness_preserved(monkeypatch):
    sw_txt = Path("sw.js").read_text(encoding="utf-8")
    assert "ops-pwa-v6-exp24" in sw_txt
    assert "CLEAR_USER_CACHE" in sw_txt

    ci_txt = Path(".github/workflows/ops-qa.yml").read_text(encoding="utf-8")
    assert "pytest -q\n" in ci_txt  # the whole suite, not a hand-kept list that new files were missing from
    assert "JWT_SECRET" in ci_txt

    # Production JWT validation strictness stays intact
    monkeypatch.setattr(main, "JWT_SECRET", "ops-intelligence-secret-2025")
    raised = False
    try:
        main.validate_jwt_secret()
    except RuntimeError:
        raised = True
    assert raised is True
