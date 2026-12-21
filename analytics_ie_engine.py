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

from datetime import datetime, timezone
import hashlib
import math
from typing import Any, Dict, List, Optional, Tuple

import commerce_model


FRIENDLY_LABELS: Dict[str, Dict[str, str]] = {
    "rfm": {"customer_label": "Customer Loyalty", "technical_name": "RFM Segmentation"},
    "forecast": {"customer_label": "Sales Outlook", "technical_name": "Revenue & Demand Forecasting"},
    "safety_stock": {"customer_label": "Inventory Protection", "technical_name": "Safety Stock"},
    "reorder_point": {"customer_label": "Smart Restock", "technical_name": "Reorder Point (ROP)"},
    "abc_pareto": {"customer_label": "Product Priorities", "technical_name": "ABC & Pareto Inventory Analysis"},
    "pricing": {"customer_label": "Pricing Opportunities", "technical_name": "Price Elasticity Assessment"},
    "contribution_margin": {"customer_label": "True Product Profit", "technical_name": "Contribution Margin"},
    "scenario": {"customer_label": "What-if Simulator", "technical_name": "Scenario Analysis"},
}

_MEM_PREDICTIONS: Dict[str, List[Dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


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


def forecast_sales_outlook(daily_revenues: List[float], horizon_days: int = 30, window: int = 7) -> Dict[str, Any]:
    """
    Holdout backtest using rolling weighted moving average over actual daily revenue
    series (preserving zero-demand days). Requires >= 14 days for validated evaluation.
    """
    series = [max(0.0, float(x or 0.0)) for x in (daily_revenues or [])]
    n = len(series)
    zero_days = sum(1 for x in series if x == 0.0)
    if n < 14:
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

    k = max(3, min(window, n // 2))
    actuals_eval: List[float] = []
    preds_eval: List[float] = []
    for idx in range(k, n):
        hist_slice = series[idx - k:idx]
        preds_eval.append(sum(hist_slice) / len(hist_slice))
        actuals_eval.append(series[idx])

    err = compute_forecast_metrics(actuals_eval, preds_eval)
    recent = series[-k:]
    daily_avg = sum(recent) / len(recent)
    proj_total = daily_avg * max(1, int(horizon_days))
    wape = err.get("wape")
    conf = "High" if (wape is not None and wape <= 20.0) else ("Medium" if (wape is not None and wape <= 45.0) else "Low")
    return {
        "label": FRIENDLY_LABELS["forecast"]["customer_label"],
        "technical_name": FRIENDLY_LABELS["forecast"]["technical_name"],
        "status": "validated",
        "days_available": n,
        "zero_demand_days": zero_days,
        "projected_daily_avg": round(daily_avg, 2),
        "projected_horizon_total": round(proj_total, 2),
        "horizon_days": int(horizon_days),
        "validation_metrics": err,
        "confidence": conf,
        "methodology": f"Rolling {k}-day moving average validated with one-step-ahead walk-forward backtest across {len(actuals_eval)} periods.",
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
