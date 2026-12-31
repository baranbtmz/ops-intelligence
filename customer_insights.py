"""What customers bring over time, and what a new one costs.

Observed and estimated figures are kept apart. A customer only counts for "within 90 days" once 90 days have passed since
the first order, so recent customers cannot pull a rate down. Groups under MIN_GROUP give no figure. The output holds
counts and averages only, nothing about a person."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Any, Callable, Dict, List, Optional, Tuple

MIN_GROUP = 20
CAC_DAYS = 90
WARM_UP_DAYS = 60  # earlier than this, a returning customer of an older store looks like a new one
MARKS = (0, 30, 60, 90, 180, 365)
MONTHS_SHOWN = 12

Order = Dict[str, Any]  # {"key": str | None, "day": date, "sales": float, "kept": float, "sold": bool}


def _next_month(year: int, month: int, by: int = 1) -> Tuple[int, int]:
    n = year * 12 + month - 1 + by
    return n // 12, n % 12 + 1


def _money(value: Optional[float]) -> Optional[float]:
    return None if value is None else round(value, 2) + 0.0


def build(
    orders: List[Order], *, today: date, history_start: Optional[date], lifetime: Optional[Dict[str, int]] = None,
    ads_between: Optional[Callable[[date, date], float]] = None, ads_known: Optional[Callable[[date, date], bool]] = None,
) -> Dict[str, Any]:
    """`lifetime` holds how often Shopify says a customer ever ordered; it tells old customers from new ones."""
    yesterday, lifetime = today - timedelta(days=1), lifetime or {}
    sold = [o for o in orders if o["sold"]]
    named = [o for o in sold if o["key"]]
    if not named or history_start is None:
        return {"available": False, "reason": "no_customers" if sold else "no_orders", "orders": len(sold), "orders_without_customer": len(sold) - len(named)}

    seen: Dict[str, int] = {}
    for o in orders:
        if o["key"]:
            seen[o["key"]] = seen.get(o["key"], 0) + 1
    by_customer: Dict[str, List[Order]] = {}
    for o in sorted(named, key=lambda o: o["day"]):
        by_customer.setdefault(o["key"], []).append(o)
    older = {k for k in by_customer if lifetime.get(k, 0) > seen[k]}  # bought before the first order that can be read
    people = [v for k, v in by_customer.items() if k not in older]

    def within(c: List[Order], days: int, field: str) -> float:
        return c[0][field] if days == 0 else sum(o[field] for o in c if (o["day"] - c[0]["day"]).days <= days)

    def average(group: List[List[Order]], days: int, field: str) -> Optional[float]:
        return sum(within(c, days, field) for c in group) / len(group) if len(group) >= MIN_GROUP else None

    watched = {d: [c for c in people if age_of(c, yesterday) >= d] for d in MARKS}
    repeat = []
    for d in MARKS[1:]:
        group = watched[d]
        again = sum(1 for c in group if len(c) > 1 and (c[1]["day"] - c[0]["day"]).days <= d)
        repeat.append({"days": d, "customers": len(group), "again": again, "pct": round(again / len(group) * 100, 1) if len(group) >= MIN_GROUP else None})
    value = [{"days": d, "customers": len(watched[d]), "sales": _money(average(watched[d], d, "sales")), "kept": _money(average(watched[d], d, "kept"))} for d in MARKS]

    cohorts = _cohorts(people, history_start, yesterday)
    return {
        "available": True, "history_start": history_start.isoformat(), "customers": len(people), "older_customers": len(older),
        "orders": len(sold), "orders_without_customer": len(sold) - len(named), "first_order_certain": bool(people) and all(k in lifetime for k in by_customer if k not in older),
        "min_group": MIN_GROUP, "repeat": repeat, "value": value, "estimate": _estimate(people, watched, yesterday, average), "cohorts": cohorts,
        **_acquisition(people, sold, lifetime, by_customer, history_start, yesterday, ads_between, ads_known, average),
    }


def _cohorts(people: List[List[Order]], start: date, yesterday: date) -> List[Dict[str, Any]]:
    """Share of a month's new customers who bought in each later month. A month that is not over has no figure yet."""
    groups: Dict[Tuple[int, int], List[List[Order]]] = {}
    for c in people:
        groups.setdefault((c[0]["day"].year, c[0]["day"].month), []).append(c)
    out = []
    for (y, m), group in sorted(groups.items(), reverse=True)[:MONTHS_SHOWN]:
        months, k = [], 1
        while True:
            after = _next_month(y, m, k)
            if date(*_next_month(*after), 1) - timedelta(days=1) > yesterday:
                break
            months.append(round(sum(1 for c in group if any((o["day"].year, o["day"].month) == after for o in c)) / len(group) * 100, 1) if len(group) >= MIN_GROUP else None)
            k += 1
        out.append({"month": f"{y}-{m:02d}", "customers": len(group), "partial": date(y, m, 1) < start or date(*_next_month(y, m), 1) > yesterday + timedelta(days=1),
                    "sales_per_customer": _money(sum(o["sales"] for c in group for o in c) / len(group)), "again_pct": months[:MONTHS_SHOWN - 1]})
    return out


def _estimate(people: List[List[Order]], watched: Dict[int, List[List[Order]]], yesterday: date, average: Callable[..., Optional[float]]) -> Optional[Dict[str, Any]]:
    """What the newest customers may bring: their own first order, grown the way earlier customers grew."""
    recent = [c for c in people if age_of(c, yesterday) < CAC_DAYS]
    reach = max((d for d in MARKS[3:] if len(watched[d]) >= MIN_GROUP), default=0)
    if not reach or len(recent) < MIN_GROUP:
        return None
    base, first = average(watched[reach], 0, "sales"), average(recent, 0, "sales")
    if not base or not first:
        return None
    growth = (average(watched[reach], reach, "sales") or 0.0) / base
    return {"days": reach, "sales": _money(first * growth), "first_order": _money(first), "growth": round(growth, 3), "based_on": len(watched[reach]), "for_customers": len(recent)}


def age_of(customer: List[Order], yesterday: date) -> int:
    """Whole days watched since the first order."""
    return (yesterday - customer[0]["day"]).days


def _acquisition(people, sold, lifetime, by_customer, start, yesterday, ads_between, ads_known, average) -> Dict[str, Any]:
    """All ad spend over all new customers. It says what a new customer costs, not that an ad brought them."""
    begin = max(start, yesterday - timedelta(days=CAC_DAYS - 1))
    out: Dict[str, Any] = {"cac": {"value": None, "start": begin.isoformat(), "end": yesterday.isoformat()}, "payback": None}
    cac = out["cac"]
    if ads_between is None or ads_known is None or not ads_known(begin, yesterday):
        cac["reason"] = "spend_unknown"
        return out
    spend = ads_between(begin, yesterday)
    new = [c for c in people if begin <= c[0]["day"] <= yesterday]
    nameless = sum(1 for o in sold if not o["key"] and begin <= o["day"] <= yesterday)
    cac.update(spend=_money(spend), new_customers=len(new), orders_without_customer=nameless)
    if spend <= 0:
        cac["reason"] = "no_spend"
        return out
    if len(new) < MIN_GROUP:
        cac["reason"] = "few_customers"
        return out
    cac["value"] = _money(spend / len(new))
    cac["low"] = _money(spend / (len(new) + nameless)) if nameless else None  # if every order without a name were a new customer
    cac["may_include_old"] = (begin - start).days < WARM_UP_DAYS and not all(k in lifetime for k in by_customer)
    furthest = 0
    for days in range(0, 366, 30):
        kept = average([c for c in people if age_of(c, yesterday) >= days], days, "kept")
        if kept is None:
            break
        furthest = days
        if kept >= spend / len(new):
            out["payback"] = {"days": days, "watched_days": days, "kept": _money(kept)}
            return out
    out["payback"] = {"days": None, "watched_days": furthest}
    return out
