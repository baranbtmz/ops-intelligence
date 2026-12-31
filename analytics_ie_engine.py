"""
OPS Intelligence — Industrial Engineering Analytics Engine & Continuous Model Evaluation (Phase C).

Architecture:
  Raw Data -> Validation -> Deterministic Analytics -> Model Evaluation (MAE/RMSE/WAPE)
    -> Confidence Assessment -> Customer-Friendly Translation -> Action Tracking

Statistical Honesty Rules:
- RFM scores are descriptive customer loyalty segments, NEVER presented as churn probabilities.
- Price/sales correlations list confounding variables and NEVER claim causal pricing effects.
- Insufficient history (<14 daily periods) returns status="insufficient_history" instead of extrapolating.
- No unsupported industry benchmarks are invented.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import hashlib
import math
from typing import Any, Dict, List, Optional, Tuple

import commerce_model
from commerce_model import fmt_num, fmt_sum, order_count


FRIENDLY_LABELS: Dict[str, Dict[str, str]] = {
    "eoq": {"customer_label": "Smart Order Quantity", "technical_name": "Economic Order Quantity (EOQ)"},
    "reorder_point": {"customer_label": "Smart Restock", "technical_name": "Reorder Point (ROP)"},
    "safety_stock": {"customer_label": "Inventory Protection", "technical_name": "Safety Stock"},
    "rfm": {"customer_label": "Customer Loyalty Intelligence", "technical_name": "RFM Segmentation"},
    "abc_pareto": {"customer_label": "Product Priorities", "technical_name": "ABC Inventory Analysis"},
    "forecast": {"customer_label": "Sales Outlook", "technical_name": "Revenue & Demand Forecasting"},
    "pareto": {"customer_label": "Biggest Opportunities", "technical_name": "Pareto Analysis (80/20)"},
    "break_even": {"customer_label": "Profit Threshold", "technical_name": "Break-even Analysis"},
    "pricing": {"customer_label": "Pricing Opportunities", "technical_name": "Price Elasticity Assessment"},
    "contribution_margin": {"customer_label": "Product Profitability", "technical_name": "Contribution Margin"},
    "scenario": {"customer_label": "What-if Simulator", "technical_name": "Scenario Analysis"},
    "anomaly": {"customer_label": "Unusual Activity", "technical_name": "Anomaly Detection"},
}

_MEM_PREDICTIONS: Dict[str, List[Dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def revenue_share_pct(part: List[Dict[str, Any]], whole: List[Dict[str, Any]]) -> Optional[float]:
    """Share of product revenue carried by some products, or None when nothing was sold."""
    total = sum(float(x.get("gross_revenue") or 0) for x in whole)
    return round(sum(float(x.get("gross_revenue") or 0) for x in part) / total * 100, 1) if total > 0 else None


def low_stock_share(lp: Dict[str, Any], low: List[Dict[str, Any]]) -> Optional[float]:
    """Their share of product sales over the whole catalogue; the product list in the payload stops at 100 rows."""
    if "stock_watch" in lp:
        return lp["stock_watch"].get("revenue_share_pct")
    return revenue_share_pct(low, lp.get("skus") or [])


def profit_before_ads(pnl: Dict[str, Any]) -> float:
    known = pnl.get("profit_before_ads")
    return float(known) if known is not None else float(pnl.get("net_profit") or 0) + float(pnl.get("ad_spend") or 0)


def ads_totals(ads_summary: Optional[Dict[str, Any]]) -> tuple:
    """(total spend, ROAS or None) from the ads overview; the totals live under "summary"."""
    ads = ads_summary or {}
    totals = ads.get("summary") if isinstance(ads.get("summary"), dict) else ads
    spend = float(totals.get("total_spend") or 0)
    return spend, (totals.get("roas") if spend > 0 else None)


def _safe_std(vals: List[float]) -> float:
    n = len(vals)
    if n < 2:
        return 0.0
    mean = sum(vals) / n
    var = sum((x - mean) ** 2 for x in vals) / (n - 1)
    return math.sqrt(max(0.0, var))


# ─────────────────────────────────────────────
# 1. DEMAND & REVENUE FORECASTING + MAE / RMSE / WAPE
# ─────────────────────────────────────────────

def compute_forecast_metrics(actuals: List[float], preds: List[float]) -> Dict[str, Optional[float]]:
    if not actuals or len(actuals) != len(preds):
        return {"mae": None, "rmse": None, "wape": None}
    n = len(actuals)
    abs_err = [abs(a - p) for a, p in zip(actuals, preds)]
    sq_err = [(a - p) ** 2 for a, p in zip(actuals, preds)]
    mae = sum(abs_err) / n
    rmse = math.sqrt(sum(sq_err) / n)
    tot_actual = sum(abs(a) for a in actuals)
    wape = (sum(abs_err) / tot_actual * 100.0) if tot_actual > 0 else None
    return {
        "mae": round(mae, 2),
        "rmse": round(rmse, 2),
        "wape": round(wape, 2) if wape is not None else None,
    }


# Demand over a coming period. Each way of working out a daily pace is tried on past weeks in date order, seeing only what
# was known at that time. "Same as last week" is the simplest guess: another way is used only where it was closer.
FORECAST_MIN_DAYS = 14      # below this there is no figure
FORECAST_TEST_DAYS = 56     # four weeks to learn from and at least four weeks to be tested on
FORECAST_TEST_SALES = 8     # days with a sale; with fewer, one lucky week would pick the way
_FORECAST_START = 28
_SES_ALPHA = 0.1


def _paces(series: List[float]) -> Dict[str, Any]:
    """{way: f(t) -> daily pace seen from day t, using days before t only}, in O(1) per question."""
    total, smooth, weighted, level = [0.0], [0.0], [0.0], None
    for i, x in enumerate(series):
        weighted.append(weighted[-1] + i * x)
        total.append(total[-1] + x)
        level = x if level is None else level + _SES_ALPHA * (x - level)
        smooth.append(level)
    # A smoothed level started on one day leans on that day; the plain average so far is mixed in until it has faded.
    faded = lambda t: (1 - _SES_ALPHA) ** t
    return {
        "last_week": lambda t: (total[t] - total[max(0, t - 7)]) / min(7, t),
        "last_4_weeks": lambda t: (total[t] - total[max(0, t - 28)]) / min(28, t),
        "all_days": lambda t: total[t] / t,
        "smoothed": lambda t: smooth[t] * (1 - faded(t)) + total[t] / t * faded(t),
        "trend": lambda t: _line_at(total[t], weighted[t], t),
    }


def _line_at(total: float, weighted: float, t: int, ahead: float = 3.5) -> float:
    """The straight line through days 0..t-1, read `ahead` days after the last one. Never below zero."""
    mid = (t - 1) / 2
    slope = (weighted - mid * total) / (t * (t * t - 1) / 12) if t > 1 else 0.0
    return max(0.0, total / t + slope * (t - 1 + ahead - mid))


def _memory(way: str, t: int) -> float:
    """How many days a pace effectively averages: fewer days, less certain."""
    return {"last_week": min(7, t), "last_4_weeks": min(28, t), "all_days": t, "trend": max(1, t // 4), "smoothed": min((2 - _SES_ALPHA) / _SES_ALPHA, t)}[way]


def forecast_demand(daily: List[float], horizon_days: int = 30) -> Dict[str, Any]:
    """Expected total for the coming days with a range that should hold about 8 times in 10, and how the pace was chosen.

    The range assumes that days vary independently around a steady pace. Season, campaigns and price changes are not in it."""
    series = [max(0.0, float(x or 0.0)) for x in daily or []]
    n, h = len(series), max(1, int(horizon_days))
    if n < FORECAST_MIN_DAYS or not any(series):
        return {"status": "insufficient_history", "days": n, "horizon_days": h, "daily": None, "expected": None, "low": None, "high": None,
                "method": None, "tested_weeks": 0, "error_pct": None, "baseline_error_pct": None, "confidence": "low"}
    ways = _paces(series)
    # A line is not followed further than two weeks ahead: what grew so far need not go on.
    pace_of = lambda w: _line_at(sum(series), sum(i * x for i, x in enumerate(series)), n, min(h / 2, 14)) if w == "trend" else ways[w](n)
    # One quiet week does not mean that nothing sells any more, so a way that says so is no candidate.
    usable = [w for w in ways if pace_of(w) > 0 or not any(series[-28:])]
    method, weeks, error, base_error = "all_days", 0, None, None
    day_var = _safe_std(series) ** 2
    if n >= FORECAST_TEST_DAYS and sum(1 for x in series if x) >= FORECAST_TEST_SALES:
        # Whole weeks counted back from the last day, so the newest weeks are always part of the test.
        starts = list(range(n - 7, _FORECAST_START - 1, -7))
        actual = [sum(series[t:t + 7]) for t in starts]
        misses = {w: [pace(t) * 7 - y for t, y in zip(starts, actual)] for w, pace in ways.items()}
        off = {w: sum(abs(e) for e in m) for w, m in misses.items()}
        best = min(usable, key=lambda w: (off[w], w))
        method = "last_week" if "last_week" in usable and off["last_week"] <= off[best] else best
        weeks, sold = len(starts), sum(actual)
        if sold > 0:
            error, base_error = round(off[method] / sold * 100.0, 1), round(off["last_week"] / sold * 100.0, 1)
        # What a day must vary by to explain the weekly misses; never less than the days themselves show.
        spread = sum(e * e for e in misses[method]) / weeks
        day_var = max(day_var, spread / (7 + 49 / sum(_memory(method, t) for t in starts) * weeks))
    daily_pace = pace_of(method)
    expected = daily_pace * h
    half = 1.28 * math.sqrt(day_var * (h + h * h / _memory(method, n)))
    # Ways that see different paces are a sign that the pace is moving, so the range reaches as far as they do.
    others = [pace_of(w) * h for w in ways if w != "last_week" or method == "last_week"]
    low, high = max(0.0, min(expected - half, *others)), max(expected + half, *others)
    share = (high - low) / 2 / expected if expected > 0 else None
    confidence = "low" if not weeks or share is None or share > 0.5 else "medium" if share > 0.25 else "high"
    return {"status": "tested" if weeks else "untested", "days": n, "horizon_days": h, "daily": daily_pace, "expected": expected,
            "low": low, "high": high, "method": method, "tested_weeks": weeks,
            "error_pct": error, "baseline_error_pct": base_error, "confidence": confidence, "day_sd": math.sqrt(day_var)}


def forecast_sales_outlook(daily_revenues: List[float], horizon_days: int = 30, window: int = 7) -> Dict[str, Any]:
    """
    Holdout backtest using rolling weighted moving average over actual daily revenue
    series (preserving zero-demand days). Requires >= 14 days for validated evaluation.
    """
    series = [max(0.0, float(x or 0.0)) for x in (daily_revenues or [])]
    n = len(series)
    zero_days = sum(1 for x in series if x == 0.0)
    if n < 14 or zero_days == n:  # nothing was sold: there is no demand to project or to validate against
        return {
            "label": FRIENDLY_LABELS["forecast"]["customer_label"],
            "technical_name": FRIENDLY_LABELS["forecast"]["technical_name"],
            "status": "insufficient_history",
            "days_available": n,
            "minimum_required_days": 14,
            "zero_demand_days": zero_days,
            "projected_daily_avg": None,
            "projected_horizon_total": None,
            "horizon_days": horizon_days,
            "validation_metrics": {"mae": None, "rmse": None, "wape": None},
            "confidence": "Low (insufficient history)",
            "methodology": "Requires at least 14 continuous daily observations (including zero-demand days) before issuing validated holdout errors.",
        }

    plan = forecast_demand(series, horizon_days)
    pace, k = _paces(series)[plan["method"]], max(3, min(window, n // 2))
    err = compute_forecast_metrics(series[k:], [pace(t) for t in range(k, n)])
    return {
        "label": FRIENDLY_LABELS["forecast"]["customer_label"],
        "technical_name": FRIENDLY_LABELS["forecast"]["technical_name"],
        "status": "validated",
        "days_available": n,
        "zero_demand_days": zero_days,
        "projected_daily_avg": round(plan["daily"], 2),
        "projected_horizon_total": round(plan["expected"], 2),
        "projected_low": round(plan["low"], 2),
        "projected_high": round(plan["high"], 2),
        "horizon_days": int(horizon_days),
        "method": plan["method"],
        "tested_weeks": plan["tested_weeks"],
        "weekly_error_pct": plan["error_pct"],
        "weekly_baseline_error_pct": plan["baseline_error_pct"],
        "validation_metrics": err,
        "confidence": plan["confidence"].capitalize(),
        "methodology": f"Daily pace by '{plan['method']}'. " + (f"Chosen on {plan['tested_weeks']} past weeks in date order against 'same as last week'." if plan["tested_weeks"] else f"Not yet compared on past weeks; that needs {FORECAST_TEST_DAYS} days.") + " The range should hold about 8 times in 10 while demand stays steady.",
    }


# ─────────────────────────────────────────────
# 2. INVENTORY PROTECTION, SMART RESTOCK, EOQ & ABC / PARETO
# ─────────────────────────────────────────────

def compute_inventory_controls(
    *,
    avg_daily_demand: float,
    demand_std_daily: float,
    lead_time_days: float,
    service_level_z: float = 1.65,  # ~95% cycle service level
    annual_demand: Optional[float] = None,
    order_setup_cost: Optional[float] = None,
    holding_cost_per_unit_year: Optional[float] = None,
) -> Dict[str, Any]:
    d_bar = max(0.0, float(avg_daily_demand or 0.0))
    sigma = max(0.0, float(demand_std_daily or 0.0))
    lt = max(0.0, float(lead_time_days or 0.0))
    z = max(0.0, float(service_level_z or 1.65))

    safety_stock = z * sigma * math.sqrt(lt) if lt > 0 else 0.0
    reorder_point = (d_bar * lt) + safety_stock

    eoq: Optional[float] = None
    eoq_status = "missing_cost_inputs"
    if (
        annual_demand is not None and annual_demand > 0
        and order_setup_cost is not None and order_setup_cost > 0
        and holding_cost_per_unit_year is not None and holding_cost_per_unit_year > 0
    ):
        eoq = round(math.sqrt((2.0 * float(annual_demand) * float(order_setup_cost)) / float(holding_cost_per_unit_year)), 1)
        eoq_status = "calculated"

    return {
        "inventory_protection_safety_stock": round(safety_stock, 1),
        "smart_restock_reorder_point": round(reorder_point, 1),
        "eoq": eoq,
        "eoq_status": eoq_status,
        "inputs": {
            "avg_daily_demand": round(d_bar, 3),
            "demand_std_daily": round(sigma, 3),
            "lead_time_days": lt,
            "service_level_z": z,
        },
        "labels": {
            "safety_stock": FRIENDLY_LABELS["safety_stock"],
            "reorder_point": FRIENDLY_LABELS["reorder_point"],
        },
    }


def ledger_one_currency(ledger: Any, prefer: str = "TRY") -> tuple:
    """Hand-entered records that can be added up: (records, their currency, how many others are left out).

    Amounts in different currencies are never summed. The preferred currency wins if any record uses it, else the most used one.
    """
    rows = [x for x in (ledger or []) if isinstance(x, dict)]
    prefer = str(prefer or "TRY").upper()
    if not rows:
        return [], prefer, 0
    codes = [str(x.get("currency") or prefer).upper() for x in rows]
    pick = prefer if prefer in codes else max(sorted(set(codes)), key=codes.count)
    kept = [x for x, c in zip(rows, codes) if c == pick]
    return kept, pick, len(rows) - len(kept)


def compute_abc_pareto(sku_revenues: List[Dict[str, Any]]) -> Dict[str, Any]:
    cleaned = [
        {"sku": str(r.get("sku") or "UNKNOWN"), "revenue": max(0.0, float(r.get("revenue") or 0.0))}
        for r in (sku_revenues or [])
    ]
    cleaned.sort(key=lambda x: x["revenue"], reverse=True)
    total_rev = sum(x["revenue"] for x in cleaned)
    if total_rev <= 0 or not cleaned:
        return {
            "label": FRIENDLY_LABELS["abc_pareto"]["customer_label"],
            "status": "insufficient_data",
            "total_revenue": 0.0,
            "top_20_pct_revenue_share": None,
            "items": [],
        }

    cum = 0.0
    classified = []
    for item in cleaned:
        cum += item["revenue"]
        share_cum = (cum / total_rev) * 100.0
        tier = "A" if share_cum <= 80.0 else ("B" if share_cum <= 95.0 else "C")
        classified.append({
            **item,
            "revenue_share_pct": round((item["revenue"] / total_rev) * 100.0, 2),
            "cumulative_pct": round(share_cum, 2),
            "abc_tier": tier,
        })

    top_n = max(1, math.ceil(len(classified) * 0.20))
    top_share = round(sum(x["revenue"] for x in classified[:top_n]) / total_rev * 100.0, 1)
    return {
        "label": FRIENDLY_LABELS["abc_pareto"]["customer_label"],
        "technical_name": FRIENDLY_LABELS["abc_pareto"]["technical_name"],
        "status": "computed",
        "total_revenue": round(total_rev, 2),
        "top_20_pct_revenue_share": top_share,
        "counts": {
            "A": sum(1 for x in classified if x["abc_tier"] == "A"),
            "B": sum(1 for x in classified if x["abc_tier"] == "B"),
            "C": sum(1 for x in classified if x["abc_tier"] == "C"),
        },
        "items": classified[:50],
    }


# ─────────────────────────────────────────────
# 3. CUSTOMER LOYALTY (RFM), CONTRIBUTION MARGIN, BREAK-EVEN, ANOMALIES & WHAT-IF
# ─────────────────────────────────────────────

def compute_rfm_loyalty(customers: List[commerce_model.NormalizedCustomer]) -> Dict[str, Any]:
    if not customers:
        return {
            "label": FRIENDLY_LABELS["rfm"]["customer_label"],
            "technical_name": FRIENDLY_LABELS["rfm"]["technical_name"],
            "status": "insufficient_data",
            "warning_note": "RFM segments describe historical purchase cadence/spend and are NOT validated churn probabilities.",
            "segments": {},
        }
    champions = loyal = new_or_occasional = at_risk_descriptive = 0
    for c in customers:
        if c.orders_count >= 3 and c.total_spent >= 150:
            champions += 1
        elif c.orders_count >= 2:
            loyal += 1
        elif c.orders_count == 1:
            new_or_occasional += 1
        else:
            at_risk_descriptive += 1
    total = len(customers)
    repeat = sum(1 for c in customers if c.orders_count >= 2)
    return {
        "label": FRIENDLY_LABELS["rfm"]["customer_label"],
        "technical_name": FRIENDLY_LABELS["rfm"]["technical_name"],
        "status": "computed",
        "total_customers": total,
        "repeat_customer_rate_pct": round((repeat / total) * 100.0, 1) if total else None,
        "avg_ltv": round(sum(c.total_spent for c in customers) / total, 2) if total else None,
        "segments": {
            "high_frequency_high_spend": champions,
            "repeat_buyers": loyal,
            "single_order_buyers": new_or_occasional,
            "zero_order_leads": at_risk_descriptive,
        },
        "statistical_caveat": "RFM segments reflect observed frequency and spend tiers only — NOT trained churn probabilities.",
    }


def detect_anomalies(series: List[float], z_threshold: float = 2.5) -> Dict[str, Any]:
    vals = [float(x or 0.0) for x in (series or [])]
    if len(vals) < 7:
        return {"status": "insufficient_history", "anomalies": []}
    mean = sum(vals) / len(vals)
    std = _safe_std(vals)
    if std <= 0:
        return {"status": "stable_zero_variance", "mean": round(mean, 2), "std": 0.0, "anomalies": []}
    out = []
    for idx, v in enumerate(vals):
        z = (v - mean) / std
        if abs(z) >= z_threshold:
            out.append({"period_index": idx, "value": round(v, 2), "z_score": round(z, 2), "direction": "spike" if z > 0 else "drop"})
    return {"status": "evaluated", "mean": round(mean, 2), "std": round(std, 2), "anomalies": out}


def run_what_if_scenario(
    *,
    unit_price: float,
    unit_cost: Optional[float],
    variable_cost_per_order: float,
    fixed_monthly_costs: float,
    price_change_pct: float = 0.0,
    conversion_change_pct: float = 0.0,
    baseline_units: int = 100,
) -> Dict[str, Any]:
    if unit_cost is None:
        return {
            "label": FRIENDLY_LABELS["scenario"]["customer_label"],
            "status": "unknown_unit_cost",
            "warning": "Cannot compute true product profit or break-even without known unit COGS (missing cost is never treated as 0).",
        }
    adj_price = max(0.01, float(unit_price) * (1.0 + float(price_change_pct) / 100.0))
    adj_units = max(0, int(round(baseline_units * (1.0 + float(conversion_change_pct) / 100.0))))
    contrib_per_unit = adj_price - float(unit_cost) - float(variable_cost_per_order or 0.0)
    contrib_margin_pct = round((contrib_per_unit / adj_price) * 100.0, 2) if adj_price > 0 else 0.0
    break_even_units = math.ceil(fixed_monthly_costs / contrib_per_unit) if contrib_per_unit > 0 else None
    projected_operating_profit = round((contrib_per_unit * adj_units) - float(fixed_monthly_costs or 0.0), 2)
    return {
        "label": FRIENDLY_LABELS["scenario"]["customer_label"],
        "technical_name": FRIENDLY_LABELS["scenario"]["technical_name"],
        "status": "simulated",
        "adjusted_unit_price": round(adj_price, 2),
        "simulated_units": adj_units,
        "contribution_margin_per_unit": round(contrib_per_unit, 2),
        "contribution_margin_pct": contrib_margin_pct,
        "break_even_units": break_even_units,
        "projected_operating_profit": projected_operating_profit,
        "confounding_warning": "Pricing scenario outputs assume demand response inputs cleanly isolate confounding variables (seasonality, ad spend, competitor promos) and are non-causal estimates.",
    }


def evaluate_snapshot_suite(
    snapshot: commerce_model.NormalizedChannelSnapshot,
    *,
    daily_revenues: Optional[List[float]] = None,
    lead_time_days: float = 14.0,
    fixed_monthly_costs: float = 0.0,
) -> Dict[str, Any]:
    """Run deterministic IE analytics end-to-end over a normalized commerce snapshot."""
    # Aggregate revenue per SKU + check COGS coverage
    sku_rev: Dict[str, float] = {}
    known_cost_lines = 0
    total_lines = 0
    total_net_rev = 0.0
    total_refunds = 0.0
    unfulfilled = 0
    for o in snapshot.orders:
        total_net_rev += o.net_revenue
        total_refunds += o.refund_amount
        if o.fulfillment_status not in ("fulfilled", "restocked"):
            unfulfilled += 1
        for li in o.line_items:
            total_lines += 1
            if li.cost_known:
                known_cost_lines += 1
            sku_rev[li.sku] = sku_rev.get(li.sku, 0.0) + (li.unit_price * li.quantity - li.discount_amount)

    abc = compute_abc_pareto([{"sku": k, "revenue": v} for k, v in sku_rev.items()])
    rfm = compute_rfm_loyalty(snapshot.customers)
    series = daily_revenues if daily_revenues is not None else [o.net_revenue for o in snapshot.orders]
    forecast = forecast_sales_outlook(series)
    anomalies = detect_anomalies(series)
    d_avg = (sum(series) / len(series)) if series else 0.0
    inv_ctrl = compute_inventory_controls(
        avg_daily_demand=d_avg / 50.0 if d_avg > 0 else 0.0,
        demand_std_daily=_safe_std(series) / 50.0 if series else 0.0,
        lead_time_days=lead_time_days,
    )
    fulfillment_bottleneck = {
        "total_orders": len(snapshot.orders),
        "unfulfilled_orders": unfulfilled,
        "unfulfilled_rate_pct": round((unfulfilled / len(snapshot.orders)) * 100.0, 1) if snapshot.orders else None,
        "refund_rate_pct": round((total_refunds / max(0.01, total_net_rev + total_refunds)) * 100.0, 1) if snapshot.orders else None,
    }
    cogs_coverage_pct = round((known_cost_lines / total_lines) * 100.0, 1) if total_lines else None
    return {
        "generated_at": _now_iso(),
        "platform": snapshot.platform,
        "shop_domain": snapshot.shop_domain,
        "friendly_labels": FRIENDLY_LABELS,
        "data_quality": {
            "orders_count": len(snapshot.orders),
            "products_count": len(snapshot.products),
            "customers_count": len(snapshot.customers),
            "cogs_line_coverage_pct": cogs_coverage_pct,
        },
        "sales_outlook": forecast,
        "customer_loyalty": rfm,
        "inventory_controls": inv_ctrl,
        "product_priorities_abc": abc,
        "fulfillment_and_leakage": fulfillment_bottleneck,
        "anomaly_detection": anomalies,
        "pricing_opportunities": {
            "label": FRIENDLY_LABELS["pricing"]["customer_label"],
            "status": "requires_controlled_price_test",
            "confounding_variables": ["seasonality", "paid ad spend shifts", "bundle/discount promotions", "stockouts"],
            "note": "OPS never infers causal price elasticity from observational correlations alone.",
        },
    }


# ─────────────────────────────────────────────
# 4. CONTINUOUS ANALYTICAL IMPROVEMENT (SECTION 14)
# ─────────────────────────────────────────────

def log_model_prediction(
    db: Any,
    *,
    user_email: str,
    shop_domain: str,
    model_name: str,
    model_version: str,
    metric_name: str,
    predicted_value: float,
    horizon_days: int = 30,
    confidence: str = "Medium",
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    email = (user_email or "").strip().lower()
    pred_id = "PRED-" + hashlib.sha1(f"{email}::{model_name}::{metric_name}::{_now_iso()}".encode()).hexdigest()[:12]
    rec = {
        "prediction_id": pred_id,
        "user_email": email,
        "shop_domain": shop_domain,
        "model_name": model_name,
        "model_version": model_version,
        "metric_name": metric_name,
        "horizon_days": int(horizon_days),
        "predicted_value": float(predicted_value),
        "actual_value": None,
        "mae": None,
        "rmse": None,
        "wape": None,
        "confidence": confidence,
        "metadata": metadata or {},
        "evaluated_at": None,
        "created_at": _now_iso(),
    }
    _MEM_PREDICTIONS.setdefault(email, []).append(rec)
    if db is not None:
        try:
            db.table("model_predictions").insert({
                "id": pred_id,  # the column has no default; without it no prediction was ever stored
                "user_email": email,
                "shop_domain": shop_domain,
                "model_name": model_name,
                "model_version": model_version,
                "metric_name": metric_name,
                "horizon_days": int(horizon_days),
                "predicted_value": float(predicted_value),
                "confidence": confidence,
                "metadata": {"prediction_id": pred_id, **(metadata or {})},
            }).execute()
        except Exception:
            pass
    return dict(rec)


def evaluate_prediction_outcome(
    db: Any,
    *,
    user_email: str,
    prediction_id: str,
    actual_value: float,
) -> Dict[str, Any]:
    email = (user_email or "").strip().lower()
    bucket = _MEM_PREDICTIONS.get(email, [])
    rec = next((p for p in bucket if p.get("prediction_id") == prediction_id), None)
    if not rec:
        raise ValueError("Prediction record not found for this merchant.")
    metrics = compute_forecast_metrics([float(actual_value)], [float(rec["predicted_value"])])
    rec["actual_value"] = float(actual_value)
    rec["mae"] = metrics["mae"]
    rec["rmse"] = metrics["rmse"]
    rec["wape"] = metrics["wape"]
    rec["evaluated_at"] = _now_iso()
    drift_flag = bool(metrics["wape"] is not None and metrics["wape"] > 35.0)
    rec["drift_detected"] = drift_flag
    return dict(rec)


def evaluate_model_promotion_gate(
    baseline_wape: Optional[float],
    candidate_wape: Optional[float],
    sample_count: int,
    min_improvement_pct: float = 2.0,
) -> Dict[str, Any]:
    """Never automatically replace a model solely because a newer model exists."""
    if baseline_wape is None or candidate_wape is None or sample_count < 14:
        return {
            "promote": False,
            "reason": "Insufficient validated evaluation samples (minimum 14 evaluated predictions required).",
        }
    gain = float(baseline_wape) - float(candidate_wape)
    if gain >= min_improvement_pct:
        return {"promote": True, "wape_improvement_pct": round(gain, 2), "reason": "Validated holdout improvement meets promotion threshold."}
    return {"promote": False, "wape_improvement_pct": round(gain, 2), "reason": "Candidate does not clear minimum validated error improvement threshold."}


def profit_lines(lp: Dict[str, Any], cur: str, lang: str, pick: Any) -> List[Dict[str, Any]]:
    """Each amount of the statement, to the cent, with what it rests on. `basis`: exact, estimated, partly_estimated or unknown."""
    p, cfg = lp.get("pnl") or {}, lp.get("config") or {}
    cash = lambda v: f"{fmt_num(v, lang, 2)} {cur}"
    num = lambda key: float(p.get(key) or 0)
    cogs, guess, lost = num("total_cogs"), p.get("cogs_estimated"), num("cogs_lost")
    fees, assumed = num("total_gateway"), p.get("fees_assumed")
    ship, ship_guess, ship_none = num("total_shipping"), num("shipping_assumed"), int(num("shipping_unknown_orders"))
    ads = p.get("ad_spend")
    share = lambda part, whole: "exact" if part <= 0 else "estimated" if part >= whole - 0.01 else "partly_estimated"
    rate, pct, fixed = fmt_num(cfg.get("default_cogs_pct") or 0, lang, 0), fmt_num(cfg.get("gateway_fee_pct") or 0, lang, 1), fmt_num(cfg.get("gateway_fee_fixed") or 0, lang, 2)
    say: List[List[str]] = [[], [], [], []]
    if guess is None:
        say[0].append(pick("Kaynağı bu özette belirtilmemiş.", "This summary does not state where it comes from.", "Die Herkunft ist hier nicht angegeben."))
    elif guess > 0:
        say[0].append(pick(f"{cash(guess)} kadarı tahmin: maliyeti girilmemiş ürünlerde satış fiyatının %{rate} kadarı alındı.", f"{cash(guess)} is an estimate: {rate}% of the price for products without a cost.", f"{cash(guess)} sind geschätzt: {rate} % des Preises bei Produkten ohne Kosten."))
    if lost > 0:
        say[0].append(pick(f"{cash(lost)} kadarı iade edilip stoğa dönmeyen ürünlerin maliyeti.", f"{cash(lost)} is the cost of refunded goods that did not come back.", f"{cash(lost)} sind Kosten erstatteter Ware, die nicht zurückkam."))
    if num("restock_unknown_orders") > 0:
        say[0].append(pick("Bazı iadelerde ürünün stoğa dönüp dönmediği bilinmiyor.", "For some refunds it is unknown whether the goods came back.", "Bei einigen Erstattungen ist der Rücklauf unbekannt."))
    if ship_guess > 0:
        say[1].append(pick(f"{cash(ship_guess)} kadarı tahmin: gerçek kargo maliyetin bilinmediği için müşterinin ödediği ücret alındı.", f"{cash(ship_guess)} is an estimate: what the buyer paid, as your real cost is unknown.", f"{cash(ship_guess)} sind geschätzt: der vom Käufer gezahlte Betrag, da Ihre Kosten unbekannt sind."))
    if ship_none:
        say[1].append(pick(f"{ship_none} siparişte kargo maliyeti bilinmiyor ve düşülmedi.", f"For {ship_none} orders the shipping cost is unknown and not deducted.", f"Bei {ship_none} Bestellungen sind die Versandkosten unbekannt und nicht abgezogen."))
    if assumed is not None and assumed > 0:
        say[2].append(pick(f"{cash(assumed)} kadarı tahmin: kâr ayarlarındaki oran, %{pct} + sipariş başına {fixed} {cur}.", f"{cash(assumed)} is an estimate at the rate in the profit settings, {pct}% + {fixed} {cur} per order.", f"{cash(assumed)} sind geschätzt, Satz laut Gewinneinstellungen: {pct} % + {fixed} {cur} je Bestellung."))
    if num("fees_stated") > 0:
        say[2].append(pick(f"{cash(num('fees_stated'))} Shopify'ın bildirdiği gerçek kesinti.", f"{cash(num('fees_stated'))} is what Shopify says it kept.", f"{cash(num('fees_stated'))} hat Shopify als Gebühr genannt."))
    if ads is None:
        say[3].append(pick("Reklam harcamasının bir kısmı okunamadı, bu yüzden katkı kârı da bilinmiyor.", "Part of the ad spend could not be read, so contribution profit is unknown too.", "Ein Teil der Werbekosten war nicht lesbar, daher ist auch der Deckungsbeitrag unbekannt."))
    elif not ads:
        say[3].append(pick("Okunan reklam harcaması yok. Bağlı olmayan bir reklam hesabının harcaması burada görünmez.", "No ad spend was read. Spending in an ad account that is not connected is not shown here.", "Keine Werbekosten gelesen. Ausgaben eines nicht verbundenen Kontos erscheinen hier nicht."))
    out = [("gross_revenue", p.get("gross_revenue"), "exact", []), ("refunds", p.get("refunded_amount"), "exact", []), ("net_sales", p.get("net_sales"), "exact", []),
           ("product_costs", p.get("total_cogs"), "unknown" if guess is None else "partly_estimated" if num("restock_unknown_orders") and guess <= 0 else share(guess, cogs), say[0]),
           ("shipping", p.get("total_shipping"), "unknown" if ship_none and ship <= 0 else "partly_estimated" if ship_none else share(ship_guess, ship), say[1]),
           ("payment_fees", p.get("total_gateway"), "unknown" if assumed is None else share(assumed, fees), say[2]),
           ("ads", ads, "unknown" if not ads else "exact", say[3])]
    weak = any(row[2] != "exact" for row in out[3:6])
    out.append(("contribution", p.get("net_profit"), "unknown" if p.get("net_profit") is None else "estimated" if weak else "exact", []))
    return [{"key": key, "amount": None if amount is None else round(float(amount), 2), "basis": basis, "notes": notes} for key, amount, basis, notes in out]


def build_domain_insight_interpretation(
    domain: str,
    *,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    ads_summary: Optional[Dict[str, Any]] = None,
    ledger_items: Optional[List[Dict[str, Any]]] = None,
    lang: str = "en",
) -> Dict[str, Any]:
    """
    Deterministic interpretation layer for Insights screens (UX-209 .. UX-218).
    Produces honest 'What happened / Why it matters / Recommended action / How calculated'
    without ever inventing metrics or hiding insufficient-history limitations.
    """
    l = (lang or "en").strip().lower()
    if l not in ("tr", "en", "de"):
        l = "en"

    def pick(tr: str, en: str, de: str) -> str:
        return tr if l == "tr" else (de if l == "de" else en)

    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    skus = lp.get("skus") or []
    customers = lp.get("customers") or []
    # The payload lists only the top spenders; the summary holds the real count.
    customers_total = int((lp.get("ltv_summary") or {}).get("total_unique_customers") or len(customers))
    connected = bool(lp.get("connected"))
    cust_auth_ok = lp.get("customers_auth_ok")
    tx = (tax_summary or {}).get("calculations") or {}
    tx_prof = (tax_summary or {}).get("profile") or {}
    ads = ads_summary or {}
    ledger = ledger_items or []

    # Compute SKU ABC & Inventory summaries deterministically if SKUs present
    sku_rev_list = [
        {"sku": str(s.get("sku") or s.get("title") or "SKU"), "revenue": float(s.get("gross_revenue") or s.get("net_sales") or s.get("revenue") or 0)}
        for s in skus
    ]
    abc = compute_abc_pareto(sku_rev_list)
    demand_series = [float(d.get("revenue") or 0) for d in (lp.get("demand_forecast") or {}).get("daily_actuals", [])]
    forecast = forecast_sales_outlook(demand_series, horizon_days=30)
    anomalies = detect_anomalies(demand_series)

    est_skus = int(lp.get("estimated_sku_count") or 0)
    crit_skus = int(lp.get("critical_stock_skus") or 0)
    oos_skus = int(lp.get("out_of_stock_skus") or 0)
    net_sales = pnl.get("net_sales")
    net_profit = pnl.get("net_profit")
    margin_pct = pnl.get("net_margin_pct")
    cur = str(lp.get("currency") or tx_prof.get("currency") or "TRY")

    if domain == "financial":
        if not (connected and net_sales is not None):
            ledger, cur, _ = ledger_one_currency(ledger, cur)
        manual_inc = sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "income")
        manual_exp = sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "expense")
        if connected and net_sales is not None:
            return {
                "domain": domain,
                "screen_id": "UX-209",
                "title": pick("Finans", "Finance", "Finanzen"),
                "data_state": "live" if est_skus == 0 else "estimated",
                "what_happened": pick(
                    f"Mağazan {fmt_sum(net_sales, lang)} {cur} net satış yaptı, sana {fmt_sum(net_profit, lang)} {cur} katkı kârı kaldı (marj %{fmt_num(margin_pct, lang, 1)}).",
                    f"Your connected store shows {fmt_sum(net_sales, lang)} {cur} net sales and {fmt_sum(net_profit, lang)} {cur} contribution profit ({fmt_num(margin_pct, lang, 1)}% margin).",
                    f"Im verbundenen Shop wurden {fmt_sum(net_sales, lang)} {cur} Nettoumsatz und {fmt_sum(net_profit, lang)} {cur} Deckungsbeitrag ({fmt_num(margin_pct, lang, 1)}% Marge) berechnet.",
                ),
                "why_it_matters": pick(
                    "Ciro büyük görünse de senin olan, iade, ürün maliyeti, kargo, komisyon ve reklam düşüldükten sonra kalandır.",
                    "Sales can look large, but what is yours is what remains after refunds, product cost, shipping, fees and ads.",
                    "Der Umsatz wirkt groß, aber Ihnen gehört nur, was nach Retouren, Warenkosten, Versand, Gebühren und Werbung bleibt.",
                ),
                "recommended_action": pick(
                    f"{est_skus} ürünün maliyeti tahmini. Gerçek alış maliyetini girersen kâr hesabın daha güvenilir olur." if est_skus > 0 else "En büyük gider kalemini her ay gözden geçir, en kârlı kanalındaki marjı koru.",
                    f"The cost of {est_skus} product(s) is an estimate. Enter what you really pay to make your profit more reliable." if est_skus > 0 else "Review your biggest cost every month and protect the margin on your most profitable channel.",
                    f"Bei {est_skus} Produkt(en) sind die Kosten geschätzt. Tragen Sie den echten Einkaufspreis ein." if est_skus > 0 else "Prüfen Sie monatlich den größten Kostenblock und sichern Sie die Marge Ihres besten Kanals.",
                ),
                "how_calculated": {
                    "formula": pick(
                        "Katkı kârı = net satış − ürün maliyeti − kargo − ödeme komisyonu − reklam. Net satışta indirimler ve iadeler zaten düşülmüştür. Kira, maaş ve vergi dahil değildir.",
                        "Contribution profit = net sales − product cost − shipping − payment fees − ads. Discounts and refunds are already taken off net sales. Rent, salaries and tax are not included.",
                        "Deckungsbeitrag = Nettoumsatz − Warenkosten − Versand − Zahlungsgebühren − Werbung. Rabatte und Retouren sind im Nettoumsatz schon abgezogen. Miete, Gehälter und Steuern sind nicht enthalten.",
                    ),
                    "cogs_note": pick(
                        f"Kataloğundaki {est_skus} ürün ve seçeneğin gerçek maliyeti girilmemiş. Aşağıdaki kalemler yalnız satılanları kapsar." if est_skus > 0 else "Tüm ürünlerin maliyeti senin girdiğin veya mağazandan gelen değerdir.",
                        f"{est_skus} products and variants in your catalogue have no real cost yet. The lines below cover only what was sold." if est_skus > 0 else "Every product cost was entered by you or came from your store.",
                        f"Für {est_skus} Produkte und Varianten im Katalog fehlen echte Kosten. Die Posten unten betreffen nur Verkauftes." if est_skus > 0 else "Alle Produktkosten stammen von Ihnen oder aus Ihrem Shop.",
                    ),
                    "currency": cur, "sales_window_days": lp.get("sales_window_days"), "read_at": lp.get("freshness_at"),
                    "lines": profit_lines(lp, cur, lang, pick),
                },
                "reliability": "High" if est_skus == 0 else "Medium",
                "metrics": {"net_sales": net_sales, "net_profit": net_profit, "margin_pct": margin_pct, "manual_ledger_entries": len(ledger), "currency": cur},
            }
        return {
            "domain": domain,
            "screen_id": "UX-209",
            "title": pick("Finans", "Finance", "Finanzen"),
            "data_state": "manual" if ledger else "unavailable",
            "what_happened": pick(
                f"Defterinde elle girdiğin {len(ledger)} kayıt var (Gelir: {fmt_num(manual_inc, lang)}, Gider: {fmt_num(manual_exp, lang)})." if ledger else "Henüz mağaza siparişi veya elle girilmiş bir gelir gider kaydı yok.",
                f"You entered {len(ledger)} records yourself (Income: {fmt_num(manual_inc, lang)}, Expense: {fmt_num(manual_exp, lang)})." if ledger else "There are no store orders and no income or expense records yet.",
                f"{len(ledger)} manuelle Buchungen vorhanden (Einnahmen: {fmt_num(manual_inc, lang)}, Ausgaben: {fmt_num(manual_exp, lang)})." if ledger else "Es gibt noch keine Shop-Bestellungen und keine eigenen Buchungen.",
            ),
            "why_it_matters": pick(
                "Satış ve maliyet bilinmeden kâr hesaplanamaz. OPS eksik bilgiyi sıfır saymaz, bilinmiyor olarak gösterir.",
                "Profit cannot be worked out without sales and costs. OPS shows missing figures as unknown, never as zero.",
                "Ohne Umsatz und Kosten lässt sich kein Gewinn berechnen. OPS zeigt Fehlendes als unbekannt, nie als null.",
            ),
            "recommended_action": pick(
                "Ayarlar › Mağaza Bağlantıları bölümünden mağazanı bağla veya ilk gelir gider kaydını ekle.",
                "Connect your Shopify store in Settings › Store Connections or add your first income/expense record.",
                "Verbinden Sie Ihren Shopify-Shop unter Einstellungen › Shop-Verbindungen oder erfassen Sie Ihren ersten Eintrag.",
            ),
            "how_calculated": {"formula": pick("Net bakiye = girdiğin gelir − girdiğin gider. Eksik kayıtlar hesaba katılmaz.", "Net balance = income you entered − expenses you entered. Missing records are left out.", "Saldo = erfasste Einnahmen − erfasste Ausgaben. Fehlende Buchungen bleiben außen vor.")},
            "reliability": "Manual" if ledger else "Insufficient Data",
            "metrics": {"manual_income": round(manual_inc, 2), "manual_expense": round(manual_exp, 2), "manual_net": round(manual_inc - manual_exp, 2), "currency": cur},
        }

    if domain in ("product", "inventory"):
        shelf = (lp.get("stock_watch") or {}).get("stocked") if domain == "inventory" else None  # gift cards, drafts and typed-in lines stand on no shelf
        return _stock_or_product_insight(domain, skus, abc, crit_skus, oos_skus, est_skus, total=int(shelf or lp.get("sku_count") or 0), products=int(lp.get("product_count") or 0), unknown=int((lp.get("stock_watch") or {}).get("unknown") or 0), lang=lang, pick=pick)

    if domain == "customer":
        return {
            "domain": domain,
            "screen_id": "UX-212",
            "title": pick("Müşteriler", "Customers", "Kunden"),
            "data_state": "unavailable" if cust_auth_ok is False else ("live" if customers else "unavailable"),
            "what_happened": pick(
                "Mağazan müşteri verisi iznini vermedi veya iznin süresi doldu, bu yüzden müşteri verisi okunamıyor." if cust_auth_ok is False else (f"{fmt_num(customers_total, lang)} müşterin sipariş sıklığına göre gruplandı." if customers else "Henüz müşteri verisi yok."),
                "Your store has not granted access to customer data, or the permission expired, so customers cannot be read." if cust_auth_ok is False else (f"Your {fmt_num(customers_total, lang)} customers are grouped by how often they order." if customers else "There is no customer data yet."),
                "Ihr Shop hat den Zugriff auf Kundendaten nicht erteilt oder er ist abgelaufen, daher sind keine Kundendaten lesbar." if cust_auth_ok is False else (f"Ihre {fmt_num(customers_total, lang)} Kunden sind nach Bestellhäufigkeit gruppiert." if customers else "Es gibt noch keine Kundendaten."),
            ),
            "why_it_matters": pick(
                "Geri dönen müşteri yeni müşteriden ucuza gelir. Gruplar geçmiş siparişleri anlatır, kimin ayrılacağını tahmin etmez.",
                "A returning customer costs less than a new one. The groups describe past orders; they do not predict who will leave.",
                "Wiederkehrende Kunden kosten weniger als neue. Die Gruppen beschreiben vergangene Bestellungen, keine Abwanderungsprognose.",
            ),
            "recommended_action": pick(
                "Ayarlar › Mağaza Bağlantıları bölümünden mağaza bağlantını yenile ve müşteri iznini onayla." if cust_auth_ok is False else "Bir kez alışveriş yapan müşterilerine ikinci siparişe özel bir teklif gönder.",
                "Renew your store connection in Settings › Store Connections and approve customer access." if cust_auth_ok is False else "Send customers who bought once an offer for their second order.",
                "Erneuern Sie die Shop-Verbindung unter Einstellungen › Shop-Verbindungen und erlauben Sie Kundendaten." if cust_auth_ok is False else "Senden Sie Einmalkäufern ein Angebot für die zweite Bestellung.",
            ),
            "how_calculated": {"formula": pick("Müşteriler sipariş sayısına ve toplam harcamaya göre gruplanır. Kişisel bilgi kullanılmaz, tahmin yapılmaz.", "Customers are grouped by number of orders and total spend. No personal details are used and nothing is predicted.", "Kunden werden nach Bestellzahl und Gesamtausgaben gruppiert. Ohne persönliche Daten, ohne Prognose.")},
            "reliability": "Restricted" if cust_auth_ok is False else ("High" if customers else "Insufficient Data"),
            "metrics": {"customers_count": customers_total, "customers_auth_ok": cust_auth_ok},
        }

    if domain == "forecasting":
        return {
            "domain": domain,
            "screen_id": "UX-215",
            "title": pick("Satış Tahmini", "Sales Forecast", "Umsatzprognose"),
            "data_state": "estimated" if forecast.get("status") == "validated" else "unavailable",
            "what_happened": pick(
                f"Önümüzdeki günlerde günde ortalama {fmt_num(forecast.get('projected_daily_avg'), lang)} {cur} satış bekleniyor. Aynı yöntem geçmiş günlerde ortalama %{fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)} yanıldı." if forecast.get("status") == "validated" else f"Güvenilir bir tahmin için en az 14 günlük satış gerekiyor. Şu an {forecast.get('days_available', 0)} gün var.",
                f"Expect about {fmt_num(forecast.get('projected_daily_avg'), lang)} {cur} in sales a day. On past days the same method was off by {fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)}% on average." if forecast.get("status") == "validated" else f"A reliable forecast needs at least 14 days of sales. There are {forecast.get('days_available', 0)} so far.",
                f"Erwartet werden rund {fmt_num(forecast.get('projected_daily_avg'), lang)} {cur} Umsatz pro Tag. An vergangenen Tagen lag die Methode im Schnitt {fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)} % daneben." if forecast.get("status") == "validated" else f"Für eine verlässliche Prognose sind mindestens 14 Verkaufstage nötig, vorhanden sind {forecast.get('days_available', 0)}.",
            ),
            "why_it_matters": pick(
                "Tahmin geçmiş günler üzerinde sınanır ve ne kadar yanıldığı açıkça gösterilir. Satışsız günler de hesaba katılır.",
                "The forecast is tested on past days and its error is shown openly. Days without sales count too.",
                "Die Prognose wird an vergangenen Tagen geprüft und ihr Fehler offen gezeigt. Tage ohne Umsatz zählen mit.",
            ),
            "recommended_action": pick(
                "Stok ve reklam bütçeni bu aralığın alt sınırına göre planla, satış geldikçe artır.",
                "Plan stock and ad budget for the low end of the range and add more as sales come in.",
                "Planen Sie Lager und Werbebudget nach dem unteren Rand der Spanne und erhöhen Sie mit dem Umsatz.",
            ),
            "how_calculated": forecast,
            "anomalies": anomalies,
            "reliability": forecast.get("confidence", "Low"),
            "metrics": forecast,
        }

    if domain == "tax":
        gap = float(tx.get("reserve_gap") or 0)
        due = float(tx.get("estimated_tax_due") or 0)
        saved = float(tx_prof.get("reserve_saved") or 0)
        pct = round((saved / due) * 100.0, 1) if due > 0 else None
        return {
            "domain": domain,
            "screen_id": "UX-217",
            "title": pick("Vergi Kasası", "Tax Vault", "Steuertresor"),
            "data_state": "estimated" if due > 0 else "unavailable",
            "what_happened": pick(
                f"Tahmini vergin {fmt_sum(due, lang)} {cur}. Bunun için {fmt_sum(saved, lang)} {cur} ayırdın, {fmt_sum(gap, lang)} {cur} eksik." if due > 0 else "Seçtiğin ülke için henüz tahmini vergi hesaplanmadı.",
                f"Your estimated tax is {fmt_sum(due, lang)} {cur}. You set aside {fmt_sum(saved, lang)} {cur}, so {fmt_sum(gap, lang)} {cur} is missing." if due > 0 else "No estimated tax has been worked out for your country yet.",
                f"Geschätztes Steuerziel {fmt_sum(due, lang)} {cur}, reserviert {fmt_sum(saved, lang)} {cur} (offene Lücke: {fmt_sum(gap, lang)} {cur})." if due > 0 else "Noch keine geschätzte Steuerlast für das aktive Steuergebiet berechnet.",
            ),
            "why_it_matters": pick(
                "Kasandaki paranın bir kısmı vergi dairesine ait. Ayırmazsan ödeme günü geldiğinde nakit sıkışır. Bu bir tahmindir, mali müşavir görüşünün yerini tutmaz.",
                "Setting aside tax reserves prevents spending money owed to tax authorities. Estimates depend on configured jurisdiction and are not formal legal/tax advice.",
                "Steuerrücklagen verhindern Cashflow-Engpässe bei Fälligkeit (Schätzung auf Basis Ihrer Angaben, keine Steuerberatung).",
            ),
            "recommended_action": pick(
                f"Vergi kasana {fmt_sum(gap, lang)} {cur} daha ayır ve ödeme tarihlerini kontrol et." if gap > 0 else "Ülkeni ve vergi oranını profilinde güncel tut.",
                f"Set aside another {fmt_sum(gap, lang)} {cur} in your Tax Vault and check the payment dates." if gap > 0 else "Keep your country and tax rate up to date in your profile.",
                f"Legen Sie {fmt_sum(gap, lang)} {cur} in Ihren Tax Vault zurück und prüfen Sie die Fristen." if gap > 0 else "Überprüfen Sie Steuergebiet und Steuersatzannahmen.",
            ),
            "how_calculated": {
                "jurisdiction": tx_prof.get("country") or tx_prof.get("jurisdiction") or "TR",
                "tax_year": tx.get("tax_year"),
                "tariff_year": tx.get("tariff_year"),
                "reserve_progress_pct": pct,
                "limitation": pick("Bu bir planlama tahminidir. Beyannameni mali müşavirinle doğrula.", "This is a planning estimate. Check your filings with a licensed accountant.", "Dies ist eine Planungsschätzung. Prüfen Sie Ihre Erklärungen mit einer Steuerberatung."),
            },
            "reliability": "Estimated",
            "metrics": {"estimated_tax_due": tx.get("estimated_tax_due"), "reserve_saved": saved, "reserve_gap": tx.get("reserve_gap"), "reserve_progress_pct": pct, "currency": cur},
        }

    if domain in ("market", "simulator", "reports") and connected and net_sales is not None:
        return _connected_domain_insight(domain, lp, pnl, fmt=lambda v, d=None: fmt_num(v, lang, d), pick=pick, currency=cur)

    total_ad, roas = ads_totals(ads)
    if domain == "marketing":
        spent = total_ad > 0
        # Ads pay off once contribution before ads covers them: break-even ROAS = net sales / contribution before ads.
        before = float(pnl.get("profit_before_ads") or 0)
        need = float(net_sales) / before if connected and net_sales and before > 0 else None
        if not spent:
            what = pick("Henüz reklam harcaması görünmüyor.", "No ad spend has come in yet.", "Es liegen noch keine Werbeausgaben vor.")
            action = pick("Reklam hesabını bağla veya bir kampanya gir; hangi paranın geri döndüğünü göstereyim.", "Connect an ad account or enter a campaign to see which money comes back.", "Verbinden Sie ein Werbekonto oder erfassen Sie eine Kampagne, um die Wirkung zu sehen.")
        elif roas is None:
            what = pick(f"Reklama {fmt_sum(total_ad, lang)} {cur} harcadın. Reklamdan gelen satış bilinmiyor.", f"You spent {fmt_sum(total_ad, lang)} {cur} on ads. The sales they brought in are unknown.", f"Sie haben {fmt_sum(total_ad, lang)} {cur} für Werbung ausgegeben. Der daraus erzielte Umsatz ist unbekannt.")
            action = pick("Kampanyalarının getirdiği satışı ekle ki hangisinin kazandırdığı görünsün.", "Add the sales your campaigns brought in to see which ones pay off.", "Ergänzen Sie den Umsatz je Kampagne, um zu sehen, welche sich lohnt.")
        else:
            what = pick(f"Reklama {fmt_sum(total_ad, lang)} {cur} harcadın. Harcanan her 1 birim ortalama {fmt_num(roas, lang, 2)} birim satış getirdi.", f"You spent {fmt_sum(total_ad, lang)} {cur} on ads. Every 1 spent brought back {fmt_num(roas, lang, 2)} in sales on average.", f"Sie haben {fmt_sum(total_ad, lang)} {cur} für Werbung ausgegeben. Der Umsatz lag im Schnitt beim {fmt_num(roas, lang, 2)}-Fachen der Ausgaben.")
            if need is None:
                action = pick("Bütçeyi artırmadan önce ürünlerinin marjını gir; reklamın kâr bırakıp bırakmadığı böyle anlaşılır.", "Enter your product margins before raising the budget, so you can tell whether ads leave a profit.", "Erfassen Sie Ihre Produktmargen, bevor Sie das Budget erhöhen.")
            elif roas >= need:
                action = pick(f"Ortalamada reklamın kendini karşılıyor: başabaş için {fmt_num(need, lang, 2)} yeterli. Bütçeyi en verimli kampanyada küçük adımlarla artır.", f"On average your ads pay for themselves: {fmt_num(need, lang, 2)} is break-even. Raise the budget in small steps on your best campaign.", f"Im Schnitt trägt sich Ihre Werbung: {fmt_num(need, lang, 2)} reicht zum Break-even. Erhöhen Sie das Budget schrittweise bei der besten Kampagne.")
            else:
                action = pick(f"Başabaş için her 1 {cur} reklamın {fmt_num(need, lang, 2)} {cur} satış getirmesi gerekiyor. En zayıf kampanyanın bütçesini düşür.", f"To break even, every 1 {cur} of ads must bring back {fmt_num(need, lang, 2)} {cur}. Cut the budget of your weakest campaign.", f"Zum Break-even muss jeder 1 {cur} Werbung {fmt_num(need, lang, 2)} {cur} Umsatz bringen. Senken Sie das Budget der schwächsten Kampagne.")
        return {
            "domain": domain, "screen_id": "UX-213", "title": pick("Reklam", "Advertising", "Werbung"),
            "data_state": "live" if spent or connected else "manual",
            "what_happened": what,
            "why_it_matters": pick("Reklam, getirdiği satışın marjı harcamayı karşıladığında kazandırır. Yüksek satış tek başına kâr demek değildir.", "Ads earn money only when the margin on the sales they bring covers the spend. High sales alone are not profit.", "Werbung lohnt sich nur, wenn die Marge des erzielten Umsatzes die Ausgaben deckt."),
            "recommended_action": action,
            "how_calculated": {"formula": pick("Getiri (ROAS) = reklamdan gelen satış ÷ reklam harcaması. Başabaş getirisi = net satış ÷ reklam öncesi katkı kârı.", "Return (ROAS) = sales from ads ÷ ad spend. Break-even return = net sales ÷ contribution profit before ads.", "Rückfluss (ROAS) = Umsatz aus Werbung ÷ Werbeausgaben. Break-even = Nettoumsatz ÷ Deckungsbeitrag vor Werbung.")},
            "reliability": "Medium" if spent else "Insufficient Data",
            "metrics": {"ad_spend": total_ad, "roas": roas, "break_even_roas": round(need, 2) if need else None, "currency": cur},
        }

    # Market, simulator and reports while no store is connected
    screen_map = {
        "market": ("UX-214", pick("Pazar ve Rekabet", "Market", "Markt & Wettbewerb")),
        "simulator": ("UX-216", pick("Senaryo Simülatörü", "What-if Simulator", "Szenario-Simulator")),
        "reports": ("UX-218", pick("Raporlar", "Reports", "Berichte")),
    }
    sid, title = screen_map.get(domain, ("UX-209", domain.title()))
    what = {
        "market": pick("Bağlı mağaza olmadan satış kanalların karşılaştırılamaz.", "Your sales channels cannot be compared until a store is connected.", "Ohne verbundenen Shop lassen sich Ihre Kanäle nicht vergleichen."),
        "simulator": pick("Kendi fiyatını ve maliyetini girerek bir indirimin etkisini hemen görebilirsin.", "Enter your own price and cost to see what a discount would do.", "Geben Sie Preis und Kosten ein, um die Wirkung eines Rabatts zu sehen."),
        "reports": pick(f"Raporun şu an elle girdiğin {len(ledger)} kayda dayanıyor." if ledger else "Henüz rapora girecek bir kayıt yok.", f"Your report currently rests on {len(ledger)} records you entered." if ledger else "There is nothing to put in a report yet.", f"Ihr Bericht beruht derzeit auf {len(ledger)} eigenen Buchungen." if ledger else "Es gibt noch nichts für einen Bericht."),
    }.get(domain, "")
    return {
        "domain": domain,
        "screen_id": sid,
        "title": title,
        "data_state": "live" if connected else "manual",
        "what_happened": what,
        "why_it_matters": pick("Mağazan bağlandığında bu ekran senin siparişlerinle hesaplanır.", "Once your store is connected, this screen is worked out from your own orders.", "Mit verbundenem Shop wird diese Ansicht aus Ihren Bestellungen berechnet."),
        "recommended_action": pick("Ayarlar › Mağaza Bağlantıları bölümünden mağazanı bağla.", "Connect your store in Settings › Store Connections.", "Verbinden Sie Ihren Shop unter Einstellungen › Shop-Verbindungen."),
        "how_calculated": {},
        "reliability": "Insufficient Data",
        "metrics": {"ad_spend": total_ad, "roas": roas, "currency": cur},
    }


def _stock_or_product_insight(domain: str, skus: List[Dict[str, Any]], abc: Dict[str, Any], crit: int, oos: int, est: int, *, total: int = 0, products: int = 0, unknown: int = 0, lang: str, pick: Any) -> Dict[str, Any]:
    """Products answer "what earns?", inventory answers "what runs out?"; both only from the store's own rows."""
    name = lambda s: str(s.get("title") or s.get("sku") or "SKU")
    sold = [s for s in skus if float(s.get("units_sold") or 0) > 0 and s.get("net_profit") is not None]
    low = max(0, crit - oos)
    if domain == "inventory":
        title = pick("Stok", "Inventory", "Bestand")
        # An order quantity is offered only where a sales pace is known.
        urgent = sorted((s for s in skus if float(s.get("daily_velocity") or 0) > 0 and int(s.get("suggested_reorder_qty") or 0) > 0 and s.get("reorder_status") in ("critical", "out_of_stock")), key=lambda s: float(s.get("days_of_stock_left") or 0))
        n = total or len(skus)
        several = bool(products) and products < n  # Shopify counts stock per variant
        what = pick(f"{n} {'varyantının' if several else 'ürününün'} {oos} tanesinin stoku 0, {low} tanesi iki hafta içinde bitebilir.", f"Of your {n} {'variants' if several else 'products'}, {oos} have no stock and {low} may run out within two weeks.", f"Von {n} {'Varianten' if several else 'Produkten'} haben {oos} keinen Bestand und {low} könnten in zwei Wochen ausgehen.")
        if unknown:
            what += pick(f" {unknown} tanesinin stoku takip edilmiyor, adedi bilinmiyor.", f" Stock of {unknown} is not tracked, so it is unknown.", f" Bei {unknown} wird der Bestand nicht erfasst und ist unbekannt.")
        why = pick("Tükenen ürün satış kaybettirir ve reklam parasını boşa harcatır. Fazla stok da paranı rafta bekletir.", "A sold-out product loses sales and wastes ad money. Too much stock leaves your cash on the shelf.", "Ausverkauftes kostet Umsatz und Werbegeld, zu viel Lager bindet Kapital.")
        if urgent:
            u, qty = urgent[0], fmt_num(urgent[0].get("suggested_reorder_qty"), lang)
            action = pick(f"Önce {name(u)} için yaklaşık {qty} adet sipariş ver. Bu, bugünkü satış hızıyla 30 günlük ihtiyacını karşılar.", f"First reorder about {qty} units of {name(u)}. That covers 30 days at today's pace.", f"Bestellen Sie zuerst etwa {qty} Stück {name(u)}. Das deckt 30 Tage beim heutigen Tempo.")
        elif crit:
            action = pick("Stoku azalan ürünler var ama kaç adet gerektiğini söylemeye yetecek satış geçmişi yok. Adedi sen belirle, stokunu Shopify’da kontrol et.", "Some stock is low, but there is not enough sales history to say how many you need. Decide the quantity yourself and check the stock in Shopify.", "Der Bestand ist teils niedrig, für eine Mengenempfehlung fehlen aber Verkäufe. Legen Sie die Menge selbst fest und prüfen Sie den Bestand in Shopify.")
        else:
            action = pick("Acil sipariş gerekmiyor. Tedarik süren 14 günden uzunsa İşletme Hafızası’na yaz.", "Nothing needs reordering right now. If your lead time is over 14 days, plan further ahead.", "Derzeit ist keine Nachbestellung nötig. Planen Sie bei Lieferzeiten über 14 Tagen früher.")
        formula = pick("Stok kaç gün yeter = eldeki adet ÷ günlük ortalama satış. Önerilen sipariş = 30 günlük satış − eldeki adet. 14 günlük sınır ve 30 günlük hedef OPS’un varsayımıdır; öneri için en az 3 sipariş ve 2 haftalık geçmiş gerekir.", "Days of stock = units on hand ÷ average daily sales. Suggested order = 30 days of sales − units on hand. The 14-day line and the 30-day target are OPS assumptions; a suggestion needs at least 3 orders and 2 weeks of history.", "Reichweite = Bestand ÷ Tagesabsatz. Vorschlag = 30 Tagesabsätze − Bestand. Die 14-Tage-Grenze und das 30-Tage-Ziel sind Annahmen von OPS; ein Vorschlag braucht mindestens 3 Bestellungen und 2 Wochen Verlauf.")
    else:
        title = pick("Ürün Kârlılığı", "Product Profitability", "Produktrentabilität")
        what, action = "", ""
        if sold:
            best = max(sold, key=lambda s: float(s["net_profit"]))
            weak = min(sold, key=lambda s: float(s.get("net_margin_pct") or 0))
            bm, wm = fmt_num(best.get("net_margin_pct"), lang, 1), fmt_num(weak.get("net_margin_pct"), lang, 1)
            what = pick(f"{len(sold)} ürünün satıyor. En çok {name(best)} kazandırıyor (reklam öncesi marj %{bm}).", f"{len(sold)} of your products are selling. {name(best)} earns the most ({bm}% margin before ads).", f"{len(sold)} Ihrer Produkte verkaufen sich. Am meisten bringt {name(best)} ({bm} % Marge vor Werbung).")
            if float(weak["net_profit"]) < 0:
                action = pick(f"{name(weak)} zararına satılıyor. Fiyatını, maliyetini veya kargosunu gözden geçir.", f"{name(weak)} sells at a loss. Review its price, cost or shipping.", f"{name(weak)} wird mit Verlust verkauft. Prüfen Sie Preis, Kosten oder Versand.")
            elif weak is not best:
                action = pick(f"En düşük marj {name(weak)} ürününde (%{wm}). Fiyatını veya alış maliyetini gözden geçir ya da çok satan bir ürünle paketle.", f"{name(weak)} has the lowest margin ({wm}%). Review its price or cost, or bundle it with a best seller.", f"{name(weak)} hat die niedrigste Marge ({wm} %). Prüfen Sie Preis oder Einkauf oder bündeln Sie es mit einem Bestseller.")
        what = what or pick(f"{len(skus)} ürünün eşitlendi, henüz satışı görünen yok.", f"{len(skus)} products are synced, none has sales yet.", f"{len(skus)} Produkte synchronisiert, noch ohne Verkäufe.")
        action = action or pick("Ürünlerinin alış maliyetini kontrol et; kâr hesabı onunla daha güvenilir olur.", "Check what you pay for each product; that makes the profit more reliable.", "Prüfen Sie die Einkaufskosten je Produkt; damit wird der Gewinn verlässlicher.")
        why = pick("Çok satan ürün her zaman çok kazandıran ürün değildir. Ürün başına ne kaldığını bilmek bütçeni doğru yere koydurur.", "A best seller is not always the best earner. Knowing what each product leaves you puts your budget in the right place.", "Ein Bestseller ist nicht immer der beste Verdiener. Wer den Ertrag je Produkt kennt, setzt sein Budget richtig ein.")
        formula = pick("Ürün kârı = satış − ürün maliyeti − kargo payı − ödeme komisyonu payı. Reklam ve sabit giderler dahil değildir.", "Product profit = sales − product cost − share of shipping − share of payment fees. Ads and fixed costs are not included.", "Produktgewinn = Umsatz − Warenkosten − Versandanteil − Gebührenanteil. Ohne Werbung und Fixkosten.")
    if not skus:
        what = pick("Henüz ürün ve stok verisi eşitlenmedi.", "No product or stock data has been synced yet.", "Es wurden noch keine Produkt- und Bestandsdaten synchronisiert.")
        action = pick("Ayarlar › Mağaza Bağlantıları bölümünden mağazanı bağla.", "Connect your store in Settings › Store Connections.", "Verbinden Sie Ihren Shop unter Einstellungen › Shop-Verbindungen.")
    return {
        "domain": domain, "screen_id": "UX-210" if domain == "product" else "UX-211", "title": title,
        "data_state": "live" if skus else "unavailable",
        "what_happened": what, "why_it_matters": why, "recommended_action": action,
        "how_calculated": {
            "abc_pareto": abc, "formula": formula,
            "abc_note": pick("Öncelik: A grubu cironun ilk %80'ini, B sonraki %15'ini, C kalanını getirir.", "Priority: group A brings the first 80% of revenue, B the next 15%, C the rest.", "Priorität: A bringt die ersten 80 % des Umsatzes, B die nächsten 15 %, C den Rest."),
        },
        "reliability": "High" if (skus and est == 0) else ("Medium" if skus else "Insufficient Data"),
        "metrics": {"sku_count": total or len(skus), "unknown_stock_skus": unknown, "critical_stock_skus": crit, "out_of_stock_skus": oos, "abc_counts": abc.get("counts")},
    }


def _connected_domain_insight(domain: str, lp: Dict[str, Any], pnl: Dict[str, Any], *, fmt: Any, pick: Any, currency: str) -> Dict[str, Any]:
    """Market, simulator and reports: what this store's own figures say, and what OPS does not know."""
    if domain == "market":
        channels = sorted((c for c in lp.get("channel_breakdown") or [] if float(c.get("gross_revenue") or 0) > 0), key=lambda c: -float(c["gross_revenue"]))
        total = sum(float(c["gross_revenue"]) for c in channels)
        parts = " · ".join(f"{str(c['channel']).title()} " + pick(f"%{n}", f"{n}%", f"{n} %") for c, n in ((c, fmt(float(c["gross_revenue"]) / total * 100, 0)) for c in channels)) if total else ""
        best = max(channels, key=lambda c: float(c.get("net_margin_pct") or 0)) if channels else None
        name, margin = (str(best["channel"]).title(), fmt(best.get("net_margin_pct"), 1)) if best else ("", "")
        return {
            "domain": domain, "screen_id": "UX-214", "title": pick("Pazar ve Rekabet", "Market", "Markt & Wettbewerb"),
            "data_state": "live" if channels else "unavailable",
            "what_happened": pick(f"Satış dağılımı: {parts}. Reklam öncesi en yüksek marj {name} kanalında (%{margin}).", f"Sales split: {parts}. {name} has the highest margin before ads ({margin}%).", f"Umsatzverteilung: {parts}. {name} hat die höchste Marge vor Werbung ({margin} %).") if channels
            else pick("Henüz kanal bazında satış yok.", "There are no sales by channel yet.", "Es gibt noch keine Verkäufe nach Kanal."),
            "why_it_matters": pick("Tek kanala bağımlılık, komisyon veya kural değişikliklerinde riski büyütür. Rakip fiyat verisi bağlı olmadığı için rakip karşılaştırması gösterilmez.", "Depending on one channel raises risk when fees or rules change. No competitor price source is connected, so no competitor comparison is shown.", "Die Abhängigkeit von einem Kanal erhöht das Risiko bei Gebühren- oder Regeländerungen. Ohne angebundene Wettbewerbspreise wird kein Vergleich gezeigt."),
            "recommended_action": pick(f"Yeni ürünleri ve bütçeyi önce {name} üzerinde dene.", f"Try new products and budget on {name} first.", f"Testen Sie neue Produkte und Budget zuerst auf {name}.") if len(channels) > 1
            else pick("İkinci bir satış kanalı bağla ve marjları karşılaştır.", "Connect a second sales channel to compare margins.", "Verbinden Sie einen zweiten Kanal, um Margen zu vergleichen."),
            "how_calculated": {"formula": pick("Kanal payı = kanalın satışı ÷ toplam satış. Marj reklamdan öncedir.", "Channel share = channel sales ÷ total sales. Margins are before ads.", "Kanalanteil = Kanalumsatz ÷ Gesamtumsatz. Margen vor Werbung.")},
            "reliability": "Medium", "metrics": {"channels": [{k: c.get(k) for k in ("channel", "gross_revenue", "net_margin_pct")} for c in channels], "currency": currency},
        }
    net_sales, orders = float(pnl.get("net_sales") or 0), int(pnl.get("orders") or 0)
    if domain == "simulator":
        # Unit contribution share: what is left of a sale after product, shipping and payment costs, before ads.
        variable = sum(float(pnl.get(k) or 0) for k in ("total_cogs", "total_shipping", "total_gateway"))
        share = (net_sales - variable) / net_sales if net_sales > 0 else 0.0
        uplift = 0.10 / (share - 0.10) * 100 if share > 0.10 else None
        return {
            "domain": domain, "screen_id": "UX-216", "title": pick("Senaryo Simülatörü", "What-if Simulator", "Szenario-Simulator"), "data_state": "estimated",
            "what_happened": pick(f"%10 indirimde aynı kârı korumak için adet satışının en az %{fmt(uplift, 0)} artması gerekir.", f"At a 10% discount, unit sales must rise at least {fmt(uplift, 0)}% to keep the same contribution.", f"Bei 10 % Rabatt muss der Absatz um mindestens {fmt(uplift, 0)} % steigen, um den Deckungsbeitrag zu halten.") if uplift is not None
            else pick("Reklam öncesi katkı marjın %10'un altında; %10 indirimde her satışta zarar edersin.", "Your contribution before ads is below 10%, so a 10% discount loses money on every sale.", "Ihr Deckungsbeitrag vor Werbung liegt unter 10 %; 10 % Rabatt bringt bei jedem Verkauf Verlust."),
            "why_it_matters": pick(f"Satışın %{fmt(share * 100, 1)} kadarı ürün, kargo ve ödeme giderlerinden sonra kalıyor; indirimin tamamı bu paydan düşer.", f"{fmt(share * 100, 1)}% of each sale is left after product, shipping and payment costs, and a discount comes entirely out of that share.", f"Nach Produkt-, Versand- und Zahlungskosten bleiben {fmt(share * 100, 1)} % des Umsatzes; ein Rabatt geht voll zulasten dieses Anteils."),
            "recommended_action": pick("İndirimi açmadan önce simülatörde kendi oranını dene.", "Try your own discount in the simulator before you launch it.", "Testen Sie Ihren Rabatt im Simulator, bevor Sie ihn starten."),
            "how_calculated": {"formula": pick("Gereken satış artışı = indirim ÷ (satıştan sana kalan pay − indirim). Ödeme komisyonu sabit sayılır.", "Extra sales needed = discount ÷ (share you keep − discount). Payment fees are held constant.", "Nötige Mehrmenge = Rabatt ÷ (verbleibender Anteil − Rabatt). Zahlungsgebühren konstant.")},
            "reliability": "Medium", "metrics": {"contribution_share_pct": round(share * 100, 1), "uplift_needed_at_10pct_discount": round(uplift, 1) if uplift is not None else None, "currency": currency},
        }
    net_profit = pnl.get("net_profit")
    orders_said = order_count(pnl, pick("tr", "en", "de"))
    return {
        "domain": domain, "screen_id": "UX-218", "title": pick("Raporlar", "Reports", "Berichte"), "data_state": "live",
        "what_happened": pick(f"Rapor {orders_said} siparişi ve {fmt(net_sales)} {currency} net satışı kapsıyor.", f"The report covers {orders_said} orders and {fmt(net_sales)} {currency} net sales.", f"Der Bericht umfasst {orders_said} Bestellungen und {fmt(net_sales)} {currency} Nettoumsatz.") if net_profit is None
        else pick(f"Rapor {orders_said} siparişi, {fmt(net_sales)} {currency} net satışı ve {fmt(net_profit)} {currency} katkı kârı kapsıyor.", f"The report covers {orders_said} orders, {fmt(net_sales)} {currency} net sales and {fmt(net_profit)} {currency} contribution profit.", f"Der Bericht umfasst {orders_said} Bestellungen, {fmt(net_sales)} {currency} Nettoumsatz und {fmt(net_profit)} {currency} Deckungsbeitrag."),
        "why_it_matters": pick("Muhasebecinle veya ekibinle aynı rakamlar üzerinden konuşmanı sağlar.", "It lets you and your accountant or team work from the same figures.", "So arbeiten Sie mit Steuerberatung und Team auf derselben Zahlenbasis."),
        "recommended_action": pick("PDF veya Excel olarak indir ve dönem kapanışında sakla.", "Download it as PDF or Excel and keep it with your period close.", "Laden Sie ihn als PDF oder Excel und bewahren Sie ihn zum Periodenabschluss auf."),
        "how_calculated": {"formula": pick("Finans ekranındaki rakamların aynısıdır.", "The same figures as the Finance screen.", "Dieselben Zahlen wie auf der Finanzseite."), "sales_window_days": lp.get("sales_window_days")},
        "reliability": "High" if not lp.get("estimated_sku_count") else "Medium", "metrics": {"orders": orders, "net_sales": net_sales, "net_profit": net_profit, "currency": currency},
    }


# One product, today against the owner's plan. The owner sets the expected sales; OPS never guesses how demand reacts to a price.
SERVICE_LEVEL_Z = {90: 1.28, 95: 1.65, 98: 2.05}
PLAN_LIMITS = {
    "price": (0.01, 1e9), "unit_cost": (0.0, 1e9), "units_month": (0.0, 1e7), "ads_month": (0.0, 1e9),
    "lead_days": (1.0, 365.0), "service_level": (90, 98), "min_order": (0.0, 1e7), "pack_size": (1.0, 1e6), "on_order": (0.0, 1e7),
}


def clean_plan(raw: Any) -> Dict[str, Any]:
    """Only known, finite and possible values. A missing value stays missing."""
    out: Dict[str, Any] = {}
    for key, (low, high) in PLAN_LIMITS.items():
        value = (raw or {}).get(key) if isinstance(raw, dict) else None
        if value is None or value == "" or isinstance(value, bool):
            continue
        try:
            number = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{key} must be a number")
        if not math.isfinite(number) or not low <= number <= high:
            raise ValueError(f"{key} is out of range")
        if key == "service_level" and int(number) not in SERVICE_LEVEL_Z:
            raise ValueError("service_level must be 90, 95 or 98")
        out[key] = int(number) if key == "service_level" else number
    return out


def order_advice(*, daily: float, day_sd: float, on_hand: float, on_order: float = 0.0, lead_days: float, service_level: int = 95,
                 min_order: float = 0.0, pack_size: float = 1.0, unit_cost: Optional[float] = None,
                 order_cost: Optional[float] = None, holding_pct: Optional[float] = None) -> Dict[str, Any]:
    """When and how many to order of one product. Every screen that names a quantity for a known delivery time uses this.

    Order when stock plus goods on the way reach the reorder point (sales during delivery plus a reserve); order up to that point plus
    one lot. A lot is 30 days of sales, or the cheapest lot (EOQ) when the cost per order and of keeping stock are known, held between
    one week and half a year of sales."""
    sd = max(day_sd, math.sqrt(daily))  # few sales make a product look steadier than it is
    eoq_in = {"annual_demand": daily * 365, "order_setup_cost": order_cost, "holding_cost_per_unit_year": unit_cost * holding_pct / 100} if order_cost and holding_pct and unit_cost else {}
    ctrl = compute_inventory_controls(avg_daily_demand=daily, demand_std_daily=sd, lead_time_days=lead_days, service_level_z=SERVICE_LEVEL_Z[service_level], **eoq_in)
    safety, point = ctrl["inventory_protection_safety_stock"], ctrl["smart_restock_reorder_point"]
    lot = min(max(ctrl["eoq"], daily * 7), daily * 182) if ctrl["eoq"] else daily * 30.0
    on_hand = max(0.0, on_hand)
    position = on_hand + on_order
    short = max(0.0, point + lot - position)
    qty = short
    if qty > 0:
        qty = math.ceil(max(qty, min_order) / pack_size - 1e-9) * pack_size
    qty = math.ceil(qty)
    return {
        "status": "ok", "on_hand": on_hand, "on_order": on_order, "daily_sales": round(daily, 2), "lead_days": lead_days, "service_level": service_level,
        "safety_stock": math.ceil(safety), "reorder_point": math.ceil(point), "days_left": round(on_hand / daily, 1),
        "order_in_days": max(0, math.floor((position - point) / daily)),
        "runs_out_before_delivery": on_hand / daily < lead_days and on_order <= 0,
        "order_qty": qty, "order_cost": None if unit_cost is None else round(qty * unit_cost, 2),
        "lot_basis": "cheapest" if ctrl["eoq"] else "30_days", "sure_qty": math.ceil(max(0.0, short - safety) - 1e-9),
        "min_order": min_order, "pack_size": pack_size,
    }


def compute_product_plan(sku: Dict[str, Any], *, window_days: float, currency: str, plan: Dict[str, Any]) -> Dict[str, Any]:
    """
    A 30-day comparison built from the same product figures the profit screens show.
    Today's profit equals the product's net_profit scaled to 30 days. Fees follow the price, shipping follows the units.
    """
    plan = clean_plan(plan)
    sold = max(0.0, float(sku.get("units_sold") or 0))
    window = float(window_days or 0)
    gross = float(sku.get("gross_revenue") or 0.0)
    source = str(sku.get("cost_source") or "")
    cost = float(sku.get("unit_cost") or 0.0)
    has_sales = sold > 0 and window > 0 and gross > 0
    base: Dict[str, Any] = {
        "price": round(gross / sold, 2) if has_sales else (float(sku.get("price") or 0.0) or None),
        "unit_cost": cost if cost > 0 or source == "manual" else None,
        "units_month": round(sold / window * 30.0, 1) if has_sales else None,
    }
    # Without a sale the fee and shipping of this product are not known, and are named as left out.
    fee_rate = float(sku.get("gateway_alloc") or 0.0) / gross if has_sales else 0.0
    ship = float(sku.get("shipping_alloc") or 0.0) / sold if has_sales else 0.0

    def month(price: Optional[float], unit_cost: Optional[float], units: Optional[float], ads: float) -> Dict[str, Any]:
        per_unit = None if price is None or unit_cost is None else price * (1.0 - fee_rate) - ship - unit_cost
        revenue = None if price is None or units is None else price * units
        profit = None if per_unit is None or units is None else per_unit * units - ads
        return {
            "price": price, "unit_cost": unit_cost, "units": units, "extra_ads": ads,
            "revenue": None if revenue is None else round(revenue, 2),
            "per_unit": None if per_unit is None else round(per_unit, 2),
            "profit": None if profit is None else round(profit, 2),
            "margin_pct": round(profit / revenue * 100.0, 1) if profit is not None and revenue else None,
            "_per_unit": per_unit, "_profit": profit,
        }

    units_now = sold / window * 30.0 if has_sales else None
    price_now = gross / sold if has_sales else base["price"]
    today = month(price_now, base["unit_cost"], units_now, 0.0)
    ads = plan.get("ads_month", 0.0)
    planned = month(plan.get("price", price_now), plan.get("unit_cost", base["unit_cost"]), plan.get("units_month", units_now), ads)

    match = None
    if today["_profit"] is not None and planned["_per_unit"] is not None and planned["_per_unit"] > 0:
        match = max(0, math.ceil((today["_profit"] + ads) / planned["_per_unit"] - 1e-9))
    delta = None if today["_profit"] is None or planned["_profit"] is None else round(planned["_profit"] - today["_profit"], 2)

    stock: Dict[str, Any] = {"status": "needs_lead_time"}
    daily = None if planned["units"] is None else planned["units"] / 30.0
    if daily is None or daily <= 0:
        stock = {"status": "needs_sales"}
    elif "lead_days" in plan:
        # Unless the owner expects other sales, the pace and its spread are those of the demand forecast.
        demand, sd = sku.get("demand") or {}, 0.0
        if "units_month" not in plan and demand.get("daily"):
            daily, sd = float(demand["daily"]), float(demand.get("day_sd") or 0.0)
        stock = order_advice(
            daily=daily, day_sd=sd, on_hand=float(sku.get("inventory") or 0), on_order=plan.get("on_order", 0.0), lead_days=plan["lead_days"],
            service_level=plan.get("service_level", 95), min_order=plan.get("min_order", 0.0), pack_size=plan.get("pack_size", 1.0), unit_cost=planned["unit_cost"],
        )

    limits = [code for code, hit in (
        ("no_sales", not has_sales),
        ("few_sales", has_sales and sold < 10),
        ("short_history", has_sales and window < 14),
        ("cost_unknown", planned["unit_cost"] is None),
        ("cost_estimated", source == "estimated" and "unit_cost" not in plan and base["unit_cost"] is not None),
        ("demand_assumed", "units_month" in plan),
        ("demand_unchanged", "units_month" not in plan and bool({"price", "ads_month"} & set(plan))),
    ) if hit]
    weak = {"no_sales", "few_sales", "cost_unknown"} & set(limits)
    confidence = "low" if weak else "medium" if limits else "high"
    for side in (today, planned):
        side.pop("_per_unit"), side.pop("_profit")
        for key in ("price", "units"):
            side[key] = None if side[key] is None else round(side[key], 2 if key == "price" else 1)
    return {
        "currency": currency, "sku_key": sku.get("sku_key"), "title": sku.get("title") or sku.get("sku"), "window_days": window, "units_sold": sold,
        "baseline": base, "plan": plan, "today": today, "planned": planned, "profit_delta": delta, "units_to_match": match,
        "stock": stock, "confidence": confidence, "limits": limits,
    }


def plan_outcome(scenario: Dict[str, Any], sku: Optional[Dict[str, Any]], *, currency: str, window_days: float, today: date) -> Optional[Dict[str, Any]]:
    """
    What the product did on the full days after a plan was saved, next to what the plan expected, both per 30 days.
    None when nothing can be compared yet. It shows what happened, not that the plan caused it. Extra ads are left out on both sides.
    """
    seen, plan = scenario.get("seen") or {}, scenario.get("plan") or {}
    if sku is None or not isinstance(sku.get("recent_sales"), dict) or not currency or seen.get("currency") != currency:
        return None
    try:
        saved = datetime.fromisoformat(str(scenario.get("updated_at") or "").replace("Z", "+00:00")).date()
    except ValueError:
        return None
    start = max(saved + timedelta(days=1), today - timedelta(days=int(min(90.0, float(window_days or 0)))))
    days = (today - start).days  # today is not over
    if days < 1:
        return None
    rows = [v for k, v in sku["recent_sales"].items() if start.isoformat() <= k < today.isoformat()]
    units, kept = sum(r[0] for r in rows), sum(r[1] for r in rows)
    planned = seen.get("planned_profit")
    return {
        "days": days, "early": days < 14, "units": units, "units_month": round(units / days * 30.0, 1), "kept_month": round(kept / days * 30.0, 2),
        "planned_units": seen.get("planned_units", plan.get("units_month")), "planned_kept": None if planned is None else round(planned + plan.get("ads_month", 0.0), 2),
    }


# Profit statement: the store's own profit figures, then the fixed costs the owner entered, spread over the same days.
FIXED_COST_YEARLY = {"month": 12.0, "quarter": 4.0, "year": 1.0}


def build_profit_statement(live_profit: Dict[str, Any], fixed_costs: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Unknown stays unknown: without ad spend there is no contribution profit, and without fixed costs there is no profit after them.
    A fixed cost in another currency is left out and named, never converted or added as if it were the same.
    """
    lp = live_profit or {}
    pnl = lp.get("pnl") or {}
    days = float(lp.get("sales_window_days") or 0)
    currency = str(lp.get("currency") or "")
    if not lp.get("connected", True) or not currency or days <= 0 or pnl.get("net_sales") is None:
        return {"available": False, "currency": currency}
    same = [c for c in fixed_costs if c["currency"] == currency]
    other = [c["name"] for c in fixed_costs if c["currency"] != currency]
    monthly = sum(c["amount"] * FIXED_COST_YEARLY[c["every"]] / 12.0 for c in same)
    fixed = monthly * 12.0 / 365.0 * days if same else None
    contribution = pnl.get("net_profit")
    # One cost left out would make the result look better than it is.
    after = None if contribution is None or fixed is None or other else contribution - fixed
    sales = float(pnl["net_sales"])
    ratio = contribution / sales if contribution is not None and sales > 0 else None

    def share(value: Optional[float]) -> Optional[float]:
        return None if value is None or sales <= 0 else round(value / sales * 100.0, 1)

    def cost(value: Any) -> Optional[float]:
        return None if value is None else -abs(float(value))

    values = [
        ("gross_revenue", pnl.get("gross_revenue")), ("refunds", cost(pnl.get("refunded_amount"))), ("net_sales", sales),
        ("product_costs", cost(pnl.get("total_cogs"))), ("shipping", cost(pnl.get("total_shipping"))), ("payment_fees", cost(pnl.get("total_gateway"))),
        # The total is always known; whether it belongs to these days is what an unknown contribution profit says.
        ("ads", cost(pnl.get("ad_spend")) if contribution is not None else None), ("contribution", contribution),
        ("fixed_costs", cost(fixed)), ("after_fixed", after),
    ]
    return {
        "available": True, "currency": currency, "days": round(days, 1), "orders": pnl.get("orders"),
        "lines": [{"key": k, "amount": None if v is None else round(float(v), 2) + 0.0, "share_pct": share(v)} for k, v in values],
        "fixed_monthly": round(monthly, 2) if same else None,
        "sales_to_cover_fixed_month": round(monthly / ratio, 2) if same and not other and ratio and ratio > 0 else None,
        "left_out": other, "estimated_costs": sum(1 for x in lp.get("skus") or [] if x.get("cost_source") == "estimated" and x.get("units_sold")),
    }


def compute_macro_operating_scenario(
    *,
    base_revenue: float,
    base_cogs: float,
    base_fixed_costs: float,
    base_ad_spend: float = 0.0,
    price_change_pct: float = 0.0,
    volume_change_pct: float = 0.0,
    cogs_inflation_pct: float = 0.0,
    overhead_inflation_pct: float = 0.0,
    fx_shift_pct: float = 0.0,
    ad_budget_change_pct: float = 0.0,
    currency: str = "TRY",
) -> Dict[str, Any]:
    """
    Whole-business sensitivity engine combining price, volume, cost inflation,
    FX exposure and ad budget shifts behind the scenes into clear founder metrics.
    """
    rev0 = max(0.0, float(base_revenue or 0.0))
    cogs0 = max(0.0, float(base_cogs or 0.0))
    fixed0 = max(0.0, float(base_fixed_costs or 0.0))
    ads0 = max(0.0, float(base_ad_spend or 0.0))
    net0 = rev0 - cogs0 - fixed0 - ads0

    price_f = max(0.1, 1.0 + float(price_change_pct) / 100.0)
    vol_f = max(0.0, 1.0 + float(volume_change_pct) / 100.0)
    cogs_f = max(0.1, (1.0 + float(cogs_inflation_pct) / 100.0) * (1.0 + max(-50.0, min(150.0, float(fx_shift_pct))) / 100.0))
    fixed_f = max(0.1, 1.0 + float(overhead_inflation_pct) / 100.0)
    ads_f = max(0.0, 1.0 + float(ad_budget_change_pct) / 100.0)

    rev1 = rev0 * price_f * vol_f
    cogs1 = cogs0 * vol_f * cogs_f
    fixed1 = fixed0 * fixed_f
    ads1 = ads0 * ads_f
    net1 = rev1 - cogs1 - fixed1 - ads1
    margin1 = round((net1 / rev1) * 100.0, 2) if rev1 > 0 else None
    margin0 = round((net0 / rev0) * 100.0, 2) if rev0 > 0 else None
    delta = round(net1 - net0, 2)
    return {
        "currency": currency,
        "status": "simulated",
        "baseline": {"revenue": round(rev0, 2), "net_profit": round(net0, 2), "margin_pct": margin0},
        "projected": {
            "revenue": round(rev1, 2),
            "cogs": round(cogs1, 2),
            "fixed_costs": round(fixed1, 2),
            "ad_spend": round(ads1, 2),
            "net_profit": round(net1, 2),
            "margin_pct": margin1,
        },
        "net_profit_delta": delta,
        "assumptions": {
            "price_change_pct": float(price_change_pct),
            "volume_change_pct": float(volume_change_pct),
            "cogs_inflation_pct": float(cogs_inflation_pct),
            "overhead_inflation_pct": float(overhead_inflation_pct),
            "fx_shift_pct": float(fx_shift_pct),
            "ad_budget_change_pct": float(ad_budget_change_pct),
        },
        "confounding_warning": "Sensitivity model illustrates arithmetic impact under isolated assumptions; real market demand elasticity and seasonality may differ.",
    }


def compute_multi_horizon_projections(
    daily_revenues: List[float],
    *,
    margin_pct: Optional[float] = None,
    currency: str = "TRY",
    data_sources: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Produces Month-End (30d), Quarter-End (90d), Year-End (365d) projections
    with Optimistic / Base / Pessimistic bands only when >=14 daily samples exist.
    """
    f30 = forecast_sales_outlook(daily_revenues, horizon_days=30, window=7)
    srcs = data_sources or ["ledger_or_sample"]
    if f30.get("status") != "validated" or f30.get("projected_daily_avg") is None:
        return {
            "status": "insufficient_history",
            "currency": currency,
            "minimum_required_days": 14,
            "days_available": f30.get("days_available", 0),
            "horizons": {},
            "data_sources": srcs,
            "assumptions": ["En az 14 günlük kesintisiz satış geçmişi olmadan aylık/çeyreklik/yıllık projeksiyon üretilmez."],
        }
    daily_avg = float(f30["projected_daily_avg"])
    wape = float((f30.get("validation_metrics") or {}).get("wape") or 22.0)
    spread = max(0.08, min(0.35, wape / 100.0))
    m_ratio = (float(margin_pct) / 100.0) if margin_pct is not None else None
    horizons = {}
    for key, days in (("month_end", 30), ("quarter_end", 90), ("year_end", 365)):
        base_rev = round(daily_avg * days, 2)
        opt_rev = round(base_rev * (1.0 + spread), 2)
        pes_rev = round(max(0.0, base_rev * (1.0 - spread)), 2)
        horizons[key] = {
            "horizon_days": days,
            "optimistic_revenue": opt_rev,
            "base_revenue": base_rev,
            "pessimistic_revenue": pes_rev,
            "base_net_profit": round(base_rev * m_ratio, 2) if m_ratio is not None else None,
            "confidence_band_pct": round(spread * 100.0, 1),
        }
    return {
        "status": "validated",
        "currency": currency,
        "confidence": f30.get("confidence", "Medium"),
        "validation_metrics": f30.get("validation_metrics", {}),
        "data_sources": srcs,
        "assumptions": [
            f"Son dönem günlük ortalama ciro ({fmt_num(daily_avg, "tr")} {currency}) ve geri-test sapma bandı (±%{fmt_num(spread * 100, "tr", 1)}) baz alındı.",
            "Enflasyon/kur/kampanya şoku için Senaryo Simülatörü parametreleri ayrıca uygulanabilir.",
        ],
        "horizons": horizons,
    }


def compute_business_mind_nodes(
    *,
    live_profit: Optional[Dict[str, Any]] = None,
    tax_summary: Optional[Dict[str, Any]] = None,
    living_memory: Optional[Dict[str, Any]] = None,
    projections: Optional[Dict[str, Any]] = None,
    lang: str = "tr",
) -> Dict[str, Any]:
    """Assembles the 7 unified Business Mind domains wired to real metrics & Living Memory."""
    def p3(tr: str, en: str, de: str) -> str:
        return de if lang == "de" else (en if lang == "en" else tr)

    lp = live_profit or {}
    tax = tax_summary or {}
    mem = living_memory or {}
    cur = lp.get("currency") or "TRY"
    rev = lp.get("revenue")
    net = lp.get("net_profit")
    margin = lp.get("profit_margin")
    mem_count = int(mem.get("approved_count") or len(mem.get("learned_facts") or []))
    has_live = bool(lp.get("connected"))
    calc = tax.get("calculations") or tax
    due = float(calc.get("estimated_tax_due") or 0)
    ltv = lp.get("ltv_summary") or {}
    buyers = ltv.get("total_unique_customers") if ltv.get("data_available") else None  # no permission or no names: unknown, not the order count
    tax_pct = calc.get("reserve_progress_pct") if due > 0 else None
    h_status = (projections or {}).get("status", "insufficient_history")

    nodes = [
        {"id": "finance", "name": p3("Finans", "Finance", "Finanzen"), "route": "insights:financial", "status": "healthy" if (margin or 0) >= 15 else ("warning" if has_live else "neutral"), "summary": p3(f"Satıştan sana kalan para. İşletme Hafızanda {mem_count} onaylı bilgi var.", f"What you keep from your sales. Your memory holds {mem_count} approved facts.", f"Was Ihnen vom Umsatz bleibt. Ihr Speicher enthält {mem_count} bestätigte Angaben."), "metric": f"%{round(float(margin), 1)}" if margin is not None else "—"},
        {"id": "products", "name": p3("Ürünler", "Products", "Produkte"), "route": "insights:product", "status": "healthy" if has_live else "neutral", "summary": p3("Bir ürün satıldığında ne kazandırdığı ve en çok kazandıran ürünlerin.", "What one sale earns you, and the products that earn the most.", "Was ein Verkauf einbringt und welche Produkte am meisten verdienen."), "metric": p3("Ürün kârı", "Product profit", "Produktgewinn")},
        {"id": "customers", "name": p3("Müşteriler", "Customers", "Kunden"), "route": "insights:customer", "status": "healthy" if buyers else "neutral", "summary": p3("Kimler geri geliyor ve bir müşteri sana zamanla ne kazandırıyor.", "Who comes back, and what a customer is worth over time.", "Wer wiederkommt und was ein Kunde mit der Zeit wert ist."), "metric": "—" if buyers is None else str(buyers)},
        {"id": "marketing", "name": p3("Pazarlama", "Marketing", "Marketing"), "route": "insights:marketing", "status": "neutral", "summary": p3("Reklama verdiğin paranın kaç kat satış getirdiği ve hangi kanalın kazandırdığı.", "How many times your ad money comes back as sales, and which channel earns it.", "Wie oft Werbegeld als Umsatz zurückkommt und welcher Kanal verdient."), "metric": p3("Reklam getirisi", "Ad return", "Werbeertrag")},
        {"id": "operations", "name": p3("Operasyon", "Operations", "Betrieb"), "route": "insights:inventory", "status": "neutral" if tax_pct is None else ("healthy" if float(tax_pct) >= 60 else "warning"), "summary": p3("Tükenmek üzere olan ürünler, sipariş zamanı ve vergi için ayırdığın para.", "Products about to run out, when to reorder and the money set aside for tax.", "Knappe Produkte, Zeitpunkt der Nachbestellung und Ihre Steuerrücklage."), "metric": f"%{float(tax_pct):.0f}" if tax_pct is not None else "—"},
        {"id": "future", "name": p3("Gelecek", "Future", "Zukunft"), "route": "insights:forecasting", "status": "healthy" if h_status == "validated" else "warning", "summary": p3("Ayı, çeyreği ve yılı nerede kapatacağın ve eski tahminlerin ne kadar tuttuğu.", "Where the month, quarter and year may close, and how close past forecasts were.", "Wo Monat, Quartal und Jahr enden könnten und wie gut frühere Prognosen waren."), "metric": p3("3 senaryo", "3 scenarios", "3 Szenarien")},
        {"id": "economy", "name": p3("Ekonomi", "Economy", "Ökonomie"), "route": "insights:simulator", "status": "neutral", "summary": p3("Enflasyon, kur, maliyet veya fiyat değişirse kârına ne olacağını dene.", "Try what inflation, exchange rates, costs or prices would do to your profit.", "Testen Sie, was Inflation, Wechselkurse, Kosten oder Preise bewirken."), "metric": cur},
    ]
    return {
        "tagline": "Your business. Your decisions. Your future. All in sight.",
        "nodes": nodes,
        "linked_memory_count": mem_count,
        "projections_status": h_status,
    }
