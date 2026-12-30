"""Figures behind the founder panel (admin.html): revenue, acquisition, ideal customer, forecast, AI cost.

Rules
  1. Only real customers count. Test, demo and the founder's own accounts are reported separately.
  2. Revenue needs payment evidence (an active Shopify or Stripe subscription). A plan that was only set by hand
     is listed as "without payment record" and never added to MRR.
  3. A figure that cannot be measured is None together with the reason. No default stands in for a measurement.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
import logging
import re
import secrets
from typing import Any, Dict, List, Optional

import ops_hq_v2

logger = logging.getLogger(__name__)

PLAN_PRICES = {"starter": 19, "growth": 49, "scale": 99}
MIN_SAMPLE = 5  # below this many customers a rate says more about chance than about the business
MRR_HISTORY_KEY = "hq_mrr_history"
INPUTS_KEY = "hq_founder_inputs"
INPUT_FIELDS = ("monthly_marketing_usd", "monthly_fixed_cost_usd", "cash_usd")

# Read from the vendors' public pages on the date given. Prices change: re-check before quoting them.
COMPETITORS: List[Dict[str, Any]] = [
    {"name": "Shopify Sidekick", "entry_price_usd": 0, "price_note": "Shopify planına dahil; kullanım sınırı plana göre değişiyor", "rating": None, "reviews": None,
     "source_url": "https://www.shopify.com/sidekick", "checked_at": "2026-12-20", "status": "verified", "weighted_score": None},
    {"name": "TrueProfit", "entry_price_usd": 35, "price_note": "300 siparişe kadar; üst planlar 60, 100 ve 200 $", "rating": 4.9, "reviews": 935,
     "source_url": "https://apps.shopify.com/trueprofit", "checked_at": "2026-12-19", "status": "verified", "weighted_score": None},
    {"name": "Lifetimely", "entry_price_usd": 49, "price_note": "500 siparişe kadar; ücretsiz planı var, üst planlar 149 ve 299 $", "rating": 4.9, "reviews": 677,
     "source_url": "https://apps.shopify.com/lifetimely-lifetime-value-and-profit-analytics", "checked_at": "2026-12-20", "status": "verified", "weighted_score": None},
    {"name": "Triple Whale", "entry_price_usd": None, "price_note": "Ücretsiz planı var. Ücretli planın fiyatını kendisi yayınlamıyor; iki bağımsız kaynak birbiriyle çelişiyor", "rating": None, "reviews": None,
     "source_url": "https://getkanal.com/blog/triple-whale-pricing", "checked_at": "2026-12-29", "status": "conflicting", "weighted_score": None},
    {"name": "Polar Analytics", "entry_price_usd": 750, "price_note": "Başlangıç fiyatı; mağazanın cirosuna göre artıyor", "rating": 4.9, "reviews": 116,
     "source_url": "https://apps.shopify.com/polar-analytics", "checked_at": "2026-12-12", "status": "verified", "weighted_score": None},
]

# USD per 1M tokens, standard tier (input, cached input, output).
MODEL_PRICES = {"gpt-4o-mini": (0.15, 0.075, 0.60), "gpt-6-astra": (10.0, 1.0, 50.0)}
MODEL_PRICE_SOURCE = {"url": "https://developers.openai.com/api/docs/pricing", "checked_at": "2026-12-29"}


def _parse(value: Any) -> Optional[datetime]:
    if not value or not isinstance(value, str):
        return None
    try:
        dt = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _days_ago(value: Any, now: datetime) -> Optional[int]:
    dt = _parse(value)
    return max(0, (now - dt).days) if dt else None


def _rate(num: int, den: int, minimum: int = 1) -> Optional[float]:
    return round(num / den * 100.0, 1) if den >= minimum else None


def account_kind(row: Dict[str, Any], admin_emails: set) -> str:
    if str(row.get("email") or "").lower().strip() in admin_emails:
        return "internal"
    return ops_hq_v2.classify_account_segment(row)


def payment_state(customer: Dict[str, Any]) -> str:
    """active | canceling | past_due | trialing | unverified | none, from the billing evidence on the customer."""
    if customer.get("plan") not in PLAN_PRICES:
        return "none"
    if not customer.get("payment_evidence"):
        return "unverified"
    status = str(customer.get("billing_status") or "").lower()
    return status if status in ("canceling", "past_due", "trialing") else "active"


def monthly_amount(customer: Dict[str, Any]) -> float:
    actual = customer.get("subscription_monthly_usd")
    return float(actual) if actual is not None else float(PLAN_PRICES.get(customer.get("plan"), 0))


def build_revenue(real: List[Dict[str, Any]], payments_readable: bool) -> Dict[str, Any]:
    by_state: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for c in real:
        by_state[payment_state(c)].append(c)
    paying = by_state["active"] + by_state["canceling"]
    mrr = round(sum(monthly_amount(c) for c in paying), 2)
    plans = {p: {"count": 0, "mrr_usd": 0.0} for p in PLAN_PRICES}
    for c in paying:
        plans[c["plan"]]["count"] += 1
        plans[c["plan"]]["mrr_usd"] = round(plans[c["plan"]]["mrr_usd"] + monthly_amount(c), 2)
    ref = lambda rows: [{"email": c.get("email"), "name": c.get("name") or "", "plan": c.get("plan"), "monthly_usd": monthly_amount(c),
                         "current_period_end": c.get("current_period_end") or ""} for c in rows]
    return {
        # With Stripe unreachable the sum would silently miss every card customer.
        "complete": payments_readable,
        "mrr_usd": mrr if payments_readable else None,
        "arr_usd": round(mrr * 12, 2) if payments_readable else None,
        "confirmed_mrr_usd": mrr,
        "paying": len(paying),
        "arpa_usd": round(mrr / len(paying), 2) if paying and payments_readable else None,
        "by_plan": plans,
        "by_channel": {ch: {"count": sum(1 for c in paying if c.get("billing_channel") == ch),
                            "mrr_usd": round(sum(monthly_amount(c) for c in paying if c.get("billing_channel") == ch), 2)} for ch in ("shopify", "stripe")},
        "trialing": len(by_state["trialing"]),
        "canceling": ref(by_state["canceling"]),
        "past_due": ref(by_state["past_due"]),
        "unverified": ref(by_state["unverified"]),
        "at_risk_usd": round(sum(monthly_amount(c) for c in by_state["canceling"] + by_state["past_due"]), 2),
    }


def build_acquisition(real: List[Dict[str, Any]], now: datetime) -> Dict[str, Any]:
    months: List[Dict[str, Any]] = []
    y, m = now.year, now.month
    for _ in range(12):
        months.insert(0, {"month": f"{y:04d}-{m:02d}", "signups": 0, "paying": 0})
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    index = {row["month"]: row for row in months}
    ages = []
    undated = 0
    for c in real:
        dt = _parse(c.get("created_at"))
        if not dt:
            undated += 1
            continue
        ages.append(max(0, (now - dt).days))
        row = index.get(dt.astimezone(timezone.utc).strftime("%Y-%m"))
        if row:
            row["signups"] += 1
            row["paying"] += payment_state(c) in ("active", "canceling")
    last30 = sum(1 for a in ages if a < 30)
    prev30 = sum(1 for a in ages if 30 <= a < 60)
    connected = sum(1 for c in real if _is_connected(c))
    return {
        "months": months,
        "new_last_7d": sum(1 for a in ages if a < 7),
        "new_last_30d": last30,
        "new_prev_30d": prev30,
        "change_pct": round((last30 - prev30) / prev30 * 100.0, 1) if prev30 >= MIN_SAMPLE else None,
        "undated": undated,
        "referred": sum(1 for c in real if str(c.get("referred_by") or "").strip()),
        "steps": {
            "accounts": len(real),
            "connected": connected,
            "analysed": sum(1 for c in real if c.get("last_analysis") or int(c.get("analyses_this_month") or 0) > 0),
            "paying": sum(1 for c in real if payment_state(c) in ("active", "canceling")),
        },
    }


def _is_connected(c: Dict[str, Any]) -> bool:
    return any(s.get("status") == "connected" for s in c.get("stores") or []) or bool(c.get("marketplaces"))


def build_ideal_customer(real: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Which groups turn into paying customers. Counts are always shown, the conclusion only with enough paying customers."""
    def shopify(c): return any(s.get("platform") == "shopify" and s.get("status") == "connected" for s in c.get("stores") or [])
    groups = [
        ("shopify", "Shopify mağazası bağlı", shopify),
        ("marketplace", "Pazaryeri bağlı", lambda c: bool(c.get("marketplaces"))),
        ("multi", "Birden fazla kanal kullanıyor", lambda c: len([s for s in c.get("stores") or [] if s.get("status") == "connected"]) + len(c.get("marketplaces") or []) > 1),
        ("active", "Bu ay analiz çalıştırdı", lambda c: int(c.get("analyses_this_month") or 0) > 0),
        ("referred", "Davetle geldi", lambda c: bool(str(c.get("referred_by") or "").strip())),
        ("unconnected", "Hiç mağaza bağlamadı", lambda c: not _is_connected(c)),
    ]
    rows = []
    for key, label, test in groups:
        members = [c for c in real if test(c)]
        paying = sum(1 for c in members if payment_state(c) in ("active", "canceling"))
        rows.append({"key": key, "label": label, "accounts": len(members), "paying": paying, "rate_pct": _rate(paying, len(members), MIN_SAMPLE)})
    total_paying = sum(1 for c in real if payment_state(c) in ("active", "canceling"))
    ranked = sorted((r for r in rows if r["rate_pct"] and r["key"] != "unconnected"), key=lambda r: r["rate_pct"], reverse=True)
    ready = total_paying >= MIN_SAMPLE and bool(ranked)
    return {"ready": ready, "paying": total_paying, "needed": MIN_SAMPLE, "groups": rows, "strongest": ranked[0]["key"] if ready else None}


def build_forecast(revenue: Dict[str, Any], acquisition: Dict[str, Any], canceled_last_30d: Optional[int]) -> Dict[str, Any]:
    accounts, paying = acquisition["steps"]["accounts"], revenue["paying"]
    missing = []
    if not revenue["complete"]:
        missing.append("Ödeme kayıtları okunamadı")
    if acquisition["new_last_30d"] < MIN_SAMPLE:
        missing.append(f"Son 30 günde en az {MIN_SAMPLE} gerçek kayıt gerekiyor, şu an {acquisition['new_last_30d']}")
    if paying < MIN_SAMPLE:
        missing.append(f"En az {MIN_SAMPLE} ödeyen müşteri gerekiyor, şu an {paying}")
    churn = None
    if canceled_last_30d is not None and paying + canceled_last_30d >= MIN_SAMPLE:
        churn = canceled_last_30d / (paying + canceled_last_30d)
    result = {
        "ready": not missing, "missing": missing, "horizons": [],
        "measured": {"new_per_month": acquisition["new_last_30d"], "conversion_pct": _rate(paying, accounts, MIN_SAMPLE),
                     "churn_pct": round(churn * 100, 1) if churn is not None else None, "arpa_usd": revenue["arpa_usd"]},
    }
    if missing:
        return result
    conv = paying / accounts
    slow = min(acquisition["new_last_30d"], acquisition["new_prev_30d"])
    cases = {
        "slow": (slow, conv),
        "same": (acquisition["new_last_30d"], conv),
        "faster": (acquisition["new_last_30d"] * 1.25, min(1.0, conv + 0.05)),
    }
    for days in (30, 60, 90):
        m = days / 30
        row: Dict[str, Any] = {"days": days}
        for name, (pace, rate) in cases.items():
            added = pace * m
            paid = paying * (1 - (churn or 0)) ** m + added * rate
            row[name] = {"accounts": round(accounts + added), "paying": round(paid), "mrr_usd": round(paid * revenue["arpa_usd"])}
        result["horizons"].append(row)
    result["assumptions"] = [
        "Yavaş: son iki dönemin düşük olan kayıt hızı sürer.",
        "Aynı tempo: son 30 günün kayıt hızı ve bugünkü dönüşüm sürer.",
        "Hızlanma: kayıt yüzde 25 artar, dönüşüm 5 puan yükselir. Bu bir varsayımdır, ölçüm değildir.",
        "Aylık müşteri kaybı ölçülen orana göre düşülür." if churn is not None else "Müşteri kaybı henüz ölçülemediği için hesaba katılmadı.",
    ]
    return result


def build_levers(real: List[Dict[str, Any]], revenue: Dict[str, Any]) -> List[Dict[str, Any]]:
    unconnected = sum(1 for c in real if not _is_connected(c))
    free = sum(1 for c in real if payment_state(c) == "none")
    connected_unpaid = sum(1 for c in real if _is_connected(c) and payment_state(c) == "none")
    referred = sum(1 for c in real if str(c.get("referred_by") or "").strip())
    return [
        {"key": "activation", "title": "Mağazasını bağlamayanları kurulumda destekle", "count": unconnected, "of": len(real),
         "metric": f"{len(real)} gerçek hesabın {unconnected} tanesi henüz mağaza bağlamadı", "why": "Mağaza bağlanmadan OPS gerçek kârı gösteremez; ödeme kararı bundan sonra gelir.",
         "action_segment": "free", "action_subject": "Mağazanızı bağlayın, net kârınızı görün",
         "action_message": "Merhaba,\n\nHesabınız hazır, ancak henüz Shopify veya pazaryeri (Trendyol, Amazon, Etsy, Hepsiburada) bağlantınızı tamamlamadınız.\n\nMağazanızı bağladığınızda net kârınızı, ürün kârlılığınızı ve günlük özetinizi kendi verilerinizle görürsünüz. Kurulumda takıldığınız bir yer varsa bu e-postayı yanıtlamanız yeterli."},
        {"key": "free_to_paid", "title": "Bağlı ama ücretsiz hesaplara geçişi anlat", "count": connected_unpaid, "of": free,
         "metric": f"{free} ücretsiz hesabın {connected_unpaid} tanesi mağazasını bağlamış durumda", "why": "Bu kişiler değeri kendi verileriyle görmüş; geçişe en yakın grup onlar.",
         "action_segment": "free", "action_subject": "Tüm kanallarınızı tek panelde birleştirin",
         "action_message": "Merhaba,\n\nGrowth paketiyle Shopify, Trendyol, Amazon ve Etsy mağazalarınızı birlikte bağlayabilir, kanalların kârlılığını karşılaştırabilir ve indirim kararlarınızı önceden deneyebilirsiniz.\n\nPanelinizdeki Plan ve Abonelik bölümünden geçiş yapabilirsiniz."},
        {"key": "referral_loop", "title": "Memnun müşterilerden davet iste", "count": referred, "of": len(real),
         "metric": f"{len(real)} gerçek hesabın {referred} tanesi davetle geldi", "why": "Davetle gelen kayıt için reklam harcaması gerekmez.",
         "action_segment": "paid", "action_subject": "Arkadaşınıza %20 indirim, size 15 ek analiz",
         "action_message": "Merhaba,\n\nOPS Intelligence'tan memnunsanız panelinizdeki davet kodunu başka e-ticaret kurucularıyla paylaşabilirsiniz.\n\nDavet ettiğiniz kişi ilk ayında %20 indirim kazanır, sizin hesabınıza da 15 ek analiz hakkı tanımlanır."},
    ]


def build_unit_economics(inputs: Dict[str, Any], revenue: Dict[str, Any], new_paying_30d: Optional[int], ai_cost_30d: Optional[float]) -> Dict[str, Any]:
    marketing, fixed, cash = (inputs.get(k) for k in INPUT_FIELDS)
    mrr = revenue["mrr_usd"]
    cac = round(marketing / new_paying_30d, 2) if marketing is not None and new_paying_30d else None
    costs = marketing + fixed + (ai_cost_30d or 0) if marketing is not None and fixed is not None else None
    net = round(mrr - costs, 2) if costs is not None and mrr is not None else None
    return {
        "cac_usd": cac, "new_paying_30d": new_paying_30d, "monthly_costs_usd": round(costs, 2) if costs is not None else None, "monthly_net_usd": net,
        "ai_cost_included": ai_cost_30d is not None,
        "runway_months": round(cash / -net, 1) if cash is not None and net is not None and net < 0 else None,
        "self_sustaining": net >= 0 if net is not None else None,
    }


def clean_inputs(payload: Dict[str, Any], now: datetime) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for key in INPUT_FIELDS:
        value = payload.get(key)
        if value is None:
            out[key] = None
            continue
        value = float(value)
        if not 0 <= value <= 1e9:
            raise ValueError("Tutar 0 ile 1 milyar arasında olmalı.")
        out[key] = round(value, 2)
    out["updated_at"] = now.isoformat()
    return out


def _state(db: Any, key: str) -> Optional[Dict[str, Any]]:
    try:
        return dict(ops_hq_v2.state_get(db, ops_hq_v2.HQ_STATE_OWNER, key, {}))
    except Exception as exc:
        logger.warning("OPS HQ state %s unreadable: %s", key, type(exc).__name__)
        return None


def record_mrr_point(db: Any, revenue: Dict[str, Any], accounts: int, now: datetime) -> List[Dict[str, Any]]:
    """MRR was never stored, so its history starts on the first day the panel is opened. Incomplete sums are not stored."""
    history = _state(db, MRR_HISTORY_KEY)
    if history is None:
        return []
    if revenue["complete"]:
        point = {"mrr_usd": revenue["mrr_usd"], "paying": revenue["paying"], "accounts": accounts}
        today = now.strftime("%Y-%m-%d")
        if history.get(today) != point:
            history[today] = point
            history = dict(sorted(history.items())[-400:])
            try:
                ops_hq_v2.state_put(db, ops_hq_v2.HQ_STATE_OWNER, MRR_HISTORY_KEY, history)
            except Exception as exc:
                logger.warning("MRR history not stored: %s", type(exc).__name__)
    return [{"day": day, **point} for day, point in sorted(history.items())]


# ── AI cost ──

def usage_row(feature: str, response: Any, now: datetime) -> Optional[Dict[str, Any]]:
    """Token counts as the provider reported them (Responses API and Chat Completions name them differently)."""
    usage = getattr(response, "usage", None)
    tokens_in = getattr(usage, "input_tokens", None)
    if tokens_in is None:
        tokens_in = getattr(usage, "prompt_tokens", None)
    tokens_out = getattr(usage, "output_tokens", None)
    if tokens_out is None:
        tokens_out = getattr(usage, "completion_tokens", None)
    if not isinstance(tokens_in, int) or not isinstance(tokens_out, int):
        return None
    details = getattr(usage, "input_tokens_details", None) or getattr(usage, "prompt_tokens_details", None)
    cached = getattr(details, "cached_tokens", 0)
    return {"id": secrets.token_hex(12), "day": now.strftime("%Y-%m-%d"), "feature": feature[:40], "model": str(getattr(response, "model", "") or "unknown")[:80],
            "input_tokens": tokens_in, "cached_tokens": cached if isinstance(cached, int) else 0, "output_tokens": tokens_out}


def event_cost(row: Dict[str, Any]) -> Optional[float]:
    price = MODEL_PRICES.get(re.sub(r"-\d{4}-\d{2}-\d{2}$", "", str(row.get("model") or "")))
    if not price:
        return None
    cached = min(int(row["cached_tokens"]), int(row["input_tokens"]))
    return ((int(row["input_tokens"]) - cached) * price[0] + cached * price[1] + int(row["output_tokens"]) * price[2]) / 1_000_000


def build_ai_cost(db: Any, now: datetime) -> Dict[str, Any]:
    since = (now - timedelta(days=29)).strftime("%Y-%m-%d")
    rows: List[Dict[str, Any]] = []
    try:
        while True:
            page = db.table("ai_usage_events").select("*").gte("day", since).order("id").range(len(rows), len(rows) + 999).execute().data or []
            rows += page
            if len(page) < 1000:
                break
    except Exception as exc:
        logger.info("AI usage unavailable: %s", type(exc).__name__)
        return {"available": False, "calls": None, "cost_usd": None, "reason": "Yapay zekâ kullanım kaydı henüz kurulmadı"}
    if not rows:
        return {"available": False, "calls": 0, "cost_usd": None, "reason": "Son 30 günde kaydedilmiş yapay zekâ çağrısı yok"}
    features: Dict[str, Dict[str, Any]] = {}
    days: Dict[str, float] = defaultdict(float)
    unpriced = set()
    for r in rows:
        cost = event_cost(r)
        if cost is None:
            unpriced.add(r["model"])
        f = features.setdefault(r["feature"], {"feature": r["feature"], "calls": 0, "cost_usd": 0.0, "tokens": 0})
        f["calls"] += 1
        f["tokens"] += int(r["input_tokens"]) + int(r["output_tokens"])
        f["cost_usd"] += cost or 0.0
        days[r["day"]] += cost or 0.0
    total = sum(f["cost_usd"] for f in features.values())
    return {
        "available": True, "calls": len(rows), "cost_usd": round(total, 4), "since": min(r["day"] for r in rows), "unpriced_models": sorted(unpriced),
        "features": sorted(({**f, "cost_usd": round(f["cost_usd"], 4)} for f in features.values()), key=lambda f: -f["cost_usd"]),
        "days": [{"day": d, "cost_usd": round(v, 4)} for d, v in sorted(days.items())], "price_source": MODEL_PRICE_SOURCE,
    }


def build_founder_pulse(customers: List[Dict[str, Any]], *, db: Any, payments_readable: bool, canceled_last_30d: Optional[int], now: Optional[datetime] = None) -> Dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    real = [c for c in customers if c.get("account_segment") == "real"]
    revenue = build_revenue(real, payments_readable)
    acquisition = build_acquisition(real, now)
    ai_cost = build_ai_cost(db, now)
    inputs = _state(db, INPUTS_KEY)
    new_paying = None
    if payments_readable:
        new_paying = sum(1 for c in real if payment_state(c) in ("active", "canceling") and (_days_ago(c.get("purchased_at"), now) or 0) < 30 and c.get("purchased_at"))
    return {
        "generated_at": now.isoformat(),
        "accounts": {kind: sum(1 for c in customers if c.get("account_segment") == kind) for kind in ("real", "test", "demo", "internal")},
        "revenue": revenue,
        "mrr_history": record_mrr_point(db, revenue, len(real), now),
        "acquisition": acquisition,
        "ideal_customer": build_ideal_customer(real),
        "forecast": build_forecast(revenue, acquisition, canceled_last_30d),
        "levers": build_levers(real, revenue),
        "ai_cost": ai_cost,
        "inputs": inputs,
        "unit_economics": build_unit_economics(inputs or {}, revenue, new_paying, ai_cost["cost_usd"]),
        "competitors": COMPETITORS,
        "plan_prices": PLAN_PRICES,
    }
