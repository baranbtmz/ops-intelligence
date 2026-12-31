# Security & Data Protection Policy — OPS Intelligence

**Operator:** Aurellia LLC (OPS Intelligence)  
**Security & Privacy Contact:** info@opsintelligence.org  
**Effective Date:** December 30, 2026

## 1. Data Minimization (Shopify Protected Customer Data)
- OPS Intelligence requests Level 1 customer data plus two protected fields: `Email` matches orders of the same buyer and labels the buyer in the merchant's customer list; `Name` (first and last) labels buyers without an email.
- Buyer phone numbers, addresses and countries are **not** requested. `displayName` is not used, because Shopify fills it with the email or phone number when the name is empty.
- Order and customer change events ask Shopify for `id` and `updated_at` only (`include_fields`; active after `shopify app deploy`).

## 2. Retention & Storage Architecture
- **Ephemeral RAM Cache (`45s` TTL):** Live Shopify order and customer records are held in memory (`_LIVE_SHOPIFY_PROFIT_CACHE`). A separate thread (`_customer_cache_sweeper` in `main.py`) deletes them every second, also when no request arrives.
- **Zero Persistent Buyer PII Storage:** Customer PII records are not persisted to application database tables. The last analysis saved in the merchant's browser holds no customer name or email.
- **Erasure (all webhooks verify the Shopify HMAC signature):** `customers/data_request` is logged; nothing is stored, so nothing is handed over. `customers/redact` clears the shop's cache. `app/uninstalled` clears the cache and access tokens. `shop/redact` deletes what is kept for the store (`shop_redaction.py`); notes, goals and entries the owner wrote in an account of their own, and refund records, stay.
- **AI provider (OpenAI):** receives aggregate store figures and text the merchant writes. Customer lists and names are withheld and email addresses are masked before sending. A buyer's name typed by the merchant into free text is not detected.
- **Test vs. Production Isolation:** Demo/simulation workspaces are logically isolated from connected live Shopify stores.

## 3. Encryption
- **In Transit:** All browser, Shopify API, and backend communications use HTTPS / TLS 1.2+.
- **At Rest:** Supabase encrypts the managed PostgreSQL database at rest.
- **Backups:** buyer records are not in the database, so they are not in any backup of it. The other data is copied once a day (`backup/`), encrypted with AES-256-GCM before it is uploaded, kept in a private store in the EU apart from the database, and removed after the newest 7 daily copies. Every copy is restored in a throwaway database to prove it works. Data of a store that was erased (`shop/redact`) therefore stays in encrypted backups for up to 7 days; after a real restore, erasures of those days must be applied again.

## 4. Access Control & Authentication
- Embedded Shopify requests authenticate via verified Shopify App Bridge session tokens (`56bd549e8292a5a3ebbe356f40e2be63`).
- Direct application accounts enforce bcrypt password hashing and strong password rules (`validate_strong_password`: minimum 8 characters with at least one letter and one digit) on registration and password reset.
- Customer sync, store analysis and privacy webhook invocations emit structured audit entries (`AUDIT_DATA_ACCESS` via `_audit_pii_access`) using SHA-256 hashed actor references with no raw buyer PII in log output.

## 5. Data Loss Prevention & Operator Duties
- Environment secrets (`JWT_SECRET`, `SHOPIFY_API_SECRET`, DB credentials) are stored exclusively in deployment environment variables and excluded via `.gitignore`.
- Operator infrastructure accounts (GitHub, Railway, Supabase, Netlify, Shopify Partners) must use 2FA and a unique strong password. The owner confirms this account by account; it is not proven by this repository.

## 6. 72-Hour Security Incident Response Runbook
1. **Contain (0–2h):** Revoke compromised API keys, Shopify tokens, or JWT signing secrets and invalidate active sessions.
2. **Assess (2–24h):** Review `AUDIT_DATA_ACCESS` and platform logs to determine affected shops and scope.
3. **Notify (≤72h):** Notify impacted Shopify merchants (`info@opsintelligence.org`) and applicable authorities within 72 hours with remediation steps.
4. **Harden:** Patch root cause, deploy updated controls, and rotate credentials.
