# OPS Intelligence — Comprehensive Security & Durability Audit

**Updated Date:** 2026-12-23 (Audit #002 Remediation Sprint)  
**Baseline Restored From:** `archive/chatgpt-v1-design-001:docs/SECURITY_AUDIT.md` (2026-12-21)  
**Scope:** Backend (`main.py`, `ops_hq_v2.py`, `data_layer.py`, `ai_*.py`), Database/Migrations (`migrations/001..004`), Frontend (`app.html`, `ops-exp2.js`, `admin.html`), QA Pipeline (`scripts/qa/`, `tests/qa/`).

---

## Security & Durability Control Matrix

| Finding ID | Domain | Severity | Control / Audit Finding | Status | Verification Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SEC-01` | Cost Abuse / Rate Limiting | **P0** | Server-side sliding-window rate limiter on `/auth/*`, `/api/chat`, `/api/ai/workspace`, `/ai/ask`, `/finance/scan-invoice`. | **Implemented** | `main.py` rate limiter helpers & existing auth tests |
| `SEC-02` | JWT / Auth Token Safety | **P0** | Strict token validation rejecting `nonce` & `password_reset` tokens on workspace routes and enforcing `team_access` permissions. | **Implemented** | `main.py` `verify_token` & `verify_module_access` |
| `SEC-03` | Webhook Replay / Idempotency | **P0** | HMAC-SHA256 verification + `X-Shopify-Webhook-Id` deduplication on Shopify webhooks. | **Implemented** | `test_shopify_review_billing.py`, `test_phase_regression_restored.py` |
| `SEC-04` | AI Prompt Injection | **P0** | `sanitize_ai_untrusted_text()` & strict XML/JSON untrusted framing on AI endpoints; deterministic-only mode in `/exp2/ask`. | **Implemented** | `test_phase_regression_restored.py`, `test_audit_002_ask_and_analytics.py` |
| `SEC-09` | Admin / OPS HQ RBAC | **P0** | `Depends(require_admin)` on `/ops-hq/*`; server blocks non-admin merchants & blocks `actor_role != "founder"` from approving review tasks. | **Implemented & Tested** | `test_phase_regression_restored.py` |
| `SEC-12` | Durable Write Failure Integrity (#12) | **P0** | Previously `_safe_db_upsert` caught DB exceptions and returned `200 OK` while keeping rows in process RAM. Now raises `DurablePersistenceError -> HTTP 503` across `/ledger/items`, `/exp2/actions`, `/exp2/timeline`, `/exp2/preferences`, `/v2/coo/*`. | **Implemented & Tested** (`Refs #12`) | `test_audit_002_durability.py::test_failed_durable_write_returns_503_and_does_not_persist` |
| `SEC-13` | Tenant Isolation Under SQL Persistence (#12) | **P0** | Cross-tenant read/update/delete checks verified against real disk-backed SQLite (`SQLiteSupabaseDB`) across Actions, Memory, Goals, Timeline, and Ledger. | **Implemented & Tested** (`Refs #12`) | `test_audit_002_durability.py::test_tenant_isolation_with_sqlite_backend` |
| `SEC-14` | QA Artifact & Ingest Sanitization (#11) | **P0** | Playwright artifacts and `/ops-hq/qa/report` sanitize Bearer tokens, JWTs, reviewer passwords/emails, and verify `X-OPS-QA-Signature` HMAC before ingest. | **Implemented & Tested** (`Refs #11`) | `test_ops_qa_integration.py`, `tests/qa/ops-qa.spec.mjs` |
| `SEC-06/07` | Token Envelope Encryption & Multi-Replica Refresh Lock | **P1** | OAuth tokens rely on Postgres disk encryption; refresh lock is single-replica `RLock`. Acceptable while single Railway replica; migrate to envelope encryption + DB lock before scaling replicas. | **Documented** | `RECOVERY.md` & runtime architecture |
