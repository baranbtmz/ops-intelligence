# OPS Intelligence — Master Plan, Dependency Map & Task Registry (V2.1 / Audit #002)

**Active Remediation Branch:** `audit-002-remediation`  
**Founder:** Baran · **Independent Reviewer:** ChatGPT · **Implementation Agent:** Gemini AntiGravity  
**Positioning:** AI Operations Intelligence — *"Your AI Chief Operating Officer"* (*Every Shopify founder deserves a COO*)  
**Core Brand Philosophy:** **Understand. Act. Grow.** — *"Your business. Your progress. Your OPS."*  
**Note on History:** Restored and updated from `archive/chatgpt-v1-design-001:docs/MASTER_PLAN_AND_TASK_REGISTRY.md` (v1.0) under Issue #15 so permanent governance, task tracking, and independent audit history remain intact inside `docs/`.

---

## 1. Active Platform Inventory

- **Backend API (`main.py` — FastAPI, Python 3.12):** Auth (`/auth/*`), Shopify OAuth/Embedded/Webhooks/Billing (`/shopify/*`), Live Profit & Cohorts (`/profit/*`), Ads (`/ads/*`), Tax (`/tax/*`), Marketplaces (`/marketplaces/*`), Ledger (`/ledger/*`), Experience 2.0 (`/exp2/*`), V2 COO (`/v2/coo/*`), Founder OPS HQ & QA (`/ops-hq/*`), Release Traceability (`/version`, `/release-manifest`, `/health`).
- **COO & Analytics Engines:** `ops_hq_v2.py` (Daily Brief, Action Center + Transition/Verification Rules, Business Memory, OPS Momentum, Ask OPS deterministic grounding, Growth Timeline, OPS HQ + QA Ingestion), `analytics_ie_engine.py` (Walk-forward Forecast + MAE/RMSE/WAPE, Safety Stock, ROP, EOQ, ABC/Pareto, RFM, Anomaly Detection, What-if Simulator, Drift/Promotion Gate), `commerce_model.py`, `data_layer.py`, `profit_digest.py`, `ai_engine.py`.
- **Frontend (`ops-exp2.js`, `design-system.css`, `app.html`, legacy modular scripts):** Palette `#FAF7F2` / `#FFFFFF` / `#141310` / `#C9963A`, grouped 7-item primary navigation + progressive disclosure `Insights` & `Settings`, and legacy routes accessible via `window.go(...)` inside `#exp2-legacy-slot`.
- **Permanent Automated QA (`tests/qa/`, `scripts/qa/`, `.github/workflows/ops-qa.yml`):** Playwright multi-viewport (`1440x900`, `1280x800`, `768x1024`, `390x844`), light/dark theme, TR/EN/DE i18n, visual diffing against immutable `qa/baselines/approved/`, and isolated disk-backed SQLite harness (`scripts/qa/local_qa_harness.py`, `scripts/qa/sqlite_supabase_db.py`).

---

## 2. Master Task Registry (V2.0 + Audit #002 Remediation)

| Task ID | GitHub Issue | Priority | Requirement | Status (`audit-002-remediation`) | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `EXP-200` | `#15` | **P0** | OPS Experience 2.0 platform transformation (`UX-201..UX-220`) preserving all legacy features via `window.go` | **Implemented & Tested** (Pending Independent Review) | Playwright full-suite (`1440`/`1280`/`768`/`390`) + `ops-qa-report.json` |
| `QA-001` / `AUD-201` | `#11` | **P0** | Traceable releases (`release-manifest.json`, `/version`, `/release-manifest`) + permanent Playwright QA gate | **Implemented & Tested** (`Refs #11`) | `test_release_traceability.py`, `test_ops_qa_integration.py`, Playwright QA |
| `P0-4` / `AUD-203` | `#12` | **P0** | Durable isolated DB persistence, `HTTP 503` on write failure (no fake `200 OK`), server `client_request_id` idempotency, 390px Action Center double-tap lock & refresh recovery | **Implemented & Tested** (`Refs #12`) | `test_audit_002_durability.py`, `tests/qa/action_save_durability.spec.mjs` |
| `AUD-205` | `#13` | **P0** | Action lifecycle transition graph, authoritative measurement (`live_sync`/`ledger_audit`/`verified_telemetry`) before `Verified`, `snoozed_until` auto-reactivation, self-reported goal separation | **Implemented & Tested** (`Refs #13`) | `test_audit_002_action_goal_evidence.py` |
| `AUD-208` | `#14` | **P1** | Grounded Ask OPS (`analysis_mode`, `grounding`), explicit sample/fallback labels (never demo as live), Turkish `İ` normalization, dynamic follow-ups & IE forecast validation | **Implemented & Tested** (`Refs #14`) | `test_audit_002_ask_and_analytics.py` |
| `AUD-207` | `#15` | **P1** | Exp 2.0 visual/functional acceptance across primary views & responsive breakpoints + restore/update audit docs & phase regression suite | **Implemented & Tested** (`Refs #15`) | `test_phase_regression_restored.py` + full Playwright QA run |

### Governance Rule
No implementation agent may close a GitHub issue, declare founder approval, or claim production deployment verification while working solely on `audit-002-remediation`. Independent review by ChatGPT and explicit founder acceptance remain mandatory before production promotion.

---

## 3. OPS Business Mind — Independent Product Strategy & Task Registry (`STRAT-BM-001`)

- **Strategic Track:** Independent from ongoing `EXP-200` / Experience 2.2 fixes; staged incrementally without interrupting production stability.
- **Core Product Message:** *"Your business. Your decisions. Your future. All in sight."* — **Understand. Act. Grow.**
- **Architecture Blueprint:** [OPS_BUSINESS_MIND_PLAN.md](file:///Users/baranbtmz/.gemini/antigravity/scratch/ops-intelligence/docs/OPS_BUSINESS_MIND_PLAN.md)

| Task ID | Phase | Priority | Requirement | Status | Target Modules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BM-001` | Phase 1 | **P0** | Unified Shared Business Context & Business Memory Hub linking all modules as single personalization/assumption source | **Planned** | `commerce_model.py`, `ops_hq_v2.py`, `data_layer.py`, `main.py` |
| `BM-002` | Phase 2 | **P1** | OPS Business Mind Map: 7-domain living mind map (`Finans`, `Ürünler`, `Müşteriler`, `Pazarlama`, `Operasyon`, `Gelecek`, `Ekonomi`) extending `visual-3d.js` stage cleanly | **Planned** | `visual-3d.js`, `ops-exp2.js`, `marketing.js` |
| `BM-003` | Phase 3 | **P1** | Macro & Operating Scenario Engine: inflation, FX rate, ad budget, unit cost, sales volume & price multi-variable sensitivity | **Planned** | `analytics_ie_engine.py`, `ops-exp2.js`, `main.py` |
| `BM-004` | Phase 4 | **P1** | Multi-Horizon Projections (Month-End, Quarter-End, Year-End) with Optimistic/Base/Pessimistic bands, assumptions, confidence intervals & sources | **Planned** | `analytics_ie_engine.py`, `ops_hq_v2.py`, `ops-exp2.js` |
| `BM-005` | Phase 5 | **P1** | Continuous Forecast-vs-Actual Calibration loop feeding accuracy telemetry back into Business Memory and OPS HQ | **Planned** | `analytics_ie_engine.py`, `ops_hq_v2.py`, `admin.html` |
| `BM-006` | Phase 5 | **P1** | Full-Context AI Decision Partner (`Ask OPS`, `Daily Brief`, `Action Center`, `.opsbot`) + unified core messaging across web & app | **Planned** | `ops_hq_v2.py`, `ops-exp2.js`, `widget.js`, `marketing.js` |
| `BM-007` | Cross-Phase | **P0** | Non-regression, legacy preservation, tenant isolation & no-fabricated-forecast acceptance test suite for all Business Mind phases | **Planned** | `test_v2_ops_trust_and_enhancements.py`, `tests/qa/` |
| `EXP23-3D` | Exp 2.3 | **P0** | 3D Business Stage Z-index/transform/pointer-events overlap fix, keyboard/touch/reduced-motion & close/reset controls across all 5 modes | **Implemented** | `visual-3d.js`, `tests/qa/` |
| `EXP23-QN` | Exp 2.3 | **P1** | OPS Quick Note hot-corner & mobile drawer with draft autosave, target_date separation (past/future), reminders, pinning, search & non-overlap with OPS Assistant | **Implemented** | `quick-note.js`, `design-system.css`, `ops_hq_v2.py` |
| `EXP23-BJ` | Exp 2.3 | **P0** | OPS Business Journal (daily/weekly/monthly calendar with gold note dots, recurring reminders in Daily Brief, decision-vs-outcome comparison, opt-in AI context & durable tenant-isolated storage) | **Implemented** | `migrations/005_ops_journal_and_quick_notes.sql`, `quick-note.js`, `ops-exp2.js`, `ops_hq_v2.py`, `main.py` |
| `EXP24-DEMO` | `#20` | **P0** | 12-month isolated interactive Live Demo workspace (`@ops-demo.local`, Demo reset, Demo HQ preview, 0 real DB/billing/OAuth bleed) | **Implemented** | `ops_demo.py`, `main.py`, `auth-gate.js`, `ops-exp2.js`, `index.html` |
| `EXP24-MEM` | `#18` | **P0** | Living Business Memory 3-question clarity + Automatic Weekly/Monthly Progress Digest (strict verified-vs-completed separation) | **Implemented** | `ops_hq_v2.py`, `ops-exp2.js`, `design-system.css` |
| `EXP24-UI` | `#15` | **P1** | 3D Stage alignment, slim Quick Note, localized Ask OPS, Action Center workflow buttons, 4-group Insights Explorer, deduplicated pins | **Implemented** | `visual-3d.js`, `quick-note.js`, `widget.js`, `ops-exp2.js`, `design-system.css` |
| `EXP24-SYNC` | Exp 2.4 | **P0** | Cross-device account sync (`pinned_modules_json`, theme, language, hot corner) + `sw.js` (`ops-pwa-v6-exp24`) cache safety & mobile keyboard offset | **Implemented** | `migrations/006_ops_circle_social_and_sync.sql`, `sw.js`, `app.html`, `ops_hq_v2.py`, `ops-exp2.js` |
| `EXP24-CIRCLE` | `#19` | **P1** | OPS Circle 2.0 independent social feed, Following/Explore/Challenges, privacy defaults, PII protection & Demo separation | **Implemented** | `migrations/006_ops_circle_social_and_sync.sql`, `ops_hq_v2.py`, `main.py`, `ops-exp2.js` |
| `EXP24-CI` | Exp 2.4 | **P0** | Add CI test `JWT_SECRET` (production check untouched) and register `test_experience_2_3_living.py` + `test_experience_2_4.py` | **Implemented** | `.github/workflows/ops-qa.yml`, `scripts/qa/run_targeted_tests.py`, `test_experience_2_4.py` |
