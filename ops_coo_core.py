"""
OPS Intelligence Core COO Value Loop Engine (Master Directive Phase B + Addendum V1.1).

Integrated Value Loop:
  Business Memory -> Daily Brief -> Action Center -> OPS Momentum
    -> Outcome Measurement -> Validated Learning -> Updated Business Memory

Brand Philosophy:
  Understand. Act. Grow. ("Your business. Your progress. Your OPS.")
"""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
import hashlib
from typing import Any, Dict, List, Optional


BRAND_PHILOSOPHY = {
    "core": "Understand. Act. Grow.",
    "supporting": "Your business. Your progress. Your OPS.",
    "pillars": {
        "understand": "Know what matters",
        "act": "Make better decisions",
        "grow": "See your progress",
    },
}

VALID_MEMORY_CATEGORIES = (
    "business_profile",
    "business_goals",
    "communication_preferences",
    "operational_constraints",
    "supplier_lead_times",
    "financial_targets",
    "campaign_history",
    "seasonal_patterns",
    "decision_history",
    "action_history",
    "verified_outcomes",
    "model_performance_history",
)

PROHIBITED_MEMORY_PII_KEYS = {
    "customer_email", "buyer_email", "phone", "phone_number",
    "shipping_address", "billing_address", "customer_phone",
}

ACTION_CATEGORIES = (
    "Revenue",
    "Profit",
    "Inventory",
    "Marketing",
    "Customers",
    "Fulfillment",
    "Pricing",
    "Risk",
    "Growth",
    "Data Quality",
    "Strategic Planning",
)

ACTION_STATUSES = (
    "New",
    "Reviewing",
    "Accepted",
    "In Progress",
    "Completed",
    "Measuring",
    "Verified",
    "Dismissed",
    "Snoozed",
)

ACHIEVEMENT_CATEGORIES = (
    "revenue_milestone",
    "profitability_improvement",
    "inventory_improvement",
    "reduced_stockout_frequency",
    "customer_retention_improvement",
    "fulfillment_efficiency",
    "reduced_operational_costs",
    "marketing_efficiency",
    "completed_strategic_actions",
    "forecast_accuracy_improvement",
    "data_quality_improvement",
    "merchant_defined_goal",
)

REVIEW_PERIODS = (
    "daily_wins",
    "weekly_momentum",
    "monthly_business_review",
    "quarterly_growth_review",
    "annual_business_review",
)

# In-memory tenant-scoped fallbacks when additive Supabase tables are not yet migrated
_MEM_MEMORY: Dict[str, List[Dict[str, Any]]] = {}
_MEM_ACTIONS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_GOALS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_ACHIEVEMENTS: Dict[str, List[Dict[str, Any]]] = {}
_MEM_TIMELINE: Dict[str, List[Dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _norm_email(email: str) -> str:
    return (email or "").strip().lower()


def _strip_prohibited_pii(obj: Any) -> Any:
    if isinstance(obj, dict):
        return {
            str(k): _strip_prohibited_pii(v)
            for k, v in obj.items()
            if str(k).strip().lower() not in PROHIBITED_MEMORY_PII_KEYS
        }
    if isinstance(obj, list):
        return [_strip_prohibited_pii(x) for x in obj]
    return obj


# ─────────────────────────────────────────────
# 1. BUSINESS MEMORY (P0, Section 13)
# ─────────────────────────────────────────────

def upsert_memory(
    db: Any,
    user_email: str,
    category: str,
    memory_key: str,
    title: str,
    content: Dict[str, Any],
    provenance: str = "merchant_provided",
    confidence: float = 1.0,
    relevance_score: float = 1.0,
    retention_days: Optional[int] = None,
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    cat = (category or "").strip().lower()
    if cat not in VALID_MEMORY_CATEGORIES:
        raise ValueError(f"Unsupported Business Memory category: {category}")
    if provenance not in ("merchant_provided", "ai_inferred", "system_observed"):
        raise ValueError("Invalid provenance value.")
    key = (memory_key or hashlib.sha1(f"{cat}:{title}".encode()).hexdigest()[:12]).strip()[:120]
    clean_content = _strip_prohibited_pii(content or {})
    now = _now_iso()
    record = {
        "user_email": email,
        "category": cat,
        "memory_key": key,
        "title": str(title or key)[:180],
        "content": clean_content,
        "provenance": provenance,
        "confidence": max(0.0, min(1.0, round(float(confidence), 3))),
        "relevance_score": max(0.0, min(1.0, round(float(relevance_score), 3))),
        "retention_days": int(retention_days) if retention_days is not None else None,
        "updated_at": now,
    }
    bucket = _MEM_MEMORY.setdefault(email, [])
    existing_idx = next((i for i, r in enumerate(bucket) if r["category"] == cat and r["memory_key"] == key), None)
    if existing_idx is not None:
        record["created_at"] = bucket[existing_idx].get("created_at", now)
        bucket[existing_idx] = record
    else:
        record["created_at"] = now
        bucket.append(record)

    if db is not None:
        try:
            rows = db.table("business_memory").select("id").eq("user_email", email).eq("category", cat).eq("memory_key", key).limit(1).execute().data or []
            if rows:
                db.table("business_memory").update(record).eq("user_email", email).eq("category", cat).eq("memory_key", key).execute()
            else:
                db.table("business_memory").insert(record).execute()
        except Exception:
            pass
    return deepcopy(record)


def list_memory(db: Any, user_email: str, category: Optional[str] = None) -> List[Dict[str, Any]]:
    email = _norm_email(user_email)
    cat = (category or "").strip().lower() or None
    if db is not None:
        try:
            q = db.table("business_memory").select("*").eq("user_email", email)
            if cat:
                q = q.eq("category", cat)
            rows = q.order("updated_at", desc=True).limit(200).execute().data
            if rows is not None and len(rows) > 0:
                return rows
        except Exception:
            pass
    items = _MEM_MEMORY.get(email, [])
    if cat:
        items = [r for r in items if r.get("category") == cat]
    return deepcopy(sorted(items, key=lambda x: x.get("updated_at", ""), reverse=True))


def delete_memory(db: Any, user_email: str, category: str, memory_key: str) -> bool:
    email = _norm_email(user_email)
    cat = (category or "").strip().lower()
    bucket = _MEM_MEMORY.get(email, [])
    before = len(bucket)
    _MEM_MEMORY[email] = [r for r in bucket if not (r.get("category") == cat and r.get("memory_key") == memory_key)]
    removed = len(_MEM_MEMORY[email]) < before
    if db is not None:
        try:
            db.table("business_memory").delete().eq("user_email", email).eq("category", cat).eq("memory_key", memory_key).execute()
            removed = True
        except Exception:
            pass
    return removed


# ─────────────────────────────────────────────
# 2. ACTION CENTER (P0, Section 15)
# ─────────────────────────────────────────────

def compute_priority_score(
    impact: float,
    urgency: float,
    confidence: float,
    ease: float,
    critical_override: bool = False,
) -> float:
    """
    Priority Score = 0.35*Impact + 0.25*Urgency + 0.25*Confidence + 0.15*Ease
    Inputs clamped cleanly to 0..100.
    """
    def _clamp(v: float) -> float:
        return max(0.0, min(100.0, float(v)))

    score = (
        0.35 * _clamp(impact)
        + 0.25 * _clamp(urgency)
        + 0.25 * _clamp(confidence)
        + 0.15 * _clamp(ease)
    )
    if critical_override:
        return round(max(95.0, score), 2)
    return round(score, 2)


def upsert_action_item(db: Any, user_email: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    email = _norm_email(user_email)
    cat = str(payload.get("category") or "Profit").strip()
    if cat not in ACTION_CATEGORIES:
        raise ValueError(f"Unsupported Action Center category: {cat}")
    status = str(payload.get("status") or "New").strip()
    if status not in ACTION_STATUSES:
        raise ValueError(f"Unsupported Action Center status: {status}")

    title = str(payload.get("title") or "").strip()[:180]
    if not title:
        raise ValueError("Action title is required.")
    fp = str(
        payload.get("action_fingerprint")
        or hashlib.sha1(f"{cat.lower()}::{title.lower()}".encode()).hexdigest()[:16]
    )

    impact = float(payload.get("impact_score", 60))
    urgency = float(payload.get("urgency_score", 55))
    confidence = float(payload.get("confidence_score", 70))
    ease = float(payload.get("ease_score", 65))
    critical = bool(payload.get("critical_override", False))
    priority_score = compute_priority_score(impact, urgency, confidence, ease, critical)
    now = _now_iso()

    item = {
        "user_email": email,
        "shop_domain": str(payload.get("shop_domain") or ""),
        "action_fingerprint": fp,
        "category": cat,
        "title": title,
        "description": str(payload.get("description") or ""),
        "supporting_evidence": payload.get("supporting_evidence") or {},
        "business_importance": str(payload.get("business_importance") or ""),
        "suggested_action": str(payload.get("suggested_action") or ""),
        "estimated_impact": str(payload.get("estimated_impact") or "Not yet estimated"),
        "actual_outcome": str(payload.get("actual_outcome") or ""),
        "outcome_plan": str(payload.get("outcome_plan") or "Compare 14-day pre/post metric window"),
        "impact_score": impact,
        "urgency_score": urgency,
        "confidence_score": confidence,
        "ease_score": ease,
        "priority_score": priority_score,
        "critical_override": critical,
        "status": status,
        "dismiss_reason": str(payload.get("dismiss_reason") or ""),
        "owner": str(payload.get("owner") or "Founder"),
        "related_metrics": payload.get("related_metrics") or [],
        "due_at": payload.get("due_at"),
        "snoozed_until": payload.get("snoozed_until"),
        "updated_at": now,
    }

    bucket = _MEM_ACTIONS.setdefault(email, [])
    idx = next((i for i, a in enumerate(bucket) if a["action_fingerprint"] == fp), None)
    if idx is not None:
        item["created_at"] = bucket[idx].get("created_at", now)
        bucket[idx] = item
    else:
        item["created_at"] = now
        bucket.append(item)

    if db is not None:
        try:
            rows = db.table("action_center_items").select("id").eq("user_email", email).eq("action_fingerprint", fp).limit(1).execute().data or []
            if rows:
                db.table("action_center_items").update(item).eq("user_email", email).eq("action_fingerprint", fp).execute()
            else:
                db.table("action_center_items").insert(item).execute()
        except Exception:
            pass

    # Closed Value Loop hook: verified/completed actions feed Business Memory + Growth Timeline
    if status in ("Completed", "Verified"):
        upsert_memory(
            db,
            email,
            "action_history",
            f"act_{fp}",
            title,
            {
                "action_fingerprint": fp,
                "category": cat,
                "status": status,
                "estimated_impact": item["estimated_impact"],
                "actual_outcome": item["actual_outcome"] or "pending_measurement",
            },
            provenance="system_observed",
            confidence=0.95 if status == "Verified" else 0.80,
        )
        if status == "Verified" and item["actual_outcome"]:
            upsert_memory(
                db,
                email,
                "verified_outcomes",
                f"out_{fp}",
                f"Verified outcome: {title}",
                {"action_fingerprint": fp, "actual_outcome": item["actual_outcome"], "evidence": item["supporting_evidence"]},
                provenance="system_observed",
                confidence=0.95,
            )
        add_timeline_entry(
            db,
            email,
            event_type="action_completed" if status == "Completed" else "milestone_verified",
            title=title,
            summary=item["actual_outcome"] or item["suggested_action"],
            evidence={"category": cat, "status": status, "supporting_evidence": item["supporting_evidence"]},
            related_ids=[fp],
            entry_id=f"tl_act_{fp}_{status.lower()}",
        )
    return deepcopy(item)


def list_action_items(db: Any, user_email: str) -> List[Dict[str, Any]]:
    email = _norm_email(user_email)
    items: Optional[List[Dict[str, Any]]] = None
    if db is not None:
        try:
            rows = db.table("action_center_items").select("*").eq("user_email", email).limit(200).execute().data
            if rows:
                items = rows
        except Exception:
            pass
    if items is None:
        items = deepcopy(_MEM_ACTIONS.get(email, []))
    return sorted(
        items,
        key=lambda a: (1 if a.get("critical_override") else 0, float(a.get("priority_score") or 0)),
        reverse=True,
    )


# ─────────────────────────────────────────────
# 3. OPS MOMENTUM, WEEKLY MOMENTUM, ACHIEVEMENTS & TIMELINE (V1.1)
# ─────────────────────────────────────────────

def create_goal(
    db: Any,
    user_email: str,
    title: str,
    category: str = "strategic_actions",
    metric_name: str = "",
    target_value: Optional[float] = None,
    current_value: Optional[float] = None,
    weight: float = 1.0,
    eligible: bool = True,
    period_key: Optional[str] = None,
    goal_key: Optional[str] = None,
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    now_dt = datetime.now(timezone.utc)
    iso_week = f"{now_dt.isocalendar().year}-W{now_dt.isocalendar().week:02d}"
    pkey = (period_key or iso_week).strip()
    gkey = (goal_key or hashlib.sha1(f"{pkey}::{title}".encode()).hexdigest()[:12]).strip()
    w = max(0.1, float(weight or 1.0))
    now = _now_iso()
    goal = {
        "user_email": email,
        "goal_key": gkey,
        "title": str(title or "").strip()[:180],
        "category": category if category in ACHIEVEMENT_CATEGORIES else "merchant_defined_goal",
        "metric_name": str(metric_name or ""),
        "target_value": float(target_value) if target_value is not None else None,
        "current_value": float(current_value) if current_value is not None else None,
        "weight": round(w, 2),
        "eligible": bool(eligible),
        "completed": False,
        "completed_at": None,
        "period_key": pkey,
        "updated_at": now,
        "created_at": now,
    }
    bucket = _MEM_GOALS.setdefault(email, [])
    idx = next((i for i, g in enumerate(bucket) if g["goal_key"] == gkey), None)
    if idx is not None:
        goal["completed"] = bucket[idx].get("completed", False)
        goal["completed_at"] = bucket[idx].get("completed_at")
        bucket[idx] = goal
    else:
        bucket.append(goal)

    if db is not None:
        try:
            rows = db.table("ops_momentum_goals").select("id").eq("user_email", email).eq("goal_key", gkey).limit(1).execute().data or []
            if rows:
                db.table("ops_momentum_goals").update(goal).eq("user_email", email).eq("goal_key", gkey).execute()
            else:
                db.table("ops_momentum_goals").insert(goal).execute()
        except Exception:
            pass

    add_timeline_entry(
        db,
        email,
        event_type="goal_changed",
        title=f"Goal set: {goal['title']}",
        summary=f"Period {pkey}, weight {goal['weight']}",
        evidence={"goal_key": gkey, "target_value": goal["target_value"]},
        related_ids=[gkey],
        entry_id=f"tl_goal_{gkey}",
    )
    return deepcopy(goal)


def complete_goal(
    db: Any,
    user_email: str,
    goal_key: str,
    measured_value: Optional[float] = None,
    attribution_type: str = "ops_action_verified",
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    bucket = _MEM_GOALS.setdefault(email, [])
    goal = next((g for g in bucket if g["goal_key"] == goal_key), None)
    if not goal and db is not None:
        try:
            rows = db.table("ops_momentum_goals").select("*").eq("user_email", email).eq("goal_key", goal_key).limit(1).execute().data or []
            if rows:
                goal = rows[0]
                bucket.append(goal)
        except Exception:
            pass
    if not goal:
        raise ValueError("Goal not found for this merchant.")

    now = _now_iso()
    goal["completed"] = True
    goal["completed_at"] = now
    goal["updated_at"] = now
    if measured_value is not None:
        goal["current_value"] = float(measured_value)

    if db is not None:
        try:
            db.table("ops_momentum_goals").update({
                "completed": True,
                "completed_at": now,
                "current_value": goal.get("current_value"),
                "updated_at": now,
            }).eq("user_email", email).eq("goal_key", goal_key).execute()
        except Exception:
            pass

    ach = record_achievement(
        db,
        user_email=email,
        merchant_id=email,
        category=goal.get("category") or "merchant_defined_goal",
        metric_definition=goal.get("title") or goal_key,
        baseline=None,
        current_value=goal.get("current_value"),
        measurement_period=goal.get("period_key") or "weekly",
        data_source="merchant_verified_goal",
        verification_status="verified",
        related_action_ids=[goal_key],
        confidence_or_limitations="Verified via explicit merchant completion record.",
        attribution_type=attribution_type,
    )
    return {"goal": deepcopy(goal), "achievement": ach}


def record_achievement(
    db: Any,
    *,
    user_email: str,
    merchant_id: str,
    category: str,
    metric_definition: str,
    baseline: Optional[float],
    current_value: Optional[float],
    measurement_period: str,
    data_source: str,
    verification_status: str = "verified",
    related_action_ids: Optional[List[str]] = None,
    confidence_or_limitations: str = "",
    attribution_type: str = "observed_business_improvement",
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    if category not in ACHIEVEMENT_CATEGORIES:
        raise ValueError(f"Unsupported achievement category: {category}")
    if attribution_type not in ("observed_business_improvement", "ops_action_verified"):
        raise ValueError("Invalid attribution_type.")

    ach_id = "ACH-" + hashlib.sha1(
        f"{email}::{category}::{metric_definition.strip().lower()}::{measurement_period.strip().lower()}".encode()
    ).hexdigest()[:12].upper()

    bucket = _MEM_ACHIEVEMENTS.setdefault(email, [])
    existing = next((a for a in bucket if a["achievement_id"] == ach_id), None)
    if existing:
        return deepcopy(existing)

    rec = {
        "achievement_id": ach_id,
        "merchant_id": merchant_id or email,
        "user_email": email,
        "category": category,
        "metric_definition": metric_definition,
        "baseline": baseline,
        "current_value": current_value,
        "measurement_period": measurement_period,
        "data_source": data_source,
        "verification_status": verification_status,
        "attribution_type": attribution_type,
        "related_action_ids": list(related_action_ids or []),
        "confidence_or_limitations": confidence_or_limitations,
        "achieved_at": _now_iso(),
    }
    bucket.append(rec)

    if db is not None:
        try:
            db.table("ops_achievements").insert({
                "achievement_id": rec["achievement_id"],
                "merchant_id": rec["merchant_id"],
                "user_email": email,
                "category": rec["category"],
                "metric_definition": rec["metric_definition"],
                "baseline_value": rec["baseline"],
                "current_value": rec["current_value"],
                "measurement_period": rec["measurement_period"],
                "data_source": rec["data_source"],
                "verification_status": rec["verification_status"],
                "attribution_type": rec["attribution_type"],
                "related_action_ids": rec["related_action_ids"],
                "confidence_or_limitations": rec["confidence_or_limitations"],
                "achieved_at": rec["achieved_at"],
            }).execute()
        except Exception:
            pass

    add_timeline_entry(
        db,
        email,
        event_type="milestone_verified",
        title=f"Achievement: {metric_definition}",
        summary=f"Source: {data_source} · Attribution: {attribution_type}",
        evidence=rec,
        related_ids=[ach_id, *(related_action_ids or [])],
        entry_id=f"tl_{ach_id}",
    )
    return deepcopy(rec)


def compute_weekly_momentum(
    db: Any,
    user_email: str,
    business_health_status: str = "insufficient_data",
    next_priority_title: Optional[str] = None,
    commentary: str = "",
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    goals: List[Dict[str, Any]] = []
    if db is not None:
        try:
            rows = db.table("ops_momentum_goals").select("*").eq("user_email", email).limit(100).execute().data
            if rows:
                goals = rows
        except Exception:
            pass
    if not goals:
        goals = deepcopy(_MEM_GOALS.get(email, []))

    eligible_goals = [g for g in goals if g.get("eligible", True)]
    completed_goals = [g for g in eligible_goals if g.get("completed")]
    remaining_goals = [g for g in eligible_goals if not g.get("completed")]

    total_count = len(eligible_goals)
    completed_count = len(completed_goals)
    total_weight = sum(max(0.1, float(g.get("weight") or 1.0)) for g in eligible_goals)
    completed_weight = sum(max(0.1, float(g.get("weight") or 1.0)) for g in completed_goals)

    # Critical rule (Section 31): NEVER display percentage when 0 eligible goals exist
    pct: Optional[float] = None
    if total_count > 0 and total_weight > 0:
        pct = round((completed_weight / total_weight) * 100.0, 1)

    achievements = deepcopy(_MEM_ACHIEVEMENTS.get(email, []))
    if not achievements and db is not None:
        try:
            ach_rows = db.table("ops_achievements").select("*").eq("user_email", email).limit(50).execute().data or []
            achievements = ach_rows
        except Exception:
            pass

    return {
        "philosophy_label": BRAND_PHILOSOPHY["core"],
        "eligible_goals_count": total_count,
        "completed_goals_count": completed_count,
        "remaining_goals_count": len(remaining_goals),
        "goal_completion_pct": pct,
        "weekly_objectives": eligible_goals,
        "completed_objectives": completed_goals,
        "remaining_objectives": remaining_goals,
        "verified_achievements": achievements,
        "business_health_status": business_health_status,
        "goal_vs_health_note": "Goal completion tracks completed eligible objectives; overall business health is evaluated separately from store revenue, margin, inventory, and retention.",
        "recommended_next_priority": next_priority_title or (remaining_goals[0]["title"] if remaining_goals else None),
        "ops_commentary": commentary,
    }


def add_timeline_entry(
    db: Any,
    user_email: str,
    event_type: str,
    title: str,
    summary: str = "",
    evidence: Optional[Dict[str, Any]] = None,
    related_ids: Optional[List[str]] = None,
    entry_id: Optional[str] = None,
) -> Dict[str, Any]:
    email = _norm_email(user_email)
    eid = entry_id or ("TL-" + hashlib.sha1(f"{email}::{event_type}::{title}::{_now_iso()}".encode()).hexdigest()[:12])
    now = _now_iso()
    rec = {
        "user_email": email,
        "entry_id": eid,
        "event_type": event_type,
        "title": str(title)[:180],
        "summary": str(summary)[:500],
        "evidence": _strip_prohibited_pii(evidence or {}),
        "related_ids": list(related_ids or []),
        "occurred_at": now,
        "updated_at": now,
    }
    bucket = _MEM_TIMELINE.setdefault(email, [])
    idx = next((i for i, e in enumerate(bucket) if e["entry_id"] == eid), None)
    if idx is not None:
        bucket[idx] = rec
    else:
        bucket.append(rec)
    if db is not None:
        try:
            rows = db.table("ops_growth_timeline").select("id").eq("user_email", email).eq("entry_id", eid).limit(1).execute().data or []
            if rows:
                db.table("ops_growth_timeline").update(rec).eq("user_email", email).eq("entry_id", eid).execute()
            else:
                db.table("ops_growth_timeline").insert(rec).execute()
        except Exception:
            pass
    return deepcopy(rec)


def list_timeline(db: Any, user_email: str) -> List[Dict[str, Any]]:
    email = _norm_email(user_email)
    if db is not None:
        try:
            rows = db.table("ops_growth_timeline").select("*").eq("user_email", email).order("occurred_at", desc=True).limit(200).execute().data
            if rows:
                return rows
        except Exception:
            pass
    return deepcopy(sorted(_MEM_TIMELINE.get(email, []), key=lambda x: x.get("occurred_at", ""), reverse=True))


def delete_timeline_entry(db: Any, user_email: str, entry_id: str) -> bool:
    email = _norm_email(user_email)
    bucket = _MEM_TIMELINE.get(email, [])
    before = len(bucket)
    _MEM_TIMELINE[email] = [e for e in bucket if e.get("entry_id") != entry_id]
    removed = len(_MEM_TIMELINE[email]) < before
    if db is not None:
        try:
            db.table("ops_growth_timeline").delete().eq("user_email", email).eq("entry_id", entry_id).execute()
            removed = True
        except Exception:
            pass
    return removed


# ─────────────────────────────────────────────
# 4. DAILY BRIEF, MOTIVATION ENGINE & PERIODIC REVIEWS
# ─────────────────────────────────────────────

def generate_personalized_motivation(
    *,
    has_sufficient_data: bool,
    net_margin_pct: Optional[float],
    completed_goals: int,
    total_goals: int,
    verified_achievements_count: int,
    tone: str = "calm_executive",
    lang: str = "tr",
) -> str:
    if not has_sufficient_data:
        if lang == "tr":
            return "Mağaza geçmişi henüz yeterli değil; net veriler biriktikçe ilerleme ve fırsatları kanıtlı şekilde takip edeceğim."
        return "Store history is not yet sufficient for trend commentary; as verified orders accumulate, progress will be tracked transparently."

    if tone == "direct_operator":
        if net_margin_pct is not None and net_margin_pct < 10.0:
            return (
                f"Net marj %{net_margin_pct:.1f} ile dar bölgede. Önce iade ve kargo kaçaklarını kapatmaya odaklanın."
                if lang == "tr"
                else f"Net margin is tight at {net_margin_pct:.1f}%. Focus first on closing return and shipping leaks."
            )
        return (
            f"{completed_goals}/{total_goals} hedef tamamlandı, {verified_achievements_count} doğrulanmış kazanım kaydedildi. Bir sonraki yüksek etkili aksiyona geçin."
            if lang == "tr"
            else f"{completed_goals}/{total_goals} eligible goals completed with {verified_achievements_count} verified achievements. Execute your next highest-impact priority."
        )

    # Default: calm_executive / encouraging_analytical
    if net_margin_pct is not None and net_margin_pct >= 18.0:
        return (
            f"Sağlıklı %{net_margin_pct:.1f} net marj korunuyor. Doğrulanmış {verified_achievements_count} ilerleme kaydının üzerine istikrarlı büyüme inşa edebilirsiniz."
            if lang == "tr"
            else f"Healthy {net_margin_pct:.1f}% net margin maintained across {verified_achievements_count} verified milestones. Stay disciplined on inventory and repeat retention."
        )
    return (
        "Sonuçlar karışık sinyaller gösteriyor; verilere dayalı net öncelikleri Action Center üzerinden sırayla doğrulayarak ilerleyin."
        if lang == "tr"
        else "Performance shows mixed signals; work through your evidence-backed Action Center priorities one step at a time."
    )


def build_daily_brief(
    *,
    merchant_name: str,
    shop_domain: str,
    timezone_str: str,
    has_live_store: bool,
    metrics: Dict[str, Any],
    actions: List[Dict[str, Any]],
    momentum: Dict[str, Any],
    lang: str = "tr",
    tone: str = "calm_executive",
) -> Dict[str, Any]:
    orders_count = int(metrics.get("orders_count") or 0)
    revenue = float(metrics.get("net_revenue") or metrics.get("total_revenue") or 0.0)
    net_profit = metrics.get("net_profit")
    margin_pct = metrics.get("net_margin_pct")
    data_freshness = metrics.get("data_freshness") or ("live" if has_live_store else "no_live_store")
    sufficient = bool(has_live_store and orders_count > 0)

    insights: List[Dict[str, Any]] = []
    risks: List[Dict[str, Any]] = []
    opportunities: List[Dict[str, Any]] = []

    if sufficient:
        insights.append({
            "what_happened": f"{orders_count} verified orders totaling {round(revenue, 2)} in active period.",
            "why_it_matters": "Baseline revenue and margin define how safely you can scale ad spend and inventory.",
            "what_to_do": "Review top-3 Action Center items before adjusting ad budgets.",
            "expected_impact": "Protects contribution margin on high-volume SKUs.",
            "confidence": "High" if margin_pct is not None else "Medium (missing some unit costs)",
            "supporting_evidence": {"orders_count": orders_count, "net_revenue": round(revenue, 2), "shop_domain": shop_domain},
            "data_freshness": data_freshness,
        })
        if margin_pct is not None and float(margin_pct) < 12.0:
            risks.append({
                "what_happened": f"Net margin is currently {float(margin_pct):.1f}%.",
                "why_it_matters": "Thin margins leave little room for ad CPA volatility or return spikes.",
                "what_to_do": "Audit lowest-margin SKUs and shipping/return bleeds.",
                "expected_impact": "Stabilizes unit economics before scaling.",
                "confidence": "High",
                "supporting_evidence": {"net_margin_pct": float(margin_pct)},
                "data_freshness": data_freshness,
            })
        elif float(metrics.get("repeat_rate_pct") or 0) > 15.0:
            opportunities.append({
                "what_happened": f"Repeat purchase rate reached {float(metrics.get('repeat_rate_pct') or 0):.1f}%.",
                "why_it_matters": "Returning buyers carry lower acquisition cost and higher contribution margin.",
                "what_to_do": "Launch retention follow-up on high-LTV cohort segments.",
                "expected_impact": "Higher blended LTV without extra paid CPA.",
                "confidence": "Medium",
                "supporting_evidence": {"repeat_rate_pct": metrics.get("repeat_rate_pct")},
                "data_freshness": data_freshness,
            })

    active_actions = [a for a in actions if a.get("status") not in ("Completed", "Verified", "Dismissed")]
    top_priorities = active_actions[:3]

    health_summary = (
        "insufficient_data"
        if not sufficient
        else ("attention_needed" if risks else "healthy")
    )
    commentary = generate_personalized_motivation(
        has_sufficient_data=sufficient,
        net_margin_pct=float(margin_pct) if margin_pct is not None else None,
        completed_goals=int(momentum.get("completed_goals_count") or 0),
        total_goals=int(momentum.get("eligible_goals_count") or 0),
        verified_achievements_count=len(momentum.get("verified_achievements") or []),
        tone=tone,
        lang=lang,
    )

    greeting_name = (merchant_name or "Founder").split()[0]
    return {
        "brand_philosophy": BRAND_PHILOSOPHY,
        "greeting": f"Understand. Act. Grow. — Welcome, {greeting_name}." if lang != "tr" else f"Anla. Harekete Geç. Büyü. — Hoş geldiniz, {greeting_name}.",
        "timezone": timezone_str or "UTC",
        "reporting_period": "Current rolling store snapshot",
        "business_health_summary": health_summary,
        "sufficient_data": sufficient,
        "performance_summary": {
            "shop_domain": shop_domain or None,
            "orders_count": orders_count if sufficient else None,
            "net_revenue": round(revenue, 2) if sufficient else None,
            "net_profit": net_profit if sufficient else None,
            "net_margin_pct": margin_pct if sufficient else None,
            "data_freshness": data_freshness,
        },
        "important_changes": insights,
        "critical_risks": risks,
        "opportunities": opportunities,
        "recommended_priorities": top_priorities,
        "suggested_next_action": top_priorities[0] if top_priorities else (
            None if sufficient else {
                "title": "Connect your Shopify store or upload store data to activate verified briefs.",
                "category": "Data Quality",
            }
        ),
        "ops_commentary": commentary,
    }


def build_periodic_review(
    period: str,
    *,
    actions: List[Dict[str, Any]],
    momentum: Dict[str, Any],
    daily_brief: Dict[str, Any],
) -> Dict[str, Any]:
    p = (period or "").strip().lower()
    if p not in REVIEW_PERIODS:
        raise ValueError(f"Unsupported review period: {period}")
    completed = [a for a in actions if a.get("status") in ("Completed", "Verified")]
    unresolved = [a for a in actions if a.get("status") not in ("Completed", "Verified", "Dismissed")][:5]
    return {
        "period": p,
        "brand_philosophy": BRAND_PHILOSOPHY["core"],
        "generated_at": _now_iso(),
        "data_sufficiency": daily_brief.get("sufficient_data", False),
        "performance_snapshot": daily_brief.get("performance_summary"),
        "meaningful_progress": {
            "completed_actions_count": len(completed),
            "verified_achievements": momentum.get("verified_achievements", []),
            "goal_completion_pct": momentum.get("goal_completion_pct"),
        },
        "unresolved_challenges": unresolved,
        "recommended_priorities": unresolved[:3],
        "ops_commentary": daily_brief.get("ops_commentary"),
    }
