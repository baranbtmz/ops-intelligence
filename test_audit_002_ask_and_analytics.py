from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
import jwt

import analytics_ie_engine
import main
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB


def _tok(email: str, plan: str = "scale") -> str:
    return jwt.encode(
        {"sub": email, "plan": plan, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.validate_jwt_secret(),
        algorithm=main.JWT_ALGORITHM,
    )


def _set_ctx(monkeypatch, db: SQLiteSupabaseDB, live_profit: dict, ads_summary: dict = None, ledger_items: list = None):
    ops_hq_v2._MEM_CONVERSATIONS.clear()
    ops_hq_v2._MEM_MEMORY.clear()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(
        main,
        "_collect_exp2_context_sync",
        lambda email, lang="tr": {
            "db": db,
            "user_name": "AskTester",
            "shopify_stores": [{"platform": "shopify", "status": "connected" if live_profit.get("connected") else "disconnected", "needs_reauth": False}],
            "live_profit": live_profit,
            "tax_summary": {"profile": {"country": "TR", "currency": "TRY", "reserve_saved": 8000}, "calculations": {"estimated_tax_due": 15000, "reserve_gap": 7000}},
            "upcoming_dates": [],
            "ads_summary": ads_summary or {"total_spend": 0, "roas": None, "channels": []},
            "ledger_items": ledger_items or [],
        },
    )


def test_ask_ops_grounding_live_vs_sample_vs_disconnected(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "audit_14_ask.db"))
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('ask@ops.test')}"}

    # 1. Disconnected store with manual ledger -> fallback labeled explicitly, never "Live"
    _set_ctx(
        monkeypatch,
        db,
        live_profit={"connected": False, "data_source": "missing", "pnl": {}, "skus": [], "customers": []},
        ledger_items=[{"id": "l1", "type": "income", "amount": 5000, "currency": "TRY"}],
    )
    r_off = client.post("/exp2/ask", headers=hdr, json={"question": "What is my net profit?", "lang": "en"})
    assert r_off.status_code == 200
    d_off = r_off.json()
    assert d_off["analysis_mode"] == "deterministic_only"
    assert d_off["grounding"]["live_connected"] is False
    assert d_off["grounding"]["used_fallback"] is True
    assert d_off["grounding"]["data_mode"] == "manual_fallback"
    assert d_off["reply"]["sources"][0]["status"] != "Live"
    assert any("Shopify" in fu or "ledger" in fu.lower() or "Tax Vault" in fu for fu in d_off["reply"]["follow_ups"])

    # 2. Demo/sample dataset MUST NEVER be misrepresented as live_connected=True or Live
    _set_ctx(
        monkeypatch,
        db,
        live_profit={
            "connected": True,
            "data_source": "demo",
            "currency": "TRY",
            "pnl": {"orders": 50, "net_sales": 99999, "net_profit": 40000, "net_margin_pct": 40.0},
            "skus": [],
            "customers": [],
        },
    )
    r_demo = client.post("/exp2/ask", headers=hdr, json={"question": "Analyze margin", "lang": "en"})
    assert r_demo.status_code == 200
    d_demo = r_demo.json()
    assert d_demo["grounding"]["live_connected"] is False
    assert d_demo["grounding"]["used_fallback"] is True
    assert d_demo["grounding"]["data_mode"] == "sample_non_live"
    assert d_demo["reply"]["sources"][0]["status"] != "Live"

    # 3. Verified Live Store with critical stock + estimated SKUs + zero ad spend -> live_grounded + dynamic contextual follow-ups
    _set_ctx(
        monkeypatch,
        db,
        live_profit={
            "connected": True,
            "data_source": "live",
            "currency": "TRY",
            "pnl": {"orders": 120, "net_sales": 180000, "net_profit": 60000, "net_margin_pct": 33.3},
            "estimated_sku_count": 3,
            "critical_stock_skus": 2,
            "skus": [],
            "customers": [],
        },
        ads_summary={"total_spend": 0, "roas": None, "channels": []},
    )
    r_live = client.post("/exp2/ask", headers=hdr, json={"question": "Should I restock or cut price?", "lang": "en"})
    assert r_live.status_code == 200
    d_live = r_live.json()
    assert d_live["grounding"]["live_connected"] is True
    assert d_live["grounding"]["used_fallback"] is False
    assert d_live["grounding"]["data_mode"] == "live_grounded"
    assert d_live["reply"]["sources"][0]["status"] == "Live"
    fu_joined = " | ".join(d_live["reply"]["follow_ups"])
    assert "2" in fu_joined and "3" in fu_joined and "ROAS" in fu_joined


def test_tr_en_de_ask_and_insights_localization(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "audit_14_i18n.db"))
    _set_ctx(
        monkeypatch,
        db,
        live_profit={
            "connected": True,
            "data_source": "live",
            "currency": "EUR",
            "pnl": {"orders": 44, "net_sales": 22000, "net_profit": 8800, "net_margin_pct": 40.0},
            "estimated_sku_count": 1,
            "critical_stock_skus": 1,
            "skus": [{"sku": "SKU-A", "title": "Serum", "net_sales": 22000, "margin_pct": 40.0}],
            "customers": [],
            "demand_forecast": {"daily_actuals": [{"date": f"2026-12-{d:02d}", "revenue": 1000 + d * 20} for d in range(1, 20)]},
        },
    )
    client = TestClient(main.app)
    hdr = {"Authorization": f"Bearer {_tok('i18n@ops.test')}"}

    tr_ask = client.post("/exp2/ask", headers=hdr, json={"question": "İndirim yapabilir miyim?", "lang": "tr"}).json()
    en_ask = client.post("/exp2/ask", headers=hdr, json={"question": "Can I discount 20%?", "lang": "en"}).json()
    de_ask = client.post("/exp2/ask", headers=hdr, json={"question": "Kann ich Rabatt geben?", "lang": "de"}).json()

    assert "katkı" in tr_ask["reply"]["headline"].lower() or "indirim" in tr_ask["reply"]["headline"].lower()
    assert "contribution" in en_ask["reply"]["headline"].lower() or "discount" in en_ask["reply"]["headline"].lower()
    assert "break-even" in de_ask["reply"]["headline"].lower() or "rabatt" in de_ask["reply"]["headline"].lower()

    for lang in ("tr", "en", "de"):
        ins = client.get(f"/exp2/insights/forecasting?lang={lang}", headers=hdr)
        assert ins.status_code == 200
        assert ins.json()["insight"]["domain"] == "forecasting"


def test_deterministic_forecast_wape_mae_rmse_and_history_guard():
    # Insufficient history (<14 days) must NOT fabricate forecast totals or error scores
    short = analytics_ie_engine.forecast_sales_outlook([100.0] * 10, horizon_days=14)
    assert short["status"] == "insufficient_history"
    assert short["projected_horizon_total"] is None
    assert short["validation_metrics"]["wape"] is None

    # Exact linear/step series validation (>= 14 days) with known MAE / RMSE / WAPE bounds
    series = [100.0 + (i % 4) * 10.0 for i in range(21)]
    valid = analytics_ie_engine.forecast_sales_outlook(series, horizon_days=14, window=7)
    assert valid["status"] == "validated"
    m = valid["validation_metrics"]
    assert m["mae"] is not None and m["mae"] >= 0
    assert m["rmse"] is not None and m["rmse"] >= m["mae"]
    assert m["wape"] is not None and 0 <= m["wape"] <= 20.0

    # Zero-demand days preserved accurately without crash
    sparse = [0.0, 0.0, 200.0, 0.0] * 5
    sparse_fc = analytics_ie_engine.forecast_sales_outlook(sparse, horizon_days=7, window=7)
    assert sparse_fc["status"] == "validated"
    assert sparse_fc["zero_demand_days"] == 15
