"""What a refund does to the product cost. Goods back on the shelf cost nothing; goods that are gone still do.

The first case has the shape of the refund on the test store on 31 December 2026: one of four boards given back and restocked."""
import pytest
import requests

import data_layer
from data_layer import ShopifyClient, ShopifyConfig
from profit_digest import compute_live_profit_and_cohorts
from test_shopify_reconciliation import codes
from test_stock_and_shares import CFG, order, product, sku, store


def given_back(i, qty, left, lost, *, price=100, status="PARTIALLY_REFUNDED", days_ago=9):
    o = order(i, days_ago, "A", qty=qty, price=price, status=status, refunded=price * (qty - left))
    o["lineItems"]["nodes"][0].update(id=f"line-{i}", currentQuantity=left, **({} if lost is None else {"notRestocked": lost}))
    return o


def lp_of(o):
    return store([order(8, 20, price=100), o, order(9, 1, price=100)], [product("A", 5, cost=40)])


@pytest.mark.parametrize("lost,cogs,note", [(0, 40 * 3, None), (1, 40 * 4, "refund_cost_lost"), (None, 40 * 4, "refund_restock_unknown")])
def test_the_cost_comes_back_only_with_the_goods(lost, cogs, note):
    lp = lp_of(given_back(1, 4, 3, lost))
    p, a = lp["pnl"], sku(lp, "A")
    assert (p["net_sales"], p["refunded_amount"], p["total_cogs"]) == (500.0, 100.0, cogs + 80)
    assert p["profit_before_ads"] == round(500 - cogs - 80 - p["total_shipping"] - p["total_gateway"], 2)
    assert (a["units_sold"], a["gross_revenue"], a["total_cogs"], a["refunded_units"], a["refunded_amount"]) == (5, 500.0, cogs + 80, 1, 100.0)
    assert [c for c in codes(lp) if c.startswith("refund_")] == ([note] if note else [])


@pytest.mark.parametrize("lost,cogs", [(0, 80), (1, 120), (2, 160), (None, 80)])
def test_a_full_refund_costs_what_did_not_come_back(lost, cogs):
    lp = lp_of(given_back(1, 2, 0, lost, status="REFUNDED", days_ago=1))
    p = lp["pnl"]
    assert (p["orders"], p["total_orders"], p["net_sales"], p["total_cogs"]) == (2, 3, 200.0, cogs)
    assert sku(lp, "A")["total_cogs"] == lp["channel_breakdown"][0]["total_cogs"] == cogs
    assert lp["yesterday_pnl"]["total_cogs"] == cogs - 40


def test_money_back_without_goods_keeps_the_cost_and_an_edited_order_does_not():
    goodwill = order(1, 9, "A", qty=4, price=100, status="PARTIALLY_REFUNDED", refunded=50)
    goodwill["lineItems"]["nodes"][0].update(currentQuantity=4)
    assert lp_of(goodwill)["pnl"]["total_cogs"] == 40 * 4 + 80
    edited = order(1, 9, "A", qty=4, price=100)
    edited["lineItems"]["nodes"][0].update(currentQuantity=3)
    edited["totalPriceSet"] = {"shopMoney": {"amount": "300"}}
    lp = lp_of(edited)
    assert lp["pnl"]["total_cogs"] == 40 * 3 + 80 and "refund_restock_unknown" not in codes(lp)


def test_the_order_list_adds_up_and_says_what_came_back():
    import order_report
    rows = []
    frame = data_layer.DataTransformer.orders_to_dataframe([ShopifyClient._map_order(o) for o in (given_back(1, 4, 3, 0), given_back(2, 4, 2, 1), given_back(3, 2, 0, 2, status="REFUNDED"))])
    goods = data_layer.DataTransformer.products_to_dataframe([ShopifyClient._map_product(product("A", 5, cost=40))])
    lp = compute_live_profit_and_cohorts(frame, goods, CFG, [], shop_domain="s", currency="USD", order_rows=rows)
    out = order_report.build(rows, {**lp, "connected": True})
    assert out["matches_statement"] and out["partly_refunded"] == 2 and out["fully_refunded"] == 1
    assert {r["ref"]: (r["returned_units"], r["lost_units"], r["cogs"]) for r in out["rows"]} == {"#1": (1, 0, 120.0), "#2": (2, 1, 120.0), "#3": (0, 2, 80.0)}


def _client(monkeypatch, answer):
    c, asked = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1)), []

    def gql(q, v=None):
        if "FetchOrderDetails" in q:
            asked.append(v["ids"])
            return answer()
        plain = {**order(5, 1), "id": "o5"}
        back = {**given_back(1, 4, 1, None), "id": "o1"}
        return {"orders": {"nodes": [plain, back], "pageInfo": {}}}
    monkeypatch.setattr(c, "_graphql", gql)
    return c, asked


def test_shopify_is_asked_about_restocking_only_for_orders_that_gave_goods_back(monkeypatch):
    line = lambda n, ok: {"quantity": n, "restocked": ok, "lineItem": {"id": "line-1"}}
    c, asked = _client(monkeypatch, lambda: {"nodes": [{"id": "o1", "refunds": [{"refundLineItems": {"nodes": [line(1, True), line(1, False)]}}, {"refundLineItems": {"nodes": [line(1, False)]}}]}]})
    items = {o["name"]: o["line_items"][0] for o in c.fetch_orders()}
    assert asked == [["o1"]] and items["#1"]["not_restocked"] == 2 and items["#5"]["not_restocked"] is None


def test_the_owners_test_store_to_the_cent(monkeypatch):
    """Shape of the answers read from the test store on 31 December 2026: two refunds of one board each on #1002, the first
    back in stock, the second not. Shopify says "restocked: true" for both; its own stock count agrees with the type."""
    def o(i, price, qty=1, left=None, back=0.0, status="PAID", gate="manual", ship=0.0, card=False):
        x = order(i, 1, f"P{i}", qty=qty, price=price, status=status, refunded=back)
        total = {"shopMoney": {"amount": str(price * qty + ship)}}
        x.update(id=f"o{i}", paymentGatewayNames=[gate], totalPriceSet=total, totalShippingPriceSet={"shopMoney": {"amount": str(ship)}}, currentShippingPriceSet={"shopMoney": {"amount": str(ship)}})
        x["lineItems"]["nodes"][0].update(id=f"l{i}", currentQuantity=qty if left is None else left, isGiftCard=card, requiresShipping=not card)
        return x
    orders = [o(1001, 194.99, ship=29.84), o(1002, 699.95, 4, 2, 1399.90, "PARTIALLY_REFUNDED"), o(1003, 1644.85, 1, 0, 1644.85, "REFUNDED"),
              o(1004, 100, card=True), o(1005, 24.95, gate="gift_card", ship=8)]
    line = lambda i, kind: {"refundLineItems": {"nodes": [{"quantity": 1, "restocked": True, "restockType": kind, "lineItem": {"id": f"l{i}"}}]}}
    details = {"nodes": [{"id": "o1002", "refunds": [line(1002, "CANCEL"), line(1002, "NO_RESTOCK")]}, {"id": "o1003", "refunds": [line(1003, "CANCEL")]},
                         {"id": "o1005", "refunds": [], "transactions": [{"gateway": "gift_card", "kind": "CAPTURE", "status": "SUCCESS", "amountSet": {"shopMoney": {"amount": "32.95"}}}]}]}
    c = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1))
    monkeypatch.setattr(c, "_graphql", lambda q, v=None: details if "FetchOrderDetails" in q else {"orders": {"nodes": orders, "pageInfo": {}}})
    lp = compute_live_profit_and_cohorts(data_layer.DataTransformer.orders_to_dataframe(c.fetch_orders()), None, [], [], shop_domain="s", currency="USD")
    p = lp["pnl"]
    assert (p["total_orders"], p["orders"], p["gift_card_orders"], p["net_sales"], p["total_shipping"], p["total_gateway"]) == (5, 4, 1, 1657.68, 37.84, 139.51)
    assert (p["total_cogs"], p["net_profit"]) == (811.92, 668.41) and "refund_cost_lost" in codes(lp)


@pytest.mark.parametrize("bad", ["refused", "cut"])
def test_an_answer_that_is_missing_or_cut_stays_unknown(monkeypatch, bad):
    def answer():
        if bad == "refused":
            raise requests.HTTPError("Shopify GraphQL error: denied")
        return {"nodes": [{"id": "o1", "refunds": [{"refundLineItems": {"nodes": [], "pageInfo": {"hasNextPage": True}}}]}]}
    c, _ = _client(monkeypatch, answer)
    assert {o["name"]: o["line_items"][0]["not_restocked"] for o in c.fetch_orders()} == {"#5": None, "#1": None}


def paid(i, total, by_gift=None, *, refunded=0.0, status="PAID", gift_line=False, days_ago=9):
    o = {**order(i, days_ago, "A", price=total, status=status, refunded=refunded), "giftCardPaid": by_gift}
    if gift_line:
        o["lineItems"]["nodes"][0].update(isGiftCard=True, requiresShipping=False)
    return o


def fees_of(o):
    frame = data_layer.DataTransformer.orders_to_dataframe([ShopifyClient._map_order(o)])
    cfg = [{**CFG[0], "gateway_fee_pct": 2.9, "gateway_fee_fixed": 0.3}]
    lp = compute_live_profit_and_cohorts(frame, None, cfg, [], shop_domain="s", currency="USD")
    return lp


@pytest.mark.parametrize("o,fee", [
    (paid(1, 100, gift_line=True), 3.20),                 # the card is sold: the buyer paid by card
    (paid(1, 100, 100), 0.0),                             # and spent later: the fee was already paid
    (paid(1, 150, 100), round(50 * .029 + .3, 2)),        # only the rest went over the card
    (paid(1, 100, refunded=40, status="PARTIALLY_REFUNDED"), 3.20),   # Shopify does not return the fee of the sale
    (paid(1, 100, refunded=100, status="REFUNDED"), 3.20),
    (paid(1, 100, status="VOIDED"), 0.0),                 # nothing was ever charged
])
def test_the_payment_fee_is_charged_once_and_never_comes_back(o, fee):
    lp = fees_of(o)
    assert lp["pnl"]["total_gateway"] == lp["channel_breakdown"][0]["total_fees"] == fee


def test_an_order_with_nothing_but_a_gift_card_is_an_order_but_no_sale():
    p = fees_of(paid(1, 100, gift_line=True))["pnl"]
    assert (p["total_orders"], p["orders"], p["gift_card_orders"], p["net_sales"], p["gift_card_sales"], p["net_profit"]) == (1, 1, 1, 0.0, 100.0, -3.2)


def test_shopify_is_asked_how_much_a_gift_card_paid(monkeypatch):
    pay = lambda gateway, kind, amount, status="SUCCESS": {"gateway": gateway, "kind": kind, "status": status, "amountSet": {"shopMoney": {"amount": str(amount)}}}
    c = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", api_version="2026-10", use_mock=False, mock_order_count=1))
    o = {**order(1, 1, price=150), "id": "o1", "paymentGatewayNames": ["shopify_payments", "gift_card"]}
    answer = {"nodes": [{"id": "o1", "refunds": [], "transactions": [pay("gift_card", "SALE", 100), pay("gift_card", "SALE", 7, "FAILURE"), pay("shopify_payments", "SALE", 50), pay("gift_card", "REFUND", 20)]}]}
    monkeypatch.setattr(c, "_graphql", lambda q, v=None: answer if "FetchOrderDetails" in q else {"orders": {"nodes": [o], "pageInfo": {}}})
    assert c.fetch_orders()[0]["gift_card_paid"] == 100.0
