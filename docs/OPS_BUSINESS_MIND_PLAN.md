# OPS Business Mind — Product Strategy & Phased Implementation Plan (`STRAT-BM-001`)

> **Core Product Message:** *Your business. Your decisions. Your future. All in sight.*  
> **Brand Philosophy:** **Understand. Act. Grow.**  
> **Execution Track:** Registered independently from ongoing **Experience 2.2** & Audit #002 fixes (`BM-001` – `BM-007` in `ops_hq_v2.py` and `docs/MASTER_PLAN_AND_TASK_REGISTRY.md`). No Phase 1–5 runtime UI change executes without passing non-regression gates or while interrupting active fixes.

---

## 1. Strategic Vision & Architecture Principle

OPS is not a passive reporting dashboard. **OPS Business Mind** connects every operational, financial, economic, and predictive question inside the founder's head into one cohesive digital operating model:

1. **Unified Context, Not Siloed Calculators:** Today `profit`, `ads`, `tax`, `ledger`, `analytics_ie_engine.py`, `ops_hq_v2.py` (`Business Memory`), and `visual-3d.js` operate with partial handoffs (`window.opsGetLiveProfitSnapshot`, `window.opsGetAdsSnapshot`, `window.opsGetTaxSnapshot`, `window.opsFx`). **OPS Business Mind** links all seven domains—**Finans, Ürünler, Müşteriler, Pazarlama, Operasyon, Gelecek, Ekonomi**—into a single shared `BusinessContextSnapshot`.
2. **Math in the Background, Clarity in Front:** Deterministic engines (`analytics_ie_engine.py`: EOQ, ROP, Safety Stock, ABC/Pareto, RFM, Walk-forward Forecast, What-if Simulator) remain authoritative for all math; merchants see decision-ready visuals, plain explanations, sensitivity sliders, and transparent confidence caveats.
3. **Preserve Everything:** Zero removal or re-hiding of working Experience 2.2 features (`3D İşletme Sahnesi` 4 modes, Bank-Grade Tax Vault, ROAS Towers, Customer Network, Contextual `.opsbot`, `window.go(...)` legacy tabs).

---

## 2. Current State vs. OPS Business Mind Gap Map

| Capability | Current Codebase State | Identified Gap for OPS Business Mind | Target Task |
|---|---|---|---|
| **Business Context** | Separate frontend snapshot helpers (`opsGetLiveProfitSnapshot`, `opsGetAdsSnapshot`, `opsGetTaxSnapshot`) + backend `ops_hq_v2.py` `Business Memory` | No single tenant-isolated `BusinessContextSnapshot` binding live data + Business Memory assumptions across all analytical calculators | `BM-001` |
| **Business Memory Center** | `UX-208` stores memory items & feeds `Ask OPS` prompts | Forecasting, Scenario Simulator, Pricing, and Tax reserve modules do not yet pull founder thresholds/assumptions directly from Business Memory | `BM-001`, `BM-006` |
| **Living Business Stage** | `visual-3d.js` renders 4 visual modes (`Apartman Katları`, `Büyüme Merdiveni`, `3D Kasa`, `Kanal Kuleleri`) | Missing the 7-domain radial **OPS Business Mind Map** (`Finans`, `Ürünler`, `Müşteriler`, `Pazarlama`, `Operasyon`, `Gelecek`, `Ekonomi`) with contextual risk/opportunity pulse and deep module navigation | `BM-002` |
| **Macro & Scenario Engine** | `analytics_ie_engine.run_what_if_scenario` simulates single-SKU price + conversion | Lacks multi-variable macro + ops sensitivity (inflation rate, FX rate shifts, ad spend allocation, unit cost changes, volume elasticity, pricing) | `BM-003` |
| **Multi-Horizon Forecasting** | `forecast_sales_outlook` performs 30-day rolling backtest (`MAE`/`RMSE`/`WAPE`, min 14 days) | Lacks **Month-End / Quarter-End / Year-End** horizons, **Optimistic / Base / Pessimistic** comparison bands, and unified assumption + confidence + source cards | `BM-004` |
| **Prediction Accuracy Tracking** | `log_model_prediction`, `evaluate_prediction_outcome` & `evaluate_model_promotion_gate` exist in `analytics_ie_engine.py` | Not yet wired into scheduled periodic reconciliation, OPS Momentum outcome cards, or OPS HQ Quality Control | `BM-005` |
| **AI Decision Partner** | `Daily Brief`, `Ask OPS`, `Action Center`, contextual `.opsbot` are live | Must consume full cross-domain `BusinessContextSnapshot` + scenario projections + forecast calibration errors rather than isolated domain snapshots | `BM-006` |

---

## 3. Phased Implementation Plan (`BM-001` .. `BM-007`)

### Phase 1 — Unified Shared Business Context & Memory Center (`BM-001` · P0)
- **Objective:** Promote `Business Memory` from a static note list to the single shared assumption & personalization store across OPS.
- **Technical Scope:**
  - Define normalized `BusinessContextSnapshot` & `FounderAssumptions` schemas in `commerce_model.py` / `ops_hq_v2.py` (target margin floor, cash runway minimum, monthly fixed overhead, expected tax jurisdiction, FX exposure mix, domestic inflation benchmark).
  - Add tenant-isolated read/write wiring in `main.py` (`/v2/coo/context` or extended `/v2/coo/state`) backed by Supabase + fallback store without modifying existing auth or billing contracts.
  - Propagate shared context invalidation cleanly on frontend (`ops-context-changed` event) whenever store sync, ledger entry, FX selection, or Business Memory edit occurs.
- **Acceptance Criteria:** Modifying target margin or monthly fixed costs in Business Memory immediately updates Scenario Simulator defaults, Daily Brief alerts, and Ask OPS context; cross-tenant tests pass `100%`.

### Phase 2 — OPS Business Mind Map & Interactive Visual Stage (`BM-002` · P1)
- **Objective:** Upgrade `visual-3d.js` & `ops-exp2.js` into a living 7-node visual model of the merchant's business alongside existing 3D stage modes.
- **Technical Scope:**
  - Add **Zihin Haritası (`OPS Business Mind Map`)** as an interactive mode inside `visual-3d.js` (and previewable in `#live-demo`) featuring center hub `OPS. İşletmem` linked to 7 semantic nodes:
    1. `Finans` — Net kâr, nakit pisti, nakit akışı, vergi rezervi (`OPS_TRUST` verified).
    2. `Ürünler` — ABC kârlılık, varyant COGS, stok tükenme & fazla stok riski.
    3. `Müşteriler` — Müşteri Ağı, sadakat segmentleri, LTV ve tekrar satın alma.
    4. `Pazarlama` — ROAS kuleleri, başabaş sınırı, kanal kârlılık arbitrajı.
    5. `Operasyon` — Akıllı sipariş (EOQ/ROP), iade ve kargo yükü, tedarik hızı.
    6. `Gelecek` — Ay/Çeyrek/Yıl sonu projeksiyonu + senaryo özet bandı.
    7. `Ekonomi` — Enflasyon baskısı, çoklu döviz (USD/EUR/TRY) kur duyarlılığı, sektör kıyaslama.
  - Clicking any node opens its structured insight card + 1-click drill-down to the underlying live module (`window.go(...)` / `Insights`) without removing any of the 4 existing 3D modes.
- **Acceptance Criteria:** Responsive across `320px–1440px`, light/dark theme contrast compliant, TR/EN/DE localized, `prefers-reduced-motion` safe.

### Phase 3 — Multi-Variable Macro & Operating Scenario Simulator (`BM-003` · P1)
- **Objective:** Enable founders to simulate compound real-world changes before committing cash or discounts.
- **Technical Scope:**
  - Extend `analytics_ie_engine.run_what_if_scenario` with a whole-business `run_macro_operating_scenario` engine computing deltas across:
    - Unit selling price (`%`), Sales volume (`%`), Product unit cost / COGS inflation (`%`), Monthly overhead inflation (`%`), Currency FX rate shift (`USD/EUR -> base currency %`), Paid ad budget delta (`%`), and Marginal ROAS decay assumption.
  - Return clear executive outputs (`Projected Net Profit`, `Break-Even Margin Delta`, `Cash Runway Change`, `Tax Vault Reserve Impact`) with explicit `non-causal / sensitivity` labels.
  - Surface inside Dashboard `Insights > Senaryo Simülatörü` with clean presets (*Enflasyon Baskısı*, *Kur Şoku +%15*, *Agresif Reklam Bütçesi*, *Kampanya İndirimi*).

### Phase 4 — Horizon Projections (`EOM / EOQ / EOY`) & 3-Band Comparison (`BM-004` · P1)
- **Objective:** Turn forecasting from a 30-day scalar into a clear decision compass showing where the business finishes the month, quarter, and year under explicit assumptions.
- **Technical Scope:**
  - Extend `analytics_ie_engine.forecast_sales_outlook` cleanly to emit `month_end`, `quarter_end`, and `year_end` horizon blocks (keeping strict >= 14-day minimum history rule — never fabricating projections on insufficient history).
  - For each horizon with eligible history, compute **Optimistic**, **Base**, and **Pessimistic** bands using historical volatility (`sigma`), backtest `WAPE`, and current Business Memory macro inputs.
  - Attach mandatory provenance metadata to every forecast card: `assumptions[]`, `confidence_interval` (`p10..p90` or `±WAPE`), `confidence_tier`, and `data_sources[]` (`shopify_live`, `ledger`, `ads_sync`, `sample`).

### Phase 5 — Accuracy Calibration, Full-Context AI COO & Non-Regression Gates (`BM-005`, `BM-006`, `BM-007`)
- **Forecast Calibration (`BM-005`):** Wire periodic comparison between logged `log_model_prediction` forecasts and realized revenue/profit/ROAS outcomes via `evaluate_prediction_outcome`. Display realized forecast accuracy score (`WAPE` / bias direction) inside Business Memory, OPS Momentum, and OPS HQ Quality Control.
- **Full-Context AI Decision Partner (`BM-006`):** Connect `Ask OPS`, `Daily Brief`, `Action Center`, and contextual `.opsbot` to `BusinessContextSnapshot` + `OPS Business Mind` node states + active 3-scenario bands so OPS explains *why* a node turned warning-amber and proposes verifiable actions (`Action Center`). Integrate *"Your business. Your decisions. Your future. All in sight."* seamlessly alongside *"Understand. Act. Grow."*
- **Cross-Phase Safety & QA (`BM-007`):** Expand Python & Playwright verification suites to enforce zero removal of legacy/EXP-2.2 tools, strict tenant isolation on shared context & prediction logs, and honest empty/insufficient-history blocks.

---

## 4. Non-Interference Protocol
1. Active Experience 2.2, Shopify App Store review compliance (`2.1.4`), and Audit #002 PR/CI tasks retain priority; no Phase 2–5 UI changes merge until targeted Python + Playwright gates pass cleanly.
2. All `BM-*` tasks follow OPS HQ's 7-step review gate (`Planned → In Progress → Implemented → Tested → Independent Review → Verified → Approved`). Implementation agents cannot self-approve.
