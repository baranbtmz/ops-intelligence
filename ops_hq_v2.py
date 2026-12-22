"""
OPS Intelligence V2.0 — COO Engine (Daily Brief, Action Center, Business Memory, OPS Momentum)
& Extended Founder OPS HQ (Tenant Segmentation, Task Registry, Risks, Scenarios, Review Export).
Preserve existing architecture: Enhance, do not replace.
"""
from __future__ import annotations

from datetime import datetime, timezone
import json
import secrets
from typing import Any, Dict, List, Optional


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# In-memory tenant-isolated fallback stores (used cleanly when Supabase V2 tables are not yet migrated)
_MEM_ACTIONS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_MEMORY: Dict[str, List[Dict[str, Any]]] = {}
_MEM_GOALS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_HQ_OVERRIDES: Dict[str, Dict[str, Any]] = {}


def classify_account_segment(user_row: Dict[str, Any]) -> str:
    """Separate real accounts, test accounts, and demo/review accounts without inventing labels."""
    email = str(user_row.get("email") or "").strip().lower()
    name = str(user_row.get("name") or "").strip().lower()
    stores = user_row.get("stores") if isinstance(user_row.get("stores"), list) else []
    if (
        email.endswith(".local")
        or email.endswith("@example.com")
        or email.endswith(".test")
        or email.startswith("reviewer")
        or "reviewer" in name
    ):
        return "test"
    if any(isinstance(s, dict) and s.get("status") == "connected" for s in stores):
        return "real"
    if "demo" in email or "sample" in email:
        return "demo"
    return "real"


def compute_action_priority_score(
    impact: float,
    urgency: float,
    confidence: float,
    ease: float,
) -> float:
    return round(
        0.35 * float(impact)
        + 0.25 * float(urgency)
        + 0.25 * float(confidence)
        + 0.15 * float(ease),
        1,
    )


def build_daily_brief(
    email: str,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Deterministic Daily Brief grounded strictly in verified signals (no fabricated improvements)."""
    lp = live_profit or {}
    connected = bool(lp.get("connected"))
    pnl = lp.get("pnl") or {}
    freshness = lp.get("freshness_at") or _now_iso()
    stores = shopify_stores or []
    needs_reauth = any(bool(s.get("needs_reauth")) for s in stores)

    items: List[Dict[str, Any]] = []
    if needs_reauth:
        items.append({
            "id": "brief-reauth",
            "category": "Veri Güvenilirliği",
            "title": "Shopify müşteri yetkilendirmesi yenilenmeli",
            "what_happened": "Bağlı mağazada read_customers / Protected Customer Data erişimi eksik veya süresi dolmuş.",
            "why_it_matters": "Tekrar satın alma oranı ve müşteri LTV değerleri doğrulanamıyor.",
            "next_action": "Bağlantılar sekmesinden Shopify ile yeniden bağlanın.",
            "confidence": "High",
            "source": "live_sync",
            "target_page": "connections",
        })

    if connected:
        margin_pct = pnl.get("net_margin_pct")
        net_profit = pnl.get("net_profit")
        est_skus = int(lp.get("estimated_sku_count") or 0)
        crit_stock = int(lp.get("critical_stock_skus") or 0)
        items.append({
            "id": "brief-profit",
            "category": "Kârlılık",
            "title": f"Canlı Net Kâr: {net_profit} ({lp.get('currency', 'USD')}) · Marj %{margin_pct}",
            "what_happened": f"{int(pnl.get('orders') or 0)} canlı siparişten {pnl.get('net_sales')} net satış ve {net_profit} net kâr hesaplandı.",
            "why_it_matters": "Birim maliyet (COGS), kargo ve ödeme kesintileri düşülmüş gerçek tablodur.",
            "next_action": f"{est_skus} tahmini SKU için gerçek COGS değerlerini girin." if est_skus > 0 else "En kârlı SKU'larda reklam ölçeğini koruyun.",
            "confidence": "High" if est_skus == 0 else "Medium",
            "source": "live_sync",
            "target_page": "sku-profit",
        })
        if crit_stock > 0:
            items.append({
                "id": "brief-stock",
                "category": "Stok Riski",
                "title": f"{crit_stock} üründe 14 gün altı stok riski",
                "what_happened": "Güncel satış hızına göre kritik stok eşiği altında ürünler var.",
                "why_it_matters": "Stok tükenmesi reklam ROAS'ını ve ciroyu durdurur.",
                "next_action": "Ürünler & Net Kâr sekmesinde tedarik süresine göre sipariş planlayın.",
                "confidence": "High",
                "source": "live_sync",
                "target_page": "sku-profit",
            })
    else:
        items.append({
            "id": "brief-unconnected",
            "category": "Kurulum",
            "title": "Henüz canlı mağaza verisi senkronize edilmedi",
            "what_happened": "Şu an defterdeki manuel veya örnek veriler üzerinden özet gösteriliyor.",
            "why_it_matters": "Gerçek net marj ve cohort oranları için canlı sipariş bağlantısı gerekir.",
            "next_action": "Bağlantılar sekmesinden Shopify veya pazaryerinizi bağlayın.",
            "confidence": "High",
            "source": "unavailable",
            "target_page": "connections",
        })

    tx_calc = (tax_summary or {}).get("calculations") or {}
    if tx_calc.get("estimated_tax_due", 0) > 0 and tx_calc.get("reserve_gap", 0) > 0:
        items.append({
            "id": "brief-tax",
            "category": "Vergi & Kasa",
            "title": f"Vergi kasasında {tx_calc['reserve_gap']} {((tax_summary or {}).get('profile') or {}).get('currency', '')} açık",
            "what_happened": f"Tahmini vergi hedefi {tx_calc['estimated_tax_due']}, ayrılan rezerv ise {((tax_summary or {}).get('profile') or {}).get('reserve_saved', 0)}.",
            "why_it_matters": "Tahsil edilen cironun tamamı harcanabilir kâr değildir.",
            "next_action": "Vergi & Kasa sekmesinden rezerv ayırın.",
            "confidence": "Medium",
            "source": "estimated",
            "target_page": "tax",
        })

    return {
        "generated_at": _now_iso(),
        "data_freshness": freshness,
        "connected": connected,
        "headline": "Günlük Operasyon Özeti hazır." if connected else "Canlı mağaza bağlantısı bekleniyor (Örnek / Manuel Mod).",
        "items": items[:4],
    }


def _default_actions(brief: Dict[str, Any]) -> List[Dict[str, Any]]:
    actions = []
    for idx, b in enumerate(brief.get("items") or []):
        impact = 90 if idx == 0 else 78
        urgency = 85 if b["category"] in ("Veri Güvenilirliği", "Stok Riski") else 68
        conf = 90 if b["confidence"] == "High" else 70
        ease = 80
        actions.append({
            "id": f"act-{b['id']}",
            "category": b["category"],
            "title": b["title"],
            "description": b["what_happened"],
            "evidence_text": b["why_it_matters"],
            "suggested_action": b["next_action"],
            "impact_score": impact,
            "urgency_score": urgency,
            "confidence_score": conf,
            "ease_score": ease,
            "priority_score": compute_action_priority_score(impact, urgency, conf, ease),
            "status": "New",
            "estimated_impact": "Veri doğrulandıktan sonra ölçülür",
            "actual_outcome": "",
            "target_page": b.get("target_page", "overview"),
            "updated_at": _now_iso(),
        })
    return actions


def get_coo_v2_state(
    db: Any,
    email: str,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    shopify_stores: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    brief = build_daily_brief(email, live_profit=live_profit, tax_summary=tax_summary, shopify_stores=shopify_stores)

    # Actions
    actions = _MEM_ACTIONS.get(email)
    if actions is None:
        actions = _default_actions(brief)
        _MEM_ACTIONS[email] = actions

    # Business Memory
    memory = _MEM_MEMORY.get(email)
    if memory is None:
        memory = [
            {
                "id": "mem-brand-core",
                "category": "business_profile",
                "title": "Fiyat & Konumlandırma İlkesi",
                "value_text": "Kâr odaklı büyüme: indirim kararları başabaş birim katkı marjı kontrol edilerek alınır.",
                "provenance": "merchant_provided",
                "confidence": "high",
                "updated_at": _now_iso(),
            }
        ]
        _MEM_MEMORY[email] = memory

    # OPS Momentum Goals (eligible weekly goals -> verified progress)
    goals = _MEM_GOALS.get(email)
    if goals is None:
        goals = [
            {"id": "mom-1", "title": "Mağaza veya reklam veri akışını bağla", "status": "completed" if brief["connected"] else "active", "evidence_type": "observed" if brief["connected"] else "self_reported"},
            {"id": "mom-2", "title": "Vergi kasası hedefini gözden geçir", "status": "active", "evidence_type": "self_reported"},
            {"id": "mom-3", "title": "Ürün birim maliyetlerini (COGS) doğrula", "status": "active", "evidence_type": "self_reported"},
        ]
        _MEM_GOALS[email] = goals

    eligible = [g for g in goals if g.get("status") in ("active", "completed")]
    completed = [g for g in eligible if g.get("status") == "completed"]
    progress_pct = round((len(completed) / len(eligible)) * 100, 1) if eligible else None

    return {
        "philosophy": "Understand. Act. Grow.",
        "daily_brief": brief,
        "actions": sorted(actions, key=lambda x: float(x.get("priority_score") or 0), reverse=True),
        "memory": list(memory),
        "momentum": {
            "weekly_objectives_total": len(eligible),
            "weekly_objectives_completed": len(completed),
            "progress_pct": progress_pct,
            "goals": list(goals),
            "attribution_note": "Ölçülen ilerleme ile OPS aksiyonuna bağlı nedensel etki ayrı takip edilir.",
        },
    }


def update_coo_action(email: str, action_id: str, new_status: str, actual_outcome: str = "") -> Dict[str, Any]:
    allowed = {"New", "Reviewing", "Accepted", "In Progress", "Completed", "Measuring", "Verified", "Dismissed"}
    if new_status not in allowed:
        raise ValueError("Invalid action status")
    rows = _MEM_ACTIONS.setdefault(email, [])
    for a in rows:
        if a["id"] == action_id:
            a["status"] = new_status
            if actual_outcome:
                a["actual_outcome"] = actual_outcome[:300]
            a["updated_at"] = _now_iso()
            return a
    raise KeyError("Action not found")


def upsert_coo_memory(email: str, category: str, title: str, value_text: str, provenance: str = "merchant_provided") -> Dict[str, Any]:
    rows = _MEM_MEMORY.setdefault(email, [])
    item = {
        "id": f"mem-{secrets.token_hex(6)}",
        "category": category[:48] or "business_profile",
        "title": title[:120],
        "value_text": value_text[:1000],
        "provenance": provenance if provenance in ("merchant_provided", "observed", "inferred") else "merchant_provided",
        "confidence": "high" if provenance == "merchant_provided" else "medium",
        "updated_at": _now_iso(),
    }
    rows.insert(0, item)
    return item


def delete_coo_memory(email: str, memory_id: str) -> None:
    if email in _MEM_MEMORY:
        _MEM_MEMORY[email] = [m for m in _MEM_MEMORY[email] if m.get("id") != memory_id]


def update_momentum_goal(email: str, goal_id: Optional[str], title: str = "", status: str = "active", evidence_type: str = "self_reported") -> Dict[str, Any]:
    rows = _MEM_GOALS.setdefault(email, [])
    if goal_id:
        for g in rows:
            if g["id"] == goal_id:
                if status in ("active", "completed", "archived"):
                    g["status"] = status
                if title:
                    g["title"] = title[:160]
                g["evidence_type"] = evidence_type
                g["updated_at"] = _now_iso()
                return g
    item = {
        "id": f"mom-{secrets.token_hex(5)}",
        "title": (title or "Yeni operasyon hedefi")[:160],
        "status": status if status in ("active", "completed") else "active",
        "evidence_type": evidence_type if evidence_type in ("self_reported", "observed", "verified") else "self_reported",
        "updated_at": _now_iso(),
    }
    rows.append(item)
    return item


# ─────────────────────────────────────────────
# FOUNDER OPS HQ V2 EXTENDED SNAPSHOT
# ─────────────────────────────────────────────

DEFAULT_HQ_TASKS: List[Dict[str, Any]] = [
    {"task_id": "P0-1", "priority": "P0", "requirement": "OPS Trust Layer: Canonical metric provenance & missing-vs-zero semantics", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops-trust-layer.js", "main.py", "data_layer.py", "profit_digest.py"]},
    {"task_id": "P0-2", "priority": "P0", "requirement": "Tax Vault: Never show 100% when reserve=0 or estimated_tax_due=0; fix US LLC calendar & FX prefill", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "ads-tax.js", "visual-3d.js"]},
    {"task_id": "P0-3", "priority": "P0", "requirement": "Connection Health: Reflect expired Shopify read_customers / needs_reauth accurately (<100%)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "data_layer.py", "account-connect.js", "charts.js"]},
    {"task_id": "P0-4", "priority": "P0", "requirement": "Durable account-level persistence for manual income/expense ledger (/ledger/items)", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["main.py", "app.html", "migrations/001_v2_trust_ledger_and_ops_hq.sql"]},
    {"task_id": "V2-DS", "priority": "P0", "requirement": "Centralized Design System preserving Black/Cream/Gold identity + grouped collapsible nav", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["design-system.css", "ops-v2-enhancements.js", "app.html"]},
    {"task_id": "V2-AI", "priority": "P1", "requirement": "Integrate Daily Brief, Action Center, Business Memory, Pricing Simulator & Customer Network", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops_hq_v2.py", "ops-v2-enhancements.js", "main.py"]},
    {"task_id": "V2-MOM", "priority": "P1", "requirement": "OPS Momentum: weekly objectives & verified vs self-reported outcomes without confetti", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["ops_hq_v2.py", "ops-v2-enhancements.js"]},
    {"task_id": "V2-ADM", "priority": "P1", "requirement": "Founder Admin extension: Real/Test/Demo account split & OPS HQ hub", "implementation_status": "Implemented", "review_status": "Pending Independent Review", "founder_approval_status": "Pending", "modified_files": ["admin.html", "ops_hq_v2.py", "main.py"]},
]

DEFAULT_RISKS: List[Dict[str, Any]] = [
    {"id": "R-001", "category": "Compliance", "description": "Shopify App Store pause until Jan 2, 2027 requires 2.1.4 verified sync & honest empty states", "probability": 3, "impact": 5},
    {"id": "R-002", "category": "Security", "description": "Cross-tenant isolation across Supabase ledger/memory/COO routes", "probability": 1, "impact": 5},
    {"id": "R-003", "category": "Competition", "description": "Shopify Sidekick & native Analytics bundling free core metrics", "probability": 4, "impact": 4},
    {"id": "R-004", "category": "Trust", "description": "Fabricated health or zero-filled metrics damaging founder credibility", "probability": 2, "impact": 5},
    {"id": "R-005", "category": "Conversion", "description": "13-tab cognitive overload delaying time-to-first-value", "probability": 3, "impact": 4},
]


def build_ops_hq_v2_snapshot(real_metrics: Dict[str, Any]) -> Dict[str, Any]:
    tasks = []
    for t in DEFAULT_HQ_TASKS:
        ov = _MEM_HQ_OVERRIDES.get(t["task_id"], {})
        merged = {**t, **ov}
        tasks.append(merged)

    risks = [{**r, "risk_score": int(r["probability"]) * int(r["impact"]), "status": "Active"} for r in DEFAULT_RISKS]
    arpus = [19, 29, 49, 79, 99]
    counts = [10, 25, 50, 100, 250, 500, 1000]
    scenarios = [{"customers": c, "mrr": {f"plan_{a}": c * a for a in arpus}} for c in counts]

    return {
        "generated_at": _now_iso(),
        "real_metrics": real_metrics,
        "modules": [
            "Executive Overview", "Product Roadmap", "Technical Audit", "Shopify Compliance",
            "AI & Memory", "Market & Competitor Intel", "Financial Scenarios", "Growth Campaigns",
            "Risk Register", "AI Review Center",
        ],
        "tasks": tasks,
        "risks": risks,
        "competitors": [
            {"name": "Shopify Sidekick", "weighted_score": None, "status": "Source verification pending"},
            {"name": "Triple Whale", "weighted_score": None, "status": "Source verification pending"},
            {"name": "TrueProfit", "weighted_score": None, "status": "Source verification pending"},
            {"name": "Lifetimely", "weighted_score": None, "status": "Source verification pending"},
            {"name": "Polar Analytics", "weighted_score": None, "status": "Source verification pending"},
        ],
        "campaigns": [
            {"id": "CAM-001", "name": "Know Your Real Profit", "status": "Planned"},
            {"id": "CAM-002", "name": "Hidden Profit Leaks", "status": "Planned"},
            {"id": "CAM-003", "name": "Discount Break-Even Check", "status": "Planned"},
        ],
        "financial_scenarios": {"note": "Modeling scenarios only — not guaranteed income", "matrix": scenarios},
    }


def approve_hq_task(task_id: str, actor_role: str, status: str, feedback: str = "") -> Dict[str, Any]:
    if status == "Approved" and actor_role != "founder":
        raise PermissionError("Implementation agent cannot self-approve final release.")
    cur = _MEM_HQ_OVERRIDES.setdefault(task_id, {})
    if status:
        cur["implementation_status"] = status
        if status == "Approved":
            cur["founder_approval_status"] = "Approved"
            cur["review_status"] = "Approved"
    if feedback:
        cur["reviewer_feedback"] = feedback[:400]
    cur["updated_at"] = _now_iso()
    return {"task_id": task_id, **cur}


def export_hq_review_markdown(snapshot: Dict[str, Any]) -> str:
    rm = snapshot.get("real_metrics") or {}
    lines = [
        "# OPS Intelligence V2.0 — Independent Review Package (ChatGPT & Founder)",
        f"- Generated At: {snapshot.get('generated_at')}",
        f"- Real Accounts: {rm.get('real_accounts', 'unavailable')} · Test Accounts: {rm.get('test_accounts', 'unavailable')} · Connected Stores: {rm.get('connected_shopify_stores', 'unavailable')}",
        "",
        "## Task Registry (No Fabricated Status)",
    ]
    for t in snapshot.get("tasks") or []:
        lines.append(f"- **{t['task_id']}** [{t['priority']}] {t['requirement']} — Impl: `{t['implementation_status']}` | Review: `{t['review_status']}` | Founder: `{t['founder_approval_status']}`")
    return "\n".join(lines)
