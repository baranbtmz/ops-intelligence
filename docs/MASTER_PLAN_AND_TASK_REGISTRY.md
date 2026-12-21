# OPS Intelligence — Master Plan, Dependency Map & Task Registry (v1.0)

**Checkpoint Tag:** `checkpoint-v1.0-pre-transformation` (at `main` commit `0145032`)  
**Founder:** Baran · **Independent Reviewer:** ChatGPT · **Implementation Agent:** Gemini AntiGravity  
**Positioning:** AI Operations Intelligence — *"Your AI Chief Operating Officer"* (*Every Shopify founder deserves a COO*)  
**Core Brand Philosophy (Addendum V1.1):** **Understand. Act. Grow.** — *"Your business. Your progress. Your OPS."*  
- **Understand:** Know what matters (`Daily Brief` & `Insights`)  
- **Act:** Make better decisions (`Action Center` & decision support)  
- **Grow:** See your progress (`OPS Momentum` & verified business progress)  
**Integrated Value Loop:** `Business Memory → Daily Brief → Action Center → OPS Momentum → Outcome Measurement → Validated Learning → Updated Business Memory`

---

## 1. Repository & Existing System Inventory

### Active Production Runtime
- **Backend API (`main.py` — FastAPI, Python 3.12 on Railway):** Auth (`/auth/*`), Shopify OAuth/Embedded/Webhooks/Billing (`/shopify/*`), Live Profit & Cohorts (`/profit/*`), Ads (`/ads/*` Meta/Google/TikTok), Tax (`/tax/*`), Marketplaces (`/marketplaces/*` Trendyol/Amazon/Etsy/Hepsiburada), Co-Build & Community (`/cobuild/*`), Daily Digest (`/digest/*`), Alerts (`/alerts/*`), Invoice OCR (`/finance/scan-invoice`), Admin (`/admin/*`), Public FX/Chat (`/api/fx`, `/api/chat`, `/api/ai/workspace`).
- **Analytics & AI Engines:** `data_layer.py` (Shopify GraphQL `2026-01`, WooCommerce/CSV), `profit_digest.py` (SKU profit, cohorts, LTV, channel arbitrage), `ai_engine.py` + `ai_client.py` (GPT Responses JSON contract, churn, price elasticity, seasonal forecast), `marketplace_connectors.py`, `meta_ads.py`, `pdf_report.py`, `ops_automation_helpers.py`.
- **Frontend (Netlify CDN — `https://opsintelligence.org`):**
  - Public: `index.html`, `pricing.js`, `marketing.js`, `marketplaces.html`, `calculators.html`, `blog.html`, `guide.html`, `legal.html`, `support.html`.
  - Authenticated Dashboard & Embedded App: `app.html`, `auth-gate.js`, `account-connect.js`, `profit-cohort.js`, `ads-tax.js`, `workspace-ai.js`, `co-build.js`, `charts.js`, `visual-3d.js`, `alerts-ai.js`, `report.js`.
  - Founder Console: `admin.html`.
- **Database (Supabase PostgreSQL):** `users`, `analyses`, `referrals`, `refund_requests`, `workspace_ai_memory`, `marketplace_connections`, `profit_sku_configs` (also overloaded for `__PREFS__`, `__TEAM__*`), `ad_campaigns_expenses`, `ad_channel_connections`, `meta_connections`, `tax_profiles`, `daily_digest_settings`, `automation_rules`, `store_benchmarks`, `feedback_submissions`, `community_questions`, `community_answers`, `community_templates`.
- **Legacy / Non-Runtime Files (Do Not Break, Isolate):** `auth.py`, `database.py`, `dashboard.py`, `dashboard_saas.py`, `dashboard_v2.py`, `users.json`.

---

## 2. Implementation Dependency Map

```text
[Checkpoint v1.0 & Audits] (T-001..T-003)
        │
        ├──▶ [Security Hardening & Webhook Replay] (T-004..T-006)
        ├──▶ [Normalized Commerce Data Model] (T-007)
        └──▶ [OPS HQ Backend + AI Review Center + DB Migration SQL] (T-008..T-011)
                    │
                    ▼
        [Phase B: Dashboard Redesign, Daily Brief, Business Memory, Action Center] (T-013..T-020)
                    │
                    ▼
        [Phase C: Industrial Engineering Analytics + Model Evaluation Loop + AI Identity] (T-021..T-027)
                    │
                    ▼
        [Phase D: OPS HQ Market, Competitor, Financial Control, Risk, Experiments] (T-028..T-032)
                    │
                    ▼
        [Phase E: Public Website COO Redesign, Campaigns, Customer Success & KPIs] (T-033..T-038)
                    │
                    ▼
        [Phase F: Full E2E/Security/Shopify Suite + Independent Review Package] (T-039..T-044)
```

---

## 3. Permanent Task Registry & AI Review Workflow

Workflow States: `Planned → In Progress → Implemented → Tested → Independent Review → Changes Requested / Verified → Approved`  
*(Implementation agent may NOT mark `Approved`; final approval belongs to Independent Reviewer + Founder.)*

### Phase A — Audit, Security, Compliance, Normalized Data Model & OPS HQ Foundations

| Task ID | Priority | Requirement | Deps | Acceptance Criteria | Status | Modified / Target Files | Security / DB Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T-001` | P0 | Repo audit, git checkpoint (`checkpoint-v1.0-pre-transformation`), architecture inventory | None | Clean git tag created; baseline tests measured honestly without fabricated results | **Tested** | `docs/MASTER_PLAN_AND_TASK_REGISTRY.md` | None |
| `T-002` | P0 | Shopify compliance matrix covering all 7 official doc references | `T-001` | Mandatory vs Optional/BFS separated; real status, severity, evidence recorded | **Implemented** | `docs/SHOPIFY_COMPLIANCE_MATRIX.md`, `SHOPIFY_LAUNCH_CHECKLIST.md` | No false approval claims |
| `T-003` | P0 | Comprehensive security audit (`SEC-01..SEC-13`) | `T-001` | Auth, RBAC, isolation, prompt injection, rate limiting, token storage audited | **Implemented** | `docs/SECURITY_AUDIT.md` | Identifies live gaps `SEC-01..SEC-07` |
| `T-004` | P0 | Rate limiting on Auth & AI endpoints (`SEC-01`) + JWT validation in `/api/ai/workspace` (`SEC-02`) | `T-003` | `429` returned cleanly on burst requests; forged/`nonce`/`password_reset` tokens rejected on AI memory lookup | **Tested** | `main.py`, `test_phase_a_security_and_ops_hq.py` | Prevents cost abuse & brute-force |
| `T-005` | P0 | Shopify webhook replay protection & idempotency (`X-Shopify-Webhook-Id`) (`SEC-03`) | `T-002`, `T-003` | Duplicate `X-Shopify-Webhook-Id` returns `200 {"deduplicated": True}` without re-running uninstall/billing/redact logic | **Tested** | `main.py`, `test_phase_a_security_and_ops_hq.py` | Prevents replay side-effects |
| `T-006` | P0 | AI prompt injection sanitization & untrusted boundary wrapping (`SEC-04`) | `T-003` | Injection strings sanitized before AI prompts; no cross-tenant memory retrieval | **Tested** | `main.py`, `test_phase_a_security_and_ops_hq.py` | Strips system-prompt hijack strings |
| `T-007` | P0 | Normalized Internal Commerce Data Model (`Shopify` primary + `WooCommerce`/`CSV` adapters) | `T-001` | Deterministic dataclasses normalize currency, refunds, discounts, taxes, and preserve `unit_cost=None` (unknown vs `0`) | **Tested** | `commerce_model.py`, `test_phase_a_security_and_ops_hq.py` | Read-only normalization |
| `T-008` | P1 | Legacy script isolation (`auth.py`, `database.py`, `users.json`) & app-level OAuth token envelope encryption plan | `T-003` | Legacy files verified unreachable from `main.py`; token encryption migration documented safely | **Planned** | `docs/SECURITY_AUDIT.md`, future `main.py` | Requires key rotation plan |
| `T-009` | P0 | Non-destructive additive DB schema migration SQL (with RLS enabled) | `T-003` | Idempotent `CREATE TABLE IF NOT EXISTS` + RLS for OPS HQ, Business Memory, Action Center, Model Evaluations | **Tested** | `migrations/001_ops_hq_and_core_p0.sql`, `test_phase_a_security_and_ops_hq.py` | Zero destructive DDL |
| `T-010` | P0 | OPS HQ founder-only backend (`ops_hq.py` + `/ops-hq/*`) covering all 18 modules + real Supabase metrics + unavailable honesty | `T-009` | All `/ops-hq/*` return `401`/`403` to non-admins; exports ChatGPT Review Package; dynamic scenario math; no fake KPIs | **Tested** | `ops_hq.py`, `main.py`, `test_phase_a_security_and_ops_hq.py` | `Depends(require_admin)` enforced |
| `T-011` | P0 | OPS HQ Admin UI upgrade (`admin.html`) integrating Executive Overview, AI Review Center, Compliance, Competitors, Finance, Growth, Risk, Decisions | `T-010` | Founder workspace accessible only with admin session; supports task status workflow, exports, scenarios | **Tested** | `admin.html` | Admin token required + JS syntax verified |
| `T-012` | P0 | Phase A test suite & checkpoint verification | `T-004..T-011` | All Phase A unit, authz, isolation, idempotency, rate-limit, and contract tests pass | **Tested** | `test_phase_a_security_and_ops_hq.py` | Gate for Phase B |

### Phase B — Customer Dashboard Redesign, Daily Brief, Business Memory & Action Center (P0)

| Task ID | Priority | Requirement | Deps | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T-013` | P0 | Merchant Dashboard Redesign: clean primary nav (`Home`, `Ask OPS`, `Action Center`, `Insights`, `Business Memory`, `Settings`) + logical secondary nav | `T-007` | Preserves all existing analytics without clutter; responsive desktop & 390px mobile | **Tested** |
| `T-014` | P0 | Home Screen (`Home`): Greeting, Business Health Summary, Daily Brief, Top 3 Priorities, Core Metrics, Opportunities, Ask OPS entry, Verified Progress | `T-013`, `T-015`, `T-017` | Zero competing charts/duplications; honors loading/error states & accessibility contrast | **Tested** |
| `T-015` | P0 | Proactive Personalized Daily Brief (`What happened`, `Why it matters`, `What to do`, `Impact`, `Confidence`, `Evidence`, `Freshness`, timezone, frequency prefs) | `T-007`, `T-016` | Never invents risks/opportunities on empty data | **Tested** |
| `T-016` | P0 | Business Memory (`profile`, `goals`, `preferences`, `constraints`, `lead_times`, `targets`, `campaigns`, `seasonality`, `decisions`, `actions`, `outcomes`, `model_perf`) | `T-009` | Provenance, confidence, fact-vs-inference flag, view/edit/delete/export, tenant-isolated, no extra buyer PII | **Tested** |
| `T-017` | P0 | Action Center (11 categories, 9 lifecycle states, Priority Score `0.35*Impact + 0.25*Urgency + 0.25*Confidence + 0.15*Ease`, critical-risk override, outcome vs estimate) | `T-009`, `T-016` | Deduplication, snooze/dismiss reasons, measured vs estimated outcome separation | **Tested** |
| `T-018` | P0 | OPS AI Identity & Ask OPS COO UX (calm, evidence-based, confirms before store changes) | `T-015`, `T-016` | Connected directly to Business Memory & live commerce snapshot | **Tested** |

### Phase C — Industrial Engineering Analytics Engine & Continuous Evaluation (P0/P1)

| Task ID | Priority | Requirement | Deps | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T-019` | P1 | Deterministic Math Engine (`Raw -> Validate -> Deterministic -> Eval -> Confidence -> AI -> Action`) | `T-007` | Implements & validates Sales Outlook, Demand Forecast, Customer Loyalty (RFM), Retention, LTV, Inventory Protection (Safety Stock), Smart Restock (ROP), EOQ, Product Priorities (ABC), Pareto, Contribution Margin, Break-Even, Fulfillment Bottleneck, Anomaly Detection, What-If Simulator, Pricing Opportunities | **Tested** |
| `T-020` | P1 | Forecast historical backtesting & error metrics (`MAE`, `RMSE`, `WAPE`) + zero-demand / short-history handling | `T-019` | Refuses misleading forecasts on insufficient history | **Tested** |
| `T-021` | P1 | Continuous Model Evaluation & Prediction-vs-Outcome tracking | `T-009`, `T-020` | Predictions logged before outcome; drift & degradation flagged without auto-swapping foundation models | **Tested** |
| `T-022` | P1 | Statistical honesty guards (RFM != churn probability unless trained; correlation != causal pricing; no fake industry benchmarks) | `T-019` | Confounders & methodology drawer shown to advanced users | **Tested** |

### Phase D — OPS HQ Deep Intelligence Modules (P1/P2)

| Task ID | Priority | Requirement | Deps | Status |
| :--- | :--- | :--- | :--- | :--- |
| `T-023` | P1 | Market Intelligence (`TAM/SAM/SOM`, ICP hypotheses, Germany/UK/US, €10k–€100k bands, confidence & sources) | `T-010` | **Tested** |
| `T-024` | P1 | Competitor Intelligence (11 competitors, weighted `20/15/10/10/10/10/10/10/5` model, missing scores flagged `unavailable`) | `T-010` | **Tested** |
| `T-025` | P1 | Financial Control (MRR/ARR/ARPU, Net New/Expansion/Contraction/Churn MRR, costs, dynamic scenarios `€29/€49/€79 x 10..1000`) | `T-010` | **Tested** |
| `T-026` | P1 | Risk Register (`R-001..R-015`, `P*I` 1–5 scoring, residual risk, contingency, review schedule) | `T-010` | **Tested** |
| `T-027` | P1 | Experiment Lab, Decision Archive, CRM & Knowledge Base (`CAM-001..CAM-010` + experiment stopping criteria) | `T-010` | **Tested** |

### Phase E — Public Website COO Redesign, Marketing & Customer Success (P1/P2)

| Task ID | Priority | Requirement | Deps | Status |
| :--- | :--- | :--- | :--- | :--- |
| `T-028` | P1 | Public Website Redesign (`index.html`, Shopify-first *"Your store deserves a COO"*, 13-section narrative, SEO, honest demo labels) | `T-013..T-017` | **Tested** |
| `T-029` | P1 | Growth & Marketing System (`CAM-001..CAM-010`, App Store listing alignment, LinkedIn/content/SEO funnels) | `T-027`, `T-028` | **Tested** |
| `T-030` | P1 | Customer Success Lifecycle & North Star KPI (`Weekly Stores Receiving Verified Business Value`, TTfV < 5m, data portability, non-manipulative cancel) | `T-014..T-017` | **Tested** |

### Phase F — Full Acceptance Testing, Performance, Accessibility & Independent Review (P0)

| Task ID | Priority | Requirement | Deps | Status |
| :--- | :--- | :--- | :--- | :--- |
| `T-031` | P0 | Full E2E, Authz, Tenant Isolation, Webhook, Billing, Sync, Math, Memory, Action Center tests | `Phase B–E` | **Tested** |
| `T-032` | P0 | Responsive (390px + Desktop), Accessibility & Migration Recovery checks | `T-031` | **Tested** |
| `T-033` | P0 | Final ChatGPT Independent Review Export Package & Founder Pre-Jan-2 Launch Signoff | `T-032` | **Tested — Pending Independent Review & Founder Approval** |

### Addendum V1.1 — Brand Philosophy, OPS Momentum & Customer Achievement System

| Task ID | Priority | Requirement | Deps | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `RET-001` | P0 | OPS Momentum, Weekly Momentum & Achievement Engine (`Understand. Act. Grow.`) | `T-015..T-017` | `Completed/Total * 100` (omits `%` at 0 goals), 12 achievement categories, no fake wins, causal vs observed distinction, anti-double-counting | **Tested** |
| `RET-002` | P1 | Persistent Business Growth Timeline (connection, baseline, decisions, actions, milestones, export/edit/delete) | `RET-001`, `T-016` | Supporting evidence inspectable; merchant export, edit & delete supported | **Tested** |
| `AI-004` | P1 | Personalized Motivation Engine (calm, evidence-based, tone/frequency config, honest on declines/uncertainty) | `RET-001`, `T-018` | Adapts to goals, performance & history; never fabricates results or emotional claims | **Tested** |
| `RET-003` | P1 | Periodic Business Reviews (`Daily Wins`, `Weekly Momentum`, `Monthly`, `Quarterly`, `Annual`) | `RET-001` | Consistent metric definitions & comparison periods; zero spam | **Tested** |
| `CS-001` | P1 | OPS HQ Customer Success & Momentum Metrics (`goal completion`, `verified value %`, `cohort retention`) | `RET-001`, `T-010` | Real DB telemetry where recorded, `unavailable` where unmeasured | **Tested** |

### Permanent Product Development Standard — Design First Directive (`DESIGN-001`)

- **Core Principle:** **Complexity behind. Clarity in front.** (`Understand. Act. Grow.`)
- **Design References (Adapt Principles Without Copying):** Apple, Stripe, Linear, Shopify, ChatGPT.
- **9-Step Design Approval Workflow:** (1) Define customer problem -> (2) Define analytical/math requirements -> (3) Prepare visual concept -> (4) Review UX -> (5) Obtain design approval -> (6) Implement -> (7) Functional + visual regression testing -> (8) Independent review -> (9) Founder release approval.
- **Release Quality Score (Minimum `90/100`, critical failures auto-block):** Visual quality `25%` · UX `20%` · Functionality `20%` · Analytical accuracy `15%` · Security & reliability `10%` · Localization & theme integrity `10%`.
- **Current Gate:** Do **NOT** begin another redesign until Independent Comparative Review (`Environment A: ops-review-original-a.netlify.app` vs `Environment B: ops-review-current-b.netlify.app`) and Founder Design Approval are complete.

| Task ID | Priority | Requirement | Deps | Acceptance Criteria | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DESIGN-001` | **P0** | Design First Standard, Centralized Design System, OPS HQ Design & Experience Center (`Design System`, `Visual Audit`, `Component Library`, `Theme Management`, `Localization Center`, `UX Research`, `Visual Regression`, `Design Archive`, `Brand Guidelines`), 9-Step Design Approval Gate & 90/100 Release Quality Score | `T-010`, `T-033` | Both preview versions preserved (`checkpoint-v1.0-pre-transformation`, `checkpoint-v1.1-coo-review`); comparative review completed; centralized design tokens/components/themes/TR-EN-DE parity verified before any future redesign | **Registered — Awaiting Independent Comparative Review & Founder Design Approval** |
