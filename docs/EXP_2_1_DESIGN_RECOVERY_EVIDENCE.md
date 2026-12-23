# OPS Experience 2.1 — Design Recovery & Release Evidence

## Overview
- **Base Branch (`audit-002-remediation` / PR #17):** `bf0d115`
- **Design Recovery Branch:** `experience-2.1-design-recovery`
- **Rollback Checkpoints:** Tagged cleanly before production merge (`rollback-pre-exp21-main`, `checkpoint-audit-002-pr17`)
- **Database Compatibility Migration:** `migrations/004_exp2_idempotency_and_evidence.sql` verified and applied idempotently to production Supabase (`zyygkcknlcnoabwqbfij`) before backend rollout.

## Architecture & UX Changes Verified
1. **Unified 240px CSS Grid Shell (`P0`):**
   - Removed conflicting `230px` and `248px` inline layout blocks and legacy `/premium.css` from `app.html`.
   - Standardized all dashboard surfaces on `/design-system.css?v=20261224-exp21` (`#FAF7F2` background, `#141310` Obsidian sidebar, `#C9963A` OPS Gold accents, tabular financial figures).
   - Removed `overflow-x: hidden` masking on `main` and wrapped wide legacy HTML tables inside `.exp2-table-wrap`.
   - Neutralized inline `!important` sidebar/card overrides in `co-build.js` personalization when `body.exp2-active` is active.
   - Normalized `header.top .topright` single-row layout and removed duplicate avatar indicator when `#ops-auth-user` is active.
2. **Dark Mode Parity & Responsive Matrix (`P0`):**
   - Added interactive header `#exp2-theme-toggle` button wired to `window.OPS_EXP2.setTheme`.
   - Added Light/Dark token contrast parity across EXP 2.1 cards, Ask OPS bubbles, Momentum SVG tracks, and legacy containers.
   - Verified zero horizontal overflow across all 8 required widths (`320`, `360`, `390`, `430`, `768`, `1024`, `1280`, `1440`) on `Overview`, `Ask OPS`, `Action Center`, `Insights`, and `My Progress`.
3. **Homepage, Auth Gate & OPS HQ Brand Continuity (`P1`):**
   - Removed decorative `.orb` and marquee `.strip` elements from `index.html`; grouped secondary links under `.nav-more`; promoted primary gold CTA; eliminated duplicate `#pricing` nav anchor in `pricing.js`; ensured `marketplaces.html` remains unlinked from `index.html` per Shopify Review compliance.
   - Removed unverified quote, orbs, and synthetic sparkline from `auth-gate.js`; added mobile form-first ordering and preserved typed inputs across TR/EN/DE switching.
   - Aligned `admin.html` (OPS HQ) palette tokens and Light/Dark surface rules with Experience 2.1.
4. **Action Draft Durability Fix (`P0`):**
   - Bound live `oninput`/`onchange` handlers in `ops-exp2.js` (`#exp2-na-title`, `#exp2-na-cat`, `#exp2-na-due`, `#exp2-na-sug`) so background `refreshBundle()` polls never clear in-progress Action Center drafts during HTTP 503 retries.

## Preserved Feature Checklist (`0145032` Baseline Parity)
- [x] `3D İşletme Sahnesi` (`#ops-3d-stage` via `insights:stage3d` & Overview quick bar)
- [x] `Gelir & Gider / Ledger` (`#finance` via `go('finance')`)
- [x] `Ürün & Birim Ekonomisi / SKU Kârlılığı` (`#sku-profit` via `go('sku-profit')`)
- [x] `Müşteriler & Müşteri Ağı` (`#customers` via `go('customers')`)
- [x] `Reklamlar & ROAS` (`#ads` via `go('ads')`)
- [x] `Vergi Kasası` (`#tax` via `go('tax')`)
- [x] `Hesaplayıcılar & İndirim / Başabaş Simülatörü` (`#exp2-sim-disc` + `calculators.html`)
- [x] `Raporlama & Dışa Aktarım` (`#reports` + JSON workspace export)
- [x] `Mağaza Entegrasyonları` (`#connections`)
- [x] `Günlük Brifing (UX-202)`, `OPS'a Sor (UX-203)`, `Aksiyon Merkezi (UX-204/205)`
- [x] `OPS Momentum (UX-206)`, `Gelişim Zaman Çizelgesi (UX-207)`, `İşletme Hafızası (UX-208)`
- [x] `Kişiselleştirme (#personalize)`, `Co-Build / Ödüller (#cobuild)`, `Sektör Kıyaslama (#benchmark)`
- [x] `OPS HQ Kurucu Paneli` (`admin.html`)

## Tiered QA & CI Optimization
- **Runner (`scripts/qa/run_targeted_tests.py`):** Maps changed files via `git diff --name-only` into `smoke`, `targeted`, and `nightly`/`full` tiers while NEVER skipping critical Security, Auth, Billing, or Durability gates (`test_shopify_review_billing.py`, `test_audit_002_durability.py`, `test_audit_002_action_goal_evidence.py`, `test_v2_ops_trust_and_enhancements.py`, `tests/qa/action_save_durability.spec.mjs`).
- **Playwright Speed & Parallelism (`playwright.config.mjs`):** Parallel workers (`workers: 2`), `requestAnimationFrame` DOM readiness waits instead of fixed `waitForTimeout` sleeps, and `OPS_SKIP_VISUAL_SHOTS=1` on targeted runs while preserving full nightly screenshot diffing (`cron: '0 2 * * *'`).
- **Duration Telemetry in OPS HQ (`admin.html`):** `/ops-hq/qa/report` and `#hqQaRunsBody` now track per-run `duration_ms`, `suite_tier`, defect count, and screen coverage.

## Open Visual Review Item (Immutable Baselines Preserved)
- Approved visual baselines in `qa/baselines/approved/` remain intentionally untouched (pre-EXP-2.1 snapshots from Audit #002).
- `tests/qa/ops-qa.spec.mjs` compares current captures against those pre-EXP-2.1 baselines and generates Before/After side-by-side diffs (`qa/reports/latest/comparisons/*__compare.png`) + `qa/reports/exp21_before/` vs `qa/reports/exp21_after/` for independent ChatGPT/Founder visual sign-off before baseline promotion.
