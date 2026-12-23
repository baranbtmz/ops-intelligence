# OPS Intelligence — Complete Feature Inventory (0145032 → Experience 2.2)

## 1. Core Feature & Differentiator Comparison

| Feature / Differentiator | 0145032 (Baseline) | Experience 2.1 (Over-Simplified) | Experience 2.2 (Living Interface + Marketing Recovery) |
|---|---|---|---|
| **Homepage Living Motion** | Golden 3D `.orb`s + `.strip` marquee | Removed `.orb` and `.strip` | Restored controlled `.orb.one`/`.orb.two` + responsive `.strip` marquee + `prefers-reduced-motion` |
| **Interactive Homepage Product Demo** | Static cockpit window card + simple calc | Static obsidian sample card only | Dedicated 5-tab `#live-demo` showcase (`3D Stage`, `Bank Tax Vault`, `3D ROAS Towers`, `Customer Network`, `OPS AI COO`) |
| **3D Business Stage (`#ops-3d-cockpit`)** | On Overview (`visual-3d.js`) | Hidden under Insights subtab (`stage3d` bug initially) | Prominent on Dashboard Overview AND standalone sidebar item + homepage `#live-demo` clickable 4-floor stack |
| **Bank-Grade Tax Vault** | Visual liquid vault in Tax tab | Simple bar in Tax tab | Animated liquid chamber (`.exp2-vault-chamber`) on both dashboard Tax view and homepage demo |
| **Advertising ROAS Towers** | Mini 3D towers in `#ads` | Hidden inside legacy slot | Upgraded `.exp2-roas-towers` across Marketing Insights & homepage demo |
| **Customer Network & LTV** | Network visual + cohort table | Hidden under Insights | Interactive Customer Network SVG topology + cohort breakdown on dashboard & homepage demo |
| **OPS AI Assistant (`.opsbot` + Ask OPS)** | Floating widget on pages | Suppressed via `.opsbot { display: none !important }` | Re-enabled as Screen-Aware Contextual COO across all screens (`view` + `insightDomain` + Business Memory + 1-click actions) |
| **Industrial Engineering Models** | Internal formulas/calculators | Technical labels (`EOQ`, `ROP`, `ABC`) | Plain-language merchant value translation (Smart Order, Restock Protection, Top Revenue SKUs, Safe Discount Floor) |
| **Social Proof & Scenarios** | Unverified quote removed in 2.1 | Single small scenario grid | Dedicated Representative Case Studies (`Temsili Vaka Senaryoları`) with zero fake reviews/stars/counts |
| **Conversion Funnel Telemetry** | Not instrumented | Not instrumented | 7-stage funnel (`POST /telemetry/funnel` + `_collect_hq_real_metrics` + `#hqFunnelBox` in OPS HQ) |

## 2. Preserved Differentiators & Navigation Access
- **Direct Sidebar Access:** Overview, Ask OPS, Action Center, 3D Business Stage, Insights Hub, My Progress, Business Memory, User-Pinned Shortcuts (`📌 Sabitlenenler`), and Settings.
- **No Hidden Value:** Users can pin/unpin any module (`financial`, `product`, `inventory`, `customer`, `marketing`, `tax`, `simulator`, `forecasting`, `reports`) directly to the sidebar and Overview quick-launch dock with 1-line module descriptions.
