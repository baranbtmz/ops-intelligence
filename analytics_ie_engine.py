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
from commerce_model import fmt_num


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
        manual_inc = sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "income")
        manual_exp = sum(float(x.get("amount") or 0) for x in ledger if x.get("type") == "expense")
        if connected and net_sales is not None:
            return {
                "domain": domain,
                "screen_id": "UX-209",
                "title": pick("Finansal Zekâ", "Financial Intelligence", "Finanzintelligenz"),
                "data_state": "live" if est_skus == 0 else "estimated",
                "what_happened": pick(
                    f"Bağlı mağazada {fmt_num(net_sales, lang)} {cur} net satış ve {fmt_num(net_profit, lang)} {cur} katkı kârı (marj %{fmt_num(margin_pct, lang, 1)}) hesaplandı.",
                    f"Your connected store shows {fmt_num(net_sales, lang)} {cur} net sales and {fmt_num(net_profit, lang)} {cur} contribution profit ({fmt_num(margin_pct, lang, 1)}% margin).",
                    f"Im verbundenen Shop wurden {fmt_num(net_sales, lang)} {cur} Nettoumsatz und {fmt_num(net_profit, lang)} {cur} Deckungsbeitrag ({fmt_num(margin_pct, lang, 1)}% Marge) berechnet.",
                ),
                "why_it_matters": pick(
                    "Gerçek katkı kârı, yalnızca brüt ciro değil; iade, indirim, COGS, kargo ve ödeme komisyonları düşüldükten sonra kalan tutardır.",
                    "Contribution margin separates spendable cash generation from top-line revenue after refunds, discounts, COGS, shipping, and fees.",
                    "Der Deckungsbeitrag trennt echten Ertrag vom Bruttoumsatz nach Retouren, Rabatten, COGS, Versand und Gebühren.",
                ),
                "recommended_action": pick(
                    f"{est_skus} üründe tahmini maliyet yerine gerçek COGS girerek kâr hesabını kesinleştirin." if est_skus > 0 else "En kârlı kanallardaki kâr marjını sabit tutup yüksek gider kalemlerini aylık inceleyin.",
                    f"Replace estimated unit costs on {est_skus} SKUs with exact COGS to tighten margin accuracy." if est_skus > 0 else "Protect contribution margins on top channels and review recurring operating expenses.",
                    f"Ersetzen Sie geschätzte Stückkosten bei {est_skus} SKUs durch exakte COGS." if est_skus > 0 else "Sichern Sie die Deckungsbeiträge Ihrer Top-Kanäle und prüfen Sie laufende Fixkosten.",
                ),
                "how_calculated": {
                    "formula": "Contribution Profit = Gross Sales - Discounts - Refunds - COGS - Shipping - Payment Fees - Ad Spend. Fixed costs and tax are not included.",
                    "cogs_note": pick(
                        f"{est_skus} SKU tahmini maliyet kullanıyor." if est_skus > 0 else "Bilinen tüm SKU'lar gerçek maliyet içerir.",
                        f"{est_skus} SKU(s) currently rely on fallback cost estimates." if est_skus > 0 else "All priced SKUs include explicit COGS.",
                        f"{est_skus} SKU(s) nutzen aktuell geschätzte Kosten." if est_skus > 0 else "Alle bewerteten SKUs enthalten explizite COGS.",
                    ),
                },
                "reliability": "High" if est_skus == 0 else "Medium",
                "metrics": {"net_sales": net_sales, "net_profit": net_profit, "margin_pct": margin_pct, "manual_ledger_entries": len(ledger), "currency": cur},
            }
        return {
            "domain": domain,
            "screen_id": "UX-209",
            "title": pick("Finansal Zekâ", "Financial Intelligence", "Finanzintelligenz"),
            "data_state": "manual" if ledger else "unavailable",
            "what_happened": pick(
                f"Defterde {len(ledger)} manuel kayıt var (Gelir: {fmt_num(manual_inc, lang)}, Gider: {fmt_num(manual_exp, lang)})." if ledger else "Henüz canlı Shopify siparişi veya manuel finansal defter kaydı bulunmuyor.",
                f"Recorded {len(ledger)} manual ledger items (Income: {fmt_num(manual_inc, lang)}, Expense: {fmt_num(manual_exp, lang)})." if ledger else "No live Shopify order stream or manual ledger entries exist yet.",
                f"{len(ledger)} manuelle Buchungen vorhanden (Einnahmen: {fmt_num(manual_inc, lang)}, Ausgaben: {fmt_num(manual_exp, lang)})." if ledger else "Noch keine Live-Shopify-Bestellungen oder manuelle Buchungen vorhanden.",
            ),
            "why_it_matters": pick(
                "Eksik maliyet veya mağaza bağlantısı yokken OPS sıfırları sahte kâr olarak göstermez.",
                "Without connected store orders or explicit expenses, OPS keeps profit baselines separate from unverified estimates.",
                "Ohne verbundene Shop-Daten oder explizite Kosten trennt OPS reale Werte strikt von Schätzungen.",
            ),
            "recommended_action": pick(
                "Ayarlar › Mağaza Bağlantıları üzerinden Shopify mağazanızı bağlayın veya ilk gelir/gider kaydınızı ekleyin.",
                "Connect your Shopify store in Settings › Store Connections or add your first income/expense record.",
                "Verbinden Sie Ihren Shopify-Shop unter Einstellungen › Shop-Verbindungen oder erfassen Sie Ihren ersten Eintrag.",
            ),
            "how_calculated": {"formula": "Net Balance = Verified Income - Verified Expenses (missing inputs omitted from ratios)"},
            "reliability": "Manual" if ledger else "Insufficient Data",
            "metrics": {"manual_income": round(manual_inc, 2), "manual_expense": round(manual_exp, 2), "manual_net": round(manual_inc - manual_exp, 2), "currency": cur},
        }

    if domain in ("product", "inventory"):
        sid = "UX-210" if domain == "product" else "UX-211"
        return {
            "domain": domain,
            "screen_id": sid,
            "title": pick("Ürün Kârlılığı", "Product Intelligence", "Produktintelligenz") if domain == "product" else pick("Stok Zekâsı", "Inventory Intelligence", "Bestandsintelligenz"),
            "data_state": "live" if skus else "unavailable",
            "what_happened": pick(
                f"{len(skus)} SKU analiz edildi; {crit_skus} kritik stok ve {oos_skus} tükenmiş ürün var.",
                f"Analyzed {len(skus)} SKUs: {crit_skus} low-stock alerts and {oos_skus} out-of-stock SKUs detected.",
                f"{len(skus)} SKUs analysiert: {crit_skus} mit niedrigem Bestand, {oos_skus} ausverkauft.",
            ) if skus else pick("Henüz canlı ürün/SKU envanter akışı senkronize değil.", "No live SKU or inventory snapshot synced yet.", "Noch keine Live-SKU- oder Bestandsdaten synchronisiert."),
            "why_it_matters": pick(
                "ABC analizi (Product Priorities) ve Smart Restock (ROP + Güvenlik Stoğu), nakdi yüksek marjlı A-sınıfı ürünlerde tutar.",
                "Product Priorities (ABC/Pareto) and Smart Restock (ROP + Inventory Protection) keep working capital concentrated on high-margin winners.",
                "Produktprioritäten (ABC) und Smart Restock (Meldebestand + Sicherheitsbestand) schützen Ihr Kapital vor Über- oder Unterbestand.",
            ),
            "recommended_action": pick(
                "Stok koruma seviyesi altına inen A sınıfı ürünler için tedarik süresi (lead time) girip sipariş planlayın." if crit_skus > 0 else "Düşük marjlı C sınıfı SKU'larda paket veya fiyat optimizasyonu değerlendirin.",
                "Schedule replenishment for A-tier SKUs below Smart Restock threshold." if crit_skus > 0 else "Audit low-margin C-tier SKUs for bundling or cost renegotiation.",
                "Planen Sie Nachbestellungen für A-SKUs unter dem Smart-Restock-Schwellenwert." if crit_skus > 0 else "Prüfen Sie margenschwache C-SKUs für Bundles oder Kostensenkung.",
            ),
            "how_calculated": {
                "abc_pareto": abc,
                "formula": "Smart Restock (ROP) = (Avg Daily Demand * Lead Time) + (z * sigma * sqrt(Lead Time))",
                "eoq_note": "Smart Order Quantity (EOQ) requires annual demand, order setup cost, and annual holding cost.",
            },
            "reliability": "High" if (skus and est_skus == 0) else ("Medium" if skus else "Insufficient Data"),
            "metrics": {"sku_count": len(skus), "critical_stock_skus": crit_skus, "out_of_stock_skus": oos_skus, "abc_counts": abc.get("counts")},
        }

    if domain == "customer":
        return {
            "domain": domain,
            "screen_id": "UX-212",
            "title": pick("Müşteri Zekâsı", "Customer Loyalty Intelligence", "Kundentreue-Intelligenz"),
            "data_state": "unavailable" if cust_auth_ok is False else ("live" if customers else "unavailable"),
            "what_happened": pick(
                "Shopify Protected Customer Data (read_customers) izni eksik/süresi dolmuş — müşteri cohort verisi kilitli." if cust_auth_ok is False else (f"{fmt_num(customers_total, lang)} müşteri kaydı sadakat segmentlerine ayrıldı." if customers else "Henüz canlı müşteri verisi yok."),
                "Shopify Protected Customer Data access (read_customers) is restricted — customer cohort metrics are safely withheld." if cust_auth_ok is False else (f"Segmented {fmt_num(customers_total, lang)} customers into descriptive loyalty tiers." if customers else "No live customer records available yet."),
                "Shopify-Zugriff auf geschützte Kundendaten (read_customers) fehlt — Kohortenwerte werden sicher zurückgehalten." if cust_auth_ok is False else (f"{fmt_num(customers_total, lang)} Kunden in Loyalitätssegmente unterteilt." if customers else "Noch keine Live-Kundendaten verfügbar."),
            ),
            "why_it_matters": pick(
                "OPS asla sahte veya demoda kalmış müşteri profillerini canlı veri gibi göstermez (Shopify 2.1.4 kuralı).",
                "OPS never mixes sample profiles into live customer segments and never presents RFM scores as causal churn probabilities.",
                "OPS mischt niemals Beispieldaten unter Live-Kunden und gibt RFM-Scores nie als trainierte Abwanderungswahrscheinlichkeiten aus.",
            ),
            "recommended_action": pick(
                "Ayarlar › Mağaza Bağlantıları üzerinden Shopify OAuth bağlantısını yenileyin." if cust_auth_ok is False else "Tekrar sipariş potansiyeli yüksek segment için hedefli kampanya planlayın.",
                "Reauthorize Shopify read_customers scope in Settings › Store Connections." if cust_auth_ok is False else "Target repeat-buyer segments with lifecycle follow-up offers.",
                "Erneuern Sie den Shopify-OAuth-Scope unter Einstellungen › Shop-Verbindungen." if cust_auth_ok is False else "Sprechen Sie Wiederkäufer gezielt mit Folgeangeboten an.",
            ),
            "how_calculated": {"formula": "RFM descriptive frequency & monetary buckets (non-predictive, non-PII segmented summary)"},
            "reliability": "Restricted" if cust_auth_ok is False else ("High" if customers else "Insufficient Data"),
            "metrics": {"customers_count": customers_total, "customers_auth_ok": cust_auth_ok},
        }

    if domain == "forecasting":
        return {
            "domain": domain,
            "screen_id": "UX-215",
            "title": pick("Satış Görünümü", "Sales Outlook", "Umsatzprognose"),
            "data_state": "estimated" if forecast.get("status") == "validated" else "unavailable",
            "what_happened": pick(
                f"{forecast.get('days_available', 0)} günlük veri ile günlük ort. {fmt_num(forecast.get('projected_daily_avg'), lang)} öngörülüyor (WAPE %{fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)})." if forecast.get("status") == "validated" else f"Doğrulanmış tahmin için en az 14 gün gerekli (mevcut: {forecast.get('days_available', 0)} gün).",
                f"Projected daily run-rate {fmt_num(forecast.get('projected_daily_avg'), lang)} over {forecast.get('days_available', 0)} days (WAPE {fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)}%)." if forecast.get("status") == "validated" else f"Minimum 14 continuous daily observations required before forecasting (available: {forecast.get('days_available', 0)}).",
                f"Prognostizierter Tagesdurchschnitt {fmt_num(forecast.get('projected_daily_avg'), lang)} über {forecast.get('days_available', 0)} Tage (WAPE {fmt_num(forecast.get('validation_metrics', {}).get('wape'), lang, 1)}%)." if forecast.get("status") == "validated" else f"Mindestens 14 tägliche Beobachtungen erforderlich (verfügbar: {forecast.get('days_available', 0)}).",
            ),
            "why_it_matters": pick(
                "Sıfır satışlı günler ve walk-forward doğrulama hatası (MAE/RMSE/WAPE) gizlenmeden şeffaf raporlanır.",
                "Walk-forward holdout validation (MAE, RMSE, WAPE) preserves zero-demand days so forecasts reflect real volatility.",
                "Walk-Forward-Validierung (MAE, RMSE, WAPE) berücksichtigt Null-Tage für realistische Erwartungen.",
            ),
            "recommended_action": pick(
                "Tahmin güveni Düşük ise yüksek sabit maliyet taahhütlerini kademeli tutun.",
                "Keep fixed inventory commitments conservative when WAPE uncertainty is elevated.",
                "Halten Sie fixe Bestellmengen konservativ, solange die WAPE-Unsicherheit hoch ist.",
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
            "title": pick("Vergi & Nakit Planlama", "Tax and Cash Planning", "Steuer- & Liquiditätsplanung"),
            "data_state": "estimated" if due > 0 else "unavailable",
            "what_happened": pick(
                f"Tahmini vergi hedefi {fmt_num(due, lang)} {cur}, ayrılan tutar {fmt_num(saved, lang)} {cur} (kalan açık: {fmt_num(gap, lang)} {cur})." if due > 0 else "Seçili vergi bölgesi için henüz tahmini vergi yükümlülüğü hesaplanmadı.",
                f"Estimated tax reserve target {fmt_num(due, lang)} {cur}, reserved {fmt_num(saved, lang)} {cur} (remaining gap: {fmt_num(gap, lang)} {cur})." if due > 0 else "No estimated tax obligation computed for the active jurisdiction yet.",
                f"Geschätztes Steuerziel {fmt_num(due, lang)} {cur}, reserviert {fmt_num(saved, lang)} {cur} (offene Lücke: {fmt_num(gap, lang)} {cur})." if due > 0 else "Noch keine geschätzte Steuerlast für das aktive Steuergebiet berechnet.",
            ),
            "why_it_matters": pick(
                "Satışlardan gelen brüt nakdin vergi ve KDV/income tax payı ayrılmadığında kasa yanılsaması oluşur (kesin mali müşavirlik tavsiyesi değildir).",
                "Setting aside tax reserves prevents spending money owed to tax authorities. Estimates depend on configured jurisdiction and are not formal legal/tax advice.",
                "Steuerrücklagen verhindern Cashflow-Engpässe bei Fälligkeit (Schätzung auf Basis Ihrer Angaben, keine Steuerberatung).",
            ),
            "recommended_action": pick(
                f"Kasaya {fmt_num(gap, lang)} {cur} ek rezerv ayırın ve vergi takvimini doğrulayın." if gap > 0 else "Vergi bölgenizi ve efektif oranınızı profilinizden güncel tutun.",
                f"Allocate {fmt_num(gap, lang)} {cur} into your Tax Vault reserve and confirm jurisdiction filings." if gap > 0 else "Review jurisdiction, tax year, and effective rate assumptions.",
                f"Legen Sie {fmt_num(gap, lang)} {cur} in Ihren Tax Vault zurück und prüfen Sie die Fristen." if gap > 0 else "Überprüfen Sie Steuergebiet und Steuersatzannahmen.",
            ),
            "how_calculated": {
                "jurisdiction": tx_prof.get("country") or tx_prof.get("jurisdiction") or "TR",
                "tax_year": tx.get("tax_year"),
                "tariff_year": tx.get("tariff_year"),
                "reserve_progress_pct": pct,
                "limitation": "Estimated planning reserve only — verify filings with a licensed CPA / SMMM.",
            },
            "reliability": "Estimated",
            "metrics": {"estimated_tax_due": tx.get("estimated_tax_due"), "reserve_saved": saved, "reserve_gap": tx.get("reserve_gap"), "reserve_progress_pct": pct, "currency": cur},
        }

    if domain in ("market", "simulator", "reports") and connected and net_sales is not None:
        return _connected_domain_insight(domain, lp, pnl, fmt=lambda v, d=None: fmt_num(v, lang, d), pick=pick, currency=cur)

    # Marketing, and the other domains while no store is connected
    screen_map = {
        "marketing": ("UX-213", pick("Pazarlama Zekâsı", "Marketing Intelligence", "Marketing-Intelligenz")),
        "market": ("UX-214", pick("Pazar & Rekabet Zekâsı", "Market Intelligence", "Markt- & Wettbewerbsintelligenz")),
        "simulator": ("UX-216", pick("What-if Simülatörü", "Scenario Simulator", "What-if-Simulator")),
        "reports": ("UX-218", pick("Yönetici Raporları", "Executive Reports", "Management-Berichte")),
    }
    sid, title = screen_map.get(domain, ("UX-209", domain.title()))
    total_ad, roas = ads_totals(ads)
    return {
        "domain": domain,
        "screen_id": sid,
        "title": title,
        "data_state": "live" if (domain == "marketing" and total_ad > 0) or connected else "manual",
        "what_happened": pick(
            f"Reklam harcaması {fmt_num(total_ad, lang)} {cur} | Ortalama ROAS: {fmt_num(roas, lang, 2) if roas is not None else 'Hesaplanamıyor'}." if domain == "marketing" else pick("Karar simülasyonu ve yönetici dışa aktarım araçları aktif verinizle çalışmaya hazır.", "Deterministic decision models and export tools are ready.", "Deterministische Entscheidungsmodelle und Berichte stehen bereit."),
            f"Tracked ad spend {fmt_num(total_ad, lang)} {cur} | Blended ROAS: {fmt_num(roas, lang, 2) if roas is not None else 'Unavailable'}." if domain == "marketing" else "Deterministic decision engines and executive exports run directly on your verified store & ledger state.",
            f"Erfasste Werbeausgaben {fmt_num(total_ad, lang)} {cur} | Blended ROAS: {fmt_num(roas, lang, 2) if roas is not None else 'Nicht verfügbar'}." if domain == "marketing" else "Deterministische Entscheidungsmodelle und Berichte arbeiten direkt auf Ihrem verifizierten Datenstand.",
        ),
        "why_it_matters": pick(
            "Hesaplamalar yapay zekâ tahmini değil, deterministik birim ekonomi formülleri kullanır.",
            "All metrics distinguish observed performance from pricing hypotheses and confounding variables.",
            "Alle Kennzahlen trennen beobachtete Ergebnisse sauber von Preishypothesen.",
        ),
        "recommended_action": pick(
            "Fiyat/indirim değişikliklerini devreye almadan önce Başabaş Adet artışını doğrulayın.",
            "Run break-even sensitivity checks before discounting high-volume SKUs.",
            "Prüfen Sie vor Rabattaktionen immer die Break-even-Absatzschwelle.",
        ),
        "how_calculated": {"friendly_labels": FRIENDLY_LABELS},
        "reliability": "Deterministic",
        "metrics": {"ad_spend": total_ad, "roas": roas, "currency": cur},
    }


def _connected_domain_insight(domain: str, lp: Dict[str, Any], pnl: Dict[str, Any], *, fmt: Any, pick: Any, currency: str) -> Dict[str, Any]:
    """Market, simulator and reports: what this store's own figures say, and what OPS does not know."""
    if domain == "market":
        channels = sorted((c for c in lp.get("channel_breakdown") or [] if float(c.get("gross_revenue") or 0) > 0), key=lambda c: -float(c["gross_revenue"]))
        total = sum(float(c["gross_revenue"]) for c in channels)
        parts = " · ".join(f"{str(c['channel']).title()} %{fmt(float(c['gross_revenue']) / total * 100, 0)}" for c in channels) if total else ""
        best = max(channels, key=lambda c: float(c.get("net_margin_pct") or 0)) if channels else None
        name, margin = (str(best["channel"]).title(), fmt(best.get("net_margin_pct"), 1)) if best else ("", "")
        return {
            "domain": domain, "screen_id": "UX-214", "title": pick("Pazar & Rekabet Zekâsı", "Market Intelligence", "Markt- & Wettbewerbsintelligenz"),
            "data_state": "live" if channels else "unavailable",
            "what_happened": pick(f"Satış dağılımı: {parts}. Reklam öncesi en yüksek marj {name} kanalında (%{margin}).", f"Sales split: {parts}. {name} has the highest margin before ads (%{margin}).", f"Umsatzverteilung: {parts}. {name} hat die höchste Marge vor Werbung (%{margin}).") if channels
            else pick("Henüz kanal bazında satış yok.", "There are no sales by channel yet.", "Es gibt noch keine Verkäufe nach Kanal."),
            "why_it_matters": pick("Tek kanala bağımlılık, komisyon veya kural değişikliklerinde riski büyütür. Rakip fiyat verisi bağlı olmadığı için rakip karşılaştırması gösterilmez.", "Depending on one channel raises risk when fees or rules change. No competitor price source is connected, so no competitor comparison is shown.", "Die Abhängigkeit von einem Kanal erhöht das Risiko bei Gebühren- oder Regeländerungen. Ohne angebundene Wettbewerbspreise wird kein Vergleich gezeigt."),
            "recommended_action": pick(f"Yeni ürünleri ve bütçeyi önce {name} üzerinde deneyin.", f"Try new products and budget on {name} first.", f"Testen Sie neue Produkte und Budget zuerst auf {name}.") if len(channels) > 1
            else pick("İkinci bir satış kanalı bağlayarak marjları karşılaştırın.", "Connect a second sales channel to compare margins.", "Verbinden Sie einen zweiten Kanal, um Margen zu vergleichen."),
            "how_calculated": {"formula": "Channel share = channel gross revenue / total gross revenue; margin before ad spend"},
            "reliability": "Medium", "metrics": {"channels": [{k: c.get(k) for k in ("channel", "gross_revenue", "net_margin_pct")} for c in channels], "currency": currency},
        }
    net_sales, orders = float(pnl.get("net_sales") or 0), int(pnl.get("orders") or 0)
    if domain == "simulator":
        # Unit contribution share: what is left of a sale after product, shipping and payment costs, before ads.
        variable = sum(float(pnl.get(k) or 0) for k in ("total_cogs", "total_shipping", "total_gateway"))
        share = (net_sales - variable) / net_sales if net_sales > 0 else 0.0
        uplift = 0.10 / (share - 0.10) * 100 if share > 0.10 else None
        return {
            "domain": domain, "screen_id": "UX-216", "title": pick("What-if Simülatörü", "Scenario Simulator", "What-if-Simulator"), "data_state": "estimated",
            "what_happened": pick(f"%10 indirimde aynı brüt katkıyı korumak için adet satışının en az %{fmt(uplift, 0)} artması gerekir.", f"At a 10% discount, unit sales must rise at least {fmt(uplift, 0)}% to keep the same contribution.", f"Bei 10 % Rabatt muss der Absatz um mindestens {fmt(uplift, 0)} % steigen, um den Deckungsbeitrag zu halten.") if uplift is not None
            else pick("Reklam öncesi katkı marjınız %10'un altında; %10 indirim her satışta zarar yazdırır.", "Your contribution before ads is below 10%, so a 10% discount loses money on every sale.", "Ihr Deckungsbeitrag vor Werbung liegt unter 10 %; 10 % Rabatt bringt bei jedem Verkauf Verlust."),
            "why_it_matters": pick(f"Satışın %{fmt(share * 100, 1)} kadarı ürün, kargo ve ödeme giderlerinden sonra kalıyor; indirimin tamamı bu paydan düşer.", f"{fmt(share * 100, 1)}% of each sale is left after product, shipping and payment costs, and a discount comes entirely out of that share.", f"Nach Produkt-, Versand- und Zahlungskosten bleiben {fmt(share * 100, 1)} % des Umsatzes; ein Rabatt geht voll zulasten dieses Anteils."),
            "recommended_action": pick("İndirimi açmadan önce simülatörde kendi oranınızı deneyin.", "Try your own discount in the simulator before you launch it.", "Testen Sie Ihren Rabatt im Simulator, bevor Sie ihn starten."),
            "how_calculated": {"formula": "Required volume uplift = discount / (contribution share - discount); payment fees held constant"},
            "reliability": "Medium", "metrics": {"contribution_share_pct": round(share * 100, 1), "uplift_needed_at_10pct_discount": round(uplift, 1) if uplift is not None else None, "currency": currency},
        }
    net_profit = pnl.get("net_profit")
    return {
        "domain": domain, "screen_id": "UX-218", "title": pick("Yönetici Raporları", "Executive Reports", "Management-Berichte"), "data_state": "live",
        "what_happened": pick(f"Rapor {fmt(orders)} siparişi, {fmt(net_sales)} {currency} net satışı ve {fmt(net_profit)} {currency} katkı kârı kapsıyor.", f"The report covers {fmt(orders)} orders, {fmt(net_sales)} {currency} net sales and {fmt(net_profit)} {currency} contribution profit.", f"Der Bericht umfasst {fmt(orders)} Bestellungen, {fmt(net_sales)} {currency} Nettoumsatz und {fmt(net_profit)} {currency} Deckungsbeitrag."),
        "why_it_matters": pick("Muhasebeciniz veya ekibinizle aynı rakamlar üzerinden konuşmanızı sağlar.", "It lets you and your accountant or team work from the same figures.", "So arbeiten Sie mit Steuerberatung und Team auf derselben Zahlenbasis."),
        "recommended_action": pick("PDF veya Excel olarak indirip dönem kapanışında saklayın.", "Download it as PDF or Excel and keep it with your period close.", "Laden Sie ihn als PDF oder Excel und bewahren Sie ihn zum Periodenabschluss auf."),
        "how_calculated": {"formula": "Same figures as Financial Intelligence, over the synced sales window", "sales_window_days": lp.get("sales_window_days")},
        "reliability": "High" if not lp.get("estimated_sku_count") else "Medium", "metrics": {"orders": orders, "net_sales": net_sales, "net_profit": net_profit, "currency": currency},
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
        {"id": "finance", "name": p3("Finans", "Finance", "Finanzen"), "route": "insights:financial", "status": "healthy" if (margin or 0) >= 15 else ("warning" if has_live else "neutral"), "summary": p3(f"Katkı kârı ve nakit akışı · {mem_count} hafıza kuralı bağlı.", f"Contribution profit & cashflow · {mem_count} memory rules linked.", f"Deckungsbeitrag & Cashflow · {mem_count} Regeln."), "metric": f"%{round(float(margin), 1)}" if margin is not None else "—"},
        {"id": "products", "name": p3("Ürünler", "Products", "Produkte"), "route": "insights:product", "status": "healthy" if has_live else "neutral", "summary": p3("Birim ekonomisi, COGS ve öncelikli kâr getiren ürünler.", "Unit economics, COGS and high-margin SKU focus.", "Stückkosten, COGS und Top-Margen-SKUs."), "metric": p3("Canlı SKU", "SKU Focus", "SKU-Fokus")},
        {"id": "customers", "name": p3("Müşteriler", "Customers", "Kunden"), "route": "insights:customer", "status": "healthy" if buyers else "neutral", "summary": p3("Müşteri ağı, sadakat, LTV ve tekrar satın alma.", "Customer network, loyalty, LTV and repeat purchases.", "Kundennetzwerk, Treue, LTV & Wiederkauf."), "metric": "—" if buyers is None else str(buyers)},
        {"id": "marketing", "name": p3("Pazarlama", "Marketing", "Marketing"), "route": "insights:marketing", "status": "neutral", "summary": p3("Reklam kuleleri, başabaş ROAS ve bütçe dağılımı.", "ROAS towers, break-even thresholds and channel split.", "ROAS-Türme, Break-even und Kanalbudget."), "metric": p3("ROAS Takibi", "ROAS Watch", "ROAS-Fokus")},
        {"id": "operations", "name": p3("Operasyon", "Operations", "Betrieb"), "route": "insights:inventory", "status": "neutral" if tax_pct is None else ("healthy" if float(tax_pct) >= 60 else "warning"), "summary": p3("Stok koruma, akıllı sipariş, vergi rezervi ve aksiyonlar.", "Inventory safety, smart reorder, tax vault and actions.", "Bestandsschutz, Nachbestellung & Steuertresor."), "metric": f"%{float(tax_pct):.0f}" if tax_pct is not None else "—"},
        {"id": "future", "name": p3("Gelecek", "Future", "Zukunft"), "route": "insights:forecasting", "status": "healthy" if h_status == "validated" else "warning", "summary": p3("Ay/çeyrek/yıl sonu projeksiyonu ve doğruluk kalibrasyonu.", "Month/quarter/year projections & forecast calibration.", "Monats-/Quartals-/Jahresprognosen."), "metric": p3("3 Senaryo", "3 Bands", "3 Szenarien")},
        {"id": "economy", "name": p3("Ekonomi", "Economy", "Ökonomie"), "route": "insights:simulator", "status": "neutral", "summary": p3("Enflasyon, döviz kuru (USD/EUR/TRY), maliyet ve fiyat duyarlılığı.", "Inflation, FX sensitivity, unit cost and price simulation.", "Inflation, Wechselkurse, Kosten & Preissimulation."), "metric": cur},
    ]
    return {
        "tagline": "Your business. Your decisions. Your future. All in sight.",
        "nodes": nodes,
        "linked_memory_count": mem_count,
        "projections_status": h_status,
    }


