"""Suppliers, order rules and the purchase plan: what to order now, what first on a budget, and how much cash it ties up.

Kept per account in `ops_user_state` (key `supply`). OPS only plans: it never sends an order or a payment."""
from __future__ import annotations

import math
import re
import uuid
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

import analytics_ie_engine as ie

KEY = "supply"
MAX_SUPPLIERS = 40
MAX_PRODUCTS = 1000
EMPTY: Dict[str, Any] = {"suppliers": [], "products": {}, "settings": {}}


def load(db: Any, email: str) -> Dict[str, Any]:
    import ops_hq_v2
    raw = ops_hq_v2.state_get(db, email, KEY)
    return {"suppliers": [s for s in raw.get("suppliers") or [] if isinstance(s, dict) and s.get("id")], "products": dict(raw.get("products") or {}), "settings": dict(raw.get("settings") or {})}


def _save(db: Any, email: str, state: Dict[str, Any]) -> Dict[str, Any]:
    import ops_hq_v2
    ops_hq_v2.state_put(db, email, KEY, state)
    return state


def _number(raw: Dict[str, Any], key: str, low: float, high: float) -> Optional[float]:
    value = raw.get(key)
    if value is None or value == "":
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{key} must be a number")
    if isinstance(value, bool) or not math.isfinite(number) or not low <= number <= high:
        raise ValueError(f"{key} is out of range")
    return number


def _keep(**values: Any) -> Dict[str, Any]:
    return {k: v for k, v in values.items() if v is not None}


def save_supplier(db: Any, email: str, raw: Dict[str, Any], currency: str) -> Dict[str, Any]:
    state = load(db, email)
    name = " ".join("".join(c if c.isprintable() else " " for c in str(raw.get("name") or "")).split())[:60]
    lead = _number(raw, "lead_days", 1, 365)
    if not name or lead is None or not re.fullmatch(r"[A-Z]{3}", currency or ""):
        raise ValueError("name, delivery time and store currency are needed")
    wanted = str(raw.get("id") or "")
    if wanted and not any(s["id"] == wanted for s in state["suppliers"]):
        raise KeyError("Supplier not found")
    if not wanted and len(state["suppliers"]) >= MAX_SUPPLIERS:
        raise ValueError("supplier_limit")
    item = {"id": wanted or "sp_" + uuid.uuid4().hex[:12], "name": name, "lead_days": lead, "default": bool(raw.get("default")), "currency": currency,
            **_keep(min_amount=_number(raw, "min_amount", 0, 1e10), order_cost=_number(raw, "order_cost", 0, 1e8))}
    others = [{**s, "default": s.get("default") and not item["default"]} for s in state["suppliers"]]
    state["suppliers"] = [item if s["id"] == wanted else s for s in others] if wanted else others + [item]
    return _save(db, email, state)


def delete_supplier(db: Any, email: str, supplier_id: str) -> Dict[str, Any]:
    state = load(db, email)
    kept = [s for s in state["suppliers"] if s["id"] != supplier_id]
    if len(kept) == len(state["suppliers"]):
        raise KeyError("Supplier not found")
    state["suppliers"] = kept
    for rule in state["products"].values():
        if rule.get("supplier") == supplier_id:
            rule.pop("supplier")
    return _save(db, email, state)


def save_product(db: Any, email: str, sku_key: str, raw: Dict[str, Any], today: date) -> Dict[str, Any]:
    state = load(db, email)
    supplier = str(raw.get("supplier") or "")
    if supplier and not any(s["id"] == supplier for s in state["suppliers"]):
        raise KeyError("Supplier not found")
    if sku_key not in state["products"] and len(state["products"]) >= MAX_PRODUCTS:
        raise ValueError("product_limit")
    on_order = _number(raw, "on_order", 0, 1e7) or None
    old = state["products"].get(sku_key) or {}
    # The same quantity keeps its day, so saving another field does not make an old order young again.
    since = old.get("on_order_at") if on_order and on_order == old.get("on_order") else today.isoformat()
    rule = _keep(supplier=supplier or None, min_order=_number(raw, "min_order", 0, 1e7) or None, pack_size=_number(raw, "pack_size", 1, 1e6), on_order=on_order, on_order_at=since if on_order else None)
    state["products"] = {**state["products"], sku_key: rule}
    if not rule:
        state["products"].pop(sku_key)
    return _save(db, email, state)


def save_settings(db: Any, email: str, raw: Dict[str, Any], currency: str) -> Dict[str, Any]:
    level = _number(raw, "service_level", 90, 98)
    if level is not None and int(level) not in ie.SERVICE_LEVEL_Z:
        raise ValueError("service_level must be 90, 95 or 98")
    state = load(db, email)
    state["settings"] = _keep(budget=_number(raw, "budget", 0, 1e11), holding_pct=_number(raw, "holding_pct", 0, 200), service_level=None if level is None else int(level), currency=currency or None)
    return _save(db, email, state)


def rules_for(state: Optional[Dict[str, Any]], sku_key: str, currency: str, today: date) -> Optional[Dict[str, Any]]:
    """What is known about ordering this product. None without a supplier: a delivery time is never assumed."""
    if not state or not state["suppliers"]:
        return None
    rule = state["products"].get(sku_key) or {}
    supplier = next((s for s in state["suppliers"] if s["id"] == rule.get("supplier")), None) or next((s for s in state["suppliers"] if s.get("default")), None)
    if supplier is None:
        return None
    on_order, late = float(rule.get("on_order") or 0), False
    if on_order and rule.get("on_order_at"):
        # It should be on the shelf by now. Counting it on top of the stock would hide a shortage.
        late = date.fromisoformat(rule["on_order_at"]) + timedelta(days=math.ceil(supplier["lead_days"])) < today
    same = supplier.get("currency") == currency
    return {
        "supplier": supplier["id"], "on_order_late": late,
        "advice": {"lead_days": supplier["lead_days"], "on_order": 0.0 if late else on_order, "min_order": float(rule.get("min_order") or 0), "pack_size": float(rule.get("pack_size") or 1),
                   "service_level": state["settings"].get("service_level", 95), "order_cost": supplier.get("order_cost") if same else None, "holding_pct": state["settings"].get("holding_pct")},
    }


def _on_budget(rows: List[Dict[str, Any]], budget: float) -> None:
    """Fills `buy_qty`: first the units that should sell, then the reserve; each time what earns most per unit of money comes first.
    Whole boxes and smallest orders are kept. A good order of priority, not a proof of the best possible basket."""
    left = budget
    for row in rows:
        row["buy_qty"] = 0
    ranked = sorted((r for r in rows if r["unit_cost"] and (r["kept_per_unit"] or 0) > 0), key=lambda r: (-r["kept_per_unit"] / r["unit_cost"], r["days_left"], r["sku_key"]))
    for wanted in ("sure_qty", "order_qty"):
        for row in ranked:
            pack, cost, have = row["pack_size"], row["unit_cost"], row["buy_qty"]
            target = min(row["order_qty"], math.ceil(row[wanted] / pack - 1e-9) * pack)
            new = min(target, have + math.floor(left / (cost * pack) + 1e-9) * pack)
            least = min(row["order_qty"], math.ceil(max(row["min_order"], 1) / pack - 1e-9) * pack)
            if 0 < target and new < least:
                new = least if (least - have) * cost <= left + 1e-6 else have
            if new > have:
                left -= (new - have) * cost
                row["buy_qty"] = int(new)


def build(lp: Dict[str, Any], state: Dict[str, Any]) -> Dict[str, Any]:
    """The purchase plan from the figures of the profit screens. Unknown costs stay out of totals and are counted."""
    currency = lp.get("currency") or ""
    settings, names = state["settings"], {s["id"]: s for s in state["suppliers"]}
    now: List[Dict[str, Any]] = []
    later: List[Dict[str, Any]] = []
    left_out = {"no_supplier": 0, "stock_unknown": 0, "short_history": 0}
    shelf, shelf_unknown = 0.0, 0
    for s in lp.get("skus") or []:
        if s.get("stock_basis") not in (None, "stocked", "untracked"):
            continue
        have, sold = s.get("inventory"), int(s.get("units_sold") or 0)
        cost = float(s.get("unit_cost") or 0) or None
        if have is not None and have > 0:
            if cost is None:
                shelf_unknown += 1
            else:
                shelf += have * cost
        if sold <= 0:
            continue
        if have is None:
            left_out["stock_unknown"] += 1
        elif s.get("pace_basis") != "ok":
            left_out["short_history"] += 1
        elif not s.get("supply"):
            left_out["no_supplier"] += float(s.get("daily_velocity") or 0) > 0
        else:
            a = s["supply"]
            row = {
                "sku_key": s["sku_key"], "sku": s.get("sku"), "title": s.get("title"), "image_url": s.get("image_url"), "supplier": a["supplier"],
                "unit_cost": cost, "cost_estimated": s.get("cost_source") == "estimated", "kept_per_unit": round(float(s.get("net_profit") or 0) / sold, 2) if cost is not None else None,
                **{k: a[k] for k in ("on_hand", "on_order", "on_order_late", "daily_sales", "lead_days", "days_left", "order_in_days", "order_qty", "sure_qty", "order_cost", "min_order", "pack_size", "runs_out_before_delivery", "reorder_point", "safety_stock", "lot_basis")},
            }
            row["lost_sales"] = math.floor(max(0.0, a["lead_days"] - a["days_left"]) * a["daily_sales"]) if a["runs_out_before_delivery"] else 0
            if a["order_qty"] > 0:
                (now if a["order_in_days"] == 0 else later).append(row)
    now.sort(key=lambda r: (r["days_left"], -(r["kept_per_unit"] or 0) * r["daily_sales"]))
    later.sort(key=lambda r: r["order_in_days"])

    same_currency = settings.get("currency") in (None, currency)
    budget = settings.get("budget") if same_currency else None
    for row in now:
        row["buy_qty"] = row["order_qty"]
    needed = sum(r["order_cost"] or 0 for r in now)
    tight = budget is not None and needed > budget
    if tight:
        _on_budget(now, budget)
    for row in now:
        row["buy_cost"] = None if row["unit_cost"] is None else round(row["buy_qty"] * row["unit_cost"], 2)
    total = sum(r["buy_cost"] or 0 for r in now)
    # From today until half of the ordered units are sold: what is there goes first, and nothing sells before it arrives.
    waits = [(r["buy_cost"], max((r["on_hand"] + r["on_order"]) / r["daily_sales"], r["lead_days"]) + r["buy_qty"] / r["daily_sales"] / 2) for r in now if r["buy_cost"] and r["daily_sales"]]
    suppliers = []
    for sid in dict.fromkeys(r["supplier"] for r in now):
        amount = sum(r["buy_cost"] or 0 for r in now if r["supplier"] == sid)
        least = names[sid].get("min_amount") if names.get(sid) and names[sid].get("currency") == currency else None
        suppliers.append({"id": sid, "amount": round(amount, 2), "missing_to_minimum": round(least - amount, 2) if least and 0 < amount < least else None})
    return {
        "available": bool(lp.get("connected")), "currency": currency, "order_now": now, "order_later": later[:20], "later_count": len(later), "suppliers": suppliers,
        "needed": round(needed, 2), "budget": budget, "over_budget": tight, "budget_other_currency": not same_currency and settings.get("budget") is not None,
        "total": round(total, 2), "cost_unknown": sum(1 for r in now if r["unit_cost"] is None), "cost_estimated": sum(1 for r in now if r["cost_estimated"]),
        "cash_on_shelf": round(shelf, 2), "shelf_cost_unknown": shelf_unknown, "days_tied": round(sum(c * d for c, d in waits) / sum(c for c, _ in waits)) if waits else None,
        "left_out": left_out, "only_first": len(lp.get("skus") or []) if int(lp.get("sku_count") or 0) > len(lp.get("skus") or []) else None,
    }
