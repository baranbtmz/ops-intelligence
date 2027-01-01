# Test registry

Which tests cover what, so a change runs only what it affects. The full suite is the `ops-qa` workflow.

Server: `pytest -q <file>` with `JWT_SECRET` set to 32+ characters. Browser: start `scripts/qa/local_qa_harness.py`, then `npx playwright test <spec> --retries=0` with `OPS_PW_WORKERS=1`.

| Area changed | Server tests | Browser tests |
|---|---|---|
| Tax (`tax_model.py`, tax screen, calculator) | `test_audit_003_tax.py`, `test_exp24_tax_and_text.py` | `tax_answers` |
| Profit, currencies, days, ads | `test_audit_003_money.py`, `test_exp24_ad_daily.py`, `test_exp24_ad_period.py`, `test_exp24_engine_contract.py` | `money_text`, `demo_experience` |
| Analyses, forecast, Ask OPS | `test_audit_002_ask_and_analytics.py`, `test_exp24_engine_contract.py`, `test_exp24_workspace_ai.py`, `test_ask_evidence.py` | `demo_ai_buttons`, `ask_and_actions`, `insights_modules`, `settings_brief_3d` |
| Database backup and restore (`backup/`), any new table | `test_ops_backup.py` (needs PostgreSQL, synthetic data) | none |
| Any new route or tenant table | `test_audit_003_isolation.py`, `test_exp24_persistence.py`, `test_audit_002_durability.py` | `account_switch`, `two_devices` |
| Memory, actions, goals | `test_experience_2_3_living.py`, `test_audit_002_action_goal_evidence.py` | `action_save_durability`, `ask_and_actions`, `progress_memory_journal` |
| Circle, rewards | `test_ops_circle.py` | `ops_circle` |
| OPS HQ | `test_ops_hq_founder.py`, `test_ops_hq_records_08d.py` | `ops_hq` |
| Demo | `test_exp24_demo.py` | `demo_experience`, `responsive_demo` |
| Home page | none | `home_page` (`-g zones` for the opening, also in WebKit) |
| My OPS: overview layout, name, logo, focus, brief sections; alerts in the bell and their topics | `test_exp24_persistence.py`, `test_alerts_and_logo.py` | `my_ops`, `two_devices` |
| Suppliers, purchase plan, order quantities | `test_supply_plan.py`, `test_product_plan.py`, `test_stock_and_shares.py` | `supply_plan`, `product_plan` |
| Orders behind the statement, rates, tax reserve scenarios | `test_order_report.py`, `test_profit_statement.py`, `test_audit_003_tax.py` | `order_report`, `profit_statement`, `tax_answers` |
| Customer value over time, cost of a new customer, source of the ad return | `test_customer_insights.py` | `customer_insights` |
| Measured result of an action, steps of this and earlier weeks | `test_progress_08b.py`, `test_audit_002_action_goal_evidence.py` | `progress_measured`, `progress_memory_journal`, `ask_and_actions` |
| Before and after a decision, order time in the daily brief, journal download | `test_memory_journal_08a.py` | `journal_effect` |
| Demand forecast, range, same advice on every screen | `test_demand_forecast.py`, `test_stock_and_shares.py`, `test_product_plan.py` | `forecast`, `insights_modules` |
| Stock advice, shares, variants, daily brief stock line | `test_stock_and_shares.py`, `test_ask_evidence.py` | `settings_brief_3d` |
| What Shopify sends: tax, discounts, refunds, limits | `test_shopify_reconciliation.py`, `test_exp24_engine_contract.py` | none |
| Product plans, saved scenarios | `test_product_plan.py` | `product_plan` |
| Display currency, records in several currencies | `test_one_currency.py` | `display_currency` |
| Profit statement, fixed costs | `test_profit_statement.py` | `profit_statement` |
| Settings, store list, demo guard | `test_v2_ops_trust_and_enhancements.py` | `store_center` (also in WebKit), `settings_brief_3d`, `demo_experience` |
| Store connection, error lines, side panel, `opsFetch` | `test_v2_ops_trust_and_enhancements.py` | `dashboard_focus`, `account_switch`, `load_once`, `live_refresh`, `settings_brief_3d` |
| Customer data: Shopify queries, memory time limit, AI texts, privacy webhooks, legal documents | `test_protected_customer_data.py`, `test_shopify_review_billing.py`, `test_exp24_workspace_ai.py` | none |
| Shopify review: embedded opening, install, uninstall, `shop/redact`, API version | `test_shopify_review_readiness.py`, `test_app_store_compliance.py`, `test_shopify_review_billing.py`, `test_shopify_sandbox.py` | `shopify_embedded` |
| OPS home inside Shopify Admin (`shopify_home.py`, `shopify-home.*`, `/shopify/app/*`) | `test_shopify_home.py`, `test_recovery.py`, `test_shopify_review_billing.py` | `shopify_home`, `shopify_embedded` |
| Any screen's look or text | none | `readability`, `responsive_demo`, `legacy_parity` |
| Prices, limits, features (`plans.js`) | `test_plan_catalog.py`, `test_new_plan_prices.py` | `analysis_rights` |
| Analysis rights, refunds, bonus, history | `test_quota_rules.py`, `test_ops_credit.py`, `test_analysis_rights.py` | `analysis_rights`, `demo_ai_buttons` |
| Several stores, link code, store choice, one account per store | `test_store_link.py`, `test_store_read_truth.py`, `test_shopify_review_billing.py` | `several_stores`, `store_center`, `shopify_home` |
| What each package opens, closed screens, package texts | `test_plan_rights.py`, `test_plan_catalog.py`, `test_quota_rules.py` | `plan_doors`, `plan_cards`, `analysis_rights` |
| Opening OPS in its own tab from Shopify | `test_web_handover.py` | `web_handover` |
| Downloads, whole-account export, evidence of a margin | `test_memory_evidence_and_export.py`, `test_refund_costs.py` | `downloads_and_memory` |
| Steps of a running analysis | `test_analysis_rights.py` | `analysis_rights`, `shopify_home` |
| Written analysis: currency, language, findings | `test_analysis_text.py` | `analysis_rights` |
| Layout on every width, place of quick note and assistant | none | `responsive_demo`, `dashboard_focus`, `shopify_home` |
| Release | `test_release_traceability.py` | none |

Not covered by any test: real Shopify, Meta, Google, TikTok, Stripe accounts; real phones; the Safari app.

## Failures
One line per root cause. "Open" after two attempts means it is waiting for the independent audit.

| Date | Test | Kind | Root cause and evidence | Attempts | State |
|---|---|---|---|---|---|
| 2027-01-01 | Nightly run 53117483962 on `main`: `order_report` tax reserve (2), `progress_memory_journal` (3), `shopify_home` (5), `tax_answers` (1) | Product defect of the sample store | The tax screens count from 1 January, so on that day the sample store had no income this year, no tax and fewer steps: also what a reviewer would have seen | 1: the sample books stay in the old year until 30 days of the new one have passed (`ops_demo.tax_books_year`); two tests try the turn of the year | Solved locally |
| 2027-01-01 | The same run: `several_stores` (3) | Wrong test scenario | The fixed 528 orders, solved in PR 69 | see below | Solved |
| 2027-01-01 | `shopify_home` "Opening a module before the figures arrive", failed once of two runs | Unstable test, not proven | Waited 180 s for `requestfailed` while eight browsers shared four cores; the page itself showed the right text. Alone it passes in 2 s. Likely the held request ended with the page before the listener heard it | 0: no change | Watch on Actions |
| 2026-12-31 | `readability` 1440 px tr, passed on retry in PR 69 | Product defect | Job 164046110554: names on the small tiles of "Products that carry your revenue" were 12 px, the limit is 12.5. Mostly unseen, because the tiles are drawn up to two seconds after the screen opens and the test looks after half a second | 1: 12.5 px, no name is cut off | Solved locally |
| 2026-12-31 | `several_stores`, three sizes | Wrong test scenario | Job 164040623302: a fixed 528 orders, while the sample store takes orders during the day (529 from about 14:10 UTC; the same on main) | 1: reads the store's own count and checks it against the first store | Solved locally |
| 2026-12-31 | `customer_insights` 1440 px, passed on retry in PR 68 | Wrong test scenario | Job 163979527358: the box of the opened line was null, as in `ops_circle` and `my_ops` before: a redraw after late figures replaced it. The page itself keeps the line open (`ops-exp2.js`, `typed.open`) | 1: measure until it is on the page, also in `journal_effect` | Solved locally |
| 2026-12-31 | `downloads_and_memory` switch not covered (1024 px), passed on retry in PR 68 | Wrong test scenario | Job 163971955736: all nine points met an element without a class. Reproduced: a redraw between finding and measuring leaves the removed button at 0,0, where the side panel lies | 1: find it again when it was removed; a covered button still fails | Solved locally |
| 2026-12-31 | `dashboard_focus` side panel folds (1440, 1280 px) | Product defect, before release | The two new helper buttons used the class of a destination: at 1440 px they were hidden and measured 0, at 1280 px they led nowhere | 1: a class of their own | Solved locally |
| 2026-12-31 | `test_daily_brief_reads_like_a_sentence` | Product defect, before release | Cents were also added to the tax gap, which is an estimate | 1: estimates stay whole, measured amounts keep cents | Solved |
| 2026-12-31 | `order_report` (new), rate of the sample order | Wrong sample data | 380 TRY at a rate of 48 rounds to 7.92 EUR, so the rate read back was 47.98; also a Trendyol order was paid in EUR | 1: a rate that divides the sample prices, Shopify orders only | Solved |
| 2026-12-31 | `order_report` (new), tax scenarios | Product defect | The table was 27 px too wide at 320 px and the fields were under 44 px high | 1: rows become blocks on a phone, 44 px fields | Solved |
| 2026-12-31 | `ops_circle` figures in the middle of a press (WebKit job of PR 59) | Wrong test scenario | Run 52871705573: the first load's `/profit/overview` answer redrew the page 40 ms into measuring the button, so its box was null. The test sends its own redraw but did not wait for the first load to end; Circle code is untouched by the PR | 1: wait for the first figures and a quiet network, checks unchanged | Solved: WebKit job green on `4a788d5` |
| 2026-12-30 | `supply_plan` (new), file button | Product defect | The button's own display rule beat the `hidden` attribute, so an empty plan still offered a download | 1: `[hidden]` rule for the section | Solved |
| 2026-12-30 | `responsive_demo` 320, 390, 768 px | Slow start under load, likely cause | Demo figures were not there within 20 s while three demos started at once late in a 37-test run. Measured alone: 1.6 s for one demo, 5 s for three, 11 s for six, same as the version before. The 20 s itself was not reproduced | 1: the profit calculation reads rows 40% faster, same answer byte for byte | Passed on the next run, watch it |
| 2026-12-30 | `demo_experience` "no Turkish left" (de) | Product defect | Language switched while `/profit/overview` was still loading: the newer request joined the older one, so product names stayed in the old language. A new step switches twice during loading | 1: the older request is dropped | Solved, CI green on `864ad1b` |
| 2026-12-30 | `my_ops` name, focus and brief (320 px) | Wrong test scenario | Buttons were found, then a redraw about 1 s after the load replaced them, so they measured 0; the same redraw exists without the change | 1: found and measured in one step, count checked too | Solved, CI green on `864ad1b` |
| 2026-12-30 | `ops_circle` sharing a result (WebKit) | Product defect, older | A press on "Win" opened nothing. Trace of job 163594794894: `/profit/overview` answered at the moment of the click, the shell drew the whole page again between press and click and the click was lost. Circle guarded only its own redraw. Reproduced in Chromium by a new test, which failed before the fix | 1: `ops-exp2.js` waits with a redraw until the press is over, on every screen | Solved, CI green on `e5ca1f4` |
| 2026-12-30 | `shopify_home` "before the figures arrive" (WebKit) | Wrong test scenario | New test; Safari cancels the request at the click, before the test listened for it; job safari-engine on `ea6f1a2` | 1: listen first | Solved, CI green on `2e3d1bf` |
| 2026-12-30 | `shopify_home` modules open (WebKit) | Product defect | Safari cancels the figures being refreshed when a module is opened; the page then dropped the steps it already had and showed an error. Trace: overview "Load request cancelled"; job 163566162162 | 1: a failed refresh keeps what was read and offers another try. 2: the same trace showed the first load cancelled too (job 163570774337); the test clicked before any figure was in, which only a made-up launch survives: it now waits, and the page shows no error while it is being left | Solved, CI green on `2e3d1bf` |
| 2026-12-30 | `ops_circle` challenge to lesson (WebKit) | Unstable test server | `route.fetch: read ECONNRESET`: the harness closed idle connections after 5 s, sometimes just as a test reused one. Reproduced outside the product: 1 of 600 at 5 s, 0 of 600 at 75 s; job 163555582220 | 1: the harness keeps connections 75 s | Solved, CI green on `27e9893` |
| 2026-12-30 | `test_read_ahead_never_answers_another_account...` | Wrong test scenario | A read sent ahead that nobody uses landed after the test had started counting, on a slow runner; reproduced locally with a delayed pool read; job 163540622772 | 1: the test waits for that read, all its checks kept | Fixed locally, CI pending |
| 2026-12-30 | `profit_statement` (320 px, de) | Wrong test scenario | It failed within seconds on the slow runner and passed on retry; it read the store snapshot without waiting for it. Likely, the run's trace was lost with the cancelled job (163487768168) | 1: wait for the snapshot | Solved, passed without a retry in the PR 45 run on `63499ed` |
| 2026-12-30 | `ops-qa` job cancelled | Suite longer than its 20 min limit | `home_page` was half of the browser time; job 163487768168 | 1: `home_page` runs in two jobs of its own, all tests kept | Solved, passed without a retry in the PR 45 run on `63499ed` |
| 2026-12-30 | `home_page` "fits every width" (tr, 768 px) | Product defect | The sample label animated during a resize and widened the page by 10 px; run 52758902319 | 1: `a809b4b` | Solved, run 163301916180 |
| 2026-12-30 | `home_page` "fits every width" (en, de, 1280x720) | Wrong test scenario | Layout was read before the page applied the new size on a slow runner; run 52758902319 | 1: `a809b4b` | Solved, run 163301916180 |
| 2026-12-30 | `account_switch` late answers | Wrong test scenario | A fixed 1 s pause; only one request was on its way after requests moved behind the summary. Reproduced with a slowed summary | 1: `2683bc7` | Solved, run 163301916180 |
| 2026-12-30 | `ops-exp21-design-recovery` `.nav-more` | Unstable test | Timed out at 10 s with the element visible (PR 33 run). Likely cause, not proven: 3D drawn in software starves the page | 1: 30 s wait; PR 35 also stops 3D on very slow machines | Passed twice since; watch |
| 2026-12-30 | `tax_answers` (both) in PR 37 | Wrong test scenario | All specs share one address and the product allows 20 demo starts an hour; two new specs used up the rest. Reproduced: start 21 answers 429 and the same two tests fail; run job 163305566742 | 1: the harness lifts the ceiling, `test_exp24_demo.py` keeps testing it | Solved, job 163321540385 |
| 2026-12-30 | `settings_brief_3d` 1440px tr | Product defect | Job 163321540385: Enter on a 3D floor did nothing. A background redraw moved or replaced the focused element and the keyboard fell back to the page body; reproduced locally on 17 of 25 combinations of element and event | 1: `renderMain` and the 3D scene return focus to the same element, 0 of 25 lost; the spec now covers it | Solved |
| 2026-12-30 | `store_center` sample store, 390px de | Product defect | The financial flow was 19 px too wide: "Deckungsbeitrag" and its amount did not fit one row. The screenshot also showed the demo bar's buttons over its text; the test now checks that too | 1 | Solved locally |
| 2026-12-30 | `settings_brief_3d` (all three) | Product defect | The new store row held a second list, so "one list item per store" was no longer true. Markup changed, test kept | 1 | Solved locally |
| 2026-12-30 | `home_page` zones 1440x900 | Product defect | Dock and chapter links cross-faded in the same place; seen on a loaded machine. One now leaves before the other arrives | 1 | Solved locally |
| 2026-12-30 | `ops_circle` first post on the first screen (WebKit job of PR 42) | Product defect | The demo bar, new on every screen, took 167 px on phones. Now one row outside the overview, and Circle's phone spacing is tighter; job 163427540719 | 1 | Solved locally |
| 2026-12-30 | `readability` 390px de, Memory | Product defect, older | `co-build.js` coloured every `aside`, so Memory's own panel turned dark when that module ran before the new shell; seen once on a loaded machine. The rule now covers only the page's side panel | 1 | Cause fixed, race not reproduced on demand |
