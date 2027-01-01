# Reviewer instructions (draft, not submitted)

Paste the English part into "Testing instructions" when the app is submitted. Before that, walk through every step once in a real Shopify Admin and correct what differs. The test store holds invented products, orders and customers only. Never put a password, key or real customer into this file.

---

**OPS Intelligence** shows a merchant what is left after product costs, fees and shipping, which products to reorder, and what to do next. It only reads data. It never changes the store. Inside the Shopify Admin no OPS password, 2FA or code is needed.

**A. Look around without installing**
1. Open https://opsintelligence.org/app.html?demo=1&lang=en
2. A private sample store opens. It is labelled as a sample and all its figures are invented.

**A2. Sign in on the OPS website (optional)**
1. Open https://opsintelligence.org and sign in with the e-mail and password given in the login fields of this submission form.
2. This account is made for the Shopify review. It is an ordinary merchant account and has no administrator rights.

**B. Install and open**
1. Install OPS Intelligence and approve the permissions. OPS opens inside the Shopify Admin and never asks for a store address.
2. "Your store today" shows sales, contribution profit, margin and orders with their source and currency. A figure we cannot know, such as profit without product costs, says so instead of showing zero.
3. "Store connection" lists what OPS may read. If a permission is missing it says "Not allowed"; "Refresh permissions" asks Shopify for it again.

**C. Main features**
1. Press "Quick store check". Within about a minute you see the health score, average order and products low on stock.
2. Press "Open full workspace". It opens without a second sign-in.
3. Open "SKU Profit & Stock Radar" to see what each product leaves. Enter a product cost to see profit change.
4. Open "Action Center" for suggested next steps and the figures behind them.
5. Change the language to English, Turkish or German at the top.

**D. Compare with Shopify**
Compare the number of orders and customers and the stock per product with the Shopify Admin. OPS sees the last 60 days of orders. Sales are shown after discounts and refunds and without tax. Selling a gift card is not counted as a sale; spending it is.

**E. Billing**
1. In "Plan and billing", choose a plan. Shopify's own plan page opens and shows the price before approval. On a development store every plan is free to test ($0) and nothing is billed.
2. Approve or decline. OPS shows the plan that is active now. Upgrade, downgrade or go back to the free plan on the same page, without reinstalling.

| Plan | Analyses a month | Opens |
|---|---|---|
| Standard (free) | 1 | Sales, orders and refunds of the last 30 days |
| Starter | 10 | Profit, stock, tax, full history, own cost records |
| Growth | 50 | Also forecast, scenarios, channels, finance coach |
| Scale | 500 | Also ad coach, risk radar, automations, sector comparison |

A feature outside the plan shows a labelled sample and names the plan that opens it.

**F. Uninstall**
Uninstalling removes the access tokens at once. Shopify's `shop/redact` request deletes the store's data.

**Why each permission is needed**
| Permission | Used for |
|---|---|
| `read_orders` | Sales, discounts, refunds, shipping and profit |
| `read_products` | Profit per product, product names and pictures, product costs |
| `read_inventory` | Stock counts, costs per item and reorder advice |
| `read_fulfillments` | Late and open shipments |
| `read_locations` | Stock per location |
| `read_customers` | New and returning customers. No address or phone number is read |

---

## Screencast outline (2 to 3 minutes, English subtitles, test store only)
1. Install, permissions, first screen.
2. Quick store check and its result.
3. Full workspace: profit of one product before and after its cost is entered.
4. Action Center: one suggestion with the figures behind it.
5. Plan page in Shopify, then uninstall.
