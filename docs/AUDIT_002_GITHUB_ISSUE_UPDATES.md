# OPS Independent Audit #002 — GitHub Issues #11–#15 Review Comments

**Branch:** `audit-002-remediation` (not merged to `main`; production Netlify/Railway/Supabase untouched during sprint)  
**Blocker for Direct GitHub Posting:** Local environment lacks `gh` CLI authentication, `GITHUB_TOKEN`, git HTTPS/SSH write credentials, and the GitHub plugin (`antigravity-plugins-official/plugin/github`). Each section below is ready to copy-paste onto the corresponding GitHub issue (`#11`–`#15`). None of the issues are self-closed or self-approved.

---

## Issue #11 — `[P0][AUD-201]` Traceable Production Release & Work-Independent Playwright QA Gate

- **Status:** `Ready for Independent Review` (Do not close / not deployed to production)
- **Commit SHA:** `f98a742` (`Refs #11`) + manifest refresh on `audit-002-remediation`
- **Root Cause:** Production `/version` and `/release-manifest` lacked commit/asset SHA-256 verification metadata, and `page.screenshot()` previously hung on external Google Fonts requests without timeout/race guards.
- **Modified / Added Files:**
  - `scripts/generate_release_manifest.py`, `release-manifest.json`
  - `main.py` (`/version`, `/release-manifest`, `/health` commit SHA telemetry)
  - `.github/workflows/ops-qa.yml`, `playwright.config.mjs`, `scripts/qa/visual_diff.mjs`, `scripts/qa/local_qa_harness.py`, `tests/qa/ops-qa.spec.mjs`
  - `migrations/003_ops_qa_quality_control.sql`, `admin.html` (OPS HQ Quality Control), `test_release_traceability.py`, `test_ops_qa_integration.py`
- **Verification Evidence:**
  - `test_release_traceability.py` verifies `/version`, `/release-manifest`, `/health`, and SHA-256 asset entries in `release-manifest.json`.
  - `tests/qa/ops-qa.spec.mjs` runs automated login (`#ops-form-login`), 23 Exp 2.0 screen states, 13 legacy `window.go` routes, TR/EN/DE i18n, Light/Dark themes, visual comparisons against immutable `qa/baselines/approved/`, and multi-viewport checks (`1440`, `1280`, `768`, `390`).
  - Evidence outputs: `qa/reports/latest/ops-qa-report.json`, `qa/reports/latest/ops-qa-report.md`.
- **Remaining Limitations:** Local `audit-002-remediation` branch only; live production Netlify/Railway deployment & GitHub Actions remote trigger require branch push/merge after independent review.

---

## Issue #12 — `[P0][AUD-203]` Durable DB Persistence, 503 Failure Integrity & 390px Action Center Resilience

- **Status:** `Ready for Independent Review`
- **Commit SHA:** `cd1b45d` (`Refs #12`) + `local_qa_harness.py` / spec updates in `434ce3b`
- **Root Cause:**
  1. `_safe_db_upsert` / `_safe_db_select` previously caught DB exceptions silently and returned `200 OK` while retaining writes only in process-local RAM.
  2. Action Center creation (`#exp2-na-save`) lacked client save-lock + server `client_request_id` idempotency and lost draft inputs or showed confusing states if `POST` succeeded (`200`) but `GET /exp2/bundle` failed (`500`).
- **Modified / Added Files:**
  - `migrations/004_exp2_idempotency_and_evidence.sql` (SQL migration prepared; **not** executed on production Supabase during sprint)
  - `scripts/qa/sqlite_supabase_db.py` (real disk-backed SQLite DB implementing `UNIQUE(user_email, client_request_id)` & write/read fault injection)
  - `ops_hq_v2.py` (`DurablePersistenceError`, strict DB writes, server `client_request_id` idempotency)
  - `main.py` (`HTTP 503` surfaced on durable write failures across `/ledger/items`, `/v2/coo/*`, `/exp2/actions`, `/exp2/timeline`, `/exp2/preferences`)
  - `ops-exp2.js` (`STATE.savingAction` Save lock, preserved `STATE.actionDraft`, `"Saved; list could not refresh."` + `#exp2-refresh-only-btn`)
  - `test_audit_002_durability.py`, `tests/qa/action_save_durability.spec.mjs`
- **Verification Evidence:**
  - `test_audit_002_durability.py`: verifies CRUD across Actions, Business Memory, Momentum Goals, Timeline & Ledger; replay idempotency (`2 POSTs -> 1 row`); restart durability across fresh `SQLiteSupabaseDB` + cleared `_MEM_*`; `HTTP 503` on `db.fail_writes = True`; and strict cross-tenant isolation (`alice` vs `bob`).
  - `tests/qa/action_save_durability.spec.mjs` at `390x844`: verifies `503` draft preservation, rapid double-tap Save (`1 POST`), and `POST 200 + GET /exp2/bundle 500` -> `#exp2-refresh-only-btn` recovery with zero duplicate POSTs.
  - 390px visual proof: `qa/reports/latest/screenshots/mobile_390_action_draft_fail.png`, `mobile_390_action_refresh_recovery.png`, `mobile_390_action_saved.png`.
- **Remaining Limitations:** `migrations/004_exp2_idempotency_and_evidence.sql` is tested in SQLite and ready for production Supabase only upon founder release approval.

---

## Issue #13 — `[P0][AUD-205]` Evidence-Based Action Lifecycle, Snooze Expiry & Goal Verification

- **Status:** `Ready for Independent Review`
- **Commit SHA:** `7e2100b` (`Refs #13`)
- **Root Cause:** Action statuses allowed unvalidated jumps (`New -> Verified`) without authoritative measurement (`self_reported` text accepted as `Verified`), and expired `snoozed_until` dates never reactivated actions to `New`.
- **Modified / Added Files:**
  - `ops_hq_v2.py` (`ALLOWED_ACTION_TRANSITIONS`, `_validate_action_transition_and_evidence`, `AUTHORITATIVE_MEASUREMENT_SOURCES = {"live_sync", "ledger_audit", "verified_telemetry"}`, `_reactivate_expired_snoozes`, `update_momentum_goal` verified guard)
  - `main.py` (`V2ActionUpdateRequest` + `V2MomentumRequest` extended cleanly)
  - `ops-exp2.js` (`#exp2-act-source`, `#exp2-act-snooze` in UX-205 Action Detail)
  - `test_audit_002_action_goal_evidence.py`
- **Verification Evidence:**
  - `test_audit_002_action_goal_evidence.py`: asserts invalid jumps & `self_reported` verification return `HTTP 400`, verified live measurements populate `evidence_type="verified"` + `verified_at`, past `snoozed_until` auto-reactivates to `New` across DB restarts, and self-reported goals stay isolated from `verified_progress_pct`.

---

## Issue #14 — `[P1][AUD-208]` Grounded Ask OPS Provenance, Fallback Labels & Analytics Validation

- **Status:** `Ready for Independent Review`
- **Commit SHA:** `b5352ac` (`Refs #14`)
- **Root Cause:** Ask OPS lacked structured `analysis_mode` / `grounding` metadata, treated `connected=True` without checking `data_source="demo"/"sample"` in source badges, used static follow-ups, and Python `.lower()` on Turkish `"İndirim"` produced `"i\u0307ndirim"` missing keyword matches.
- **Modified / Added Files:**
  - `ops_hq_v2.py` (`run_ask_ops_turn`: `analysis_mode="deterministic_only"`, `grounding` object, `sample_non_live` / `manual_fallback` / `unavailable_fallback` separation, dynamic conditional `follow_ups`, Turkish `İ` normalization)
  - `ops-exp2.js` (grounding provenance badge in Ask OPS card)
  - `test_audit_002_ask_and_analytics.py`
- **Verification Evidence:**
  - `test_audit_002_ask_and_analytics.py`: validates grounded vs sample vs disconnected Ask OPS outputs, TR/EN/DE Ask OPS + Forecasting Insights localization, `analytics_ie_engine.forecast_sales_outlook` (`MAE`, `RMSE`, `WAPE` + zero-demand day handling + `<14` day `insufficient_history` guard).

---

## Issue #15 — `[P1][AUD-207]` Experience 2.0 Visual/Functional Acceptance, Restored Audit Docs & Regression Suite

- **Status:** `Ready for Independent Review`
- **Commit SHA:** `434ce3b` (`Refs #15`)
- **Root Cause:** Core governance/audit docs (`MASTER_PLAN_AND_TASK_REGISTRY.md`, `SECURITY_AUDIT.md`, `SHOPIFY_COMPLIANCE_MATRIX.md`) and phase regression checks had been left in `archive/chatgpt-v1-design-001` only, and responsive Playwright verification needed multi-viewport coverage on `Overview`, `Ask OPS`, `Action Center`, and `My Progress`.
- **Modified / Added Files:**
  - `docs/MASTER_PLAN_AND_TASK_REGISTRY.md`, `docs/SECURITY_AUDIT.md`, `docs/SHOPIFY_COMPLIANCE_MATRIX.md`
  - `test_phase_regression_restored.py`
  - `scripts/qa/local_qa_harness.py`, `tests/qa/ops-qa.spec.mjs` (13 viewport checks across `1440`/`1280`/`390` + `768`, isolated durability tenant, font-load timeout fallback without `net::ERR_FAILED`)
- **Verification Evidence:**
  - Full Python test suite (`run_pytest_shim.py`) and full Playwright suite (`npx playwright test`) executed cleanly with zero failures after the final commit (see final check results below).
  - Screenshots & Before/After diffs preserved in `qa/reports/latest/screenshots/` & `qa/reports/latest/comparisons/` (approved baselines in `qa/baselines/approved/` untouched).
