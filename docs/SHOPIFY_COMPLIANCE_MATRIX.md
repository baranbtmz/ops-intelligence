# OPS Intelligence — Shopify Compliance Matrix

**Checked:** 2026-12-30, again on 2027-01-01 (2.3.1, 1.2, 3.1, 4.5), against Shopify's App Store requirements, submission page, IP allowlist page and security deadlines as published that day.
**App:** `OPS Intelligence` / `ops-intelligence-aurellia`
**App Store status:** not published. The last submission was rejected for 2.1.4 (customer sync). According to our own notes the pause ends on **2 January 2027**; the date shown in the Partner Dashboard decides.
**Honesty rule:** App Store approval, protected customer data approval, `read_all_orders` and Built for Shopify are **not granted**. "In code" means covered by automated tests with synthetic data; it does not mean seen working in a real Shopify Admin.

## Must be closed before submitting
| # | What | Who | Rule |
|---|---|---|---|
| 1 | Done on the development store on 31 December 2026: `read_customers` approved, 3 customers and all orders read as in Shopify Admin. Left: a store that is not a development store, where Shopify's approval of protected customer data counts | After the data protection form is approved | 2.1.4 |
| 2 | Discount, full and partial refund and gift card orders match the Admin (sales read again on 1 January 2027). Left: one taxed order | Founder adds the order | 2.1.4 |
| 3 | Send the protected customer data form and wait for the answer | Founder | Protected customer data |
| 4 | `shopify app deploy` with the right app, once | Founder approves | Webhook version and fields |
| 5 | Listing pictures and texts of the present design, one screencast | Draft on `claude/project-thread-t70v7w`; screencast open | 4.3, 4.4, 4.5.3 |
| 6 | Emergency contact with e-mail and phone; app icon 1200 x 1200; automated checks green | Founder, Partner Dashboard | 4.5.6, submission page |
| 7 | One full walk through `SHOPIFY_REVIEWER_INSTRUCTIONS.md` in a real Shopify Admin | Founder with Claude | 2.1.1, 4.5.5 |

Do not submit before all seven are closed. Two exchanges without solving the reviewer's points, or repeated submissions with new problems, start a pause, and each pause is longer than the last.

## Requirements
| Rule | What Shopify asks | OPS today | State |
|---|---|---|---|
| 1.1.1 | Works inside the Admin without third-party cookies or local storage | The page in the Admin signs in with Shopify's session token | In code; private window not tried in a real Admin |
| 1.1.4, 4.3.3 | Facts only, no statistics or superlatives | Sample figures are labelled; missing data reads "unknown" | In code |
| 1.2.1-1.2.3 | Charges through Shopify, plan changes without reinstalling | Shopify App Pricing; other checkout closed to Shopify stores (`test_shopify_review_billing.py`) | Installation, plan page and a $0 test approval seen in a real Admin on 31 December 2026; upgrade, downgrade, cancelling and reinstalling open. To ask Shopify: may customers without a Shopify store keep paying by card on the website, and may one subscription cover several linked stores |
| 2.1.1, 2.1.2 | No errors or dead pages | Full test run before each release | In code |
| 2.1.4 | Same figures as the Admin | Sales matched a test store on 2026-12-30; stock counts were wrong and were fixed; tax, discounts, refunds, gift cards and shipping covered by tests (`test_shopify_reconciliation.py`) | **Open**: items 1 and 2 |
| 2.2.3 | Current App Bridge, loaded first | First script of the page | In code |
| 2.2.4 | GraphQL Admin API only | GraphQL, version `2026-10` | In code |
| 2.3.1 | Installation starts at Shopify, no typed store address | Nobody is asked for a store address any more, on the website either: a store is added from Shopify and joined with a one-time code. The server refuses an installation started on the website; only the permission of a store that is already connected can be renewed there | In code (1 January 2027); the button opens the Admin until the listing address exists (`SHOPIFY_APP_LISTING_URL`) |
| 2.3.2-2.3.4 | Permission right after (re)install, then the app | `/shopify/install`, `/shopify/callback`, `/shopify/app` | First installation seen in a real Admin on 31 December 2026; reinstall open. A session opened from the Admin ends with the uninstall (in code) |
| 3.1.2 | Expiring offline tokens; public apps without them are delisted from 1 January 2027 | Requested at install and exchange, refreshed before use | In code. Stores connected before this change must be opened once from Shopify |
| 3.1.3 | Enforced IP allowlist; public apps without one lose API access on 15 January 2027 | Set by the founder on 2026-12-30, queries work | Done; check again when hosting changes |
| 3.2, 3.2.1 | Only needed permissions; `read_all_orders` must be justified | Six read permissions; `read_all_orders` requested on 2026-12-30, not used | Waiting for Shopify |
| Protected customer data | Minimum data, deletion, transparency | No address, phone or country; no customer names to the AI; caches cleared within 45 s; privacy webhooks (`test_protected_customer_data.py`, `test_shopify_review_readiness.py`) | In code; form open |
| Identity check | Verified partner | Confirmed on 2026-12-30 | Done |
| 4.3.2 | Only languages the app fully speaks | Turkish, English, German; the sample store answers in the reader's language | In code |
| 4.5.3-4.5.5 | Screencast in English or with English subtitles; test access without 2FA that keeps working | `SHOPIFY_REVIEWER_INSTRUCTIONS.md`; no password needed for the app or the sample store | Instructions ready; screencast and test store open |
| Script tags, network access | Storefront apps only (1 January and 1 March 2027) | OPS has no storefront part | Does not apply |

Sections 4.4 and 4.5 were read as an extract, not word for word. Read them again on the day of the submission.

## Sources
1. https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements
2. https://shopify.dev/docs/apps/launch/app-store-review/submit-app-for-review
3. https://shopify.dev/docs/apps/build/dev-dashboard/ip-allowlist
4. https://shopify.dev/docs/apps/build/security
5. https://shopify.dev/docs/apps/launch/protected-customer-data
