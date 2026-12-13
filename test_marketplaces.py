from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import jwt
from fastapi.testclient import TestClient

import main
import marketplace_connectors as mc


def _make_token(email: str = "merchant@example.com") -> str:
    return jwt.encode(
        {"sub": email, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.JWT_SECRET,
        algorithm=main.JWT_ALGORITHM,
    )


class _MemTable:
    def __init__(self, rows):
        self._rows = rows
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def _matches(self, row):
        return all(str(row.get(c)) == str(v) for c, v in self._filters)

    def execute(self):
        matched = [r for r in self._rows if self._matches(r)]
        if self._op == "insert":
            rec = dict(self._payload)
            rec.setdefault("id", f"mp-{len(self._rows) + 1}")
            self._rows.append(rec)
            return SimpleNamespace(data=[rec])
        if self._op == "update":
            updated = []
            for r in matched:
                r.update(self._payload)
                updated.append(dict(r))
            return SimpleNamespace(data=updated)
        if self._op == "delete":
            self._rows[:] = [r for r in self._rows if not self._matches(r)]
            return SimpleNamespace(data=matched)
        return SimpleNamespace(data=[dict(r) for r in matched])


class _FakeDB:
    def __init__(self):
        self.tables = {
            "users": [{"email": "merchant@example.com", "plan": "growth", "name": "Test Merchant", "analyses_this_month": 0}],
            "marketplace_connections": [],
            "profit_sku_configs": [],
            "ad_campaigns_expenses": [],
        }

    def table(self, name):
        return _MemTable(self.tables.setdefault(name, []))


def test_trendyol_connector_maps_orders_and_products(monkeypatch):
    def fake_get(url, headers=None, params=None, timeout=25):
        assert headers["User-Agent"] == "123456 - SelfIntegration"
        assert headers["Authorization"].startswith("Basic ")
        resp = Mock(status_code=200)
        resp.raise_for_status = Mock()
        if "/orders" in url:
            resp.json.return_value = {
                "totalPages": 1,
                "content": [{
                    "orderNumber": "TY-9001",
                    "orderDate": 1765000000000,
                    "status": "Delivered",
                    "totalPrice": 450.0,
                    "grossAmount": 450.0,
                    "customerId": 88,
                    "shipmentAddress": {"countryCode": "TR"},
                    "lines": [{"productCode": "P1", "barcode": "8691", "merchantSku": "SKU-TY-1", "productName": "Keten Gömlek", "quantity": 1, "price": 450.0}],
                }],
            }
        else:
            resp.json.return_value = {
                "totalPages": 1,
                "content": [{
                    "productCode": "P1",
                    "barcode": "8691",
                    "stockCode": "SKU-TY-1",
                    "title": "Keten Gömlek",
                    "categoryName": "Giyim",
                    "salePrice": 450.0,
                    "quantity": 18,
                    "images": [{"url": "https://cdn.dsmcdn.com/sample.jpg"}],
                }],
            }
        return resp

    monkeypatch.setattr(mc.requests, "get", fake_get)
    report = mc.run_marketplace_pipeline(
        "trendyol",
        "123456",
        {"seller_id": "123456", "api_key": "key1", "api_secret": "sec1", "storefront_code": "TR"},
    )
    assert report["orders_count"] == 1
    assert report["products_count"] == 1
    assert report["products_df"].iloc[0]["image_url"] == "https://cdn.dsmcdn.com/sample.jpg"
    assert report["metrics"]["revenue"]["total_revenue"] == 450.0


def test_amazon_etsy_and_hepsiburada_connectors(monkeypatch):
    def fake_post(url, data=None, timeout=20):
        resp = Mock(status_code=200)
        resp.raise_for_status = Mock()
        resp.json.return_value = {"access_token": "Atza|test-lwa"}
        return resp

    def fake_get(url, headers=None, params=None, timeout=25):
        resp = Mock(status_code=200, content=b"{}")
        resp.raise_for_status = Mock()
        if "sellingpartnerapi-eu.amazon.com" in url:
            assert headers["x-amz-access-token"] == "Atza|test-lwa"
            if "/orderItems" in url:
                resp.json.return_value = {"payload": {"OrderItems": [{"ASIN": "B001", "SellerSKU": "AMZ-1", "Title": "Serum EU", "QuantityOrdered": 2, "ItemPrice": {"Amount": "80.00"}}]}}
            elif "/orders" in url:
                resp.json.return_value = {"payload": {"Orders": [{"AmazonOrderId": "111-222", "OrderStatus": "Shipped", "PurchaseDate": "2026-12-01T10:00:00Z", "OrderTotal": {"Amount": "80.00"}, "NumberOfItemsShipped": 2}]}}
            else:
                resp.json.return_value = {"items": []}
        elif "api.etsy.com" in url:
            assert headers["x-api-key"] == "k1:s1"
            assert headers["Authorization"] == "Bearer etsy-tok"
            if "/receipts" in url:
                resp.json.return_value = {"results": [{"receipt_id": 55, "create_timestamp": 1765000000, "is_shipped": True, "is_paid": True, "grandtotal": {"amount": 4250, "divisor": 100}, "subtotal": {"amount": 4250, "divisor": 100}, "total_shipping_cost": {"amount": 0, "divisor": 100}, "transactions": [{"listing_id": 9, "title": "Handmade Mug", "quantity": 1, "price": {"amount": 4250, "divisor": 100}, "sku": "ETSY-MUG"}]}]}
            else:
                resp.json.return_value = {"results": [{"listing_id": 9, "title": "Handmade Mug", "skus": ["ETSY-MUG"], "price": {"amount": 4250, "divisor": 100}, "quantity": 7, "images": [{"url_570xN": "https://i.etsystatic.com/mug.jpg"}]}]}
        elif "hepsiburada.com" in url:
            assert headers["User-Agent"] == "HB1 - SelfIntegration"
            if "listing-external" in url:
                resp.json.return_value = {"listings": [{"listingId": "L1", "hepsiburadaSku": "HBCV1", "merchantSku": "HB-SKU-1", "productName": "Bakır Cezve", "price": 299.0, "availableStock": 12}]}
            elif "/orders/" in url:
                resp.json.return_value = {"items": [{"orderNumber": "HB-500", "orderDate": "2026-12-02T09:00:00Z", "quantity": 1, "totalPrice": {"amount": 299.0}, "merchantSku": "HB-SKU-1", "productName": "Bakır Cezve"}]}
            else:
                resp.json.return_value = {"items": []}
        return resp

    monkeypatch.setattr(mc.requests, "post", fake_post)
    monkeypatch.setattr(mc.requests, "get", fake_get)

    amz = mc.run_marketplace_pipeline("amazon", "A33AVAJ2PDY3EV", {"marketplace_id": "A33AVAJ2PDY3EV", "region": "EU", "lwa_client_id": "c", "lwa_client_secret": "s", "lwa_refresh_token": "r"})
    assert amz["orders_count"] == 1
    assert amz["products_count"] == 1
    assert amz["products_df"].iloc[0]["sku"] == "AMZ-1"

    etsy = mc.run_marketplace_pipeline("etsy", "9988", {"shop_id": "9988", "api_key": "k1", "shared_secret": "s1", "access_token": "etsy-tok"})
    assert etsy["orders_count"] == 1
    assert etsy["metrics"]["revenue"]["total_revenue"] == 42.5
    assert etsy["products_df"].iloc[0]["image_url"] == "https://i.etsystatic.com/mug.jpg"

    hb = mc.run_marketplace_pipeline("hepsiburada", "HB1", {"merchant_id": "HB1", "service_key": "sec", "environment": "production"})
    assert hb["orders_count"] == 1
    assert hb["products_count"] == 1
    assert hb["metrics"]["revenue"]["total_revenue"] == 299.0


def test_marketplace_api_connect_profit_merge_analyze_and_delete(monkeypatch):
    fake_db = _FakeDB()
    monkeypatch.setattr(main, "get_supabase", lambda: fake_db)
    monkeypatch.setattr(main, "get_connected_shop", lambda _e, _s=None: None)
    main._LIVE_MARKETPLACE_CACHE.clear()

    def fake_pipeline(channel, store_identifier, creds, region="TR", currency="TRY"):
        orders = mc.DataTransformer.orders_to_dataframe([{
            "id": "TY-1",
            "name": "TY-1",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "fulfilled_at": datetime.now(timezone.utc).isoformat(),
            "financial_status": "paid",
            "fulfillment_status": "fulfilled",
            "total_price": 500.0,
            "subtotal_price": 500.0,
            "customer_email": "buyer@example.com",
            "customer_country": "TR",
            "line_items": [{"product_id": "P1", "variant_id": "V1", "title": "Trendyol Krem", "quantity": 1, "price": 500.0, "sku": "TY-KREM"}],
        }])
        products = mc.DataTransformer.products_to_dataframe([{
            "id": "P1",
            "variant_id": "V1",
            "title": "Trendyol Krem",
            "category": "Kozmetik",
            "sku": "TY-KREM",
            "price": 500.0,
            "cost_per_item": None,
            "inventory_quantity": 25,
            "image_url": "https://cdn.example.com/krem.jpg",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }])
        return {
            "channel": channel,
            "store_identifier": store_identifier,
            "currency": currency,
            "orders_df": orders,
            "products_df": products,
            "orders_count": 1,
            "products_count": 1,
            "metrics": mc.MetricsEngine(orders, products).full_report(),
            "sync_status": {"mode": "live", "orders_status": "ok", "products_status": "ok", "warnings": []},
        }

    monkeypatch.setattr(main, "run_marketplace_pipeline", fake_pipeline)
    client = TestClient(main.app)
    headers = {"Authorization": f"Bearer {_make_token()}"}

    # SSRF block on localhost WooCommerce URL
    bad_wc = client.post("/marketplaces/connect", headers=headers, json={
        "channel": "woocommerce",
        "credentials": {"store_url": "http://127.0.0.1:8080", "consumer_key": "ck_1", "consumer_secret": "cs_1"},
    })
    assert bad_wc.status_code == 400

    # Connect Trendyol
    res = client.post("/marketplaces/connect", headers=headers, json={
        "channel": "trendyol",
        "store_label": "Mağazam Trendyol",
        "region": "TR",
        "currency": "TRY",
        "credentials": {"seller_id": "778899", "api_key": "my_secret_key_123", "api_secret": "very_secret_abc"},
    })
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["record_counts"]["orders"] == 1
    conn_id = body["store"]["id"]
    assert "very_secret_abc" not in str(body)

    # Status endpoint hides secrets
    st_res = client.get("/marketplaces/status", headers=headers)
    assert st_res.status_code == 200
    assert len(st_res.json()["stores"]) == 1
    assert "very_secret_abc" not in st_res.text

    # /profit/overview merges marketplace data seamlessly
    prof_res = client.get("/profit/overview", headers=headers)
    assert prof_res.status_code == 200
    prof = prof_res.json()
    assert prof["connected"] is True
    assert prof["pnl"]["gross_revenue"] == 500.0
    assert len(prof["skus"]) == 1
    assert prof["skus"][0]["image_url"] == "https://cdn.example.com/krem.jpg"

    # Live AI analysis on connected marketplace
    an_res = client.post(f"/marketplaces/{conn_id}/analyze", headers=headers, json={"language": "tr", "fast_ai": True})
    assert an_res.status_code == 200
    assert an_res.json()["data_source"] == "trendyol"
    assert "analysis" in an_res.json()

    # Other user cannot delete or analyze
    other_headers = {"Authorization": f"Bearer {_make_token('other@example.com')}"}
    assert client.post(f"/marketplaces/{conn_id}/analyze", headers=other_headers, json={"fast_ai": True}).status_code == 404
    assert client.delete(f"/marketplaces/{conn_id}", headers=other_headers).status_code == 404

    # Owner deletes connection cleanly
    del_res = client.delete(f"/marketplaces/{conn_id}", headers=headers)
    assert del_res.status_code == 200
    assert len(client.get("/marketplaces/status", headers=headers).json()["stores"]) == 0
