"""
E-commerce operations analysis system.
Step 1: Data layer for Shopify and WooCommerce connectors.

Dependencies:
pip install pandas numpy requests python-dateutil rich
"""

import pandas as pd
import numpy as np
import requests
import json
from collections import Counter
import random
import re
import time
from concurrent.futures import ThreadPoolExecutor
from contextvars import copy_context
from datetime import datetime, timedelta
from dateutil import parser as date_parser
from dataclasses import dataclass, field
from typing import Any, Optional
random.seed(42)
np.random.seed(42)

ORDER_COLUMNS = [
    "order_id",
    "order_number",
    "created_at",
    "fulfilled_at",
    "financial_status",
    "fulfillment_status",
    "total_price",
    "subtotal_price",
    "paid_amount",
    "paid_currency",
    "refunded_amount",
    "total_tax",
    "current_tax",
    "taxes_included",
    "shipping_cost",
    "shipping_income",
    "gift_card_sales",
    "gift_card_refunded",
    "gift_card_paid",
    "payment_fee",
    "item_count",
    "line_items",
    "product_titles",
    "product_title",
    "customer_email",
    "customer_id",
    "customer_country",
    "shipping_carrier",
    "tags",
]

PRODUCT_COLUMNS = [
    "on_sale",
    "gift_card",
    "inventory_known",
    "sku_shared",
    "product_id",
    "variant_id",
    "title",
    "category",
    "sku",
    "price",
    "cost",
    "inventory",
    "image_url",
    "created_at",
    "margin_pct",
]


# ─────────────────────────────────────────────
# KONFİGÜRASYON
# ─────────────────────────────────────────────

@dataclass
class ShopifyConfig:
    """Shopify API bağlantı konfigürasyonu"""
    shop_domain: str = ""           # örn: myaurellia.myshopify.com
    access_token: str = ""          # Private App Access Token
    api_version: str = "2026-10"
    use_mock: bool = True           # True = Mock data kullan (test modu)
    mock_order_count: int = 200     # Kaç adet mock sipariş üretilsin


@dataclass
class WooCommerceConfig:
    store_url: str = ""
    consumer_key: str = ""
    consumer_secret: str = ""
    use_mock: bool = False
    mock_order_count: int = 200


def _money(value, default: float = 0.0) -> float:
    try:
        return float(value or default)
    except (TypeError, ValueError):
        return default


def _optional_cost(value):
    """Missing costs are unknown, never evidence of a 100% margin."""
    if value is None or value == "":
        return np.nan
    try:
        cost = float(value)
        return cost if np.isfinite(cost) and cost >= 0 else np.nan
    except (TypeError, ValueError):
        return np.nan


def _stock_is_known(item: dict, parent: Optional[dict] = None) -> bool:
    """A quantity that was not sent, or that the store does not track, is unknown and not zero."""
    if item.get("inventory_tracked") is False:
        return False
    return item.get("inventory_quantity", (parent or {}).get("inventory_quantity")) is not None


def _shopify_status(value: str | None, financial_status: str | None = None) -> str:
    value = (value or "").lower()
    financial_status = (financial_status or "").lower()
    if value in {"fulfilled", "partial"}:
        return "fulfilled"
    # One returned item does not undo the whole order; only a cancelled one with money back does.
    if financial_status in {"refunded", "voided"} or (financial_status == "partially_refunded" and value in {"cancelled", "canceled"}):
        return "refunded"
    if value in {"cancelled", "canceled"}:
        return "cancelled"
    return value or "unfulfilled"


def _product_image_url(product: dict, variant: Optional[dict] = None) -> str:
    """Return the best available product image URL from Shopify/WooCommerce payloads."""
    variant = variant or {}
    if isinstance(variant.get("image_url"), str) and variant.get("image_url"):
        return variant["image_url"]
    variant_image_id = variant.get("image_id")
    images = product.get("images") or []
    if variant_image_id and isinstance(images, list):
        for image in images:
            if image.get("id") == variant_image_id and image.get("src"):
                return image.get("src") or ""
    for key in ("image", "featured_image"):
        image = product.get(key)
        if isinstance(image, dict) and (image.get("src") or image.get("url")):
            return image.get("src") or image.get("url") or ""
        if isinstance(image, str):
            return image
    if isinstance(images, list) and images:
        first = images[0]
        if isinstance(first, dict):
            return first.get("src") or first.get("url") or ""
        if isinstance(first, str):
            return first
    return ""


# ─────────────────────────────────────────────
# MOCK DATA ÜRETECİ
# ─────────────────────────────────────────────

class MockDataGenerator:
    """
    Gerçekçi e-ticaret verisi üretir.
    Shopify API olmadan tam test yapılabilir.
    """

    PRODUCTS = [
        {"id": 1001, "title": "Rose Elixir Serum",        "category": "Skincare",  "price": 89.99,  "cost": 22.00, "sku": "SKN-001"},
        {"id": 1002, "title": "Midnight Oud Perfume",      "category": "Perfume",   "price": 145.00, "cost": 35.00, "sku": "PRF-001"},
        {"id": 1003, "title": "Gold Shimmer Body Lotion",  "category": "Body Care", "price": 59.99,  "cost": 14.00, "sku": "BDY-001"},
        {"id": 1004, "title": "Argan Oil Hair Mask",       "category": "Hair Care", "price": 49.99,  "cost": 12.00, "sku": "HRC-001"},
        {"id": 1005, "title": "Vitamin C Brightening Cream","category": "Skincare", "price": 79.99,  "cost": 19.00, "sku": "SKN-002"},
        {"id": 1006, "title": "Jasmine Blossom Perfume",   "category": "Perfume",   "price": 125.00, "cost": 30.00, "sku": "PRF-002"},
        {"id": 1007, "title": "Hyaluronic Acid Toner",     "category": "Skincare",  "price": 45.99,  "cost": 11.00, "sku": "SKN-003"},
        {"id": 1008, "title": "Coconut Repair Shampoo",    "category": "Hair Care", "price": 34.99,  "cost": 8.50,  "sku": "HRC-002"},
    ]

    STATUSES = ["fulfilled", "fulfilled", "fulfilled", "unfulfilled", "cancelled", "refunded"]
    # Ağırlıklı dağılım: gerçekçi bir mağaza gibi

    def generate_orders(self, count: int = 200) -> list[dict]:
        """Sipariş verisi üret"""
        orders = []
        base_date = datetime.now() - timedelta(days=90)

        for i in range(count):
            created_at = base_date + timedelta(
                days=random.uniform(0, 88),
                hours=random.uniform(0, 23),
                minutes=random.uniform(0, 59)
            )

            # Sipariş hazırlama süresi: log-normal dağılım (gerçekçi)
            # Çoğu sipariş 1-3 gün, bazıları çok uzun sürer (darboğaz simülasyonu)
            fulfillment_hours = np.random.lognormal(mean=2.5, sigma=0.8)
            fulfillment_hours = min(fulfillment_hours, 168)  # max 7 gün

            fulfilled_at = created_at + timedelta(hours=fulfillment_hours)

            # Ürün seçimi
            num_items = random.choices([1, 2, 3, 4], weights=[50, 30, 15, 5])[0]
            line_items = []
            total_price = 0.0

            selected_products = random.sample(self.PRODUCTS, min(num_items, len(self.PRODUCTS)))
            for prod in selected_products:
                qty = random.choices([1, 2, 3], weights=[70, 20, 10])[0]
                item_total = prod["price"] * qty
                total_price += item_total
                line_items.append({
                    "product_id": prod["id"],
                    "title": prod["title"],
                    "quantity": qty,
                    "price": prod["price"],
                    "sku": prod["sku"]
                })

            status = random.choices(
                self.STATUSES,
                weights=[55, 55, 55, 20, 8, 7]
            )[0]

            # Kargo bilgisi
            carrier = random.choice(["DHL", "DPD", "Hermes", "UPS", "GLS"])
            shipping_cost = random.choice([0, 4.99, 6.99, 9.99])

            # Müşteri e-postası (RFM/Churn için) — 60 farklı müşteri
            customer_id = random.randint(1, 60)
            customer_email = f"customer{customer_id:03d}@sample.ops"

            # Ana ürün başlığı (Pricing için)
            primary_product = selected_products[0]["title"] if selected_products else "Unknown"

            orders.append({
                "id": 10000 + i,
                "order_id": f"#AU{1000 + i}",
                "order_number": f"#AU{1000 + i}",
                "created_at": created_at.isoformat(),
                "fulfilled_at": fulfilled_at.isoformat() if status == "fulfilled" else None,
                "financial_status": random.choice(["paid", "paid", "paid", "refunded", "pending"]),
                "fulfillment_status": status,
                "total_price": round(total_price + shipping_cost, 2),
                "subtotal_price": round(total_price, 2),
                "shipping_cost": shipping_cost,
                "line_items": line_items,
                "customer_email": customer_email,
                "customer_country": random.choice(["DE", "DE", "DE", "AT", "CH"]),
                "shipping_carrier": carrier,
                "product_title": primary_product,
                "tags": random.choice(["", "vip", "repeat_customer", "wholesale", ""]),
            })

        return orders

    def generate_products(self) -> list[dict]:
        """Ürün ve stok verisi üret"""
        products = []
        for prod in self.PRODUCTS:
            # Stok: bazı ürünler kritik seviyede (darboğaz simülasyonu)
            inventory = random.choices(
                [random.randint(0, 5), random.randint(6, 30), random.randint(31, 200)],
                weights=[20, 40, 40]
            )[0]

            products.append({
                "id": prod["id"],
                "title": prod["title"],
                "category": prod["category"],
                "sku": prod["sku"],
                "price": prod["price"],
                "cost_per_item": prod["cost"],
                "inventory_quantity": inventory,
                "inventory_policy": "deny",  # stok bitti = satış durur
                "created_at": (datetime.now() - timedelta(days=random.randint(30, 365))).isoformat(),
            })
        return products


# ─────────────────────────────────────────────
# SHOPIFY API İSTEMCİSİ
# ─────────────────────────────────────────────

def _graphql_legacy_id(value) -> str:
    if value is None:
        return ""
    text = str(value)
    if "/" in text:
        return text.rsplit("/", 1)[-1]
    return text


def _customer_name(node: dict) -> str:
    """First and last name only. Shopify's displayName falls back to the e-mail address or the phone number."""
    return " ".join(p for p in (str(node.get(k) or "").strip() for k in ("firstName", "lastName")) if p)


def _build_fetch_orders_query(include_customer: str | bool = "full") -> str:
    mode = ("full" if include_customer else "none") if isinstance(include_customer, bool) else str(include_customer or "none")
    if mode == "full":
        customer_block = """
      email
      customer {
        id
        legacyResourceId
        firstName
        lastName
        email
      }"""
    elif mode == "id_only":
        customer_block = """
      customer {
        id
        legacyResourceId
      }"""
    else:
        customer_block = ""
    return f"""
query FetchOrders($first: Int!, $after: String) {{
  orders(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {{
    pageInfo {{
      hasNextPage
      endCursor
    }}
    nodes {{
      id
      legacyResourceId
      name
      createdAt
      cancelledAt
      displayFinancialStatus
      displayFulfillmentStatus
      paymentGatewayNames
      tags{customer_block}
      totalPriceSet {{
        shopMoney {{
          amount
        }}
        presentmentMoney {{
          amount
          currencyCode
        }}
      }}
      totalRefundedSet {{
        shopMoney {{
          amount
        }}
      }}
      taxesIncluded
      totalTaxSet {{
        shopMoney {{
          amount
        }}
      }}
      currentTotalTaxSet {{
        shopMoney {{
          amount
        }}
      }}
      subtotalPriceSet {{
        shopMoney {{
          amount
        }}
      }}
      totalShippingPriceSet {{
        shopMoney {{
          amount
        }}
      }}
      currentShippingPriceSet {{
        shopMoney {{
          amount
        }}
      }}
      totalRefundedShippingSet {{
        shopMoney {{
          amount
        }}
      }}
      fulfillments(first: 5) {{
        createdAt
      }}
      lineItems(first: 50) {{
        pageInfo {{
          hasNextPage
        }}
        nodes {{
          id
          title
          quantity
          currentQuantity
          isGiftCard
          requiresShipping
          sku
          originalUnitPriceSet {{
            shopMoney {{
              amount
            }}
          }}
          discountedUnitPriceAfterAllDiscountsSet {{
            shopMoney {{
              amount
            }}
          }}
          product {{
            id
            legacyResourceId
          }}
          variant {{
            id
            legacyResourceId
          }}
        }}
      }}
    }}
  }}
}}
"""


# Asked only for orders that gave units back or were paid with a gift card, so the read of all orders does not get heavier.
_FETCH_DETAILS_QUERY = """
query FetchOrderDetails($ids: [ID!]!) {
  nodes(ids: $ids) {
    ... on Order {
      id
      transactions(first: 50) {
        kind
        status
        gateway
        amountSet {
          shopMoney {
            amount
          }
        }
      }
      refunds(first: 20) {
        refundLineItems(first: 50) {
          pageInfo {
            hasNextPage
          }
          nodes {
            quantity
            restocked
            restockType
            lineItem {
              id
            }
          }
        }
      }
    }
  }
}
"""


# Shopify states a fee only for its own payment service.
_FETCH_FEES_QUERY = """
query FetchPaymentFees($first: Int!, $after: String) {
  orders(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      legacyResourceId
      currencyCode
      transactions(first: 20) {
        kind
        status
        gateway
        fees {
          amount {
            amount
            currencyCode
          }
        }
      }
    }
  }
}
"""


def _stated_fee(order: dict) -> Optional[float]:
    """What Shopify says it kept for this order, or None unless that covers every payment made by card."""
    done = [t for t in order.get("transactions") or [] if t.get("status") == "SUCCESS"]
    paid = [t for t in done if t.get("kind") in ("SALE", "CAPTURE") and t.get("gateway") != "gift_card"]
    fees = [f.get("amount") or {} for t in done for f in t.get("fees") or []]
    if not paid or any(not t.get("fees") for t in paid) or len(order["transactions"]) >= 20:
        return None
    if any(f.get("amount") is None or f.get("currencyCode") != order.get("currencyCode") for f in fees):
        return None  # paid out in another currency than the store's
    return round(sum(_money(f["amount"]) for f in fees), 2)


_FETCH_ORDERS_QUERY = _build_fetch_orders_query(False)


def _build_fetch_products_query(include_cost: bool = True) -> str:
    inventory_block = """
          inventoryItem {
            id
            legacyResourceId
            tracked
            unitCost {
              amount
            }
          }""" if include_cost else ""
    return f"""
query FetchProducts($first: Int!, $after: String) {{
  products(first: $first, after: $after) {{
    pageInfo {{
      hasNextPage
      endCursor
    }}
    nodes {{
      id
      legacyResourceId
      title
      productType
      status
      isGiftCard
      createdAt
      featuredMedia {{
        preview {{
          image {{
            url
          }}
        }}
      }}
      variants(first: 50) {{
        pageInfo {{
          hasNextPage
        }}
        nodes {{
          id
          legacyResourceId
          title
          sku
          price
          inventoryQuantity
          media(first: 1) {{
            nodes {{
              preview {{
                image {{
                  url
                }}
              }}
            }}
          }}{inventory_block}
        }}
      }}
    }}
  }}
}}
"""


def _line_discount(item: dict) -> float:
    """What every discount took off this line, order-wide codes included."""
    unit = lambda key: ((item.get(key) or {}).get("shopMoney") or {}).get("amount")
    full, paid = unit("originalUnitPriceSet"), unit("discountedUnitPriceAfterAllDiscountsSet")
    if full is None or paid is None:
        return 0.0
    return round(max(0.0, (_money(full) - _money(paid)) * _money(item.get("quantity"), 1.0)), 2)


def kept_units(item: dict) -> int:
    """Units of an order line the buyer kept. Channels that do not say how many came back count what was ordered."""
    ordered = max(1, int(_money(item.get("quantity"), 1.0)))
    left = item.get("current_quantity")
    return ordered if left is None else min(ordered, max(0, int(_money(left))))


def _shipping_charged(node: dict) -> Any:
    """Shipping the buyer paid after discounts, before any of it was given back: a returned order was still shipped."""
    amount = lambda key: ((node.get(key) or {}).get("shopMoney") or {}).get("amount")
    now, back = amount("currentShippingPriceSet"), amount("totalRefundedShippingSet")
    if now is None:
        return amount("totalShippingPriceSet")
    return round(_money(now) + _money(back or 0), 2)


def _gift_card_amounts(items: Any) -> tuple[float, float]:
    """Paid for gift cards in an order, and how much of it was given back. A gift card is a debt until it is spent, not a sale."""
    sold = back = 0.0
    for it in items if isinstance(items, list) else []:
        if not isinstance(it, dict) or it.get("gift_card") is not True:
            continue
        qty = max(1.0, _money(it.get("quantity"), 1.0))
        paid = max(0.0, _money(it.get("price")) * qty - _money(it.get("total_discount") or 0))
        left = it.get("current_quantity")
        sold += paid
        back += paid * (1 - min(qty, max(0.0, _money(left))) / qty) if left is not None else 0.0
    return round(sold, 2), round(back, 2)


def _throttled(response: Any) -> bool:
    """Shopify says "too many requests" in a normal answer; waiting is right, reading less is not."""
    try:
        errors = response.json().get("errors") or []
    except (ValueError, AttributeError):
        return False
    return isinstance(errors, list) and any(isinstance(e, dict) and (e.get("extensions") or {}).get("code") == "THROTTLED" for e in errors)


class ShopifyClient:
    """
    Gerçek Shopify GraphQL Admin API ile iletişim kurar.
    use_mock=True ise MockDataGenerator devreye girer.
    """

    def __init__(self, config: ShopifyConfig):
        self.config = config
        self.mock_gen = MockDataGenerator()
        self.graphql_url = f"https://{config.shop_domain}/admin/api/{config.api_version}/graphql.json"
        self.headers = {
            "X-Shopify-Access-Token": config.access_token,
            "Content-Type": "application/json",
        }
        self.customers_auth_ok = True
        self.customers_auth_error = ""
        self.customers_read = ""  # what Shopify answered: "named", "counts_only" (no name or e-mail) or "refused"
        self.cut_short: set = set()  # reads that stopped at a limit of ours while Shopify had more

    def _graphql(self, query: str, variables: Optional[dict] = None) -> dict:
        """Execute a Shopify Admin GraphQL query with bounded retry handling."""
        payload = {"query": query, "variables": variables or {}}
        for attempt in range(3):
            response = requests.post(
                self.graphql_url,
                headers=self.headers,
                json=payload,
                timeout=30,
            )
            if response.status_code not in (429, 502, 503, 504) or attempt == 2:
                if attempt == 2 or not _throttled(response):
                    break
            try:
                delay = min(5, max(0, float(response.headers.get("Retry-After", 1 + attempt))))
            except ValueError:
                delay = 1 + attempt
            time.sleep(delay)
        response.raise_for_status()
        body = response.json()
        errors = body.get("errors") or []
        if errors:
            messages = "; ".join(
                err.get("message", str(err)) if isinstance(err, dict) else str(err)
                for err in errors
            )
            raise requests.HTTPError(f"Shopify GraphQL error: {messages}", response=response)
        return body.get("data") or {}

    @staticmethod
    def _map_order(node: dict) -> dict:
        line_nodes = ((node.get("lineItems") or {}).get("nodes")) or []
        fulfillments = node.get("fulfillments") or []
        tags = node.get("tags") or []
        if isinstance(tags, list):
            tags = ", ".join(str(t) for t in tags if t)
        cust_node = node.get("customer") or {}
        cust_id = cust_node.get("legacyResourceId") or _graphql_legacy_id(cust_node.get("id"))
        cust_email = str(node.get("email") or cust_node.get("email") or "").strip()
        cust_name = _customer_name(cust_node)
        return {
            "id": node.get("legacyResourceId") or _graphql_legacy_id(node.get("id")),
            "name": node.get("name", ""),
            "email": cust_email,
            "customer": {
                "id": cust_id,
                "email": cust_email,
                "display_name": cust_name,
            } if (cust_id or cust_email or cust_name) else {},
            "created_at": node.get("createdAt"),
            "cancelled_at": node.get("cancelledAt"),
            "financial_status": (node.get("displayFinancialStatus") or "unknown").lower(),
            "fulfillment_status": (node.get("displayFulfillmentStatus") or "unfulfilled").lower(),
            "fulfillments": [{"created_at": f.get("createdAt")} for f in fulfillments if isinstance(f, dict)],
            "total_price": ((node.get("totalPriceSet") or {}).get("shopMoney") or {}).get("amount"),
            # What the buyer saw and paid; Shopify turned it into the shop's currency at the rate of the order.
            "paid_amount": ((node.get("totalPriceSet") or {}).get("presentmentMoney") or {}).get("amount"),
            "paid_currency": ((node.get("totalPriceSet") or {}).get("presentmentMoney") or {}).get("currencyCode"),
            "refunded_amount": ((node.get("totalRefundedSet") or {}).get("shopMoney") or {}).get("amount"),
            "total_tax": ((node.get("totalTaxSet") or {}).get("shopMoney") or {}).get("amount"),
            "current_tax": ((node.get("currentTotalTaxSet") or {}).get("shopMoney") or {}).get("amount"),
            "taxes_included": node.get("taxesIncluded"),
            "subtotal_price": ((node.get("subtotalPriceSet") or {}).get("shopMoney") or {}).get("amount"),
            "total_shipping_price_set": {
                "shop_money": {
                    "amount": _shipping_charged(node),
                }
            },
            "gift_card_paid": node.get("giftCardPaid"),
            "shipping_income": ((node.get("currentShippingPriceSet") or {}).get("shopMoney") or {}).get("amount"),
            "tags": tags,
            "line_items": [
                {
                    "product_id": (item.get("product") or {}).get("legacyResourceId") or _graphql_legacy_id((item.get("product") or {}).get("id")),
                    "variant_id": (item.get("variant") or {}).get("legacyResourceId") or _graphql_legacy_id((item.get("variant") or {}).get("id")),
                    "title": item.get("title", ""),
                    "quantity": item.get("quantity", 1),
                    "current_quantity": item.get("currentQuantity"),
                    "not_restocked": item.get("notRestocked"),  # refunded units that are gone; None: not known
                    "gift_card": item.get("isGiftCard") is True,
                    "requires_shipping": item.get("requiresShipping"),
                    "price": ((item.get("originalUnitPriceSet") or {}).get("shopMoney") or {}).get("amount"),
                    "total_discount": _line_discount(item),
                    "sku": item.get("sku") or "",
                }
                for item in line_nodes
                if isinstance(item, dict)
            ],
        }

    @staticmethod
    def _map_product(node: dict) -> dict:
        featured_url = (((node.get("featuredMedia") or {}).get("preview") or {}).get("image") or {}).get("url") or ""
        variant_nodes = ((node.get("variants") or {}).get("nodes")) or []
        variants = []
        for v in variant_nodes:
            if not isinstance(v, dict):
                continue
            media_nodes = ((v.get("media") or {}).get("nodes")) or []
            variant_img = ""
            if media_nodes and isinstance(media_nodes[0], dict):
                variant_img = (((media_nodes[0].get("preview") or {}).get("image") or {}).get("url")) or ""
            inv_item = v.get("inventoryItem") or {}
            unit_cost = ((inv_item.get("unitCost") or {}).get("amount")) if isinstance(inv_item, dict) else None
            variants.append({
                "id": v.get("legacyResourceId") or _graphql_legacy_id(v.get("id")),
                "title": v.get("title") or "Default Title",
                "sku": v.get("sku") or "",
                "price": v.get("price"),
                "inventory_quantity": v.get("inventoryQuantity"),
                "inventory_tracked": inv_item.get("tracked"),
                "inventory_item_id": inv_item.get("legacyResourceId") or _graphql_legacy_id(inv_item.get("id")),
                "cost": unit_cost,
                "image_url": variant_img or featured_url,
            })
        return {
            "id": node.get("legacyResourceId") or _graphql_legacy_id(node.get("id")),
            "title": node.get("title") or "",
            "product_type": node.get("productType") or "Uncategorized",
            "created_at": node.get("createdAt"),
            "featured_image": featured_url,
            "platform": "shopify",
            "on_sale": str(node.get("status") or "ACTIVE").upper() not in ("DRAFT", "ARCHIVED"),
            "gift_card": node.get("isGiftCard") is True,
            "variants": variants,
        }

    def fetch_orders(self, limit: int = 50, status: str = "any", max_pages: int = 40) -> list[dict]:
        """Siparişleri GraphQL Admin API üzerinden getir (gerçek veya mock)"""
        if self.config.use_mock:
            print("📦 [MOCK] Sipariş verisi üretiliyor...")
            return self.mock_gen.generate_orders(self.config.mock_order_count)

        print("🔗 [GraphQL] Shopify'dan siparişler çekiliyor...")
        all_orders = []
        cursor = None
        page_size = min(max(int(limit), 1), 100)
        customer_mode = "full"
        own_payments = False

        for _ in range(max_pages):
            while True:
                try:
                    data = self._graphql(_build_fetch_orders_query(customer_mode), {"first": page_size, "after": cursor})
                    break
                except requests.HTTPError as exc:
                    if "GraphQL error" in str(exc) and customer_mode == "full":
                        customer_mode = "id_only"
                        continue
                    if "GraphQL error" in str(exc) and customer_mode == "id_only":
                        # Fall back cleanly when Protected Customer Data / read_customers access is unavailable.
                        customer_mode = "none"
                        self.customers_auth_ok = False
                        self.customers_auth_error = str(exc)
                        continue
                    raise
            orders_conn = data.get("orders") or {}
            nodes = orders_conn.get("nodes") or []
            self._add_details(nodes)
            own_payments = own_payments or any("shopify_payments" in ((n or {}).get("paymentGatewayNames") or []) for n in nodes)
            all_orders.extend(self._map_order(n) for n in nodes if isinstance(n, dict))
            if any((((n or {}).get("lineItems") or {}).get("pageInfo") or {}).get("hasNextPage") for n in nodes):
                self.cut_short.add("order_lines")
            page_info = orders_conn.get("pageInfo") or {}
            if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
                break
            cursor = page_info["endCursor"]
        else:
            self.cut_short.add("orders")

        if own_payments:
            fees = self._fetch_fees(len(all_orders))
            for order in all_orders:
                order["payment_fee"] = fees.get(str(order["id"]))
        return all_orders

    def _fetch_fees(self, orders: int) -> dict:
        """Stated fee per order. An order without an answer keeps the assumed rate, and the profit figures say so."""
        fees: dict = {}
        cursor = None
        for _ in range(orders // 100 + 1):
            try:
                page = self._graphql(_FETCH_FEES_QUERY, {"first": 100, "after": cursor}).get("orders") or {}
            except requests.RequestException:
                break
            fees.update({str(n.get("legacyResourceId")): _stated_fee(n) for n in page.get("nodes") or [] if isinstance(n, dict)})
            info = page.get("pageInfo") or {}
            cursor = info.get("endCursor")
            if not info.get("hasNextPage") or not cursor:
                break
        return fees

    def _add_details(self, nodes: list) -> None:
        """Mark how many refunded units did not go back on the shelf: their cost is lost, the cost of the others is not.
        And how much was paid with a gift card: no card fee is charged on that part, it was charged when the card was sold."""
        gave_back = lambda n: any((i.get("currentQuantity") if i.get("currentQuantity") is not None else i.get("quantity") or 0) < (i.get("quantity") or 0) for i in (n.get("lineItems") or {}).get("nodes") or [])
        asked = [n for n in nodes if isinstance(n, dict) and n.get("id") and (gave_back(n) or "gift_card" in (n.get("paymentGatewayNames") or []))]
        for at in range(0, len(asked), 25):
            batch = asked[at:at + 25]
            try:
                found = {o["id"]: o for o in self._graphql(_FETCH_DETAILS_QUERY, {"ids": [n["id"] for n in batch]}).get("nodes") or [] if isinstance(o, dict) and o.get("id")}
            except requests.RequestException:
                found = {}  # the lines stay without an answer, and the profit figures say so
            for order in batch:
                if order["id"] in found:
                    order["giftCardPaid"] = round(sum(_money(((t.get("amountSet") or {}).get("shopMoney") or {}).get("amount")) for t in found[order["id"]].get("transactions") or []
                                                      if t.get("gateway") == "gift_card" and t.get("status") == "SUCCESS" and t.get("kind") in ("SALE", "CAPTURE")), 2)
                parts = [r.get("refundLineItems") or {} for r in (found.get(order["id"]) or {}).get("refunds") or []]
                if order["id"] not in found or any((p.get("pageInfo") or {}).get("hasNextPage") for p in parts):
                    continue
                lost: dict = {}
                for line in (x for p in parts for x in p.get("nodes") or []):
                    # Shopify answers "restocked: true" even when the box was not ticked; only the type tells them apart.
                    if line.get("restocked") is not True or line.get("restockType") == "NO_RESTOCK":
                        key = (line.get("lineItem") or {}).get("id")
                        lost[key] = lost.get(key, 0) + int(line.get("quantity") or 0)
                for item in (order.get("lineItems") or {}).get("nodes") or []:
                    item["notRestocked"] = lost.get(item.get("id"), 0)

    def fetch_shop(self) -> dict:
        """Currency and time zone of the store. Every order amount is in that currency."""
        shop = self._graphql("query OpsShop { shop { currencyCode ianaTimezone } }", {}).get("shop") or {}
        return {"currency": str(shop.get("currencyCode") or ""), "time_zone": str(shop.get("ianaTimezone") or "")}

    def fetch_customers(self, limit: int = 100, max_pages: int = 5) -> list[dict]:
        """Fetch Shopify customers via GraphQL when read_customers/PCD is approved; returns [] otherwise."""
        if self.config.use_mock:
            return []

        def _query(with_pii: bool) -> str:
            pii = "firstName\n      lastName\n      email" if with_pii else ""
            return f"""
query FetchCustomers($first: Int!, $after: String) {{
  customers(first: $first, after: $after, sortKey: UPDATED_AT, reverse: true) {{
    pageInfo {{
      hasNextPage
      endCursor
    }}
    nodes {{
      id
      legacyResourceId
      {pii}
      numberOfOrders
      createdAt
      amountSpent {{
        amount
        currencyCode
      }}
    }}
  }}
}}
"""

        all_customers: list[dict] = []
        cursor = None
        page_size = min(max(int(limit), 1), 100)
        with_pii = True
        self.customers_read = "refused"
        for _ in range(max_pages):
            try:
                data = self._graphql(_query(with_pii), {"first": page_size, "after": cursor})
            except requests.HTTPError as exc:
                err_txt = str(exc)
                if with_pii and "GraphQL error" in err_txt:
                    with_pii = False
                    try:
                        data = self._graphql(_query(False), {"first": page_size, "after": cursor})
                    except requests.HTTPError as exc2:
                        self.customers_auth_ok = False
                        self.customers_auth_error = str(exc2)
                        return all_customers
                else:
                    self.customers_auth_ok = False
                    self.customers_auth_error = err_txt
                    return all_customers
            self.customers_read = "named" if with_pii else "counts_only"
            conn = data.get("customers") or {}
            nodes = conn.get("nodes") or []
            for n in nodes:
                if not isinstance(n, dict):
                    continue
                cid = str(n.get("legacyResourceId") or _graphql_legacy_id(n.get("id")) or "").strip()
                amt = ((n.get("amountSpent") or {}).get("amount")) or 0
                try:
                    num_orders = int(n.get("numberOfOrders") or 0)
                except (TypeError, ValueError):
                    num_orders = 0
                try:
                    spent = float(amt)
                except (TypeError, ValueError):
                    spent = 0.0
                all_customers.append({
                    "id": cid,
                    "display_name": _customer_name(n),
                    "email": str(n.get("email") or "").strip(),
                    "orders_count": num_orders,
                    "total_spent": spent,
                    "created_at": n.get("createdAt") or "",
                })
            page_info = conn.get("pageInfo") or {}
            if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
                break
            cursor = page_info["endCursor"]
        else:
            self.cut_short.add("customers")
        return all_customers

    def fetch_products(self, max_pages: int = 40) -> list[dict]:
        """Ürünleri ve envanter maliyetlerini GraphQL Admin API üzerinden getir (gerçek veya mock)"""
        if self.config.use_mock:
            print("🛍️ [MOCK] Ürün verisi üretiliyor...")
            return self.mock_gen.generate_products()

        print("🔗 [GraphQL] Shopify'dan ürünler çekiliyor...")
        all_products = []
        cursor = None
        include_cost = True
        pages = 0

        while pages < max_pages:
            try:
                data = self._graphql(_build_fetch_products_query(include_cost), {"first": 50, "after": cursor})
            except requests.HTTPError as exc:
                if include_cost and "GraphQL error" in str(exc):
                    # Missing inventory permission must not fabricate costs or hide products.
                    include_cost = False
                    data = self._graphql(_build_fetch_products_query(False), {"first": 50, "after": cursor})
                else:
                    raise
            products_conn = data.get("products") or {}
            nodes = products_conn.get("nodes") or []
            all_products.extend(self._map_product(n) for n in nodes if isinstance(n, dict))
            if any((((n or {}).get("variants") or {}).get("pageInfo") or {}).get("hasNextPage") for n in nodes):
                self.cut_short.add("products")
            pages += 1
            page_info = products_conn.get("pageInfo") or {}
            if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
                break
            cursor = page_info["endCursor"]
        else:
            self.cut_short.add("products")

        return all_products


class WooCommerceClient:
    """WooCommerce REST API v3 client."""

    def __init__(self, config: WooCommerceConfig):
        self.config = config
        self.mock_gen = MockDataGenerator()
        self.base_url = config.store_url.rstrip("/") + "/wp-json/wc/v3"

    def _get(self, endpoint: str, params: dict = None) -> list[dict]:
        url = f"{self.base_url}/{endpoint}"
        response = requests.get(
            url,
            params=params or {},
            auth=(self.config.consumer_key, self.config.consumer_secret),
            timeout=30,
        )
        response.raise_for_status()
        return response.json()

    def fetch_orders(self, per_page: int = 100) -> list[dict]:
        if self.config.use_mock:
            return self.mock_gen.generate_orders(self.config.mock_order_count)
        all_orders = []
        page = 1
        while True:
            # WooCommerce does not consistently accept "status=any" across installs.
            rows = self._get("orders", {"per_page": per_page, "page": page})
            if not rows:
                break
            all_orders.extend(rows)
            if len(rows) < per_page:
                break
            page += 1
        mapped = []
        for o in all_orders:
            status = (o.get("status") or "").lower()
            mapped.append({
                "id": o.get("id"),
                "name": f"#{o.get('number', o.get('id'))}",
                "created_at": o.get("date_created_gmt") or o.get("date_created"),
                "fulfilled_at": o.get("date_completed_gmt") or o.get("date_completed"),
                "financial_status": "refunded" if status == "refunded" else "paid" if status in {"processing", "completed"} else status,
                "fulfillment_status": "fulfilled" if status == "completed" else "cancelled" if status in {"cancelled", "failed", "refunded"} else "unfulfilled",
                "total_price": o.get("total"),
                "subtotal_price": o.get("total"),
                "customer_email": (o.get("billing") or {}).get("email"),
                "customer_country": (o.get("billing") or {}).get("country"),
                "line_items": [
                    {
                        "product_id": item.get("product_id"),
                        "variant_id": item.get("variation_id") or item.get("product_id"),
                        "title": item.get("name"),
                        "quantity": item.get("quantity"),
                        "price": item.get("price") or item.get("total"),
                        "sku": item.get("sku", ""),
                    }
                    for item in (o.get("line_items") or [])
                ],
            })
        return mapped

    def fetch_products(self, per_page: int = 100) -> list[dict]:
        if self.config.use_mock:
            return self.mock_gen.generate_products()
        all_products = []
        page = 1
        while True:
            rows = self._get("products", {"per_page": per_page, "page": page})
            if not rows:
                break
            all_products.extend(rows)
            if len(rows) < per_page:
                break
            page += 1
        return [
            {
                "id": p.get("id"),
                "variant_id": p.get("id"),
                "title": p.get("name"),
                "category": ", ".join(c.get("name", "") for c in (p.get("categories") or [])) or "Uncategorized",
                "sku": p.get("sku", ""),
                "price": p.get("price") or p.get("regular_price"),
                "cost_per_item": None,
                "inventory_quantity": p.get("stock_quantity"),  # null when the shop does not manage stock
                "image_url": ((p.get("images") or [{}])[0] or {}).get("src", "") if isinstance(p.get("images"), list) else "",
                "created_at": p.get("created_at") or p.get("date_created_gmt") or p.get("date_created"),
            }
            for p in all_products
        ]


# ─────────────────────────────────────────────
# VERİ TEMİZLEME & DÖNÜŞTÜRME
# ─────────────────────────────────────────────

class DataTransformer:
    """Ham veriyi analiz için hazır DataFrame'e dönüştürür"""

    @staticmethod
    def orders_to_dataframe(raw_orders: list[dict]) -> pd.DataFrame:
        """
        Ham sipariş listesini temizlenmiş DataFrame'e çevirir.
        Eksik veri, tip dönüşümü ve türetilmiş sütunlar burada oluşturulur.
        """
        records = []
        for o in raw_orders:
            # line_items'dan ürün kategorilerini çıkar
            items = o.get("line_items", [])
            gift_sold, gift_back = _gift_card_amounts(items)
            product_titles = [item.get("title", "") for item in items]
            total_qty = sum(int(item.get("quantity", 1) or 1) for item in items)
            customer = o.get("customer") or {}
            billing = o.get("billing_address") or {}
            shipping = o.get("shipping_address") or {}
            cust_display = str(customer.get("display_name") or customer.get("displayName") or "").strip()
            cust_cid = str(customer.get("id") or "").strip()
            cust_fallback = (
                (f"{cust_display} (#{cust_cid})" if cust_display and cust_cid else (cust_display or f"Shopify Customer #{cust_cid}"))
                if (cust_display or cust_cid)
                else f"customer-{o.get('id', 'unknown')}@unknown.local"
            )
            customer_email = (
                o.get("customer_email")
                or o.get("email")
                or customer.get("email")
                or cust_fallback
            )
            cancelled_at = o.get("cancelled_at")
            fulfillment_status = _shopify_status(
                "cancelled" if cancelled_at else o.get("fulfillment_status"),
                o.get("financial_status"),
            )
            fulfilled_at = o.get("fulfilled_at")
            if not fulfilled_at and o.get("fulfillments"):
                fulfilled_at = (o.get("fulfillments") or [{}])[-1].get("created_at")

            records.append({
                "order_id":           o.get("order_id", o.get("id")),
                "order_number":       o.get("order_number", o.get("name", "")),
                "created_at":         o.get("created_at"),
                "fulfilled_at":       fulfilled_at,
                "financial_status":   o.get("financial_status", "unknown"),
                "fulfillment_status": fulfillment_status,
                "total_price":        _money(o.get("total_price")),
                "paid_amount":        _optional_cost(o.get("paid_amount")),
                "paid_currency":      str(o.get("paid_currency") or ""),
                "subtotal_price":     _money(o.get("subtotal_price")),
                "refunded_amount":    _money(o.get("refunded_amount") or 0),
                "total_tax":          _optional_cost(o.get("total_tax")),
                "current_tax":        _optional_cost(o.get("current_tax")),
                "taxes_included":     bool(o.get("taxes_included")),
                "shipping_cost":      _money(o.get("total_shipping_price_set", {}).get("shop_money", {}).get("amount") if isinstance(o.get("total_shipping_price_set"), dict) else o.get("shipping_cost")),
                "shipping_income":    _optional_cost(o.get("shipping_income")),
                "gift_card_sales":    gift_sold,
                "gift_card_refunded": gift_back,
                "gift_card_paid":     o.get("gift_card_paid"),
                "payment_fee":        o.get("payment_fee"),
                "item_count":         total_qty,
                "line_items":         items,
                "product_titles":     ", ".join(product_titles[:2]),
                "product_title":      product_titles[0] if product_titles else o.get("product_title", ""),
                "customer_email":     customer_email,
                "customer_id":        cust_cid,
                "customer_country":   o.get("customer_country") or billing.get("country_code") or shipping.get("country_code") or "UNKNOWN",
                "shipping_carrier":   o.get("shipping_carrier", "Unknown"),
                "tags":               o.get("tags", ""),
            })

        df = pd.DataFrame(records, columns=ORDER_COLUMNS)
        if df.empty:
            df["created_at"] = pd.to_datetime(df["created_at"], utc=True, errors="coerce")
            df["fulfilled_at"] = pd.to_datetime(df["fulfilled_at"], utc=True, errors="coerce")
            return df

        # Tarih dönüşümleri
        df["created_at"] = pd.to_datetime(df["created_at"], utc=True, errors="coerce")
        df["fulfilled_at"] = pd.to_datetime(df["fulfilled_at"], utc=True, errors="coerce")

        # Duplikat temizle
        df = df.drop_duplicates(subset=["order_id"])

        # Sıralama
        df = df.sort_values("created_at").reset_index(drop=True)

        return df

    @staticmethod
    def products_to_dataframe(raw_products: list[dict]) -> pd.DataFrame:
        """Ham ürün listesini DataFrame'e çevirir"""
        records = []
        for p in raw_products:
            variants = p.get("variants") or []
            if variants:
                for variant in variants:
                    title = p.get("title", "")
                    variant_title = variant.get("title")
                    if variant_title and variant_title != "Default Title":
                        title = f"{title} — {variant_title}"
                    records.append({
                        "product_id":    p.get("id"),
                        "variant_id":    variant.get("id"),
                        "title":         title,
                        "category":      p.get("category", p.get("product_type", "Uncategorized")),
                        "sku":           variant.get("sku") or p.get("sku", ""),
                        "price":         _money(variant.get("price") or p.get("price")),
                        "cost":          _optional_cost(variant.get("cost", p.get("cost_per_item"))),
                        "inventory":     int(variant.get("inventory_quantity", p.get("inventory_quantity", 0)) or 0),
                        "inventory_known": _stock_is_known(variant, p),
                        "on_sale": p.get("on_sale") is not False,
                        "gift_card": p.get("gift_card") is True,
                        "_shopify":      p.get("platform") == "shopify",
                        "image_url":     _product_image_url(p, variant),
                        "created_at":    p.get("created_at"),
                    })
            else:
                records.append({
                    "product_id":    p.get("id"),
                    "variant_id":    p.get("variant_id"),
                    "title":         p.get("title", ""),
                    "category":      p.get("category", p.get("product_type", "Uncategorized")),
                    "sku":           p.get("sku", ""),
                    "price":         _money(p.get("price")),
                    "cost":          _optional_cost(p.get("cost_per_item")),
                    "inventory":     int(p.get("inventory_quantity", 0) or 0),
                    "inventory_known": _stock_is_known(p),
                    "on_sale": p.get("on_sale") is not False,
                    "gift_card": p.get("gift_card") is True,
                    "_shopify":      False,
                    "image_url":     p.get("image_url") or _product_image_url(p),
                    "created_at":    p.get("created_at"),
                })

        codes = [str(r["sku"] or "").strip() for r in records]
        times = Counter(codes)
        for r, code in zip(records, codes):
            r["sku_shared"] = bool(r.pop("_shopify")) and bool(code) and times[code] > 1
        df = pd.DataFrame(records, columns=[c for c in PRODUCT_COLUMNS if c != "margin_pct"])
        if df.empty:
            df["created_at"] = pd.to_datetime(df["created_at"], utc=True, errors="coerce")
            df["margin_pct"] = pd.Series(dtype="float64")
            return df[PRODUCT_COLUMNS]
        df["created_at"] = pd.to_datetime(df["created_at"], utc=True, errors="coerce")
        df["margin_pct"] = np.where(
            df["price"] > 0,
            ((df["price"] - df["cost"]) / df["price"] * 100).round(1),
            0
        )
        return df[PRODUCT_COLUMNS]


# ─────────────────────────────────────────────
# METRİK HESAPLAMA MOTORu
# ─────────────────────────────────────────────

class MetricsEngine:
    """
    Operasyonel verimlilik metriklerini hesaplar.
    Endüstri Mühendisliği perspektifinden KPI analizi.
    """

    def __init__(self, orders_df: pd.DataFrame, products_df: pd.DataFrame):
        self.orders = orders_df.copy()
        self.products = products_df.copy()

    # ── 1. SİPARİŞ HAZIRLAMA SÜRESİ ─────────────────
    def order_fulfillment_time(self) -> dict:
        """
        Sipariş Hazırlama Süresi (Order Fulfillment Time)
        Formül: fulfilled_at - created_at (saat cinsinden)

        Hedef: <24 saat (Amazon etkisiyle müşteri beklentisi)
        Kritik: >72 saat = müşteri memnuniyeti riski
        """
        if self.orders.empty:
            return {
                "metric": "Order Fulfillment Time",
                "unit": "hours",
                "mean": 0,
                "median": 0,
                "p75": 0,
                "p95": 0,
                "max": 0,
                "orders_over_72h": 0,
                "orders_over_24h": 0,
                "total_fulfilled": 0,
                "fulfillment_hours_series": pd.DataFrame(columns=["order_id", "created_at", "fulfillment_hours"]),
                "status": "No orders synced",
                "risk": "Unknown",
            }

        fulfilled = self.orders[
            (self.orders["fulfillment_status"] == "fulfilled") &
            (self.orders["fulfilled_at"].notna())
        ].copy()

        fulfilled["fulfillment_hours"] = (
            fulfilled["fulfilled_at"] - fulfilled["created_at"]
        ).dt.total_seconds() / 3600

        # Negatif değerleri temizle (veri kalitesi sorunu)
        fulfilled = fulfilled[fulfilled["fulfillment_hours"] > 0]

        if fulfilled.empty:
            return {
                "metric": "Order Fulfillment Time",
                "unit": "hours",
                "mean": 0,
                "median": 0,
                "p75": 0,
                "p95": 0,
                "max": 0,
                "orders_over_72h": 0,
                "orders_over_24h": 0,
                "total_fulfilled": 0,
                "fulfillment_hours_series": fulfilled[["order_id", "created_at"]],
                "status": "Insufficient data",
                "risk": "Unknown",
            }

        stats = {
            "metric": "Order Fulfillment Time",
            "unit": "hours",
            "mean":   round(fulfilled["fulfillment_hours"].mean(), 1),
            "median": round(fulfilled["fulfillment_hours"].median(), 1),
            "p75":    round(fulfilled["fulfillment_hours"].quantile(0.75), 1),
            "p95":    round(fulfilled["fulfillment_hours"].quantile(0.95), 1),
            "max":    round(fulfilled["fulfillment_hours"].max(), 1),
            "orders_over_72h": int((fulfilled["fulfillment_hours"] > 72).sum()),
            "orders_over_24h": int((fulfilled["fulfillment_hours"] > 24).sum()),
            "total_fulfilled": len(fulfilled),
            "fulfillment_hours_series": fulfilled[["order_id", "created_at", "fulfillment_hours"]],
        }

        # Performans değerlendirmesi
        if stats["median"] <= 24:
            stats["status"] = "Good"
            stats["risk"] = "Low"
        elif stats["median"] <= 48:
            stats["status"] = "Watch"
            stats["risk"] = "Medium"
        else:
            stats["status"] = "Critical"
            stats["risk"] = "High"

        return stats

    # ── 2. STOK DEVİR HIZI ───────────────────────────
    def inventory_turnover(self, period_days: int = 90) -> dict:
        """
        Stok Devir Hızı (Inventory Turnover Rate)
        Formül: (Dönem Satış Adedi) / (Ortalama Stok)

        Yüksek = verimli stok yönetimi
        Düşük  = fazla stok / satılmayan ürün
        """
        if self.products.empty:
            empty = pd.DataFrame(columns=[
                "product_id", "variant_id", "title", "category", "sku", "price",
                "inventory", "image_url", "sold_units", "turnover_rate",
                "days_of_stock", "status",
            ])
            return {
                "metric": "Inventory Turnover",
                "period_days": period_days,
                "details": empty,
                "avg_turnover": 0,
                "critical_items": empty,
            }

        # Dönemsel satış adedi (iptal ve iadeler hariç)
        sales = self.orders[
            ~self.orders["fulfillment_status"].isin(["cancelled", "refunded"])
        ] if not self.orders.empty else self.orders

        # Ürün bazlı satış miktarı Shopify line item'larından hesaplanır.
        product_sales = {}
        for _, row in sales.iterrows():
            for item in row.get("line_items", []) or []:
                keys = [
                    ("variant", item.get("variant_id")),
                    ("product", item.get("product_id")),
                    ("title", item.get("title")),
                    ("sku", item.get("sku")),
                ]
                qty = kept_units(item)
                for kind, key in keys:
                    if key not in (None, ""):
                        product_sales[(kind, str(key))] = product_sales.get((kind, str(key)), 0) + qty

        results = []
        for _, prod in self.products.iterrows():
            total_sold = max(
                product_sales.get(("variant", str(prod.get("variant_id"))), 0),
                product_sales.get(("product", str(prod.get("product_id"))), 0),
                product_sales.get(("sku", str(prod.get("sku"))), 0),
                product_sales.get(("title", str(prod.get("title"))), 0),
            )
            avg_daily_sales = total_sold / max(period_days, 1)
            avg_inventory = max(prod["inventory"], 1)

            turnover = round(total_sold / avg_inventory, 2)
            days_of_stock = round(prod["inventory"] / avg_daily_sales, 0) if avg_daily_sales > 0 else 999

            results.append({
                "product_id":    prod["product_id"],
                "variant_id":    prod.get("variant_id"),
                "title":         prod["title"],
                "category":      prod["category"],
                "sku":           prod.get("sku", ""),
                "price":         prod.get("price", 0),
                "inventory":     prod["inventory"],
                "inventory_known": prod.get("inventory_known") != False,  # noqa: E712 (numpy bool)
                "on_shelf": prod.get("on_sale") != False and prod.get("gift_card") != True,  # noqa: E712 (numpy bools)
                "image_url":     prod.get("image_url", ""),
                "sold_units":    int(total_sold),
                "turnover_rate": turnover,
                "days_of_stock": days_of_stock,
                "status": (
                    "Unknown" if prod.get("inventory_known") == False else  # noqa: E712
                    "Critical stock" if prod["inventory"] < 10 else
                    "Low stock" if prod["inventory"] < 30 else
                    "Healthy"
                ),
            })

        df = pd.DataFrame(results).sort_values("turnover_rate", ascending=False)
        return {
            "metric": "Inventory Turnover",
            "period_days": period_days,
            "details": df,
            "avg_turnover": round(df["turnover_rate"].mean(), 2),
            "critical_items": df[(df["inventory"] < 10) & df["inventory_known"] & df["on_shelf"]],
        }

    # ── 3. DÖNÜŞÜM VE GELİR ANALİZİ ────────────────
    def revenue_metrics(self) -> dict:
        """Gelir ve sipariş bazlı metrikler"""
        if self.orders.empty:
            return {
                "metric": "Revenue Metrics",
                "total_revenue": 0,
                "total_orders": 0,
                "valid_orders": 0,
                "cancelled_orders": 0,
                "refunded_orders": 0,
                "partly_refunded_orders": 0,
                "aov": 0,
                "avg_items_per_order": 0,
                "cancellation_rate": 0,
                "refund_rate": 0,
                "daily_revenue_series": pd.Series(dtype="float64"),
            }

        valid = self.orders[~self.orders["fulfillment_status"].isin(["cancelled", "refunded"])]

        # The same sales as the profit figures: without the tax collected for the state, gift cards sold and the money given back.
        amounts = lambda key: pd.to_numeric(valid[key], errors="coerce") if key in valid.columns else pd.Series(np.nan, index=valid.index)
        tax = amounts("total_tax").fillna(0)
        gift, gift_back = amounts("gift_card_sales").fillna(0), amounts("gift_card_refunded").fillna(0)
        back = (amounts("refunded_amount").fillna(0) - (tax - amounts("current_tax").fillna(tax)) - gift_back).clip(lower=0)
        sales = (valid["total_price"] - tax - gift - back).clip(lower=0)
        part_back = int((amounts("refunded_amount").fillna(0) > 0).sum())  # money given back on orders that are still sales
        daily_revenue = sales.groupby(valid["created_at"].dt.date).sum()

        return {
            "metric": "Revenue Metrics",
            "total_revenue":     round(sales.sum(), 2),
            "total_orders":      len(self.orders),
            "valid_orders":      len(valid),
            "cancelled_orders":  len(self.orders[self.orders["fulfillment_status"] == "cancelled"]),
            "refunded_orders":   len(self.orders[self.orders["fulfillment_status"] == "refunded"]),
            "partly_refunded_orders": part_back,
            "aov":               round(sales.mean(), 2),  # Average Order Value
            "avg_items_per_order": round(valid["item_count"].mean(), 1),
            "cancellation_rate": round(len(self.orders[self.orders["fulfillment_status"] == "cancelled"]) / max(len(self.orders), 1) * 100, 1),
            "refund_rate":       round(len(self.orders[self.orders["fulfillment_status"] == "refunded"]) / max(len(self.orders), 1) * 100, 1),
            "daily_revenue_series": daily_revenue,
        }

    # ── 4. TAM ÖZET RAPORU ───────────────────────────
    def full_report(self) -> dict:
        """Tüm metrikleri tek seferde hesapla"""
        print("\n⚙️  Metrikler hesaplanıyor...\n")
        return {
            "fulfillment_time": self.order_fulfillment_time(),
            "inventory":        self.inventory_turnover(),
            "revenue":          self.revenue_metrics(),
            "generated_at":     datetime.now().isoformat(),
        }


# ─────────────────────────────────────────────
# ANA PIPELINE
# ─────────────────────────────────────────────

def run_pipeline(config: Optional[ShopifyConfig] = None) -> dict:
    """
    Tam veri pipeline'ını çalıştırır:
    1. Veri çek → 2. Temizle → 3. Metrikleri hesapla
    """
    if config is None:
        config = ShopifyConfig(use_mock=True, mock_order_count=200)

    # 1. Veri çekimi
    client = ShopifyClient(config)
    raw_orders = client.fetch_orders()
    raw_products = client.fetch_products()

    print(f"✅ {len(raw_orders)} sipariş, {len(raw_products)} ürün alındı.")

    # 2. Dönüştürme
    transformer = DataTransformer()
    orders_df   = transformer.orders_to_dataframe(raw_orders)
    products_df = transformer.products_to_dataframe(raw_products)

    print(f"✅ DataFrame oluşturuldu: orders{orders_df.shape}, products{products_df.shape}")

    # 3. Metrik hesaplama
    engine = MetricsEngine(orders_df, products_df)
    report = engine.full_report()

    report["orders_df"] = orders_df
    report["products_df"] = products_df
    report["source_platform"] = "shopify"
    report["source_mode"] = "demo" if config.use_mock else "live"
    report["record_counts"] = {
        "orders": int(len(orders_df)),
        "products": int(products_df["product_id"].nunique()),  # products as Shopify lists them, not their variants
    }

    return report


def run_shopify_live_pipeline(config: ShopifyConfig, allow_partial: bool = True) -> dict:
    """
    Review-safe Shopify live pipeline.

    Shopify review stores can have partial data, no orders, or a temporary
    protected-data restriction on orders. This keeps the app functional while
    still using every live object that Shopify allows the token to read.
    """
    if config.use_mock:
        return run_pipeline(config)

    client = ShopifyClient(config)
    warnings = []
    raw_orders = []
    raw_products = []

    # Three separate reads. One after another they cost the merchant the sum of all three.
    pages = ThreadPoolExecutor(max_workers=3, thread_name_prefix="shopify")
    orders_read, products_read, customers_read = (
        pages.submit(copy_context().run, fetch) for fetch in (client.fetch_orders, client.fetch_products, client.fetch_customers)
    )
    pages.shutdown(wait=False)

    try:
        raw_orders = orders_read.result()
    except requests.exceptions.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else 0
        if not allow_partial or status_code == 401:
            raise
        warnings.append({
            "resource": "orders",
            "status": status_code,
            "message": "Shopify did not allow order reads for this token; product and inventory data were still synced.",
        })

    try:
        raw_products = products_read.result()
    except requests.exceptions.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else 0
        if not allow_partial or status_code == 401:
            raise
        warnings.append({
            "resource": "products",
            "status": status_code,
            "message": "Shopify did not allow product reads for this token; order data was still synced.",
        })

    if not raw_orders and not raw_products and (not allow_partial or len(warnings) >= 2):
        raise RuntimeError(
            "Shopify returned zero orders and zero products for this install. "
            "Reinstall OPS permissions, then run the live sync again."
        )

    raw_customers: list[dict] = []
    try:
        raw_customers = customers_read.result()
    except Exception as exc:
        raw_customers = []
        client.customers_auth_ok = False
        client.customers_auth_error = str(exc)

    try:
        shop = client.fetch_shop()
    except Exception:
        shop = {}

    transformer = DataTransformer()
    orders_df = transformer.orders_to_dataframe(raw_orders)
    products_df = transformer.products_to_dataframe(raw_products)

    engine = MetricsEngine(orders_df, products_df)
    report = engine.full_report()
    report["shop"] = shop
    report["orders_df"] = orders_df
    report["products_df"] = products_df
    report["raw_customers"] = raw_customers
    report["customers_auth_ok"] = bool(client.customers_auth_ok)
    report["customers_auth_error"] = str(client.customers_auth_error or "")
    report["customers_read"] = client.customers_read
    report["source_platform"] = "shopify"
    report["source_mode"] = "live"
    report["record_counts"] = {
        "orders": int(len(orders_df)),
        "products": int(products_df["product_id"].nunique()),  # products as Shopify lists them, not their variants
    }
    report["sync_status"] = {
        "mode": "partial" if warnings or client.cut_short else "complete",
        "warnings": warnings,
        "cut_short": sorted(client.cut_short),
        "raw_counts": {
            "orders": int(len(raw_orders)),
            "products": int(len(raw_products)),
        },
    }
    return report


def run_woocommerce_pipeline(config: WooCommerceConfig) -> dict:
    """WooCommerce REST data pipeline using the same OPS metric engine."""
    client = WooCommerceClient(config)
    raw_orders = client.fetch_orders()
    raw_products = client.fetch_products()

    print(f"✅ WooCommerce: {len(raw_orders)} sipariş, {len(raw_products)} ürün alındı.")

    raw_customers: list[dict] = []
    try:
        raw_customers = client.fetch_customers()
    except Exception as exc:
        raw_customers = []
        client.customers_auth_ok = False
        client.customers_auth_error = str(exc)

    transformer = DataTransformer()
    orders_df = transformer.orders_to_dataframe(raw_orders)
    products_df = transformer.products_to_dataframe(raw_products)

    engine = MetricsEngine(orders_df, products_df)
    report = engine.full_report()
    report["orders_df"] = orders_df
    report["products_df"] = products_df
    report["raw_customers"] = raw_customers
    report["customers_auth_ok"] = bool(client.customers_auth_ok)
    report["customers_auth_error"] = str(client.customers_auth_error or "")
    report["source_platform"] = "woocommerce"
    report["source_mode"] = "demo" if config.use_mock else "live"
    report["record_counts"] = {
        "orders": int(len(orders_df)),
        "products": int(products_df["product_id"].nunique()),  # products as Shopify lists them, not their variants
    }
    return report


# ─────────────────────────────────────────────
# TEST / DEMO ÇIKTISI
# ─────────────────────────────────────────────

if __name__ == "__main__":
    from rich.console import Console
    from rich.table import Table
    from rich.panel import Panel
    from rich import box

    console = Console()

    console.print(Panel.fit(
        "🏭 [bold cyan]E-Ticaret Operasyonel Analiz Sistemi[/bold cyan]\n"
        "   Adım 1: Veri Katmanı Test",
        border_style="cyan"
    ))

    report = run_pipeline()

    # ── Fulfillment Özeti
    ft = report["fulfillment_time"]
    console.print(f"\n[bold yellow]📦 {ft['metric']}[/bold yellow]")
    console.print(f"  Ortalama : {ft['mean']} saat")
    console.print(f"  Medyan   : {ft['median']} saat  → Durum: {ft['status']}")
    console.print(f"  P95      : {ft['p95']} saat")
    console.print(f"  >72 saat : {ft['orders_over_72h']} sipariş (darboğaz riski)")

    # ── Stok Tablosu
    inv = report["inventory"]
    console.print(f"\n[bold yellow]📊 {inv['metric']} (Ortalama: {inv['avg_turnover']}x)[/bold yellow]")

    table = Table(box=box.SIMPLE)
    table.add_column("Ürün", style="white")
    table.add_column("Stok", justify="right")
    table.add_column("Devir Hızı", justify="right")
    table.add_column("Stok Günü", justify="right")
    table.add_column("Durum")

    for _, row in inv["details"].iterrows():
        table.add_row(
            row["title"][:30],
            str(row["inventory"]),
            f"{row['turnover_rate']}x",
            f"{row['days_of_stock']:.0f}g",
            row["status"],
        )
    console.print(table)

    # ── Gelir Özeti
    rev = report["revenue"]
    console.print(f"\n[bold yellow]💰 {rev['metric']}[/bold yellow]")
    console.print(f"  Toplam Gelir    : €{rev['total_revenue']:,.2f}")
    console.print(f"  Toplam Sipariş  : {rev['total_orders']}")
    console.print(f"  Ortalama Sepet  : €{rev['aov']:.2f}")
    console.print(f"  İptal Oranı     : %{rev['cancellation_rate']}")
    console.print(f"  İade Oranı      : %{rev['refund_rate']}")

    console.print(Panel.fit(
        "✅ [green]Adım 1 başarıyla tamamlandı![/green]\n"
        "   Sonraki: Adım 2 → AI Analiz Motoru (OpenAI entegrasyonu)",
        border_style="green"
    ))
