"""2.4.2 package 06B: what Shopify sends against what OPS shows, on synthetic orders of the 2026-10 schema."""
import pytest

import main
from data_layer import DataTransformer, MetricsEngine, ShopifyClient, ShopifyConfig
from test_stock_and_shares import order, product, store

money = lambda v: {"shopMoney": {"amount": str(v)}}


def taxed(i, days_ago, net, tax, *, included=False, after=None, tax_now=None, refunded=0.0, status="PAID", sku="A"):
    """`net` is the price on the shelf before any discount; `after` what one unit cost after all discounts."""
    shelf = net + tax if included else net
    paid = after if after is not None else shelf
    o = order(i, days_ago, sku, price=shelf, status=status)
    o.update(totalPriceSet=money(paid if included else paid + tax), totalTaxSet=money(tax), currentTotalTaxSet=money(tax if tax_now is None else tax_now), taxesIncluded=included, totalRefundedSet=money(refunded))
    o["lineItems"]["nodes"][0]["discountedUnitPriceAfterAllDiscountsSet"] = money(paid)
    return o


def codes(lp):
    return [n["code"] for n in lp["data_notes"]]


@pytest.mark.parametrize("included", [False, True])
def test_sales_tax_is_neither_a_sale_nor_a_profit(included):
    lp = store([taxed(i, d, 100, 20, included=included) for i, d in enumerate((1, 9, 20))], [product("A", 5, cost=40)])
    p = lp["pnl"]
    assert (p["net_sales"], p["sales_tax"], p["total_cogs"], p["net_profit"]) == (300.0, 60.0, 120.0, 180.0)
    assert lp["skus"][0]["gross_revenue"] == 300.0 and lp["skus"][0]["net_profit"] == 180.0
    assert "sales_tax" in codes(lp) and "60.00 USD" in next(n for n in lp["data_notes"] if n["code"] == "sales_tax")["en"]


def test_discounts_leave_the_products_sales():
    lp = store([taxed(i, d, 100, 0, after=75) for i, d in enumerate((1, 9, 20))], [product("A", 5, cost=40)])
    assert lp["skus"][0]["gross_revenue"] == lp["pnl"]["net_sales"] == 225.0  # it was 300 for the product


def test_a_partial_refund_gives_back_its_own_tax_and_a_full_one_counts_nothing():
    lp = store([taxed(1, 20, 100, 20), taxed(2, 9, 100, 20, refunded=60, tax_now=10, status="PARTIALLY_REFUNDED"), taxed(3, 1, 100, 20, refunded=120, tax_now=0, status="REFUNDED")], [product("A", 5, cost=40)])
    p = lp["pnl"]
    assert (p["gross_revenue"], p["refunded_amount"], p["net_sales"], p["sales_tax"]) == (300.0, 150.0, 150.0, 30.0)
    assert (p["orders"], p["refunded_orders"]) == (2, 1)


def test_the_quick_check_and_the_profit_screen_show_the_same_sales():
    rows = [taxed(1, 20, 100, 20), taxed(2, 9, 100, 20, refunded=60, tax_now=10, status="PARTIALLY_REFUNDED"), taxed(3, 1, 100, 20, refunded=120, tax_now=0, status="REFUNDED"), order(4, 2, cancelled=True)]
    frame = DataTransformer.orders_to_dataframe([ShopifyClient._map_order(o) for o in rows])
    quick = MetricsEngine(frame, DataTransformer.products_to_dataframe([])).revenue_metrics()
    assert quick["total_revenue"] == store(rows, [product("A", 5)])["pnl"]["net_sales"] == 150.0 and quick["valid_orders"] == 2


def test_tax_that_was_not_sent_is_unknown_and_said_so():
    lp = store([order(i, d) for i, d in enumerate((1, 9, 20))], [product("A", 5)])
    assert lp["pnl"]["sales_tax"] is None and "sales_tax_unknown" in codes(lp)


def _client(monkeypatch, pages):
    c = ShopifyClient(ShopifyConfig(shop_domain="s.myshopify.com", access_token="t", use_mock=False))
    monkeypatch.setattr(c, "_graphql", lambda q, v=None: pages(q))
    return c


def test_reads_that_stop_at_a_limit_say_so(monkeypatch):
    more = {"hasNextPage": True, "endCursor": "x"}
    long_order = order(1, 1); long_order["lineItems"]["pageInfo"] = more
    many = product("A", 1); many["variants"]["pageInfo"] = more
    c = _client(monkeypatch, lambda q: {"orders": {"nodes": [long_order], "pageInfo": more}} if "orders(" in q else {"products": {"nodes": [many], "pageInfo": {}}})
    c.fetch_orders(max_pages=2); c.fetch_products()
    assert c.cut_short == {"orders", "order_lines", "products"}
    done = _client(monkeypatch, lambda q: {"orders": {"nodes": [order(1, 1)], "pageInfo": {}}})
    done.fetch_orders()
    assert done.cut_short == set()


@pytest.fixture
def live(monkeypatch):
    report = {"orders_df": DataTransformer.orders_to_dataframe([ShopifyClient._map_order(taxed(i, d, 100, 0)) for i, d in enumerate((1, 9, 20))]),
              "products_df": DataTransformer.products_to_dataframe([]), "shop": {"currency": "USD"}, "sync_status": {"warnings": [], "cut_short": ["orders"]}}
    shop = {"domain": "s.myshopify.com", "access_token": "t", "scope": "read_orders,read_products"}
    monkeypatch.setattr(main, "run_shopify_live_pipeline", lambda *a, **k: report)
    monkeypatch.setattr(main, "get_connected_shop", lambda *a, **k: shop)
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    yield report, shop
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()


def test_the_period_shopify_allows_is_named_until_all_orders_are_granted(live):
    report, shop = live
    lp = main._compute_user_live_profit_sync(None, "o@example.test", force_refresh=True)
    assert lp["connected"] and "sixty_days" in codes(lp) and "latest 3 " in next(n for n in lp["data_notes"] if n["code"] == "orders_cut")["en"]
    shop["scope"] += ",read_all_orders"
    assert "sixty_days" not in codes(main._compute_user_live_profit_sync(None, "o@example.test", force_refresh=True))


def test_orders_that_may_not_be_read_are_not_zero_sales(live):
    report, _ = live
    report["orders_df"], report["sync_status"] = report["orders_df"].iloc[0:0], {"warnings": [{"resource": "orders", "status": 403}]}
    lp = main._compute_user_live_profit_sync(None, "o@example.test", force_refresh=True)
    assert lp["connected"] is False and lp["data_source"] == "unavailable" and "read_orders" in lp["sync_error"]


def test_the_shelf_counts_what_shopify_sells_from_a_shelf():
    """The shape of a new Shopify development store, where OPS once read six products at zero and Shopify had one."""
    gift = {**product("", 0, cost=None, pid="gift", variants=[("", 0, "g10"), ("", 0, "g25")]), "isGiftCard": True, "status": "ACTIVE"}
    typed_in = order(2, 0.1, "", price=50)
    typed_in["lineItems"]["nodes"][0].update(title="Typed in by hand", sku=None, variant=None, product=None)
    lp = store([order(1, 0.2, "A", qty=4), typed_in], [
        product("A", 6, cost=None), product("SOLD-OUT", 0, cost=None), product("UNTRACKED", 0, tracked=False, cost=None), gift,
        {**product("DRAFT", 0, cost=None), "status": "DRAFT"}, {**product("OLD", 0, cost=None), "status": "ARCHIVED"}])
    w, facts = lp["stock_watch"], main._store_facts(lp)
    assert (lp["out_of_stock_skus"], w["out_idle"], w["unknown"], w["low"], w["stocked"]) == (1, 1, 1, 1, 3)
    assert facts["products"] == 6 and (facts["stock_out"], facts["stock_low"], facts["stock_unknown"]) == (1, 1, 1)
    assert facts["cost_items"] == facts["estimated_costs"] == 4  # three on sale and the typed-in line that was sold
    by = {s["title"]: s["reorder_status"] for s in lp["skus"]}
    assert by["Item DRAFT — v-DRAFT"] == by["Item OLD — v-OLD"] == "not_needed" and lp["pnl"]["net_sales"] == 90.0


def test_the_quick_check_leaves_gift_cards_and_drafts_out_of_critical_stock():
    products = [product("A", 3), {**product("G", 0), "isGiftCard": True}, {**product("D", 0), "status": "DRAFT"}]
    engine = MetricsEngine(DataTransformer.orders_to_dataframe([ShopifyClient._map_order(order(1, 1))]), DataTransformer.products_to_dataframe([ShopifyClient._map_product(p) for p in products]))
    assert list(engine.full_report()["inventory"]["critical_items"]["sku"]) == ["A"]
