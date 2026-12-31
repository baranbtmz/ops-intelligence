"""Reference exchange rates by day, so amounts in different currencies are never added as if they were one.

European Central Bank rates through Frankfurter. No rate means None: the caller says so instead of guessing."""
from __future__ import annotations

from datetime import date, timedelta
import re
import threading
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

import pandas as pd
import requests as req_lib

URL = "https://api.frankfurter.dev/v1/{start}.."
HISTORY_DAYS = 400
FRESH_SECONDS = 6 * 3600
RETRY_SECONDS = 300  # after a failed read, the page must not wait for the service again on every request
LONGEST_GAP_DAYS = 10  # no rates on weekends and holidays

Rate = Callable[[str, str, date], Optional[float]]
_series: Dict[Tuple[str, str], Dict[str, Any]] = {}
_lock = threading.Lock()


def code(value: Any) -> str:
    text = str(value or "").strip().upper()
    return text if re.fullmatch(r"[A-Z]{3}", text) else ""


def _fetch(source: str, target: str, start: date) -> Dict[str, float]:
    resp = req_lib.get(URL.format(start=start.isoformat()), params={"base": source, "symbols": target}, timeout=6)
    if resp.status_code != 200:
        raise RuntimeError(f"rates answered {resp.status_code}")
    return {d: float(r[target]) for d, r in (resp.json().get("rates") or {}).items() if float(r.get(target) or 0) > 0}


def rate(source: str, target: str, day: date) -> Optional[float]:
    """Units of target for one unit of source on that day, or on the last banking day before it."""
    source, target = code(source), code(target)
    if not source or not target:
        return None
    if source == target:
        return 1.0
    key, now, start = (source, target), time.time(), min(day, date.today() - timedelta(days=HISTORY_DAYS)) - timedelta(days=LONGEST_GAP_DAYS)
    with _lock:
        s = _series.get(key) or {"days": {}, "start": date.max, "next": 0.0}
        if now >= s["next"] or start < s["start"]:
            try:
                s = {"days": _fetch(source, target, start), "start": start, "next": now + FRESH_SECONDS}
            except Exception as exc:
                print(f"[fx] {source}/{target} not updated: {type(exc).__name__}")
                s = {**s, "start": min(s["start"], start), "next": now + RETRY_SECONDS}
            _series[key] = s
    for back in range(LONGEST_GAP_DAYS + 1):
        found = s["days"].get((day - timedelta(days=back)).isoformat())
        if found:
            return found
    return None


ORDER_AMOUNTS = ("total_price", "subtotal_price", "refunded_amount", "shipping_cost", "shipping_income", "gift_card_sales", "gift_card_refunded", "gift_card_paid", "payment_fee", "total_tax", "current_tax")
LINE_AMOUNTS = ("price", "total_discount")


def _scaled(value: Any, factor: float) -> Any:
    try:
        return float(value) * factor
    except (TypeError, ValueError):
        return value


def convert_orders(orders: pd.DataFrame, source: str, target: str, fx: Rate = rate) -> Tuple[pd.DataFrame, int]:
    """Every amount at the rate of the order's own day. Returns the orders and how many had no rate and were left out."""
    rows: List[Dict[str, Any]] = []
    for row in orders.to_dict("records"):
        created = row.get("created_at")
        day = created.date() if hasattr(created, "date") and not pd.isna(created) else date.today()
        factor = fx(source, target, day)
        if factor is None:
            continue
        row.update(paid_amount=row.get("total_price"), paid_currency=code(source), rate_source="ecb")
        for key in ORDER_AMOUNTS:
            if key not in row:
                continue
            row[key] = _scaled(row.get(key), factor)
        if isinstance(row.get("line_items"), list):
            row["line_items"] = [{**it, **{k: _scaled(it[k], factor) for k in LINE_AMOUNTS if it.get(k) is not None}} for it in row["line_items"]]
        rows.append(row)
    columns = [*orders.columns, *(c for c in ("paid_amount", "paid_currency", "rate_source") if c not in orders.columns)]
    return pd.DataFrame(rows, columns=columns), len(orders) - len(rows)


def convert_products(products: pd.DataFrame, source: str, target: str, fx: Rate = rate) -> Optional[pd.DataFrame]:
    """Prices and costs at today's rate, None without one."""
    factor = fx(source, target, date.today())
    if factor is None:
        return None
    out = products.copy()
    for key in ("price", "cost"):
        if key in out.columns:
            out[key] = out[key].map(lambda v: _scaled(v, factor))
    return out
