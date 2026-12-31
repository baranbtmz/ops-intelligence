"""What the founder writes down in OPS HQ: a revenue goal, the state of each risk, campaign trials and the size of the market.

Kept in `ops_user_state` under the founder panel's own key, so there is no migration.
Nothing here is a measurement. Where a record meets a measured figure (goal and revenue, market and paying customers)
the comparison is None with a reason as long as one side is unknown.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import logging
import math
import re
from typing import Any, Dict, List, Optional

import ops_hq_v2

logger = logging.getLogger(__name__)
KEYS = {"goal": "hq_goal", "risks": "hq_risk_records", "campaigns": "hq_campaign_records", "market": "hq_market_size"}
RISK_STATUS = ("Active", "Reduced", "Closed")
RISK_CATEGORIES = ("Compliance", "Security", "Competition", "Trust", "Conversion", "Finance", "Operations")
CAMPAIGN_STATUS = ("Planned", "Running", "Finished", "Stopped")
# Proposed trials. They stay proposals until the founder saves them, and the budget is the founder's to set.
_AUDIENCE = "Shopify'da satan, ayda 50 ile 500 sipariş alan mağaza sahipleri"
DEFAULT_CAMPAIGNS = {
    "CAM-001": {"name": "Your First AI COO", "audience": _AUDIENCE, "channel": "Instagram ve LinkedIn, kurucunun anlatımı", "hypothesis": "“Bugün ne yapmalıyım” sorusunu yanıtlayan kısa anlatım, örnek mağazayı açtırır",
                "measure": "Ziyaret edenlerin yüzde kaçı örnek mağazayı denedi", "stop_rule": "300 ziyaret sonunda deneyen %10'un altındaysa"},
    "CAM-002": {"name": "Hidden Profit Leaks", "audience": _AUDIENCE, "channel": "Ücretsiz hesaplayıcılar ve arama", "hypothesis": "Kendi ürününde kârın nereye gittiğini gören kişi hesap açar",
                "measure": "Ziyaret edenlerin yüzde kaçı kaydoldu", "stop_rule": "300 ziyaret sonunda kaydolan %2'nin altındaysa"},
    "CAM-003": {"name": "Stop Guessing", "audience": _AUDIENCE, "channel": "Shopify toplulukları ve kısa video", "hypothesis": "Bir kararın öncesini ve sonrasını gösteren örnek, özellik listesinden daha çok kayıt getirir",
                "measure": "Bir kaydın maliyeti", "stop_rule": "Bütçe üst sınırına gelindiğinde 5 kayıttan azsa"},
}
MAX_RECORDS = 100
PACE_DAYS = 14  # a shorter stretch of revenue history says nothing about a monthly pace


def _text(raw: Dict[str, Any], key: str, limit: int = 400) -> str:
    return re.sub(r"[ \t]+", " ", str(raw.get(key) or "")).strip()[:limit]


def _number(raw: Dict[str, Any], key: str, label: str, low: float = 0, high: float = 1e9) -> Optional[float]:
    value = raw.get(key)
    if value is None or value == "":
        return None
    try:
        value = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{label} sayı olmalı.")
    if not math.isfinite(value) or not low <= value <= high:
        raise ValueError(f"{label} {low:g} ile {high:g} arasında olmalı.")
    return round(value, 2)


def _day(raw: Dict[str, Any], key: str, label: str) -> Optional[str]:
    value = raw.get(key)
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10]).isoformat()
    except ValueError:
        raise ValueError(f"{label} geçerli bir tarih olmalı.")


def _choice(raw: Dict[str, Any], key: str, allowed: tuple, label: str) -> str:
    value = str(raw.get(key) or allowed[0])
    if value not in allowed:
        raise ValueError(f"{label} tanınmadı.")
    return value


def clean_goal(raw: Dict[str, Any], now: datetime, mrr_history: Dict[str, Any]) -> Dict[str, Any]:
    target, by = _number(raw, "target_mrr_usd", "Hedef gelir", 1), _day(raw, "by", "Hedef tarihi")
    if target is None and by is None:
        return {}
    if target is None or by is None:
        raise ValueError("Hedef için hem tutar hem tarih gerekiyor.")
    days = (date.fromisoformat(by) - now.date()).days
    if not 7 <= days <= 5 * 366:
        raise ValueError("Hedef tarihi en az bir hafta, en çok beş yıl sonra olmalı.")
    # Revenue on the day the goal is set. An older figure would credit the goal with growth from before it.
    start = next((mrr_history[d]["mrr_usd"] for d in ((now - timedelta(days=i)).strftime("%Y-%m-%d") for i in (0, 1)) if d in mrr_history), None)
    return {"target_mrr_usd": target, "by": by, "set_on": now.date().isoformat(), "start_mrr_usd": start}


def goal_progress(goal: Optional[Dict[str, Any]], mrr: Optional[float], history: List[Dict[str, Any]], now: datetime) -> Dict[str, Any]:
    if goal is None:
        return {"state": "unreadable", "reason": "Kayıtlı hedef şu an okunamadı"}
    if not goal:
        return {"state": "none"}
    target, by, set_on, start = goal["target_mrr_usd"], date.fromisoformat(goal["by"]), date.fromisoformat(goal["set_on"]), goal.get("start_mrr_usd")
    left, whole = (by - now.date()).days, max(1, (by - set_on).days)
    out: Dict[str, Any] = {**goal, "actual_mrr_usd": mrr, "days_left": max(0, left), "expected_today_usd": None, "needed_per_month_usd": None, "pace_per_month_usd": None, "gap_usd": None, "reason": ""}
    past = [h for h in history if h.get("mrr_usd") is not None and PACE_DAYS <= (now.date() - date.fromisoformat(h["day"])).days <= 45]
    if past and mrr is not None:
        first = past[0]
        out["pace_per_month_usd"] = round((mrr - first["mrr_usd"]) / (now.date() - date.fromisoformat(first["day"])).days * 30, 2)
        out["pace_since"] = first["day"]
    if mrr is None:
        return {**out, "state": "unknown", "reason": "Bugünkü gelir okunamadığı için hedefle karşılaştırılamıyor"}
    out["gap_usd"] = round(target - mrr, 2)
    if mrr >= target:
        return {**out, "state": "reached"}
    if left <= 0:
        return {**out, "state": "missed"}
    out["needed_per_month_usd"] = round((target - mrr) / left * 30, 2)
    if start is None:
        return {**out, "state": "unknown", "reason": "Hedef konduğu gün gelir bilinmediği için bugün nerede olunması gerektiği hesaplanamıyor"}
    out["expected_today_usd"] = round(start + (target - start) * min(1, (now.date() - set_on).days / whole), 2)
    return {**out, "state": "ahead" if mrr >= out["expected_today_usd"] else "behind"}


def clean_risk(raw: Dict[str, Any], now: datetime, saved: Dict[str, Any]) -> Dict[str, Any]:
    known = {r["id"]: r for r in ops_hq_v2.DEFAULT_RISKS}
    rid = _text(raw, "id", 20)
    if rid and rid not in known and rid not in saved:
        raise KeyError(rid)
    own = rid not in known
    out: Dict[str, Any] = {"status": _choice(raw, "status", RISK_STATUS, "Durum"), "next_step": _text(raw, "next_step"), "note": _text(raw, "note"), "review_on": _day(raw, "review_on", "Kontrol tarihi"), "updated_at": now.isoformat()}
    for key, label in (("probability", "Olasılık"), ("impact", "Etki")):
        value = _number(raw, key, label, 1, 5)
        if value is None or value != int(value):
            raise ValueError(f"{label} 1 ile 5 arasında tam sayı olmalı.")
        out[key] = int(value)
    if own:
        out["description"], out["category"] = _text(raw, "description", 200), _choice(raw, "category", RISK_CATEGORIES, "Alan")
        if len(out["description"]) < 5:
            raise ValueError("Riskin ne olduğunu yazın.")
    if out["status"] == "Closed" and not out["note"]:
        raise ValueError("Kapatılan risk için neden kapandığını not alanına yazın.")
    return {"id": rid or _new_id("R", saved, 100), **out}


def clean_campaign(raw: Dict[str, Any], now: datetime, saved: Dict[str, Any]) -> Dict[str, Any]:
    cid = _text(raw, "id", 20)
    defaults = {k: c["name"] for k, c in DEFAULT_CAMPAIGNS.items()}
    if cid and cid not in defaults and cid not in saved:
        raise KeyError(cid)
    before = saved.get(cid) or {}
    out: Dict[str, Any] = {"name": _text(raw, "name", 120) or defaults.get(cid, ""), "status": _choice(raw, "status", CAMPAIGN_STATUS, "Durum"),
                           **{k: _text(raw, k) for k in ("audience", "channel", "hypothesis", "measure", "stop_rule", "result")},
                           "budget_cap_usd": _number(raw, "budget_cap_usd", "Bütçe üst sınırı"), "spent_usd": _number(raw, "spent_usd", "Harcanan tutar"),
                           "started_on": before.get("started_on"), "ended_on": before.get("ended_on"), "updated_at": now.isoformat()}
    if len(out["name"]) < 3:
        raise ValueError("Kampanyaya bir ad verin.")
    if out["status"] != "Planned":
        needed = {"audience": "hedef müşteri", "channel": "kanal", "hypothesis": "beklenti", "measure": "ölçüm", "stop_rule": "durdurma koşulu", "budget_cap_usd": "bütçe üst sınırı"}
        missing = [label for key, label in needed.items() if out[key] in ("", None)]
        if missing:
            raise ValueError("Kampanya başlamadan önce şunlar yazılmalı: " + ", ".join(missing) + ".")
        out["started_on"] = out["started_on"] or now.date().isoformat()
    if out["status"] in ("Finished", "Stopped"):
        if not out["result"]:
            raise ValueError("Biten ya da durdurulan kampanyanın sonucunu yazın.")
        out["ended_on"] = out["ended_on"] or now.date().isoformat()
    else:
        out["ended_on"] = None
        if out["status"] == "Planned":
            out["started_on"] = None
    return {"id": cid or _new_id("CAM", saved, 100), **out}


def clean_market(raw: Dict[str, Any], now: datetime) -> Dict[str, Any]:
    stores, scope, source, checked = _number(raw, "stores", "Mağaza sayısı", 1, 1e9), _text(raw, "scope", 200), _text(raw, "source_url", 300), _day(raw, "checked_on", "Kontrol tarihi")
    if stores is None and not scope and not source:
        return {}
    if stores is None or stores != int(stores) or not scope or not checked:
        raise ValueError("Pazar için tam sayı mağaza sayısı, kapsam, kaynak ve tarih birlikte gerekiyor.")
    if not re.fullmatch(r"https://[^\s\"'<>]+", source):
        raise ValueError("Kaynak https:// ile başlayan bir adres olmalı.")
    if checked > now.date().isoformat():
        raise ValueError("Kontrol tarihi ileride olamaz.")
    return {"stores": int(stores), "scope": scope, "source_url": source, "checked_on": checked}


def market_share(market: Optional[Dict[str, Any]], paying: Optional[int]) -> Dict[str, Any]:
    out: Dict[str, Any] = {**(market or {}), "paying": paying, "share_pct": None, "reason": ""}
    if market is None:
        return {**out, "reason": "Kayıtlı pazar büyüklüğü şu an okunamadı"}
    if not market:
        return {**out, "reason": "Pazardaki mağaza sayısı kaynağıyla girilmedi"}
    if paying is None:
        return {**out, "reason": "Ödeyen müşteri sayısı okunamadı"}
    if paying > market["stores"]:
        return {**out, "reason": "Ödeyen müşteri sayısı girilen pazardan büyük; kapsamı kontrol edin"}
    return {**out, "share_pct": round(paying / market["stores"] * 100, 6)}


def _new_id(prefix: str, saved: Dict[str, Any], first: int) -> str:
    if len(saved) >= MAX_RECORDS:
        raise ValueError(f"En çok {MAX_RECORDS} kayıt tutulabilir.")
    return f"{prefix}-{max([first] + [int(k.rsplit('-', 1)[1]) for k in saved]) + 1}"


def save(db: Any, kind: str, raw: Dict[str, Any], *, mrr_history: Optional[Dict[str, Any]] = None, now: Optional[datetime] = None) -> Dict[str, Any]:
    """Stores one record. A failed read raises before anything is written, so it can never empty the list."""
    now = now or datetime.now(timezone.utc)
    if kind not in KEYS:
        raise KeyError(kind)
    if kind in ("goal", "market"):
        value: Dict[str, Any] = clean_goal(raw, now, mrr_history or {}) if kind == "goal" else clean_market(raw, now)
        record = value
    else:
        saved = ops_hq_v2.state_get(db, ops_hq_v2.HQ_STATE_OWNER, KEYS[kind], {})
        record = (clean_risk if kind == "risks" else clean_campaign)(raw, now, saved)
        value = {**saved, record["id"]: record}
    return {"record": record, "durable": ops_hq_v2.state_put(db, ops_hq_v2.HQ_STATE_OWNER, KEYS[kind], value)}


def risks(db: Any) -> List[Dict[str, Any]]:
    saved = ops_hq_v2.state_get(db, ops_hq_v2.HQ_STATE_OWNER, KEYS["risks"], {})
    base = {r["id"]: {**r, "own": False, "status": "Active", "next_step": "", "note": "", "review_on": None, "updated_at": None} for r in ops_hq_v2.DEFAULT_RISKS}
    rows = [{**base.get(rid, {"own": True}), **saved.get(rid, {}), "id": rid} for rid in {**base, **saved}]
    return [{**r, "risk_score": r["probability"] * r["impact"]} for r in rows]


def campaigns(db: Any) -> List[Dict[str, Any]]:
    saved = ops_hq_v2.state_get(db, ops_hq_v2.HQ_STATE_OWNER, KEYS["campaigns"], {})
    empty = {"audience": "", "channel": "", "hypothesis": "", "measure": "", "stop_rule": "", "result": "", "budget_cap_usd": None, "spent_usd": None, "started_on": None, "ended_on": None, "updated_at": None}
    base = {cid: {**empty, **c, "status": "Planned"} for cid, c in DEFAULT_CAMPAIGNS.items()}
    rows = [{**base.get(cid, empty), **saved.get(cid, {}), "id": cid} for cid in {**base, **saved}]
    return [{**c, "over_budget": c["spent_usd"] is not None and c["budget_cap_usd"] is not None and c["spent_usd"] > c["budget_cap_usd"],
             "proposal": c["id"] not in saved, "visits": None if c["status"] == "Planned" else campaign_visits(db, c)} for c in rows]


def campaign_visits(db: Any, campaign: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Steps of the visits that came through the campaign's own link. None when they cannot be counted; it is never filled with zero."""
    if db is None:
        return None
    try:
        count = lambda event: int(db.table("hq_funnel_events").select("session_id", count="exact", head=True).eq("event", event).like("session_id", campaign["id"] + "-%").execute().count or 0)
        visits, tried, registered = (count(e) for e in ("homepage_visit", "demo_interaction", "register_completed"))
    except Exception as exc:
        logger.info("Campaign visits unavailable: %s", type(exc).__name__)
        return None
    spent = campaign["spent_usd"]
    return {"visits": visits, "tried": tried, "registered": registered, "cost_per_registration_usd": round(spent / registered, 2) if spent is not None and registered else None}


EXPANSION_LIMITS = {"activation_pct": 50, "churn_pct": 5}


def expansion_gate(analysed_pct: Optional[float], churn_pct: Optional[float], monthly_net: Optional[float], waiting: Optional[int]) -> Dict[str, Any]:
    """Is it time to open a further platform? An unknown figure never counts as met. The two limits are our proposal, not a market rule."""
    limit = EXPANSION_LIMITS
    met = lambda value, test: None if value is None else bool(test(value))
    checks = [
        {"key": "activation", "value": analysed_pct, "limit": limit["activation_pct"], "met": met(analysed_pct, lambda v: v >= limit["activation_pct"])},
        {"key": "churn", "value": churn_pct, "limit": limit["churn_pct"], "met": met(churn_pct, lambda v: v <= limit["churn_pct"])},
        {"key": "net", "value": monthly_net, "limit": 0, "met": met(monthly_net, lambda v: v >= 0)},
        {"key": "support", "value": waiting, "limit": 0, "met": met(waiting, lambda v: v == 0)},
    ]
    return {"checks": checks, "open": all(c["met"] is True for c in checks)}
