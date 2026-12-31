"""What a store sold before and after a day the owner names.

Equal whole weeks on both sides, so that weekdays match; the day itself is on neither side. The figures say what changed after
the day, never that the decision caused it."""
from __future__ import annotations

from datetime import date, timedelta
from statistics import fmean, pvariance
from typing import Any, Dict, List

MAX_WEEKS = 4
CLEAR = 2.2  # differences smaller than this many standard errors are ordinary ups and downs


def compare(day: str, daily: List[Dict[str, Any]], other_days: List[str] = ()) -> Dict[str, Any]:
    """`daily` holds finished days without gaps, oldest first, as in demand_forecast.daily_actuals."""
    by = {d["date"]: d for d in daily or []}
    try:
        at = date.fromisoformat(str(day)[:10])
    except ValueError:
        return {"status": "no_data"}
    if not by:
        return {"status": "no_data"}
    first, last = date.fromisoformat(min(by)), date.fromisoformat(max(by))
    after, before = (last - at).days, (at - first).days
    if before < 7:  # the days before it cannot be read, now or later
        return {"status": "no_before", "first_day": first.isoformat()}
    if after < 7:
        return {"status": "too_early", "ready_on": (at + timedelta(days=8)).isoformat()}
    n = min(MAX_WEEKS, after // 7, before // 7) * 7
    sides = {"before": [by.get((at - timedelta(days=i)).isoformat()) or {} for i in range(n, 0, -1)], "after": [by.get((at + timedelta(days=i)).isoformat()) or {} for i in range(1, n + 1)]}
    out: Dict[str, Any] = {"status": "ok", "days": n, "start": (at - timedelta(days=n)).isoformat(), "end": (at + timedelta(days=n)).isoformat()}
    for side, rows in sides.items():
        kept = [r.get("kept") for r in rows]
        out[side] = {"sales": round(sum(r.get("revenue") or 0 for r in rows), 2), "orders": int(sum(r.get("orders") or 0 for r in rows)), "kept": None if None in kept else round(sum(kept), 2)}
    b, a = ([float(r.get("revenue") or 0) for r in sides[s]] for s in ("before", "after"))
    diff = fmean(a) - fmean(b)
    out["change_pct"] = round(diff / fmean(b) * 100, 1) if any(b) else None
    out["clear"] = bool(diff) and abs(diff) >= CLEAR * ((pvariance(a) + pvariance(b)) / (n - 1)) ** 0.5
    out["others"] = sum(1 for d in other_days if out["start"] <= str(d)[:10] <= out["end"])
    return out
