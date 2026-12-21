"""
OPS HQ — Founder-Only Operating System & AI Review Center (Phase A Foundation).

Strictly isolated behind server-side `require_admin` checks. Never accessible
to normal merchant or team-member tokens. Never fabricates missing business KPIs,
competitor scores, or Shopify approvals.
"""
from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
import json
import os
import subprocess
from typing import Any, Dict, List, Optional


AI_REVIEW_STATES = (
    "Planned",
    "In Progress",
    "Implemented",
    "Tested",
    "Independent Review",
    "Changes Requested",
    "Verified",
    "Approved",
)

COMPETITOR_WEIGHTS: Dict[str, float] = {
    "actionability": 0.20,
    "analytical_accuracy": 0.15,
    "ease_of_use": 0.10,
    "pricing": 0.10,
    "customer_reviews": 0.10,
    "integrations": 0.10,
    "personalization": 0.10,
    "operational_analytics": 0.10,
    "customer_support": 0.05,
}

COMPETITOR_TARGETS: List[str] = [
    "Shopify Sidekick",
    "Shopify Analytics",
    "Triple Whale",
    "Polar Analytics",
    "TrueProfit",
    "BeProfit",
    "Lifetimely",
    "RetentionX",
    "Inventory Planner",
    "Better Reports",
    "Report Pundit",
]

INITIAL_CAMPAIGNS: List[Dict[str, str]] = [
    {"id": "CAM-001", "name": "Your First AI COO", "segment": "Shopify DTC €10k-€100k", "channel": "Shopify App Store + LinkedIn", "objective": "Install & activation"},
    {"id": "CAM-002", "name": "Hidden Profit Leaks", "segment": "Meta/Google scaling brands", "channel": "LinkedIn + SEO", "objective": "ROAS & shipping bleed audit"},
    {"id": "CAM-003", "name": "Stop Guessing", "segment": "Excel/spreadsheet founders", "channel": "SEO + Calculators", "objective": "Lead to free health check"},
    {"id": "CAM-004", "name": "Monday Brief", "segment": "Time-constrained solo founders", "channel": "Content + Email", "objective": "Daily/Weekly brief trial"},
    {"id": "CAM-005", "name": "Revenue Is Not Profit", "segment": "High revenue, thin margin stores", "channel": "Short-form video + LinkedIn", "objective": "Contribution margin trial"},
    {"id": "CAM-006", "name": "Founder Peace of Mind", "segment": "Solo DTC operators", "channel": "LinkedIn founder-led", "objective": "Retention & daily brief"},
    {"id": "CAM-007", "name": "Know Before It Happens", "segment": "Repeat-purchase consumables", "channel": "SEO + Content", "objective": "Inventory & stockout prevention"},
    {"id": "CAM-008", "name": "Your Business, Understood", "segment": "Returning beauty/wellness DTC", "channel": "App Store + Landing", "objective": "Business Memory onboarding"},
    {"id": "CAM-009", "name": "Free Store Health Check", "segment": "Cold Shopify traffic", "channel": "Calculators + Search", "objective": "Zero-friction activation"},
    {"id": "CAM-010", "name": "Founder Stories", "segment": "Community & agencies", "channel": "Case studies + Partner outreach", "objective": "Trust (verified customers only)"},
]

INITIAL_RISKS: List[Dict[str, Any]] = [
    {"id": "R-001", "category": "Compliance", "description": "Shopify approval failure / extension of pause past Jan 2, 2027", "probability": 3, "impact": 5, "owner": "Baran / Engineering"},
    {"id": "R-002", "category": "Security", "description": "Cross-tenant data leakage or unauthorized admin/AI access", "probability": 2, "impact": 5, "owner": "Security / Engineering"},
    {"id": "R-003", "category": "Competition", "description": "Shopify Sidekick bundles deeper native analytics for free", "probability": 4, "impact": 4, "owner": "Strategy"},
    {"id": "R-004", "category": "AI Quality", "description": "Incorrect AI recommendations or hallucinated store numbers", "probability": 3, "impact": 4, "owner": "AI Engineering"},
    {"id": "R-005", "category": "Commercial", "description": "Low trial-to-paid conversion below 15% target", "probability": 3, "impact": 4, "owner": "Growth / Product"},
    {"id": "R-006", "category": "Cost", "description": "Excessive OpenAI / LLM API cost abuse vs ARPU", "probability": 3, "impact": 3, "owner": "Engineering"},
    {"id": "R-007", "category": "UX", "description": "Complex multi-tab dashboard overwhelms first-time merchants", "probability": 4, "impact": 4, "owner": "Product Design"},
    {"id": "R-008", "category": "Retention", "description": "Customer churn above 5%/mo if daily value is not obvious", "probability": 3, "impact": 4, "owner": "Customer Success"},
    {"id": "R-009", "category": "Data Integrity", "description": "Missing COGS / ad spend causes partial profit calculations", "probability": 4, "impact": 3, "owner": "Analytics"},
    {"id": "R-010", "category": "Focus", "description": "Premature platform expansion diluting Shopify execution", "probability": 3, "impact": 4, "owner": "Founder"},
    {"id": "R-011", "category": "Operations", "description": "Founder workload bottleneck across sales, support, and QA", "probability": 4, "impact": 3, "owner": "Founder"},
    {"id": "R-012", "category": "Pricing", "description": "Incorrect pricing tiers / value mismatch for target ICP", "probability": 3, "impact": 3, "owner": "Founder / Strategy"},
    {"id": "R-013", "category": "Compliance", "description": "Unsupported marketing claims or non-compliant outreach", "probability": 2, "impact": 4, "owner": "Growth"},
    {"id": "R-014", "category": "Trust / Retention", "description": "Premature or fabricated achievements eroding merchant trust in OPS Momentum", "probability": 2, "impact": 5, "owner": "Product / AI"},
    {"id": "R-015", "category": "UX / Retention", "description": "Value-loop notification fatigue or complex goal UI hurting weekly adoption", "probability": 3, "impact": 3, "owner": "Product Design"},
]

DEFAULT_TASKS: List[Dict[str, Any]] = [
    {
        "task_id": "T-001",
        "phase": "A",
        "priority": "P0",
        "requirement": "Repo audit, recoverable Git checkpoint, and architecture inventory",
        "dependencies": [],
        "acceptance_criteria": "Checkpoint tag created; baseline tests and production risks documented honestly",
        "status": "Tested",
        "modified_files": ["docs/MASTER_PLAN_AND_TASK_REGISTRY.md"],
        "db_migrations": [],
        "test_commands": ["git tag -l checkpoint-v1.0-pre-transformation"],
        "actual_test_results": "Tag created at commit 0145032",
        "security_implications": "Preserves rollback point",
        "known_limitations": "Baseline pre-Phase A",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "T-004",
        "phase": "A",
        "priority": "P0",
        "requirement": "Rate limiting on Auth/AI endpoints & strict JWT verification in /api/ai/workspace",
        "dependencies": ["T-003"],
        "acceptance_criteria": "429 enforced on burst requests; forged/nonce/reset tokens rejected",
        "status": "Tested",
        "modified_files": ["main.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_a_security_and_ops_hq.py::test_ai_workspace_token_hardening_prompt_sanitization_and_rate_limit"],
        "actual_test_results": "PASS (test_phase_a_security_and_ops_hq.py)",
        "security_implications": "Mitigates SEC-01, SEC-02, SEC-04",
        "known_limitations": "In-memory sliding window per single Railway instance",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "T-005",
        "phase": "A",
        "priority": "P0",
        "requirement": "Shopify webhook replay protection & X-Shopify-Webhook-Id idempotency",
        "dependencies": ["T-002", "T-003"],
        "acceptance_criteria": "Duplicate X-Shopify-Webhook-Id returns 200 deduplicated without re-running mutations",
        "status": "Tested",
        "modified_files": ["main.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_a_security_and_ops_hq.py::test_webhook_replay_idempotency"],
        "actual_test_results": "PASS (test_phase_a_security_and_ops_hq.py)",
        "security_implications": "Mitigates SEC-03 replay risk",
        "known_limitations": "TTL window stored in memory",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "T-007",
        "phase": "A",
        "priority": "P0",
        "requirement": "Normalized Internal Commerce Data Model (Shopify primary + WooCommerce/CSV)",
        "dependencies": ["T-001"],
        "acceptance_criteria": "Deterministic dataclass normalization preserving unknown unit_cost=None",
        "status": "Tested",
        "modified_files": ["commerce_model.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_a_security_and_ops_hq.py::test_normalized_commerce_model_preserves_unknown_cost_and_adapters"],
        "actual_test_results": "PASS (test_phase_a_security_and_ops_hq.py)",
        "security_implications": "Separates raw store payloads from downstream analytics",
        "known_limitations": "Phase C engine integration pending",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "T-010",
        "phase": "A",
        "priority": "P0",
        "requirement": "OPS HQ founder-only backend & AI Review Center workflow",
        "dependencies": ["T-009"],
        "acceptance_criteria": "All /ops-hq/* require admin (401/403); self-approval blocked; ChatGPT export works",
        "status": "Tested",
        "modified_files": ["ops_hq.py", "main.py", "admin.html"],
        "db_migrations": ["migrations/001_ops_hq_and_core_p0.sql"],
        "test_commands": ["test_phase_a_security_and_ops_hq.py"],
        "actual_test_results": "PASS (7/7 tests in test_phase_a_security_and_ops_hq.py)",
        "security_implications": "Founder-only RBAC isolation",
        "known_limitations": "Supabase table ops_hq_records optional until migration applied",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "RET-001",
        "phase": "B",
        "priority": "P0",
        "requirement": "OPS Momentum, Weekly Momentum & 12-category Achievement Engine (Understand. Act. Grow.)",
        "dependencies": ["T-015", "T-016", "T-017"],
        "acceptance_criteria": "Goal completion % omitted when 0 eligible goals; deduplicated verified achievements; causal vs observed split",
        "status": "Tested",
        "modified_files": ["ops_coo_core.py", "main.py", "coo-workspace.js", "app.html", "migrations/002_ops_momentum_v1_1.sql"],
        "db_migrations": ["migrations/002_ops_momentum_v1_1.sql"],
        "test_commands": ["test_phase_b_coo_and_momentum.py"],
        "actual_test_results": "PASS (5/5 tests in test_phase_b_coo_and_momentum.py)",
        "security_implications": "Strict tenant isolation by user_email; zero fabricated achievements",
        "known_limitations": "Baseline telemetry starts at migration activation",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "RET-002",
        "phase": "B",
        "priority": "P1",
        "requirement": "Persistent Business Growth Timeline with evidence, export, edit & delete",
        "dependencies": ["RET-001"],
        "acceptance_criteria": "Connection, baseline, decisions, actions & milestones persisted and exportable/deletable",
        "status": "Tested",
        "modified_files": ["ops_coo_core.py", "main.py", "coo-workspace.js"],
        "db_migrations": ["migrations/002_ops_momentum_v1_1.sql"],
        "test_commands": ["test_phase_b_coo_and_momentum.py"],
        "actual_test_results": "PASS (test_phase_b_coo_and_momentum.py)",
        "security_implications": "Tenant-isolated CRUD",
        "known_limitations": "None",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "AI-004",
        "phase": "B",
        "priority": "P1",
        "requirement": "Personalized Motivation Engine (tone/frequency configurable, evidence-based)",
        "dependencies": ["RET-001"],
        "acceptance_criteria": "Adapts to performance/goals/data quality; honest on declines & insufficient data",
        "status": "Tested",
        "modified_files": ["ops_coo_core.py", "main.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_b_coo_and_momentum.py"],
        "actual_test_results": "PASS (test_phase_b_coo_and_momentum.py)",
        "security_implications": "Prompt-sanitized commentary",
        "known_limitations": "None",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "RET-003",
        "phase": "B",
        "priority": "P1",
        "requirement": "Periodic Business Reviews (Daily Wins, Weekly, Monthly, Quarterly, Annual)",
        "dependencies": ["RET-001"],
        "acceptance_criteria": "Consistent definitions across comparison periods; avoids notification spam",
        "status": "Tested",
        "modified_files": ["ops_coo_core.py", "main.py", "coo-workspace.js"],
        "db_migrations": [],
        "test_commands": ["test_phase_b_coo_and_momentum.py"],
        "actual_test_results": "PASS (test_phase_b_coo_and_momentum.py)",
        "security_implications": "Tenant-isolated read",
        "known_limitations": "Multi-quarter comparisons require accumulated store history",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "CS-001",
        "phase": "B",
        "priority": "P1",
        "requirement": "OPS HQ Customer Success & Momentum Measurement metrics (Section 37)",
        "dependencies": ["RET-001", "T-010"],
        "acceptance_criteria": "Reports live action/goal/achievement telemetry where present and unavailable where unmeasured",
        "status": "Tested",
        "modified_files": ["ops_hq.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_b_coo_and_momentum.py"],
        "actual_test_results": "PASS (test_phase_b_coo_and_momentum.py)",
        "security_implications": "Founder admin only",
        "known_limitations": "Cohort retention requires historical longitudinal tracking",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
    {
        "task_id": "DESIGN-001",
        "phase": "Permanent Standard",
        "priority": "P0",
        "requirement": "Design First + Continuous Development: Centralized Design System (design-system.css), Light/Dark theme parity, TR/EN/DE localization parity, OPS HQ Design & Experience Center & 6-dimension Deployment vs Approval tracking",
        "dependencies": ["T-010", "T-033"],
        "acceptance_criteria": "Continuous iteration deploys cleanly to opsintelligence.org while separating implementation, deployment, functional testing, visual quality, independent review, and founder acceptance",
        "status": "Implemented",
        "implementation_status": "Implemented",
        "deployment_status": "Deploying to opsintelligence.org",
        "functional_test_status": "Tested",
        "visual_quality_status": "Self-Checked (Pending Independent Visual Review)",
        "modified_files": ["design-system.css", "index.html", "app.html", "coo-workspace.js", "admin.html", "docs/MASTER_PLAN_AND_TASK_REGISTRY.md", "ops_hq.py"],
        "db_migrations": [],
        "test_commands": ["test_phase_a_security_and_ops_hq.py", "test_phase_c_to_f_complete.py"],
        "actual_test_results": "Pending final suite run",
        "security_implications": "Localization & theme switching preserve auth state and RBAC",
        "known_limitations": "Pending ChatGPT comparative visual review & founder acceptance",
        "review_status": "Pending Independent Review",
        "reviewer_feedback": "",
        "founder_approval_status": "Pending",
    },
]

_MEM_HQ_STORE: Dict[str, Dict[str, Dict[str, Any]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def compute_weighted_competitor_score(scores: Dict[str, Optional[float]]) -> Dict[str, Any]:
    """Compute weighted score only when ALL 9 criteria have valid non-fabricated numeric values."""
    missing = [k for k in COMPETITOR_WEIGHTS if scores.get(k) is None]
    if missing:
        return {
            "weighted_score": None,
            "status": "incomplete_unresearched",
            "missing_criteria": missing,
        }
    total = 0.0
    for k, weight in COMPETITOR_WEIGHTS.items():
        val = float(scores[k])  # type: ignore[arg-type]
        if val < 0 or val > 10:
            raise ValueError(f"Criterion score for '{k}' must be between 0 and 10.")
        total += val * weight * 10.0  # Scale 0..100 cleanly
    return {
        "weighted_score": round(total, 2),
        "status": "scored",
        "missing_criteria": [],
    }


def compute_financial_scenarios(
    arpus: Optional[List[int]] = None,
    customer_counts: Optional[List[int]] = None,
) -> Dict[str, Any]:
    arpus = arpus or [29, 49, 79]
    customer_counts = customer_counts or [10, 25, 50, 100, 250, 500, 1000]
    matrix = []
    for count in customer_counts:
        row = {"customers": int(count), "by_arpu": {}}
        for arpu in arpus:
            mrr = int(count) * int(arpu)
            row["by_arpu"][f"eur_{arpu}"] = {"arpu_eur": int(arpu), "mrr_eur": mrr, "arr_eur": mrr * 12}
        matrix.append(row)
    return {
        "label": "scenario_projection_not_guaranteed",
        "currency": "EUR",
        "arpu_scenarios": [int(a) for a in arpus],
        "customer_scenarios": [int(c) for c in customer_counts],
        "matrix": matrix,
    }


def default_module_seeds() -> Dict[str, Dict[str, Dict[str, Any]]]:
    now = _now_iso()
    tasks = {t["task_id"]: dict(t, updated_at=now) for t in DEFAULT_TASKS}
    risks = {
        r["id"]: {
            **r,
            "risk_score": int(r["probability"]) * int(r["impact"]),
            "hypothesis": True,
            "evidence": "Initial baseline assessment (hypothesis pending live data)",
            "preventive_action": "",
            "contingency_plan": "",
            "review_date": "2027-01-02",
            "residual_risk": None,
            "status": "Monitoring",
            "updated_at": now,
        }
        for r in INITIAL_RISKS
    }
    competitors = {
        name.lower().replace(" ", "-"): {
            "id": name.lower().replace(" ", "-"),
            "name": name,
            "criteria_scores": {k: None for k in COMPETITOR_WEIGHTS},
            "weighted_score": None,
            "status": "unavailable_pending_verified_research",
            "pricing": "unavailable",
            "customer_counts": "unavailable",
            "reviews_summary": "unavailable",
            "evidence_urls": [],
            "research_date": None,
            "updated_at": now,
        }
        for name in COMPETITOR_TARGETS
    }
    campaigns = {
        c["id"]: {
            **c,
            "hypothesis": "Pending initial validation run",
            "budget_eur": 0,
            "creative_assets": [],
            "landing_page": "https://opsintelligence.org",
            "start_date": None,
            "end_date": None,
            "traffic": 0,
            "leads": 0,
            "trials": 0,
            "paid_conversions": 0,
            "cac_eur": None,
            "revenue_eur": 0,
            "stopping_criteria": "Pause if 0 activations after 100 qualified visits",
            "status": "Planned",
            "results": "",
            "lessons_learned": "",
            "updated_at": now,
        }
        for c in INITIAL_CAMPAIGNS
    }
    market = {
        "icp-v1": {
            "id": "icp-v1",
            "title": "Initial Shopify DTC ICP Hypothesis",
            "status": "hypothesis_unvalidated",
            "target_segments": ["Shopify DTC brands (~EUR 10k-100k/mo)", "Small teams without dedicated ops/analytics specialist"],
            "candidate_sectors": ["Beauty & cosmetics", "Wellness", "Fashion & repeat-purchase D2C"],
            "candidate_markets": ["Germany", "United Kingdom", "United States"],
            "tam": {"value": None, "status": "unavailable_pending_cited_source"},
            "sam": {"value": None, "status": "unavailable_pending_cited_source"},
            "som": {"value": None, "status": "unavailable_pending_cited_source"},
            "confidence": "Low (Hypothesis)",
            "sources": [],
            "updated_at": now,
        }
    }
    decisions = {
        "DEC-001": {
            "id": "DEC-001",
            "title": "Shopify-first commercial focus with normalized internal commerce model",
            "status": "Approved",
            "owner": "Baran (Founder)",
            "rationale": "Maximize Shopify App Store readiness before Jan 2, 2027 while keeping WooCommerce/CSV functional via normalized contracts.",
            "created_at": now,
        },
        "DEC-002": {
            "id": "DEC-002",
            "title": "Permanent Brand Philosophy: Understand. Act. Grow.",
            "status": "Approved",
            "owner": "Baran (Founder)",
            "rationale": "Align Daily Brief (Understand), Action Center (Act), and OPS Momentum (Grow) into one verifiable value loop.",
            "created_at": now,
        },
    }
    experiments: Dict[str, Dict[str, Any]] = {
        "EXP-001": {
            "id": "EXP-001",
            "hypothesis": "Adding compact Weekly Momentum beside Daily Brief increases 2nd-week merchant return rate.",
            "business_objective": "Retention & recurring value",
            "primary_metric": "weekly_goal_completion_rate_pct",
            "secondary_metrics": ["action_completion_rate_pct", "weekly_retention"],
            "target_audience": "Newly connected Shopify stores",
            "methodology": "Before/after cohort comparison once >= 20 active merchants accumulate",
            "baseline": None,
            "sample_size_considerations": "Minimum 20 stores before significance test",
            "duration": "28 days post-Jan 2 launch",
            "budget_eur": 0,
            "success_criteria": "+10pp weekly return lift",
            "stopping_criteria": "Pause if notification dismissal > 40%",
            "status": "Planned",
            "actual_results": None,
            "limitations": "Pre-launch sample size is 0",
            "decision": "Pending data",
            "next_experiment": "EXP-002 Calculator-to-Trial funnel",
            "updated_at": now,
        }
    }
    crm: Dict[str, Dict[str, Any]] = {}
    financials: Dict[str, Dict[str, Any]] = {
        "ledger-current": {
            "id": "ledger-current",
            "period": "Current Month (Actuals Only)",
            "currency": "USD",
            "new_mrr": None,
            "expansion_mrr": None,
            "contraction_mrr": None,
            "churned_mrr": None,
            "ai_api_cost": None,
            "hosting_cost": None,
            "database_cost": None,
            "marketing_cost": None,
            "support_cost": None,
            "payment_fees": None,
            "cash_flow": None,
            "cac_payback_months": None,
            "ltv_cac": None,
            "status": "unavailable_enter_actual_monthly_invoices",
            "updated_at": now,
        }
    }
    knowledge: Dict[str, Dict[str, Any]] = {
        "KB-001": {"id": "KB-001", "title": "Master Plan & Task Registry", "path": "docs/MASTER_PLAN_AND_TASK_REGISTRY.md", "updated_at": now},
        "KB-002": {"id": "KB-002", "title": "Shopify Compliance Matrix", "path": "docs/SHOPIFY_COMPLIANCE_MATRIX.md", "updated_at": now},
        "KB-003": {"id": "KB-003", "title": "Security Audit", "path": "docs/SECURITY_AUDIT.md", "updated_at": now},
        "KB-004": {"id": "KB-004", "title": "Security & Data Protection Policy", "path": "SECURITY.md", "updated_at": now},
    }
    return {
        "tasks": tasks,
        "risks": risks,
        "competitors": competitors,
        "campaigns": campaigns,
        "market": market,
        "decisions": decisions,
        "experiments": experiments,
        "crm": crm,
        "financials": financials,
        "knowledge": knowledge,
    }


def _ensure_module_records(db: Any, module: str) -> Dict[str, Dict[str, Any]]:
    seeds = default_module_seeds().get(module, {})
    mem_bucket = _MEM_HQ_STORE.setdefault(module, deepcopy(seeds))
    if db is not None:
        try:
            res = db.table("ops_hq_records").select("record_key,payload").eq("module", module).execute()
            rows = getattr(res, "data", None) or []
            if rows:
                merged = deepcopy(seeds)
                for row in rows:
                    k = str(row.get("record_key") or "")
                    if k and isinstance(row.get("payload"), dict):
                        merged[k] = row["payload"]
                _MEM_HQ_STORE[module] = merged
                return merged
        except Exception:
            pass
    return mem_bucket


def _save_module_record(db: Any, module: str, key: str, payload: Dict[str, Any], actor_email: str) -> Dict[str, Any]:
    mem_bucket = _MEM_HQ_STORE.setdefault(module, deepcopy(default_module_seeds().get(module, {})))
    mem_bucket[key] = deepcopy(payload)
    if db is not None:
        try:
            existing = db.table("ops_hq_records").select("id").eq("module", module).eq("record_key", key).limit(1).execute().data or []
            if existing:
                db.table("ops_hq_records").update({"payload": payload, "updated_by": actor_email, "updated_at": _now_iso()}).eq("module", module).eq("record_key", key).execute()
            else:
                db.table("ops_hq_records").insert({"module": module, "record_key": key, "payload": payload, "updated_by": actor_email}).execute()
        except Exception:
            pass
    return payload


def update_task_with_review_guard(
    db: Any,
    task_id: str,
    updates: Dict[str, Any],
    actor_email: str,
    actor_role: str = "implementation_agent",
) -> Dict[str, Any]:
    """
    Enforce Section 8 rule: an implementation agent cannot independently grant
    final approval or independent verification (`Verified` / `Approved`) to its own work.
    """
    records = _ensure_module_records(db, "tasks")
    existing = dict(records.get(task_id) or {"task_id": task_id, "status": "Planned"})

    next_status = updates.get("status")
    if next_status is not None:
        if next_status not in AI_REVIEW_STATES:
            raise ValueError(f"Invalid review workflow status: {next_status}")
        if actor_role == "implementation_agent" and next_status in ("Verified", "Approved"):
            raise PermissionError("Implementation agent cannot independently mark a task Verified or Approved.")

    if actor_role == "implementation_agent" and updates.get("founder_approval_status") == "Approved":
        raise PermissionError("Implementation agent cannot grant Founder approval.")

    merged = {**existing, **updates, "task_id": task_id, "updated_at": _now_iso()}
    return _save_module_record(db, "tasks", task_id, merged, actor_email)


def _compute_customer_success_metrics(db: Any) -> Dict[str, Any]:
    """Compute Section 37 Customer Success & Momentum metrics without inventing unmeasured cohorts."""
    goals: List[Dict[str, Any]] = []
    achs: List[Dict[str, Any]] = []
    actions: List[Dict[str, Any]] = []
    if db is not None:
        try:
            goals = db.table("ops_momentum_goals").select("user_email,eligible,completed").limit(1000).execute().data or []
        except Exception:
            goals = []
        try:
            achs = db.table("ops_achievements").select("user_email,achievement_id").limit(1000).execute().data or []
        except Exception:
            achs = []
        try:
            actions = db.table("action_center_items").select("user_email,status").limit(1000).execute().data or []
        except Exception:
            actions = []

    elig_goals = [g for g in goals if g.get("eligible", True)]
    comp_goals = [g for g in elig_goals if g.get("completed")]
    goal_rate = round((len(comp_goals) / len(elig_goals)) * 100.0, 1) if elig_goals else None

    accepted = [a for a in actions if a.get("status") in ("Accepted", "In Progress", "Completed", "Measuring", "Verified")]
    completed = [a for a in actions if a.get("status") in ("Completed", "Measuring", "Verified")]
    verified = [a for a in actions if a.get("status") == "Verified"]
    accept_rate = round((len(accepted) / len(actions)) * 100.0, 1) if actions else None
    comp_rate = round((len(completed) / len(accepted)) * 100.0, 1) if accepted else None
    verif_rate = round((len(verified) / len(completed)) * 100.0, 1) if completed else None

    active_ach_merchants = len({a.get("user_email") for a in achs if a.get("user_email")})
    ach_per_merchant = round(len(achs) / active_ach_merchants, 2) if active_ach_merchants else None

    return {
        "weekly_goal_completion_rate_pct": goal_rate,
        "verified_achievements_per_active_merchant": ach_per_merchant,
        "merchants_receiving_verified_value_pct": None,
        "action_acceptance_rate_pct": accept_rate,
        "action_completion_rate_pct": comp_rate,
        "outcome_verification_rate_pct": verif_rate,
        "weekly_momentum_engagement": None,
        "goal_setting_adoption_pct": None,
        "business_review_engagement": None,
        "retention_by_achievement_cohort": None,
        "churn_by_customer_value_cohort": None,
        "status": "measured_partial_cohort_history_unavailable",
    }


def build_ops_hq_snapshot(db: Any, real_metrics: Dict[str, Any]) -> Dict[str, Any]:
    tasks = list(_ensure_module_records(db, "tasks").values())
    risks = list(_ensure_module_records(db, "risks").values())
    competitors = list(_ensure_module_records(db, "competitors").values())
    campaigns = list(_ensure_module_records(db, "campaigns").values())
    market = list(_ensure_module_records(db, "market").values())
    decisions = list(_ensure_module_records(db, "decisions").values())
    experiments = list(_ensure_module_records(db, "experiments").values())
    crm = list(_ensure_module_records(db, "crm").values())
    financials = list(_ensure_module_records(db, "financials").values())
    knowledge = list(_ensure_module_records(db, "knowledge").values())

    git_sha = ""
    try:
        git_sha = subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=os.path.dirname(__file__), text=True).strip()
    except Exception:
        git_sha = ""

    open_blockers = [r for r in risks if int(r.get("risk_score") or 0) >= 12 and r.get("status") != "Closed"]

    return {
        "generated_at": _now_iso(),
        "brand_philosophy": {
            "core": "Understand. Act. Grow.",
            "supporting": "Your business. Your progress. Your OPS.",
            "design_principle": "Complexity behind. Clarity in front.",
        },
        "design_and_experience_center": {
            "directive_task_id": "DESIGN-001",
            "priority": "P0",
            "status": "Continuous Development Active (Deployment != Final Approval)",
            "modules": [
                "Design System", "Visual Audit", "Component Library", "Theme Management",
                "Localization Center", "UX Research", "Visual Regression", "Design Archive", "Brand Guidelines",
            ],
            "release_quality_weights": {
                "visual_quality": 25,
                "user_experience": 20,
                "functionality": 20,
                "analytical_accuracy": 15,
                "security_and_reliability": 10,
                "localization_and_theme_integrity": 10,
            },
            "minimum_release_score": 90,
            "preview_environments": {
                "original_env_a": "https://ops-review-original-a.netlify.app",
                "current_env_b": "https://ops-review-current-b.netlify.app",
            },
        },
        "git_head": git_sha or "unavailable",
        "shopify_submission_status": {
            "app_store_status": "Paused until January 2, 2027 (not approved)",
            "built_for_shopify_status": "Not granted",
            "protected_customer_data_dashboard": "16/16 complete (Taslak until Jan 2 resubmission)",
        },
        "customer_success_metrics": _compute_customer_success_metrics(db),
        "modules": [
            "Executive Overview", "Product Roadmap", "Technical Audit", "Shopify Compliance",
            "AI Development", "Business Memory Development", "Market Intelligence",
            "Competitor Intelligence", "Financial Control", "Growth and Marketing",
            "Sales CRM", "Customer Success", "Risk Register", "Experiment Lab",
            "Decision Archive", "Knowledge Base", "AI Review Center", "Future Strategy",
        ],
        "executive_kpis": {
            "measured_from_db": real_metrics,
            "north_star_metric": {
                "name": "Weekly Stores Receiving Verified Business Value",
                "value": None,
                "status": "unavailable_pending_phase_b_telemetry",
            },
            "internal_targets": {
                "critical_shopify_blockers_target": 0,
                "time_to_first_value_target_min": 5,
                "activation_rate_target_pct": 60,
                "trial_to_paid_target_pct": 15,
                "monthly_churn_target_pct": 5,
                "ltv_cac_target": 3,
                "gross_margin_target_pct": 75,
                "mrr_milestones_eur": [500, 2500, 5000],
            },
            "unmeasured_kpis": {
                "cac": None,
                "ltv": None,
                "monthly_churn_pct": None,
                "trial_to_paid_pct": None,
                "gross_margin_pct": None,
                "status": "unavailable_not_invented",
            },
        },
        "roadmap_stages": [
            {"stage": 1, "name": "Technical reliability & Shopify readiness", "status": "Active (Phase A->B)"},
            {"stage": 2, "name": "Initial paying customers", "status": "Planned (Post Jan 2)"},
            {"stage": 3, "name": "Customer value validation", "status": "Planned"},
            {"stage": 4, "name": "Repeatable customer acquisition", "status": "Planned"},
            {"stage": 5, "name": "Retention & sustainable economics", "status": "Planned"},
            {"stage": 6, "name": "Advanced intelligence & platform evaluation", "status": "Planned"},
        ],
        "tasks": tasks,
        "risks": sorted(risks, key=lambda x: int(x.get("risk_score") or 0), reverse=True),
        "critical_risks_count": len(open_blockers),
        "competitors": competitors,
        "competitor_weights": COMPETITOR_WEIGHTS,
        "campaigns": campaigns,
        "market_intelligence": market,
        "financial_scenarios": compute_financial_scenarios(),
        "financial_control_actuals": financials,
        "crm_pipeline": crm,
        "knowledge_base": knowledge,
        "decisions": decisions,
        "experiments": experiments,
    }


def build_chatgpt_review_package(db: Any, real_metrics: Dict[str, Any]) -> Dict[str, Any]:
    snap = build_ops_hq_snapshot(db, real_metrics)
    md_lines = [
        "# OPS Intelligence — Independent Review Package (ChatGPT)",
        f"- Generated At: {snap['generated_at']}",
        f"- Git Commit: `{snap['git_head']}`",
        f"- Shopify Status: {snap['shopify_submission_status']['app_store_status']}",
        "",
        "## Real Measured Backend Metrics (No Fabricated KPIs)",
        "```json",
        json.dumps(real_metrics, indent=2, ensure_ascii=False),
        "```",
        "",
        "## Active Tasks & AI Review Center",
    ]
    for t in snap["tasks"]:
        md_lines.append(
            f"- **{t['task_id']}** [{t.get('priority','P0')}] `{t.get('status')}` — {t.get('requirement')} "
            f"(Files: {', '.join(t.get('modified_files') or [])} | Review: {t.get('review_status')})"
        )
    md_lines.append("\n## Top Risks (1-5 P x I)")
    for r in snap["risks"][:8]:
        md_lines.append(f"- **{r['id']}** (Score {r['risk_score']} = {r['probability']}x{r['impact']}): {r['description']}")

    return {
        "format": "ops_hq_review_package_v1",
        "snapshot": snap,
        "markdown": "\n".join(md_lines),
    }
