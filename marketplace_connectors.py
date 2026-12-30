"""Multi-marketplace API connectors for Trendyol, Amazon SP-API, Etsy v3, Hepsiburada, and WooCommerce."""

from __future__ import annotations

import base64
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
import requests

from data_layer import DataTransformer, MetricsEngine, WooCommerceClient, WooCommerceConfig


SUPPORTED_MARKETPLACES: Dict[str, Dict[str, Any]] = {
    "trendyol": {
        "id": "trendyol",
        "name": "Trendyol",
        "default_currency": "TRY",
        "default_region": "TR",
        "auth_type": "basic_api_key",
        "fields": ["seller_id", "api_key", "api_secret", "storefront_code"],
    },
    "amazon": {
        "id": "amazon",
        "name": "Amazon",
        "default_currency": "USD",
        "default_region": "EU",
        "auth_type": "lwa_oauth",
        "fields": ["seller_id", "marketplace_id", "region", "lwa_client_id", "lwa_client_secret", "lwa_refresh_token"],
    },
    "etsy": {
        "id": "etsy",
        "name": "Etsy",
        "default_currency": "USD",
        "default_region": "GLOBAL",
        "auth_type": "api_key_bearer",
        "fields": ["shop_id", "api_key", "shared_secret", "access_token"],
    },
    "hepsiburada": {
        "id": "hepsiburada",
        "name": "Hepsiburada",
        "default_currency": "TRY",
        "default_region": "TR",
        "auth_type": "basic_service_key",
        "fields": ["merchant_id", "service_key", "environment"],
    },
    "woocommerce": {
        "id": "woocommerce",
        "name": "WooCommerce",
        "default_currency": "TRY",
        "default_region": "GLOBAL",
        "auth_type": "rest_consumer_keys",
        "fields": ["store_url", "consumer_key", "consumer_secret"],
    },
}


def _epoch_ms_to_iso(ms_val: Any) -> str:
    if ms_val is None or ms_val == "":
        return datetime.now(timezone.utc).isoformat()
    try:
        num = float(ms_val)
        if num > 1e12:
            num = num / 1000.0
        return datetime.fromtimestamp(num, tz=timezone.utc).isoformat()
    except (TypeError, ValueError, OSError):
        return str(ms_val)


def _etsy_money(val: Any) -> float:
    if isinstance(val, dict):
        amt = float(val.get("amount") or 0)
        div = float(val.get("divisor") or 100) or 100.0
        return round(amt / div, 2)
    try:
        return float(val or 0.0)
    except (TypeError, ValueError):
        return 0.0


class TrendyolClient:
    """Trendyol Seller API v2 integration client."""

    def __init__(self, seller_id: str, api_key: str, api_secret: str, storefront_code: str = "TR", sandbox: bool = False):
        self.seller_id = str(seller_id or "").strip()
        self.api_key = str(api_key or "").strip()
        self.api_secret = str(api_secret or "").strip()
        self.storefront_code = (storefront_code or "TR").strip().upper()
        self.base_url = "https://stageapigw.trendyol.com" if sandbox else "https://apigw.trendyol.com"

    def _headers(self) -> Dict[str, str]:
        token = base64.b64encode(f"{self.api_key}:{self.api_secret}".encode("utf-8")).decode("ascii")
        return {
            "Authorization": f"Basic {token}",
            "User-Agent": f"{self.seller_id} - SelfIntegration",
            "Accept": "application/json",
            "storeFrontCode": self.storefront_code,
        }

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        resp = requests.get(f"{self.base_url}{path}", headers=self._headers(), params=params or {}, timeout=25)
        resp.raise_for_status()
        data = resp.json()
        return data if isinstance(data, dict) else {"content": data}

    def fetch_orders(self, days: int = 90, max_pages: int = 5) -> List[Dict[str, Any]]:
        now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
        start_ms = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp() * 1000)
        raw_pkgs: List[Dict[str, Any]] = []
        for page in range(max_pages):
            data = self._get(
                f"/integration/order/sellers/{self.seller_id}/orders",
                {
                    "page": page,
                    "size": 100,
                    "startDate": start_ms,
                    "endDate": now_ms,
                    "orderByField": "PackageLastModifiedDate",
                    "orderByDirection": "DESC",
                },
            )
            rows = data.get("content") or []
            if not rows:
                break
            raw_pkgs.extend(rows)
            total_pages = int(data.get("totalPages") or 1)
            if page + 1 >= total_pages or len(rows) < 100:
                break

        mapped: List[Dict[str, Any]] = []
        for pkg in raw_pkgs:
            st_raw = str(pkg.get("status") or pkg.get("shipmentPackageStatus") or "").lower()
            is_cancel = st_raw in {"cancelled", "returned", "unsupplied"}
            is_fulfilled = st_raw in {"delivered", "shipped"}
            ship_addr = pkg.get("shipmentAddress") or {}
            lines_out = []
            for ln in pkg.get("lines") or []:
                qty = max(1, int(ln.get("quantity") or 1))
                unit_p = float(ln.get("price") or ln.get("amount") or 0.0)
                if unit_p == 0.0 and ln.get("lineUnitPrice"):
                    unit_p = float(ln["lineUnitPrice"])
                lines_out.append({
                    "product_id": ln.get("productCode") or ln.get("merchantSku") or ln.get("barcode"),
                    "variant_id": ln.get("barcode") or ln.get("merchantSku") or ln.get("productCode"),
                    "title": ln.get("productName") or ln.get("productCode") or "Trendyol Ürün",
                    "quantity": qty,
                    "price": round(unit_p, 2),
                    "total_discount": float(ln.get("discount") or 0.0),
                    "sku": ln.get("merchantSku") or ln.get("barcode") or "",
                })
            mapped.append({
                "id": pkg.get("orderNumber") or pkg.get("id"),
                "name": str(pkg.get("orderNumber") or pkg.get("id")),
                "created_at": _epoch_ms_to_iso(pkg.get("orderDate")),
                "fulfilled_at": _epoch_ms_to_iso(pkg.get("lastModifiedDate")) if is_fulfilled else None,
                "financial_status": "refunded" if is_cancel else "paid",
                "fulfillment_status": "cancelled" if is_cancel else ("fulfilled" if is_fulfilled else "unfulfilled"),
                "total_price": float(pkg.get("totalPrice") or pkg.get("grossAmount") or 0.0),
                "subtotal_price": float(pkg.get("grossAmount") or pkg.get("totalPrice") or 0.0),
                "shipping_cost": 0.0,
                "customer_email": pkg.get("customerEmail") or f"ty-{pkg.get('customerId', 'anon')}@trendyol.customer",
                "customer_country": ship_addr.get("countryCode") or self.storefront_code or "TR",
                "shipping_carrier": pkg.get("cargoProviderName") or "Trendyol Express",
                "line_items": lines_out,
            })
        return mapped

    def fetch_products(self, max_pages: int = 5) -> List[Dict[str, Any]]:
        raw_items: List[Dict[str, Any]] = []
        for page in range(max_pages):
            data = self._get(
                f"/integration/product/sellers/{self.seller_id}/products/approved",
                {"page": page, "size": 100},
            )
            rows = data.get("content") or []
            if not rows:
                break
            raw_items.extend(rows)
            total_pages = int(data.get("totalPages") or 1)
            if page + 1 >= total_pages or len(rows) < 100:
                break

        out: List[Dict[str, Any]] = []
        for p in raw_items:
            imgs = p.get("images") or []
            img_url = (imgs[0].get("url") if isinstance(imgs[0], dict) else str(imgs[0])) if imgs else ""
            sku = p.get("stockCode") or p.get("barcode") or p.get("productMainId") or ""
            out.append({
                "id": p.get("productCode") or p.get("barcode") or sku,
                "variant_id": p.get("barcode") or sku,
                "title": p.get("title") or sku or "Trendyol Ürün",
                "category": p.get("categoryName") or "Trendyol",
                "sku": sku,
                "price": float(p.get("salePrice") or p.get("listPrice") or 0.0),
                "cost_per_item": None,
                "inventory_quantity": int(p.get("quantity") or 0),
                "image_url": img_url,
                "created_at": _epoch_ms_to_iso(p.get("createDateTime")),
            })
        return out


class AmazonSpApiClient:
    """Amazon Selling Partner API (LWA OAuth + x-amz-access-token) client."""

    REGION_ENDPOINTS = {
        "EU": "https://sellingpartnerapi-eu.amazon.com",
        "TR": "https://sellingpartnerapi-eu.amazon.com",
        "UK": "https://sellingpartnerapi-eu.amazon.com",
        "DE": "https://sellingpartnerapi-eu.amazon.com",
        "NA": "https://sellingpartnerapi-na.amazon.com",
        "US": "https://sellingpartnerapi-na.amazon.com",
        "FE": "https://sellingpartnerapi-fe.amazon.com",
    }

    def __init__(
        self,
        marketplace_id: str,
        lwa_client_id: str,
        lwa_client_secret: str,
        lwa_refresh_token: str,
        region: str = "EU",
        seller_id: str = "",
        access_token: str = "",
    ):
        self.marketplace_id = str(marketplace_id or "A33AVAJ2PDY3EV").strip()
        self.lwa_client_id = str(lwa_client_id or "").strip()
        self.lwa_client_secret = str(lwa_client_secret or "").strip()
        self.lwa_refresh_token = str(lwa_refresh_token or "").strip()
        self.region = str(region or "EU").strip().upper()
        self.seller_id = str(seller_id or "").strip()
        self.access_token = str(access_token or "").strip()
        self.base_url = self.REGION_ENDPOINTS.get(self.region, self.REGION_ENDPOINTS["EU"])
        self._catalog_seed: Dict[str, Dict[str, Any]] = {}

    def _ensure_token(self) -> str:
        if self.access_token:
            return self.access_token
        resp = requests.post(
            "https://api.amazon.com/auth/o2/token",
            data={
                "grant_type": "refresh_token",
                "refresh_token": self.lwa_refresh_token,
                "client_id": self.lwa_client_id,
                "client_secret": self.lwa_client_secret,
            },
            timeout=20,
        )
        resp.raise_for_status()
        tok = (resp.json() or {}).get("access_token") or ""
        if not tok:
            raise RuntimeError("Amazon LWA access token alınamadı.")
        self.access_token = tok
        return tok

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        tok = self._ensure_token()
        headers = {"x-amz-access-token": tok, "Accept": "application/json"}
        resp = requests.get(f"{self.base_url}{path}", headers=headers, params=params or {}, timeout=25)
        if resp.status_code == 401 and self.lwa_refresh_token:
            self.access_token = ""
            headers["x-amz-access-token"] = self._ensure_token()
            resp = requests.get(f"{self.base_url}{path}", headers=headers, params=params or {}, timeout=25)
        resp.raise_for_status()
        return resp.json() if resp.content else {}

    def fetch_orders(self, days: int = 90, max_pages: int = 4) -> List[Dict[str, Any]]:
        created_after = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%dT%H:%M:%SZ")
        params: Dict[str, Any] = {
            "MarketplaceIds": self.marketplace_id,
            "CreatedAfter": created_after,
            "MaxResultsPerPage": 100,
        }
        raw_orders: List[Dict[str, Any]] = []
        for _ in range(max_pages):
            data = self._get("/orders/v0/orders", params)
            payload = data.get("payload") or data
            rows = payload.get("Orders") or []
            raw_orders.extend(rows)
            next_tok = payload.get("NextToken")
            if not next_tok:
                break
            params = {"NextToken": next_tok}

        mapped: List[Dict[str, Any]] = []
        for idx, o in enumerate(raw_orders):
            oid = o.get("AmazonOrderId") or o.get("SellerOrderId")
            ost = str(o.get("OrderStatus") or "").lower()
            is_cancel = ost in {"canceled", "cancelled"}
            is_ful = ost in {"shipped"}
            amt = float(((o.get("OrderTotal") or {}).get("Amount")) or 0.0)
            ship_addr = o.get("ShippingAddress") or {}
            buyer_info = o.get("BuyerInfo") or {}
            qty_fallback = max(1, int(o.get("NumberOfItemsShipped") or 0) + int(o.get("NumberOfItemsUnshipped") or 0))
            line_items: List[Dict[str, Any]] = []
            if idx < 20 and oid:
                try:
                    it_res = self._get(f"/orders/v0/orders/{oid}/orderItems")
                    it_rows = (it_res.get("payload") or it_res).get("OrderItems") or []
                    for it in it_rows:
                        q = max(1, int(it.get("QuantityOrdered") or 1))
                        item_amt = float(((it.get("ItemPrice") or {}).get("Amount")) or 0.0)
                        unit_p = round(item_amt / q, 2) if item_amt else 0.0
                        sku = it.get("SellerSKU") or it.get("ASIN") or ""
                        title = it.get("Title") or sku or "Amazon Item"
                        line_items.append({
                            "product_id": it.get("ASIN") or sku,
                            "variant_id": sku or it.get("ASIN"),
                            "title": title,
                            "quantity": q,
                            "price": unit_p,
                            "sku": sku,
                        })
                        if sku:
                            self._catalog_seed[sku] = {
                                "id": it.get("ASIN") or sku,
                                "variant_id": sku,
                                "title": title,
                                "category": "Amazon",
                                "sku": sku,
                                "price": unit_p,
                                "cost_per_item": None,
                                "inventory_quantity": None,  # orders do not say what is in stock
                                "image_url": "",
                                "created_at": o.get("PurchaseDate"),
                            }
                except Exception:
                    pass
            if not line_items:
                line_items = [{
                    "product_id": oid,
                    "variant_id": oid,
                    "title": f"Amazon Sipariş #{oid}",
                    "quantity": qty_fallback,
                    "price": round(amt / qty_fallback, 2) if amt else 0.0,
                    "sku": oid or "",
                }]
            mapped.append({
                "id": oid,
                "name": str(oid),
                "created_at": o.get("PurchaseDate") or datetime.now(timezone.utc).isoformat(),
                "fulfilled_at": o.get("LastUpdateDate") if is_ful else None,
                "financial_status": "refunded" if is_cancel else "paid",
                "fulfillment_status": "cancelled" if is_cancel else ("fulfilled" if is_ful else "unfulfilled"),
                "total_price": amt,
                "subtotal_price": amt,
                "customer_email": buyer_info.get("BuyerEmail") or f"amz-{oid}@amazon.customer",
                "customer_country": ship_addr.get("CountryCode") or self.region,
                "shipping_carrier": o.get("FulfillmentChannel") or "Amazon",
                "line_items": line_items,
            })
        return mapped

    def fetch_products(self) -> List[Dict[str, Any]]:
        out: List[Dict[str, Any]] = []
        if self.seller_id:
            try:
                data = self._get(
                    f"/listings/2021-08-01/items/{self.seller_id}",
                    {"marketplaceIds": self.marketplace_id, "includedData": "summaries,attributes,offers,fulfillmentAvailability", "pageSize": 20},
                )
                for item in data.get("items") or []:
                    sku = item.get("sku") or ""
                    summaries = item.get("summaries") or [{}]
                    sum0 = summaries[0] if summaries else {}
                    offers = item.get("offers") or [{}]
                    off0 = offers[0] if offers else {}
                    ful = item.get("fulfillmentAvailability") or [{}]
                    qty = sum(int(f.get("quantity") or 0) for f in ful if isinstance(f, dict))
                    main_img = (sum0.get("mainImage") or {}).get("link") or ""
                    price_amt = float(((off0.get("price") or {}).get("amount")) or 0.0)
                    out.append({
                        "id": sum0.get("asin") or sku,
                        "variant_id": sku,
                        "title": sum0.get("itemName") or sku or "Amazon Listing",
                        "category": sum0.get("productType") or "Amazon",
                        "sku": sku,
                        "price": price_amt,
                        "cost_per_item": None,
                        "inventory_quantity": qty,
                        "image_url": main_img,
                        "created_at": sum0.get("createdDate"),
                    })
            except Exception:
                pass
        existing_skus = {p.get("sku") for p in out if p.get("sku")}
        for sku, item in self._catalog_seed.items():
            if sku not in existing_skus:
                out.append(item)
        return out


class EtsyClient:
    """Etsy Open API v3 client."""

    BASE_URL = "https://api.etsy.com/v3/application"

    def __init__(self, shop_id: str, api_key: str, access_token: str, shared_secret: str = ""):
        self.shop_id = str(shop_id or "").strip()
        raw_key = str(api_key or "").strip()
        sec = str(shared_secret or "").strip()
        self.x_api_key = f"{raw_key}:{sec}" if sec and ":" not in raw_key else raw_key
        self.access_token = str(access_token or "").strip()

    def _headers(self) -> Dict[str, str]:
        h = {"x-api-key": self.x_api_key, "Accept": "application/json"}
        if self.access_token:
            h["Authorization"] = f"Bearer {self.access_token}"
        return h

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        resp = requests.get(f"{self.BASE_URL}{path}", headers=self._headers(), params=params or {}, timeout=25)
        resp.raise_for_status()
        return resp.json() if resp.content else {}

    def fetch_orders(self, days: int = 90, max_pages: int = 5) -> List[Dict[str, Any]]:
        min_created = int((datetime.now(timezone.utc) - timedelta(days=days)).timestamp())
        raw_receipts: List[Dict[str, Any]] = []
        for page in range(max_pages):
            data = self._get(
                f"/shops/{self.shop_id}/receipts",
                {"limit": 100, "offset": page * 100, "min_created": min_created},
            )
            rows = data.get("results") or []
            if not rows:
                break
            raw_receipts.extend(rows)
            if len(rows) < 100:
                break

        mapped: List[Dict[str, Any]] = []
        for r in raw_receipts:
            st = str(r.get("status") or "").lower()
            is_cancel = st in {"canceled", "cancelled"} or bool(r.get("is_dead"))
            is_shipped = bool(r.get("is_shipped")) or st == "completed"
            gt = _etsy_money(r.get("grandtotal"))
            st_amt = _etsy_money(r.get("subtotal")) or gt
            ship_amt = _etsy_money(r.get("total_shipping_cost"))
            lines = []
            for tr in r.get("transactions") or []:
                lines.append({
                    "product_id": tr.get("listing_id"),
                    "variant_id": tr.get("product_id") or tr.get("listing_id"),
                    "title": tr.get("title") or f"Etsy Listing #{tr.get('listing_id')}",
                    "quantity": max(1, int(tr.get("quantity") or 1)),
                    "price": _etsy_money(tr.get("price")),
                    "sku": tr.get("sku") or str(tr.get("listing_id") or ""),
                })
            mapped.append({
                "id": r.get("receipt_id"),
                "name": f"#{r.get('receipt_id')}",
                "created_at": _epoch_ms_to_iso(r.get("create_timestamp") or r.get("created_timestamp")),
                "fulfilled_at": _epoch_ms_to_iso(r.get("update_timestamp")) if is_shipped else None,
                "financial_status": "refunded" if is_cancel else ("paid" if r.get("is_paid", True) else "pending"),
                "fulfillment_status": "cancelled" if is_cancel else ("fulfilled" if is_shipped else "unfulfilled"),
                "total_price": gt,
                "subtotal_price": st_amt,
                "shipping_cost": ship_amt,
                "shipping_income": ship_amt,
                "customer_email": r.get("buyer_email") or f"etsy-{r.get('buyer_user_id', 'anon')}@etsy.customer",
                "customer_country": r.get("country_iso") or "US",
                "shipping_carrier": "Etsy Shipping",
                "line_items": lines,
            })
        return mapped

    def fetch_products(self, max_pages: int = 3) -> List[Dict[str, Any]]:
        raw_listings: List[Dict[str, Any]] = []
        for page in range(max_pages):
            data = self._get(
                f"/shops/{self.shop_id}/listings/active",
                {"limit": 100, "offset": page * 100, "includes": "Images"},
            )
            rows = data.get("results") or []
            if not rows:
                break
            raw_listings.extend(rows)
            if len(rows) < 100:
                break

        out: List[Dict[str, Any]] = []
        for p in raw_listings:
            imgs = p.get("images") or []
            img0 = imgs[0] if imgs and isinstance(imgs[0], dict) else {}
            img_url = img0.get("url_570xN") or img0.get("url_fullxfull") or img0.get("url_170x135") or ""
            skus = p.get("skus") or []
            sku = skus[0] if skus else str(p.get("listing_id") or "")
            tax_path = p.get("taxonomy_path") or []
            out.append({
                "id": p.get("listing_id"),
                "variant_id": p.get("listing_id"),
                "title": p.get("title") or f"Etsy #{p.get('listing_id')}",
                "category": tax_path[-1] if tax_path else "Etsy",
                "sku": sku,
                "price": _etsy_money(p.get("price")),
                "cost_per_item": None,
                "inventory_quantity": int(p.get("quantity") or 0),
                "image_url": img_url,
                "created_at": _epoch_ms_to_iso(p.get("original_creation_timestamp") or p.get("creation_timestamp")),
            })
        return out


class HepsiburadaClient:
    """Hepsiburada Merchant OMS & Listing API client."""

    def __init__(self, merchant_id: str, service_key: str, environment: str = "production"):
        self.merchant_id = str(merchant_id or "").strip()
        self.service_key = str(service_key or "").strip()
        is_sit = str(environment or "").strip().lower() in {"sandbox", "sit", "test"}
        self.oms_base = "https://oms-external-sit.hepsiburada.com" if is_sit else "https://oms-external.hepsiburada.com"
        self.listing_base = "https://listing-external-sit.hepsiburada.com" if is_sit else "https://listing-external.hepsiburada.com"

    def _headers(self) -> Dict[str, str]:
        token = base64.b64encode(f"{self.merchant_id}:{self.service_key}".encode("utf-8")).decode("ascii")
        return {
            "Authorization": f"Basic {token}",
            "User-Agent": f"{self.merchant_id} - SelfIntegration",
            "Accept": "application/json",
        }

    def fetch_orders(self, days: int = 90) -> List[Dict[str, Any]]:
        begin = (datetime.now(timezone.utc) - timedelta(days=days)).strftime("%Y-%m-%d %H:%M")
        end = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")
        all_rows: List[Dict[str, Any]] = []
        endpoints = [
            (f"{self.oms_base}/orders/merchantid/{self.merchant_id}", {"limit": 50, "offset": 0, "begindate": begin, "enddate": end}, "unfulfilled"),
            (f"{self.oms_base}/packages/merchantid/{self.merchant_id}/delivered", {"limit": 50, "offset": 0}, "fulfilled"),
            (f"{self.oms_base}/packages/merchantid/{self.merchant_id}/shipped", {"limit": 50, "offset": 0}, "fulfilled"),
        ]
        seen_orders: Dict[str, Dict[str, Any]] = {}
        first_err: Optional[Exception] = None
        any_ok = False
        for url, params, ful_hint in endpoints:
            try:
                resp = requests.get(url, headers=self._headers(), params=params, timeout=25)
                if resp.status_code in (401, 403):
                    resp.raise_for_status()
                if resp.status_code == 404:
                    any_ok = True
                    continue
                resp.raise_for_status()
                any_ok = True
                data = resp.json()
                rows = data.get("items") if isinstance(data, dict) else data
                if not isinstance(rows, list):
                    rows = []
                for it in rows:
                    onum = str(it.get("orderNumber") or it.get("packageNumber") or it.get("id") or "")
                    if not onum:
                        continue
                    qty = max(1, int(it.get("quantity") or 1))
                    tp = it.get("totalPrice")
                    amt = float(tp.get("amount") if isinstance(tp, dict) else (tp or it.get("price") or 0.0))
                    unit_p = round(amt / qty, 2) if amt else 0.0
                    st_raw = str(it.get("status") or ful_hint).lower()
                    is_cancel = "cancel" in st_raw or "iptal" in st_raw
                    line = {
                        "product_id": it.get("hbSku") or it.get("merchantSku") or onum,
                        "variant_id": it.get("merchantSku") or it.get("hbSku") or onum,
                        "title": it.get("productName") or it.get("name") or it.get("merchantSku") or "Hepsiburada Ürün",
                        "quantity": qty,
                        "price": unit_p,
                        "sku": it.get("merchantSku") or it.get("hbSku") or "",
                    }
                    if onum not in seen_orders:
                        seen_orders[onum] = {
                            "id": onum,
                            "name": f"HB-{onum}",
                            "created_at": it.get("orderDate") or datetime.now(timezone.utc).isoformat(),
                            "fulfilled_at": it.get("deliveredDate") or it.get("shippedDate") if ful_hint == "fulfilled" else None,
                            "financial_status": "refunded" if is_cancel else "paid",
                            "fulfillment_status": "cancelled" if is_cancel else ful_hint,
                            "total_price": amt,
                            "subtotal_price": amt,
                            "customer_email": it.get("customerEmail") or f"hb-{onum}@hepsiburada.customer",
                            "customer_country": "TR",
                            "shipping_carrier": it.get("cargoCompany") or "HepsiJET",
                            "line_items": [line],
                        }
                        all_rows.append(seen_orders[onum])
                    else:
                        seen_orders[onum]["total_price"] = round(float(seen_orders[onum]["total_price"]) + amt, 2)
                        seen_orders[onum]["subtotal_price"] = seen_orders[onum]["total_price"]
                        seen_orders[onum]["line_items"].append(line)
            except requests.exceptions.HTTPError as exc:
                if exc.response is not None and exc.response.status_code in (401, 403):
                    raise
                first_err = first_err or exc
            except Exception as exc:
                first_err = first_err or exc
        if not any_ok and first_err:
            raise first_err
        return all_rows

    def fetch_products(self) -> List[Dict[str, Any]]:
        resp = requests.get(
            f"{self.listing_base}/listings/merchantid/{self.merchant_id}",
            headers=self._headers(),
            params={"offset": 0, "limit": 100},
            timeout=25,
        )
        if resp.status_code == 404:
            return []
        resp.raise_for_status()
        data = resp.json() if resp.content else {}
        rows = data.get("listings") if isinstance(data, dict) else data
        if not isinstance(rows, list):
            return []
        out: List[Dict[str, Any]] = []
        for p in rows:
            sku = p.get("merchantSku") or p.get("hepsiburadaSku") or ""
            out.append({
                "id": p.get("listingId") or p.get("hepsiburadaSku") or sku,
                "variant_id": p.get("hepsiburadaSku") or sku,
                "title": p.get("productName") or p.get("hepsiburadaSku") or sku or "Hepsiburada Ürün",
                "category": "Hepsiburada",
                "sku": sku,
                "price": float(p.get("price") or 0.0),
                "cost_per_item": None,
                "inventory_quantity": int(p.get("availableStock") or 0),
                "image_url": p.get("imageUrl") or "",
                "created_at": None,
            })
        return out


def run_marketplace_pipeline(channel: str, store_identifier: str, creds: Dict[str, Any], region: str = "TR", currency: str = "TRY") -> Dict[str, Any]:
    """Fetch live orders & products from a marketplace and compute standardized MetricsEngine output."""
    ch = str(channel or "").strip().lower()
    if ch == "trendyol":
        client = TrendyolClient(
            seller_id=creds.get("seller_id") or store_identifier,
            api_key=creds.get("api_key") or "",
            api_secret=creds.get("api_secret") or "",
            storefront_code=creds.get("storefront_code") or region or "TR",
        )
        raw_orders = client.fetch_orders()
        raw_products = client.fetch_products()
    elif ch == "amazon":
        client = AmazonSpApiClient(
            marketplace_id=creds.get("marketplace_id") or store_identifier or "A33AVAJ2PDY3EV",
            lwa_client_id=creds.get("lwa_client_id") or "",
            lwa_client_secret=creds.get("lwa_client_secret") or "",
            lwa_refresh_token=creds.get("lwa_refresh_token") or "",
            region=creds.get("region") or region or "EU",
            seller_id=creds.get("seller_id") or "",
            access_token=creds.get("access_token") or "",
        )
        raw_orders = client.fetch_orders()
        raw_products = client.fetch_products()
    elif ch == "etsy":
        client = EtsyClient(
            shop_id=creds.get("shop_id") or store_identifier,
            api_key=creds.get("api_key") or "",
            access_token=creds.get("access_token") or "",
            shared_secret=creds.get("shared_secret") or "",
        )
        raw_orders = client.fetch_orders()
        raw_products = client.fetch_products()
    elif ch == "hepsiburada":
        client = HepsiburadaClient(
            merchant_id=creds.get("merchant_id") or store_identifier,
            service_key=creds.get("service_key") or "",
            environment=creds.get("environment") or "production",
        )
        raw_orders = client.fetch_orders()
        raw_products = client.fetch_products()
    elif ch == "woocommerce":
        wc_url = creds.get("store_url") or store_identifier
        wc_client = WooCommerceClient(WooCommerceConfig(
            store_url=wc_url,
            consumer_key=creds.get("consumer_key") or "",
            consumer_secret=creds.get("consumer_secret") or "",
            use_mock=False,
        ))
        raw_orders = wc_client.fetch_orders()
        raw_products = wc_client.fetch_products()
    else:
        raise ValueError(f"Desteklenmeyen pazaryeri kanalı: {channel}")

    orders_df = DataTransformer.orders_to_dataframe(raw_orders)
    products_df = DataTransformer.products_to_dataframe(raw_products)
    orders_df = orders_df.copy()
    products_df = products_df.copy()
    orders_df["channel"] = ch
    products_df["channel"] = ch
    metrics = MetricsEngine(orders_df, products_df).full_report()
    return {
        "channel": ch,
        "store_identifier": store_identifier,
        "currency": currency,
        "orders_df": orders_df,
        "products_df": products_df,
        "orders_count": int(len(orders_df)),
        "products_count": int(len(products_df)),
        "metrics": metrics,
        "sync_status": {
            "mode": "live",
            "orders_status": "ok" if not orders_df.empty else "empty",
            "products_status": "ok" if not products_df.empty else "empty",
            "warnings": [],
        },
    }
