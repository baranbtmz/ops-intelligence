"""The orders behind the profit statement: what each one added, what is an estimate and at which rate it was converted.

`start` and the profit calculation fill one row per order while the totals are added up, so the report cannot drift from
the statement. `build` picks, sums and compares. No row holds anything about a buyer."""
from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional

PAGE, MAX_SIZE = 25, 10_000
AMOUNTS = ("gross", "refund", "net", "cogs", "shipping", "fees", "kept")
# Column here -> figure of the statement it must add up to.
CHECKED = {"gross": "gross_revenue", "refund": "refunded_amount", "net": "net_sales", "cogs": "total_cogs", "shipping": "total_shipping", "fees": "total_gateway"}

SHOW: Dict[str, Callable[[Dict[str, Any]], bool]] = {
    "all": lambda r: True,
    "refunds": lambda r: r["refund"] > 0 or r["state"] == "refunded",
    "guessed": lambda r: r["cost_guessed"] or r["shipping_basis"] in ("assumed", "unknown") or r["tax"] is None,
    "loss": lambda r: r["state"] != "refunded" and round(r["kept"], 2) < 0,
    "currency": lambda r: bool(r["paid_currency"]),
}


def _positive(value: Any) -> Optional[float]:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if 0 < number < float("inf") else None  # NaN fails both


def start(order: Dict[str, Any], *, ref: str, day: Optional[str], channel: str, currency: str, paid: float, tax_known: bool) -> Dict[str, Any]:
    """A row with nothing added yet. The rate is the one that was really used: the order's total here over what the buyer paid."""
    have = str(order.get("paid_currency") or "").upper()
    amount = _positive(order.get("paid_amount"))
    foreign = len(have) == 3 and have != currency
    return {
        "ref": ref, "day": day, "channel": channel, "state": "sold", "paid": paid,
        "paid_currency": have if foreign else None, "paid_amount": amount if foreign else None,
        "rate": paid / amount if foreign and amount and paid > 0 else None,
        "rate_source": ("ecb" if order.get("rate_source") == "ecb" else "shopify") if foreign else None,
        "tax": 0.0 if tax_known else None, "tax_known": tax_known, "gift_cards": 0.0,
        "gross": 0.0, "refund": 0.0, "cogs": 0.0, "shipping": 0.0, "fees": 0.0, "cost_guessed": False, "shipping_basis": "none",
        "fees_basis": "none",  # "stated" by Shopify, or "assumed" from the rate in the profit settings
        "returned_units": 0, "lost_units": 0,  # units paid back in part, and those of them not back in stock (None: not known)
    }


def _finish(row: Dict[str, Any]) -> Dict[str, Any]:
    net = row["gross"] - row["refund"]
    return {**row, "net": net, "kept": net - row["cogs"] - row["shipping"] - row["fees"], "tax": row["tax"] if row["tax_known"] else None}


def _shown(row: Dict[str, Any]) -> Dict[str, Any]:
    out = {k: round(v, 2) + 0.0 if isinstance(v, float) else v for k, v in row.items() if k != "tax_known"}
    out["rate"] = None if row["rate"] is None else float(f"{row['rate']:.6g}")
    return out


def build(rows: List[Dict[str, Any]], live: Dict[str, Any], *, show: str = "all", page: int = 1, size: int = PAGE) -> Dict[str, Any]:
    currency, pnl = str(live.get("currency") or ""), live.get("pnl") or {}
    if not live.get("connected") or not currency or pnl.get("net_sales") is None:
        return {"available": False, "currency": currency}
    done = [_finish(r) for r in rows]
    show = show if show in SHOW else "all"
    picked = sorted((r for r in done if SHOW[show](r)), key=lambda r: (r["day"] or "", r["ref"]), reverse=True)
    size = max(1, min(MAX_SIZE, size))
    pages = max(1, -(-len(picked) // size))
    page = max(1, min(pages, page))
    total = lambda part, key: round(sum(r[key] for r in part), 2) + 0.0
    gaps = {k: round(total(done, k) - float(pnl.get(f) or 0.0), 2) + 0.0 for k, f in CHECKED.items()}
    return {
        "available": True, "currency": currency, "show": show, "page": page, "pages": pages, "size": size, "count": len(picked), "orders": len(done),
        "counts": {k: sum(1 for r in done if test(r)) for k, test in SHOW.items()},
        "rows": [_shown(r) for r in picked[(page - 1) * size:page * size]],
        "totals": {k: total(picked, k) for k in AMOUNTS},
        "matches_statement": all(abs(v) < 0.015 for v in gaps.values()), "gaps": {k: v for k, v in gaps.items() if abs(v) >= 0.015},
        "fully_refunded": sum(1 for r in done if r["state"] == "refunded"),  # their shipping is not in the statement
        "partly_refunded": sum(1 for r in done if r["state"] == "partly_refunded"),
        "tax_unknown": sum(1 for r in done if r["tax"] is None),
        "shipping_unknown": sum(1 for r in done if r["shipping_basis"] == "unknown"),
        "undated": sum(1 for r in done if r["day"] is None),
    }
