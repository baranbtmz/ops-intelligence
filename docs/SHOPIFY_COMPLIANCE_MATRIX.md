# OPS Intelligence — Shopify Compliance Matrix

**Updated Date:** 2026-12-23  
**Baseline Restored From:** `archive/chatgpt-v1-design-001:docs/SHOPIFY_COMPLIANCE_MATRIX.md`  
**App Name / Handle:** `OPS Intelligence` / `ops-intelligence-aurellia`  
**Current App Store Status:** `Paused` until **January 2, 2027** (Partner Reference `116838`, `2.1.4` customer sync issue).  
**Honesty Rule:** Shopify App Store approval, Protected Customer Data final approval, and Built for Shopify certification are **NOT granted**.

## Official Sources
1. `https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements`
2. `https://shopify.dev/docs/apps/build/app-quality`
3. `https://shopify.dev/docs/apps/launch/protected-customer-data`
4. `https://shopify.dev/docs/apps/build/authentication-authorization`
5. `https://shopify.dev/docs/apps/build/billing`
6. `https://shopify.dev/docs/apps/build/webhooks`
7. `https://shopify.dev/docs/apps/launch/built-for-shopify`

## Mandatory Requirements Summary

| Req ID | Area | Current Implementation & Audit #002 Status | Status | Verified Date |
| :--- | :--- | :--- | :--- | :--- |
| `SHOP-01` | Embedded OAuth & App Bridge | App Bridge v4 `<script>` + `<meta name="shopify-api-key">`, OAuth `/shopify/install` -> `/shopify/callback`, memory session fallback | Implemented & Tested | 2026-12-23 |
| `SHOP-02` | Expiring Offline Tokens | Server-side refresh token persistence + `SHOPIFY_TOKEN_LOCK` (single replica) | Implemented | 2026-12-23 |
| `SHOP-03` | GraphQL Admin API | `SHOPIFY_API_VERSION = "2026-01"`, GraphQL Admin queries in `data_layer.py` | Implemented & Tested | 2026-12-23 |
| `SHOP-04` | Least-Privilege Scopes | `read_customers,read_fulfillments,read_inventory,read_locations,read_orders,read_products` | Implemented | 2026-12-23 |
| `SHOP-05` | Protected Customer Data | `fetch_orders()` degrades gracefully (`full -> id_only -> none`); PCD form completed as `Draft` (`Taslak`) awaiting Jan 2, 2027 resubmission | Pending External Review | 2026-12-23 |
| `SHOP-06` | Data Protection Controls | 45s PII cache TTL, hashed PII audit logs, strong password validation, DPA in `legal.html` | Implemented & Tested | 2026-12-23 |
| `SHOP-07` | Mandatory Privacy Webhooks | `/shopify/webhooks/privacy` verifies HMAC (`customers/data_request`, `customers/redact`, `shop/redact`) | Implemented & Tested | 2026-12-23 |
| `SHOP-08` | Webhook Replay & Uninstall | HMAC signature check + `X-Shopify-Webhook-Id` deduplication + `app/uninstalled` cleanup | Implemented & Tested | 2026-12-23 |
| `SHOP-09` | `2.1.4` Data Sync Accuracy | Phantom hardcoded customers removed; `needs_reauth` / `read_customers` gaps surface `<100%` connection health and withhold unverified cohorts; Exp 2.0 `grounding` labels sample vs live explicitly (`#14`) | Implemented & Tested (Awaiting Jan 2 Re-review) | 2026-12-23 |
| `SHOP-10` | Shopify App Billing | App Pricing GraphQL billing enforced for Shopify merchants | Implemented & Tested | 2026-12-23 |
| `SHOP-11` | Rate Limits & Retry | Bounded backoff respecting `Retry-After` on HTTP `429/5xx` | Implemented & Tested | 2026-12-23 |
| `SHOP-12` | Legal & Support Contact | Privacy Policy, Terms, DPA, Support page live on `opsintelligence.org` | Implemented | 2026-12-23 |
| `SHOP-13` | Responsive UI & Experience 2.0 | Redesigned UX verified across `1440`/`1280`/`768`/`390` + Light/Dark + TR/EN/DE via Playwright QA suite (`#11`, `#12`, `#15`) | Implemented & Tested on `audit-002-remediation` | 2026-12-23 |
| `SHOP-14` | Listing & Resubmission | App submission paused until **2027-01-02**; screencast & production promotion require founder review after Audit #002 merges | External Blocker (Date Gate) | 2026-12-23 |
| `BFS-01/02` | Built for Shopify (Optional) | App Bridge v4 head ordering present; certification **Not granted** | Not Granted | 2026-12-23 |
