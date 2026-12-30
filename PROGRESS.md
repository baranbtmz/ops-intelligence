# Progress

Newest first. One short entry per package. The plan is in `ROADMAP.md`, the tests in `TEST_REGISTRY.md`.

## Open problems that need attention
| Kind | Problem | Needs |
|---|---|---|
| Finance | No real store, Meta, Google or TikTok account has been checked against its own dashboard | A connected account |
| Finance | Turkish 2027 income tax tariff is not published yet; 2027 estimates use 2026 rates and say so | Official tariff, January 2027 |
| Finance | Fixed costs are not recorded, so profit stops at contribution profit | Product decision |
| Security | Old test accounts are still readable in the public git history | Owner decision, postponed by the owner |
| QA | Visual baselines predate the redesign; real Safari and phones are untested | Owner decision on baselines, devices |

## Packages
| Date | Package | Files | Commit | Tests | Next |
|---|---|---|---|---|---|
| 2026-12-30 | 2.4.2 Package 01, Dashboard Focus: store problems are one line above the figures and leave after a good sync; demo and real store never share a screen (one token source, late answers dropped, four store states told apart); time limits, cancel and one safe retry for reads (`window.opsFetch`); side panel with clearer colours that folds to icons and is remembered per device | `ops-design.js`, `ops-exp2.js`, `account-connect.js`, `ops-design.css`, `profit-cohort.js`, `charts.js`, `ops-trust-layer.js`, six smaller modules, `dashboard_focus.spec.mjs` | PR from `claude/project-thread-robmgp` | `dashboard_focus` (9) and 11 related specs, 14 pytest; real stores, Safari and phones not tested | Owner's release approval; rollback `9cc4069` |
| 2026-12-30 | Circle comparison opens faster: the shop's four ratios come with the first load, the profit statement is not worked out twice (server work about 280 ms to 5 ms locally; 0.9 to 7.7 s seen live before) | `main.py`, `ops-circle.js` | PR from `claude/project-thread-4zibo1` | 42 pytest, 13 Playwright | Measure live after release |
| 2026-12-30 | Module screens: Ask OPS, Action Center, Progress, Memory, Journal, 11 analyses, Settings, Daily brief, 3D; failing-test protocol | screens, `ask_ops_answers.py`, `ops_hq_v2.py`, `analytics_ie_engine.py`, `CLAUDE.md` | PR 37, live `0fff28a` | 444 pytest, 88 Playwright (1 passed on retry), WebKit job | Cause of the retry; rollback `9f39fb2` |
| 2026-12-30 | Keyboard focus survives background redraws on every screen (E241-08) | `ops-exp2.js`, `visual-3d.js`, `settings_brief_3d.spec.mjs` | next PR | `settings_brief_3d` and the affected module specs | Release, rollback `0fff28a` |
| 2026-12-30 | Settings, Daily brief, 3D business (E241-02/07/08/09): yesterday and two weeks as tappable days with one first job; preferences apply in place; stores, permissions and setup steps in plain words; every 3D view checked by keyboard; mind map and brief texts without jargon; closed actions no longer lead the brief | `ops-exp2.js`, `ops-design.css`, `visual-3d.js`, `charts.js`, `account-connect.js`, `co-build.js`, `analytics_ie_engine.py`, `ops_hq_v2.py` | PR 37 | 112 targeted pytest; `settings_brief_3d` (1440 tr, 390 en, 320 de) and 15 related Playwright tests; real phones, Safari and connected accounts not tested | Evidence on the GitHub issues |
| 2026-12-30 | Insights (E241-06/07/09): one menu for all 11 analyses; period, currency and source on every chart; one sale per product, stock days, channel map, report page, all customers in a hundred; long tables open on demand; plain words in server and older screens | `ops-exp2.js`, `ops-design.css`, `analytics_ie_engine.py`, `profit-cohort.js`, `report.js`, `ads-tax.js`, `account-connect.js` | next PR | 65 targeted pytest, `insights_modules` (3) and 16 related Playwright | Settings, Daily Brief, 3D |
| 2026-12-30 | Modules: My progress, Business memory, Business journal (E241-07); an owner's correction or "forget" now outlasts the next data sync | `ops-exp2.js`, `ops-design.css`, `ops-design.js`, `co-build.js`, `ops_hq_v2.py` | PR 37 | 65 targeted pytest, `progress_memory_journal` and 10 related Playwright tests | Analyses |
| 2026-12-30 | Ask OPS answers with a drawing, effect and next step; Action Center opens with three decisions (#15, E241-07/09) | `ask_ops_answers.py`, `ops_hq_v2.py`, `ops-exp2.js`, `ops-design.css`, `fx.js` | PR 37 | 443 pytest; `ask_and_actions`, `readability`, `responsive_demo` | Progress, Memory and Journal screens |
| 2026-12-30 | Joint release 2.4.1: PRs 31 (HQ), 32 (Circle credits), 33 (finance), 34 (speed), 35 (home page) with persistence and traceability | merge; `ops_hq_founder.py`, `test_audit_003_isolation.py` adjusted | PR 36, live `9f39fb2` | 432 pytest, 77 Playwright, WebKit job; no retries | PR 37; rollback `55d90dd` |
| 2026-12-30 | Release traceability: exact rollback commit, one release script, undefined-name check in CI, these records | `scripts/release_site.sh`, `scripts/generate_release_manifest.py`, `ops-qa.yml`, `CLAUDE.md`, `ROADMAP.md`, `PROGRESS.md`, `TEST_REGISTRY.md` | PR 36 | `test_release_traceability.py` | E241 module screens |
| 2026-12-30 | Memory history and hourly ceilings in the database; tenant wall on every protected route (A003-06, 12) | `ops_hq_v2.py`, `main.py`, `migrations/011` | PR 36 | `test_audit_003_isolation.py` | Release traceability |
| 2026-12-30 | Tax rules, one currency per total, contribution profit (A003-01 to 04) | `tax_model.py`, `fx_rates.py`, `ad_daily.py`, `profit_digest.py`, `ads-tax.js` | PR 33 | 345 pytest, 55 Playwright | Persistence |
| 2026-12-30 | Typography, contrast and menu (A003-09) | `ops-design.css` | `55d90dd` | `readability.spec.mjs` | Module screens |
