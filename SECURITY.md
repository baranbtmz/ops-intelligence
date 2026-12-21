# Security & Data Protection Policy — OPS Intelligence

**Operator:** Aurellia LLC (OPS Intelligence)  
**Security & Privacy Contact:** info@opsintelligence.org  
**Effective Date:** December 21, 2026

## 1. Data Minimization (Shopify Protected Customer Data)
- OPS Intelligence requests Level 1 customer data plus only `Name` (`read_customers`) and `Email` (`read_customers`) strictly required for merchant analytics, store management, and cohort views.
- Buyer `Phone` and `Address` fields are **not** requested or collected.

## 2. Retention & Storage Architecture
- **Ephemeral RAM Cache (`45s` TTL):** Live Shopify order and customer records are processed transiently in-memory (`_LIVE_SHOPIFY_PROFIT_CACHE`) with a strict 45-second TTL and proactively pruned via `_prune_expired_shopify_cache(45.0)` in `main.py`.
- **Zero Persistent Buyer PII Storage:** Customer PII records are not persisted to application database tables.
- **Immediate Erasure:** `app/uninstalled`, `customers/data_request`, `customers/redact`, and `shop/redact` webhooks verify Shopify HMAC signatures and immediately clear associated shop caches/connections.
- **Test vs. Production Isolation:** Demo/simulation workspaces are logically isolated from connected live Shopify stores.

## 3. Encryption
- **In Transit:** All browser, Shopify API, and backend communications use HTTPS / TLS 1.2+.
- **At Rest & Backups:** Managed cloud PostgreSQL (Supabase) and hosting infrastructure (Railway) encrypt stored operational data and automated backups at rest.

## 4. Access Control & Authentication
- Embedded Shopify requests authenticate via verified Shopify App Bridge session tokens (`56bd549e8292a5a3ebbe356f40e2be63`).
- Direct application accounts enforce bcrypt password hashing and strong password rules (`validate_strong_password`: minimum 8 characters with at least one letter and one digit) on registration and password reset.
- Customer sync and privacy webhook invocations emit structured audit entries (`AUDIT_DATA_ACCESS` via `_audit_pii_access`) using SHA-256 hashed actor references with no raw buyer PII in log output.

## 5. Data Loss Prevention & Operator Duties
- Environment secrets (`JWT_SECRET`, `SHOPIFY_API_SECRET`, DB credentials) are stored exclusively in deployment environment variables and excluded via `.gitignore`.
- Operator infrastructure accounts (GitHub, Railway, Supabase, Netlify, Shopify Partners) require 2FA.

## 6. 72-Hour Security Incident Response Runbook
1. **Contain (0–2h):** Revoke compromised API keys, Shopify tokens, or JWT signing secrets and invalidate active sessions.
2. **Assess (2–24h):** Review `AUDIT_DATA_ACCESS` and platform logs to determine affected shops and scope.
3. **Notify (≤72h):** Notify impacted Shopify merchants (`info@opsintelligence.org`) and applicable authorities within 72 hours with remediation steps.
4. **Harden:** Patch root cause, deploy updated controls, and rotate credentials.
