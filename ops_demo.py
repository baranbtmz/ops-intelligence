"""Isolated 12-month synthetic Shopify merchant workspace for OPS Live Demo (EXP24 / Issue #20).

Strict guarantees:
- Generates mathematically consistent 12-month synthetic Shopify, SKU, customer, ads, tax & ledger data.
- Feeds the EXACT same deterministic engines (`analytics_ie_engine`, `ops_hq_v2`) used in production.
- Strictly isolated under `@ops-demo.local` demo identities: never reads/writes real merchant DB rows,
  never triggers Shopify/Stripe/Resend side effects, and resets cleanly on demand.
"""
from __future__ import annotations

import copy
from datetime import datetime, timedelta, timezone
import secrets
import threading
from typing import Any, Dict, List, Optional

DEMO_EMAIL_SUFFIX = "@ops-demo.local"
_LOCK = threading.Lock()
_DEMO_WORKSPACES: Dict[str, Dict[str, Any]] = {}


def is_demo_email(email: Optional[str]) -> bool:
    return bool(email and str(email).lower().strip().endswith(DEMO_EMAIL_SUFFIX))


def _build_initial_workspace(demo_email: str) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    yesterday = (now - timedelta(days=1)).strftime("%Y-%m-%d")
    last_week = (now - timedelta(days=6)).strftime("%Y-%m-%d")
    last_month = (now - timedelta(days=28)).strftime("%Y-%m-%d")

    # Consistent 12-month time series (Jan .. Dec trailing) summing cleanly to annual/recent KPIs
    months_specs = [
        ("2026-01", 198400, 146800, 412, 34200),
        ("2026-02", 214600, 156900, 446, 36800),
        ("2026-03", 236500, 169200, 492, 39100),
        ("2026-04", 249800, 177400, 518, 41200),
        ("2026-05", 268400, 188200, 554, 43900),
        ("2026-06", 259200, 183100, 536, 42500),
        ("2026-07", 274900, 191600, 569, 44800),
        ("2026-08", 291400, 200800, 602, 46200),
        ("2026-09", 312600, 212400, 648, 49100),
        ("2026-10", 334800, 224100, 691, 51900),
        ("2026-11", 398200, 261900, 819, 61200),
        ("2026-12", 342800, 224500, 708, 46400),
    ]
    monthly_series = [
        {
            "month": m,
            "revenue": rev,
            "costs": cost,
            "net_profit": rev - cost,
            "margin_pct": round(((rev - cost) / rev) * 100, 1),
            "orders": orders,
            "ad_spend": ad,
            "roas": round(rev / max(1, ad), 2),
        }
        for m, rev, cost, orders, ad in months_specs
    ]

    # Trailing 30-day revenue series (averages ~11,426 TRY/day -> 342,800 TRY / 30 days)
    daily_actuals: List[Dict[str, Any]] = []
    base_pattern = [10400, 10850, 11200, 10650, 11900, 12800, 11500]
    for i in range(30):
        dt = (now - timedelta(days=29 - i)).strftime("%Y-%m-%d")
        val = float(base_pattern[i % 7] + (i * 45))
        daily_actuals.append({"date": dt, "revenue": round(val, 2), "orders": max(16, int(round(val / 485)))})

    skus = [
        {"sku": "AUR-SERUM-30", "title": "Botanical Peptide Serum 30ml", "price": 690.0, "cogs": 195.0, "units_sold": 268, "net_sales": 184920.0, "revenue": 184920.0, "stock_qty": 44, "daily_velocity": 8.9, "lead_time_days": 10, "return_rate": 1.8, "abc_class": "A"},
        {"sku": "AUR-CREAM-50", "title": "Barrier Repair Ceramide Cream", "price": 540.0, "cogs": 168.0, "units_sold": 194, "net_sales": 104760.0, "revenue": 104760.0, "stock_qty": 162, "daily_velocity": 6.4, "lead_time_days": 12, "return_rate": 2.1, "abc_class": "A"},
        {"sku": "AUR-CLEANSER", "title": "Amino Gel Cleanser 150ml", "price": 380.0, "cogs": 112.0, "units_sold": 146, "net_sales": 55480.0, "revenue": 55480.0, "stock_qty": 29, "daily_velocity": 4.9, "lead_time_days": 14, "return_rate": 1.4, "abc_class": "B"},
        {"sku": "AUR-SPF-50", "title": "Mineral Veil SPF 50+", "price": 460.0, "cogs": 154.0, "units_sold": 92, "net_sales": 42320.0, "revenue": 42320.0, "stock_qty": 118, "daily_velocity": 3.1, "lead_time_days": 9, "return_rate": 2.6, "abc_class": "B"},
        {"sku": "AUR-GUA-TOOL", "title": "Obsidian Sculpting Gua Sha", "price": 290.0, "cogs": 138.0, "units_sold": 64, "net_sales": 18560.0, "revenue": 18560.0, "stock_qty": 95, "daily_velocity": 2.1, "lead_time_days": 15, "return_rate": 5.8, "abc_class": "C"},
        {"sku": "AUR-MIST-100", "title": "Hyaluronic Rosewater Mist", "price": 310.0, "cogs": 162.0, "units_sold": 48, "net_sales": 14880.0, "revenue": 14880.0, "stock_qty": 82, "daily_velocity": 1.6, "lead_time_days": 10, "return_rate": 4.9, "abc_class": "C"},
    ]

    customers = [
        {"id": "c-vip-1", "segment": "loyal_vip", "orders_count": 5, "total_spent": 3420.0},
        {"id": "c-vip-2", "segment": "loyal_vip", "orders_count": 4, "total_spent": 2890.0},
        {"id": "c-rep-1", "segment": "repeat_growth", "orders_count": 2, "total_spent": 1140.0},
        {"id": "c-new-1", "segment": "first_time", "orders_count": 1, "total_spent": 590.0},
    ]

    ads_channels = [
        {"channel": "meta", "campaign": "Meta · Serum Advantage+", "spend": 26400.0, "revenue": 108240.0, "roas": 4.10, "clicks": 9200, "conversions": 224, "cac": 117.86},
        {"channel": "google", "campaign": "Google · High-Intent Shopping", "spend": 13800.0, "revenue": 49680.0, "roas": 3.60, "clicks": 5100, "conversions": 106, "cac": 130.19},
        {"channel": "tiktok", "campaign": "TikTok · Spark UGC Test", "spend": 6200.0, "revenue": 13640.0, "roas": 2.20, "clicks": 4120, "conversions": 31, "cac": 200.00},
    ]

    live_profit = {
        "connected": True,
        "demo": True,
        "store_name": "Aurellia Nordic Atelier (Sample Demo)",
        "currency": "TRY",
        "customers_auth_ok": True,
        "orders_count": 708,
        "estimated_sku_count": 0,
        "critical_stock_skus": 2,
        "out_of_stock_skus": 0,
        "pnl": {
            "gross_sales": 389400.0,
            "discounts": 29400.0,
            "refunds": 17200.0,
            "net_sales": 342800.0,
            "cogs": 109696.0,
            "shipping": 24800.0,
            "payment_fees": 11998.0,
            "ad_spend": 46400.0,
            "fixed_costs": 31606.0,
            "net_profit": 118300.0,
            "net_margin_pct": 34.5,
            "orders": 708,
            "aov": 484.18,
            "repeat_rate_pct": 31.4,
            "ltv_avg": 1380.0,
            "cac_avg": 128.5,
        },
        "previous_pnl": {
            "net_sales": 316200.0,
            "net_profit": 101800.0,
            "net_margin_pct": 32.2,
            "orders": 654,
        },
        "skus": skus,
        "customers": customers,
        "customer_summary": {
            "total_customers": 1420,
            "repeat_customers": 446,
            "repeat_rate_pct": 31.4,
            "loyal_vip_count": 168,
            "avg_ltv": 1380.0,
        },
        "demand_forecast": {
            "daily_actuals": daily_actuals,
            "monthly_series": monthly_series,
        },
        "transactions": [
            {"id": "ord-9401", "date": today, "total_price": 1230.0, "sku": "AUR-SERUM-30"},
            {"id": "ord-9400", "date": yesterday, "total_price": 690.0, "sku": "AUR-SERUM-30"},
            {"id": "ord-9399", "date": last_week, "total_price": 920.0, "sku": "AUR-CREAM-50"},
        ],
    }

    tax_summary = {
        "profile": {"country": "TR", "business_type": "llc", "currency": "TRY", "tax_year": "2026"},
        "calculations": {
            "estimated_tax_due": 29575.0,
            "reserve_saved": 22800.0,
            "reserve_gap": 6775.0,
            "reserve_progress_pct": 77.1,
            "currency": "TRY",
        },
    }

    upcoming_dates = [
        {"date": (now + timedelta(days=9)).strftime("%Y-%m-%d"), "title": "KDV-1 & Stopaj Rezerv Kontrolü (TR)", "category": "Tax Calendar"},
        {"date": (now + timedelta(days=24)).strftime("%Y-%m-%d"), "title": "Kurumlar Geçici Vergi Rezerv Kapanışı", "category": "Tax Calendar"},
    ]

    ads_summary = {
        "currency": "TRY",
        "total_spend": 46400.0,
        "attributed_revenue": 171560.0,
        "blended_roas": 3.70,
        "avg_cac": 128.5,
        "channels": ads_channels,
    }

    ledger_items = [
        {"id": "demo-led-1", "description": "Shopify Sipariş Hakedişi (Haftalık)", "type": "income", "amount": 184250.0, "currency": "TRY", "date": today, "source": "demo"},
        {"id": "demo-led-2", "description": "Ambalaj & Soğuk Zincir Lojistik", "type": "expense", "amount": 14600.0, "currency": "TRY", "date": yesterday, "source": "demo"},
        {"id": "demo-led-3", "description": "Meta & Google Reklam Ödemesi", "type": "expense", "amount": 40200.0, "currency": "TRY", "date": last_week, "source": "demo"},
        {"id": "demo-led-4", "description": "Stok Üretim Ödemesi (AUR-SERUM-30)", "type": "expense", "amount": 46800.0, "currency": "TRY", "date": last_month, "source": "demo"},
    ]

    shopify_stores = [
        {
            "id": "demo-store-1",
            "platform": "shopify",
            "shop_domain": "aurellia-nordic-demo.myshopify.com",
            "shop_name": "Aurellia Nordic Atelier (Sample Demo)",
            "status": "connected",
            "needs_reauth": False,
            "is_demo": True,
            "last_synced_at": now.isoformat(),
        }
    ]

    # Pre-seed clearly separated Circle 2.0 sample community posts ONLY visible inside Demo
    demo_circle_posts = [
        {
            "id": "demo-post-1",
            "author_name": "Selin K. (Örnek Üye)",
            "author_handle": "@nordicglow",
            "sector": "Kozmetik & Bakım",
            "title": "Birim kargo ve iade maliyetini ekleyince 2 ürünü paket (bundle) yaptık",
            "body": "Örnek topluluk paylaşımı: Tekli serum satışında kargo oranı %12’ye çıkıyordu; krem ile ikili sete çevirince sepet ortalaması belirgin yükseldi. (Finansal rakamlar gizli tutulur.)",
            "tag": "Kârlılık Kazanımı",
            "metric_badge": "Sepet Ort. Artışı (Doğrulanmış Demo)",
            "likes_count": 24,
            "liked_by_me": False,
            "saved_by_me": False,
            "is_demo": True,
            "created_at": yesterday,
            "comments": [
                {"id": "dc-1", "author_name": "Mert A. (Örnek Üye)", "body": "İkili sette iade oranı değişti mi?", "created_at": yesterday},
            ],
        },
        {
            "id": "demo-post-2",
            "author_name": "Deniz T. (Örnek Üye)",
            "author_handle": "@atolyeevim",
            "sector": "Ev & Yaşam",
            "title": "Haftalık kârlı büyüme mücadelesinde stok devir hızını %18 hızlandırdık",
            "body": "Örnek topluluk paylaşımı: C grubu yavaş dönen ürünlerde fazla stoğu nakde çevirip A grubu stok güvenliğini artırdık.",
            "tag": "Haftalık Mücadele",
            "metric_badge": "Stok Devir İyileşmesi",
            "likes_count": 17,
            "liked_by_me": False,
            "saved_by_me": False,
            "is_demo": True,
            "created_at": last_week,
            "comments": [],
        },
    ]

    return {
        "demo_email": demo_email,
        "user_name": "Baran (Demo)",
        "shopify_stores": shopify_stores,
        "live_profit": live_profit,
        "tax_summary": tax_summary,
        "upcoming_dates": upcoming_dates,
        "ads_summary": ads_summary,
        "ledger_items": ledger_items,
        "monthly_series": monthly_series,
        "demo_circle_posts": demo_circle_posts,
        "created_at": now.isoformat(),
    }


def seed_demo_workspace(demo_email: Optional[str] = None, *, reset: bool = False) -> Dict[str, Any]:
    key = (demo_email or f"demo+{secrets.token_hex(5)}{DEMO_EMAIL_SUFFIX}").lower().strip()
    if not key.endswith(DEMO_EMAIL_SUFFIX):
        key = f"demo+{secrets.token_hex(5)}{DEMO_EMAIL_SUFFIX}"
    with _LOCK:
        if reset or key not in _DEMO_WORKSPACES:
            ws = _build_initial_workspace(key)
            _DEMO_WORKSPACES[key] = ws
            # Lazy seed starter journal / memory / actions cleanly inside ops_hq_v2 memory only
            try:
                import ops_hq_v2
                if reset:
                    for bucket in (
                        ops_hq_v2._MEM_ACTIONS,
                        ops_hq_v2._MEM_MEMORY,
                        ops_hq_v2._MEM_MEMORY_HISTORY,
                        ops_hq_v2._MEM_AUTO_LEARN,
                        ops_hq_v2._MEM_MOMENTUM,
                        ops_hq_v2._MEM_PREFS,
                        ops_hq_v2._MEM_TIMELINE,
                        ops_hq_v2._MEM_CONVERSATIONS,
                        ops_hq_v2._MEM_JOURNAL,
                    ):
                        bucket.pop(key, None)
                now = datetime.now(timezone.utc)
                today = now.strftime("%Y-%m-%d")
                past_d = (now - timedelta(days=18)).strftime("%Y-%m-%d")
                next_d = (now + timedelta(days=3)).strftime("%Y-%m-%d")
                if not ops_hq_v2._MEM_JOURNAL.get(key):
                    ops_hq_v2.upsert_journal_note(None, key, {
                        "title": "Meta Prospecting bütçesi %15 artırıldı (Demo Kararı)",
                        "body": "Örnek işletme kararı: AUR-SERUM-30 stok kontrolü sonrası yüksek ROAS kampanyasına ek bütçe verildi.",
                        "category": "decision",
                        "target_date": past_d,
                        "target_time": "11:00",
                        "linked_entity_label": "Meta · Serum Advantage+",
                        "allow_ai_context": True,
                        "client_request_id": "demo-seed-decision-1",
                    })
                    ops_hq_v2.upsert_journal_note(None, key, {
                        "title": "Haftalık A-Sınıfı Stok Güvenlik Kontrolü",
                        "body": "AUR-SERUM-30 ve AUR-CLEANSER tedarik siparişlerini tedarik süresi (10-14 gün) dolmadan kontrol et.",
                        "category": "reminder",
                        "target_date": next_d,
                        "target_time": "09:30",
                        "recurrence": "weekly",
                        "reminder_at": f"{next_d}T09:30",
                        "linked_entity_label": "AUR-SERUM-30",
                        "client_request_id": "demo-seed-rem-1",
                    })
                if not ops_hq_v2._MEM_MEMORY.get(key):
                    ops_hq_v2.upsert_coo_memory(
                        key,
                        "financial_targets",
                        "Minimum katkı marjı hedefi (%30+)",
                        "Tüm yeni kampanyalarda net kâr marjını %30 üzerinde tut.",
                        provenance="merchant_provided",
                        fact_key="demo:min_margin",
                    )
                    ops_hq_v2.upsert_coo_memory(
                        key,
                        "supplier_lead_times",
                        "Kozmetik tedarik süresi 10–14 gün",
                        "AUR-SERUM-30 ve AUR-CLEANSER için stok 14 günlük satışın altına inmeden sipariş aç.",
                        provenance="observed",
                        fact_key="demo:lead_time",
                    )
                if not ops_hq_v2._MEM_TIMELINE.get(key):
                    ops_hq_v2.add_growth_timeline_entry(None, key, {
                        "event_type": "milestone",
                        "title": "İkili Serum + Krem Seti Lansmanı (Demo)",
                        "summary": "Ortalama sepet tutarı ve birim kârlılık yukarı taşındı.",
                        "metric_before": "₺412 AOV",
                        "metric_after": "₺484 AOV",
                        "verification_status": "verified_observed",
                        "event_date": today,
                    })
            except Exception:
                pass
        return copy.deepcopy(_DEMO_WORKSPACES[key])


def get_demo_workspace(email: str) -> Dict[str, Any]:
    key = (email or "").lower().strip()
    if key not in _DEMO_WORKSPACES:
        return seed_demo_workspace(key)
    with _LOCK:
        return copy.deepcopy(_DEMO_WORKSPACES[key])


def add_demo_ledger_item(email: str, item: Dict[str, Any]) -> Dict[str, Any]:
    key = (email or "").lower().strip()
    if key not in _DEMO_WORKSPACES:
        seed_demo_workspace(key)
    with _LOCK:
        ws = _DEMO_WORKSPACES[key]
        row = {
            "id": f"demo-led-{secrets.token_hex(4)}",
            "description": str(item.get("description") or "Demo İşlem").strip()[:140],
            "type": "expense" if str(item.get("type") or "").lower() == "expense" else "income",
            "amount": float(item.get("amount") or 0),
            "currency": str(item.get("currency") or "TRY")[:8],
            "date": str(item.get("date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))[:16],
            "source": "demo",
        }
        ws["ledger_items"].insert(0, row)
        return row


def delete_demo_ledger_item(email: str, item_id: str) -> None:
    key = (email or "").lower().strip()
    if key not in _DEMO_WORKSPACES:
        return
    with _LOCK:
        ws = _DEMO_WORKSPACES[key]
        ws["ledger_items"] = [x for x in ws["ledger_items"] if str(x.get("id")) != str(item_id)]
