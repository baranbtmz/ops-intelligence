# Planning: what exists and what is missing (2.4.2 package 05)
Read from the code on 2026-12-30. "Tested" means an automated test covers it, not that a real store has confirmed it.

| Area | Exists and tested | Missing |
|---|---|---|
| Profit | Contribution profit per order, product and channel; profit statement with fixed costs and Excel file | Fixed costs per month in the past (today's list is spread over the period) |
| KPIs and reports | Own figures, order and saved layout (04A); alert rule check (`/cobuild/automations`) for margin, cost share, customers, orders, stock | Own formulas, free comparison dates, alerts that run without opening the screen; the comparison form still suggests a 22% margin without a store |
| Demand and stock | 7-day average tested on each past day, days of stock, safety stock, reorder point, EOQ (`compute_inventory_controls`); minimum order, box size, goods on the way (04B) | Season, demand test per product on its own daily sales, budget limit across products |
| Buying | Plan to action with quantity, time and cost (04B); order draft as a file (06); nothing is ordered | Supplier list, one draft for several products |
| Customers | Repeat rate, average value, loyalty groups, monthly cohorts with later revenue (`profit_digest.py`, `profit-cohort.js`) | Cost to win a customer and payback for the shop; needs customer permission |
| Assistant | Answers from the store's figures, measured outcomes of actions, memory with approval, a saved plan next to what happened (06) | Learning from that comparison |

Rules for the next parts: reuse `analytics_ie_engine.py`, never write a formula twice; name the attribution model before showing ROAS as profit; a real order always needs the owner's yes; production planning (MRP) and new tracking are separate projects.
