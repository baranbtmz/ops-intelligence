# OPS Intelligence — Shopify Compliance Matrix

**Audit Date:** 2026-12-21  
**App Name / Handle:** `OPS Intelligence` / `ops-intelligence-aurellia` (`client_id = 56bd549e8292a5a3ebbe356f40e2be63`)  
**Current App Store Status:** `Paused` until **January 2, 2027** (Partner Reference `116838`, earlier `2.1.4` customer sync issue).  
**Honesty Rule:** Shopify App Store approval and Built for Shopify certification are **NOT granted**.

## Official Sources Verified (`2026-12-21`)
1. `https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements`
2. `https://shopify.dev/docs/apps/build/app-quality`
3. `https://shopify.dev/docs/apps/launch/protected-customer-data`
4. `https://shopify.dev/docs/apps/build/authentication-authorization`
5. `https://shopify.dev/docs/apps/build/billing`
6. `https://shopify.dev/docs/apps/build/webhooks`
7. `https://shopify.dev/docs/apps/launch/built-for-shopify`

---

## Mandatory App Store & Core Platform Matrix

| Req ID | Official Source | Category | Applicability | Current Implementation | Evidence | Status | Severity | Remediation / Next Step | Acceptance Test | Verified Date |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SHOP-01` | App Store `1.1.1` / Auth | Immediate OAuth & embedded session tokens | Mandatory | Embedded `/shopify/app` uses App Bridge v4 `<script>` + `<meta name="shopify-api-key">`, OAuth `/shopify/install` -> `/shopify/callback`, Incognito memory storage shim | `app.html:1-12`, `auth-gate.js`, `main.py` | Implemented & Tested | P0 | Re-verify live test store launch in Incognito Chrome before Jan 2 | `test_recovery.py`, `test_app_store_compliance.py` | 2026-12-21 |
| `SHOP-02` | Auth | Expiring offline tokens & refresh lock | Mandatory (2026+ migration) | Refresh tokens stored server-side in `users.stores`; `SHOPIFY_TOKEN_LOCK` serializes renewal for single replica | `main.py:1145-1233`, `RECOVERY.md` | Implemented | P1 | Move token lock to DB transaction before multi-replica scaling | `test_recovery.py::test_token_refresh_persists_new_pair_before_use` | 2026-12-21 |
| `SHOP-03` | App Quality | GraphQL Admin API compatibility & version | Mandatory | `SHOPIFY_API_VERSION = "2026-01"`, all `data_layer.py` & billing calls use GraphQL Admin API (`graphql.json`) | `shopify.app.toml`, `data_layer.py:430+` | Implemented & Tested | P0 | None | `test_app_store_compliance.py::test_shopify_client_uses_graphql_only_for_orders_and_products` | 2026-12-21 |
| `SHOP-04` | Auth / PCD | Least-privilege API scopes | Mandatory | Scopes: `read_customers,read_fulfillments,read_inventory,read_locations,read_orders,read_products`; `read_all_orders` omitted intentionally | `shopify.app.toml`, `main.py:223-230` | Implemented | P0 | Update `SHOPIFY_LAUNCH_CHECKLIST.md` to reflect `read_customers` | Inspect `shopify.app.toml` vs Dev Dashboard | 2026-12-21 |
| `SHOP-05` | Protected Customer Data | Level 1 + Level 2 (`Name`, `Email` only; no `Phone`/`Address`) | Mandatory | `fetch_orders()` degrades `full -> id_only -> none`; Dev Dashboard PCD `16/16` completed (`Taslak` until Jan 2 submission); marketing reason removed from Name | `data_layer.py`, `legal.html`, Dev Dashboard screenshot | Implemented (Pending Shopify Review) | P0 | Re-submit app on Jan 2, 2027 to move PCD from `Taslak` to Approved | `test_shopify_review_billing.py` | 2026-12-21 |
| `SHOP-06` | Protected Customer Data | Data protection controls (45s TTL, audit log, 8-char password, DPA, 72h IR) | Mandatory | `_prune_expired_shopify_cache(45.0)`, `_audit_pii_access`, `validate_strong_password`, `legal.html#privacy` & `#dpa`, `SECURITY.md` | `main.py`, `legal.html`, `SECURITY.md` | Implemented & Tested (Live on Railway+Netlify) | P0 | Maintain 2FA on operator accounts | `test_shopify_review_billing.py::test_data_protection_safeguards_*` | 2026-12-21 |
| `SHOP-07` | Webhooks / PCD | Mandatory GDPR compliance webhooks (`customers/data_request`, `customers/redact`, `shop/redact`) | Mandatory | `POST /shopify/webhooks/privacy` verifies HMAC-SHA256, audits, invalidates cache, redacts store tokens | `main.py:3398-3424`, `shopify.app.toml` | Implemented & Tested | P0 | Add replay/idempotency guard (`X-Shopify-Webhook-Id`) in Phase A | `test_phase_a_security_and_ops_hq.py` | 2026-12-21 |
| `SHOP-08` | Webhooks | HMAC verification + `app/uninstalled` + data-sync invalidation + idempotency | Mandatory | HMAC verified on all 4 webhook endpoints; `app/uninstalled` clears plan/connection; `data-sync` clears 45s cache | `main.py:3342-3436` | Partial (Missing Replay Idempotency) | P0 | **Phase A (`T-004`):** Deduplicate `X-Shopify-Webhook-Id` across retries | `test_shopify_review_billing.py` + `test_phase_a_*` | 2026-12-21 |
| `SHOP-09` | App Store `2.1.4` | Accurate live customer/order/cohort sync without phantom hardcoded samples | Mandatory | Removed hardcoded sample customers when store connected; 0 orders renders 0 customers + 0 LTV cleanly; Customers tab auto-refreshes | `profit_digest.py`, `profit-cohort.js` | Implemented & Tested | P0 | Verify live store sync screencast before Jan 2 submission | `test_shopify_review_billing.py` + `test_dom_sync.js` | 2026-12-21 |
| `SHOP-10` | Billing | Shopify Billing API / App Pricing only for Shopify merchants; zero Stripe inside Shopify | Mandatory | Embedded & Shopify-connected merchants route strictly to Shopify App Pricing; legacy `pro` -> `growth`; out-of-order cancelled webhook checked vs GraphQL | `main.py`, `pricing.js`, `workspace-ai.js` | Implemented & Tested | P0 | Re-run fresh install -> upgrade -> uninstall test before Jan 2 | `test_shopify_review_billing.py`, `test_cancellation.py` | 2026-12-21 |
| `SHOP-11` | App Quality | API rate limits & bounded retry handling | Mandatory | `data_layer.py:430-445` retries HTTP `429,502,503,504` up to 3 attempts honoring `Retry-After` (capped at 5s) | `data_layer.py` | Implemented | P1 | Ensure marketplace/REST calls share bounded timeouts | `test_app_store_compliance.py` | 2026-12-21 |
| `SHOP-12` | App Store | Privacy Policy, Terms, Support URL & Contact | Mandatory | `https://opsintelligence.org/legal.html#privacy`, `#terms`, `info@opsintelligence.org`, `support.html` | `legal.html`, `support.html`, Dev Dashboard | Implemented & Live | P0 | Verify listing contact matches `info@opsintelligence.org` | `curl https://opsintelligence.org/legal.html` | 2026-12-21 |
| `SHOP-13` | App Quality | Responsive UI, accessibility, loading/error states, zero fake guarantees | Mandatory (Expanded in Phase B/E) | Basic mobile responsive rules exist; full Phase B dashboard redesign will enforce clean primary nav & WCAG contrast | `app.html`, `index.html`, `RECOVERY.md` | Partial | P1 | Phase B (`T-013..T-018`) & Phase E (`T-033`) | `test_dom_sync.js` + viewport checks | 2026-12-21 |
| `SHOP-14` | App Store | Listing accuracy, screencast, test store credentials | Mandatory | Submission paused until **2027-01-02**; screencast & listing must reflect redesigned COO UI once Phase B/E complete | Partner Dashboard | Pending External Resubmission | P0 | Record updated screencast after Phase B/E; submit on Jan 2, 2027 | Manual checklist | 2026-12-21 |

---

## Optional / Built for Shopify Criteria (Distinguished Explicitly)

| Req ID | Official Source | Criterion | Applicability | Current Implementation | Target Phase | Verification Date |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BFS-01` | Built for Shopify | App Bridge v4 `<meta>` + CDN `<script>` first in `<head>` | Optional for App Store, Mandatory for BFS | Already implemented in `app.html` (`<meta name="shopify-api-key">`, `app-bridge.js`) | Verified | 2026-12-21 |
| `BFS-02` | Built for Shopify | Embedded performance (Web Vitals LCP/CLS/INP), native Polaris-like clarity, no redundant full-page reloads | Optional (BFS target) | Heavy vanilla multi-script load (`12+` scripts in `app.html`) + many sidebar tabs | Phase B (`T-013`) & Phase F (`T-043`) | 2026-12-21 |
| `BFS-03` | Built for Shopify | Clean embedded navigation without external chrome distractions | Optional (BFS target) | Embedded session hides/keeps clean launch via `/shopify/app/launch?embedded=1` | Phase B (`T-013`) | 2026-12-21 |
