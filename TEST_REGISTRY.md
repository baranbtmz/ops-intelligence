# Test registry

Which tests cover what, so a change runs only what it affects. The full suite is the `ops-qa` workflow.

Server: `pytest -q <file>` with `JWT_SECRET` set to 32+ characters. Browser: start `scripts/qa/local_qa_harness.py`, then `npx playwright test <spec> --retries=0` with `OPS_PW_WORKERS=1`.

| Area changed | Server tests | Browser tests |
|---|---|---|
| Tax (`tax_model.py`, tax screen, calculator) | `test_audit_003_tax.py`, `test_exp24_tax_and_text.py` | `tax_answers` |
| Profit, currencies, days, ads | `test_audit_003_money.py`, `test_exp24_ad_daily.py`, `test_exp24_ad_period.py`, `test_exp24_engine_contract.py` | `money_text`, `demo_experience` |
| Analyses, forecast, Ask OPS | `test_audit_002_ask_and_analytics.py`, `test_exp24_engine_contract.py`, `test_exp24_workspace_ai.py`, `test_ask_evidence.py` | `demo_ai_buttons`, `ask_and_actions` |
| Any new route or tenant table | `test_audit_003_isolation.py`, `test_exp24_persistence.py`, `test_audit_002_durability.py` | `account_switch`, `two_devices` |
| Memory, actions, goals | `test_experience_2_3_living.py`, `test_audit_002_action_goal_evidence.py` | `action_save_durability`, `ask_and_actions`, `progress_memory_journal` |
| Circle, rewards | `test_ops_circle.py` | `ops_circle` |
| OPS HQ | `test_ops_hq_founder.py` | `ops_hq` |
| Demo | `test_exp24_demo.py` | `demo_experience`, `responsive_demo` |
| Home page | none | `home_page` |
| Any screen's look or text | none | `readability`, `responsive_demo`, `legacy_parity` |
| Release | `test_release_traceability.py` | none |

Not covered by any test: real Shopify, Meta, Google, TikTok, Stripe accounts; real phones; the Safari app.
