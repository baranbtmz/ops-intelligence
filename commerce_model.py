"""
Platform-agnostic internal commerce data model for OPS Intelligence.

Shopify-first commercial strategy, normalized internal schema so Shopify,
WooCommerce, CSV uploads, and future marketplace connectors map to one
deterministic data contract without duplicating financial math.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional


def _to_float(val: Any, default: Optional[float] = 0.0) -> Optional[float]:
    if val is None or val == "":
        return default
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _to_int(val: Any, default: int = 0) -> int:
    if val is None or val == "":
        return default
    try:
        return int(float(val))
    except (TypeError, ValueError):
        return default


def _clean_currency(val: Any, fallback: str = "USD") -> str:
    code = str(val or fallback).strip().upper()
    return code[:6] or fallback


@dataclass
class NormalizedLineItem:
    sku: str
    title: str
    quantity: int
    unit_price: float
    discount_amount: float = 0.0
    unit_cost: Optional[float] = None  # None preserves "unknown cost" semantics (never treat unknown as 0)
    cost_known: bool = False

    def __post_init__(self) -> None:
        if self.unit_cost is not None:
            self.cost_known = True


@dataclass
class NormalizedOrder:
    order_id: str
    order_number: str
    platform: str
    shop_domain: str
    created_at: str
    currency: str
    gross_amount: float
    subtotal_amount: float
    discount_amount: float
    shipping_amount: float
    tax_amount: float
    refund_amount: float
    net_revenue: float
    financial_status: str
    fulfillment_status: str
    customer_key: str
    line_items: List[NormalizedLineItem] = field(default_factory=list)


@dataclass
class NormalizedProduct:
    product_id: str
    sku: str
    title: str
    platform: str
    price: float
    unit_cost: Optional[float]
    cost_known: bool
    inventory_quantity: int
    currency: str
    status: str = "active"


@dataclass
class NormalizedCustomer:
    customer_id: str
    display_label: str
    orders_count: int
    total_spent: float
    currency: str
    first_order_at: str = ""
    last_order_at: str = ""


@dataclass
class NormalizedChannelSnapshot:
    platform: str
    shop_domain: str
    currency: str
    synced_at: str
    data_freshness_seconds: int
    orders: List[NormalizedOrder] = field(default_factory=list)
    products: List[NormalizedProduct] = field(default_factory=list)
    customers: List[NormalizedCustomer] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "platform": self.platform,
            "shop_domain": self.shop_domain,
            "currency": self.currency,
            "synced_at": self.synced_at,
            "data_freshness_seconds": self.data_freshness_seconds,
            "counts": {
                "orders": len(self.orders),
                "products": len(self.products),
                "customers": len(self.customers),
            },
            "orders": [asdict(o) for o in self.orders],
            "products": [asdict(p) for p in self.products],
            "customers": [asdict(c) for c in self.customers],
            "warnings": list(self.warnings),
        }


def normalize_shopify_order(raw: Dict[str, Any], shop_domain: str, fallback_currency: str = "USD") -> NormalizedOrder:
    gross = _to_float(raw.get("total_price"), 0.0) or 0.0
    subtotal = _to_float(raw.get("subtotal_price"), gross) or 0.0
    discount = _to_float(raw.get("total_discounts"), max(0.0, subtotal - gross)) or 0.0
    shipping = _to_float(raw.get("shipping_price", raw.get("total_shipping")), 0.0) or 0.0
    tax = _to_float(raw.get("total_tax"), 0.0) or 0.0
    refund = _to_float(raw.get("refund_amount", raw.get("total_refunded")), 0.0) or 0.0
    net_revenue = round(max(0.0, gross - refund), 2)

    items: List[NormalizedLineItem] = []
    for li in (raw.get("line_items") or []):
        if not isinstance(li, dict):
            continue
        raw_cost = li.get("unit_cost") if li.get("unit_cost") is not None else li.get("cost")
        parsed_cost = _to_float(raw_cost, None)
        items.append(
            NormalizedLineItem(
                sku=str(li.get("sku") or li.get("title") or "UNKNOWN-SKU")[:120],
                title=str(li.get("title") or "Item")[:180],
                quantity=max(0, _to_int(li.get("quantity"), 1)),
                unit_price=_to_float(li.get("price"), 0.0) or 0.0,
                discount_amount=_to_float(li.get("discount_amount"), 0.0) or 0.0,
                unit_cost=parsed_cost,
                cost_known=(parsed_cost is not None),
            )
        )

    cust_key = str(raw.get("customer_email") or raw.get("email") or raw.get("customer_id") or "").strip()
    return NormalizedOrder(
        order_id=str(raw.get("order_id") or raw.get("id") or ""),
        order_number=str(raw.get("order_number") or raw.get("name") or raw.get("order_id") or ""),
        platform="shopify",
        shop_domain=shop_domain,
        created_at=str(raw.get("created_at") or ""),
        currency=_clean_currency(raw.get("currency"), fallback_currency),
        gross_amount=round(gross, 2),
        subtotal_amount=round(subtotal, 2),
        discount_amount=round(discount, 2),
        shipping_amount=round(shipping, 2),
        tax_amount=round(tax, 2),
        refund_amount=round(refund, 2),
        net_revenue=net_revenue,
        financial_status=str(raw.get("financial_status") or "unknown").lower(),
        fulfillment_status=str(raw.get("fulfillment_status") or "unknown").lower(),
        customer_key=cust_key,
        line_items=items,
    )


def normalize_shopify_product(raw: Dict[str, Any], fallback_currency: str = "USD") -> NormalizedProduct:
    raw_cost = raw.get("cost") if raw.get("cost") is not None else raw.get("unit_cost")
    parsed_cost = _to_float(raw_cost, None)
    return NormalizedProduct(
        product_id=str(raw.get("product_id") or raw.get("id") or ""),
        sku=str(raw.get("sku") or raw.get("title") or "UNKNOWN-SKU")[:120],
        title=str(raw.get("title") or "Product")[:180],
        platform="shopify",
        price=round(_to_float(raw.get("price"), 0.0) or 0.0, 2),
        unit_cost=parsed_cost,
        cost_known=(parsed_cost is not None),
        inventory_quantity=_to_int(raw.get("inventory_quantity", raw.get("total_inventory")), 0),
        currency=_clean_currency(raw.get("currency"), fallback_currency),
        status=str(raw.get("status") or "active").lower(),
    )


def normalize_generic_row(raw: Dict[str, Any], platform: str = "csv", shop_domain: str = "manual", fallback_currency: str = "USD") -> NormalizedOrder:
    gross = _to_float(raw.get("total_price", raw.get("total", raw.get("revenue"))), 0.0) or 0.0
    discount = _to_float(raw.get("discount", raw.get("total_discounts")), 0.0) or 0.0
    shipping = _to_float(raw.get("shipping", raw.get("shipping_price")), 0.0) or 0.0
    tax = _to_float(raw.get("tax", raw.get("total_tax")), 0.0) or 0.0
    refund = _to_float(raw.get("refund", raw.get("refund_amount")), 0.0) or 0.0
    return NormalizedOrder(
        order_id=str(raw.get("order_id") or raw.get("id") or ""),
        order_number=str(raw.get("order_number") or raw.get("name") or raw.get("id") or ""),
        platform=str(platform or "csv").lower(),
        shop_domain=shop_domain,
        created_at=str(raw.get("created_at") or raw.get("date") or ""),
        currency=_clean_currency(raw.get("currency"), fallback_currency),
        gross_amount=round(gross, 2),
        subtotal_amount=round(_to_float(raw.get("subtotal"), gross) or 0.0, 2),
        discount_amount=round(discount, 2),
        shipping_amount=round(shipping, 2),
        tax_amount=round(tax, 2),
        refund_amount=round(refund, 2),
        net_revenue=round(max(0.0, gross - refund), 2),
        financial_status=str(raw.get("financial_status") or raw.get("status") or "paid").lower(),
        fulfillment_status=str(raw.get("fulfillment_status") or "fulfilled").lower(),
        customer_key=str(raw.get("customer_email") or raw.get("customer_id") or "").strip(),
    )


def build_channel_snapshot(
    *,
    platform: str,
    shop_domain: str,
    currency: str,
    raw_orders: Optional[List[Dict[str, Any]]] = None,
    raw_products: Optional[List[Dict[str, Any]]] = None,
    raw_customers: Optional[List[Dict[str, Any]]] = None,
    freshness_seconds: int = 0,
    warnings: Optional[List[str]] = None,
) -> NormalizedChannelSnapshot:
    plat = (platform or "shopify").strip().lower()
    orders: List[NormalizedOrder] = []
    for r in (raw_orders or []):
        if not isinstance(r, dict):
            continue
        if plat == "shopify":
            orders.append(normalize_shopify_order(r, shop_domain, currency))
        else:
            orders.append(normalize_generic_row(r, plat, shop_domain, currency))

    products: List[NormalizedProduct] = []
    for p in (raw_products or []):
        if not isinstance(p, dict):
            continue
        if plat == "shopify":
            products.append(normalize_shopify_product(p, currency))
        else:
            raw_c = p.get("cost") if p.get("cost") is not None else p.get("unit_cost")
            pc = _to_float(raw_c, None)
            products.append(
                NormalizedProduct(
                    product_id=str(p.get("product_id") or p.get("id") or ""),
                    sku=str(p.get("sku") or p.get("title") or "UNKNOWN-SKU")[:120],
                    title=str(p.get("title") or "Product")[:180],
                    platform=plat,
                    price=round(_to_float(p.get("price"), 0.0) or 0.0, 2),
                    unit_cost=pc,
                    cost_known=(pc is not None),
                    inventory_quantity=_to_int(p.get("inventory_quantity", p.get("stock")), 0),
                    currency=_clean_currency(p.get("currency"), currency),
                )
            )

    customers: List[NormalizedCustomer] = []
    for c in (raw_customers or []):
        if not isinstance(c, dict):
            continue
        amt = c.get("amountSpent", {}).get("amount") if isinstance(c.get("amountSpent"), dict) else c.get("total_spent", 0)
        customers.append(
            NormalizedCustomer(
                customer_id=str(c.get("legacyResourceId") or c.get("id") or ""),
                display_label=str(c.get("email") or c.get("displayName") or c.get("id") or "Customer"),
                orders_count=_to_int(c.get("numberOfOrders", c.get("orders_count")), 0),
                total_spent=round(_to_float(amt, 0.0) or 0.0, 2),
                currency=_clean_currency(c.get("currency"), currency),
                first_order_at=str(c.get("createdAt") or c.get("first_order_at") or ""),
                last_order_at=str(c.get("last_order_at") or ""),
            )
        )

    return NormalizedChannelSnapshot(
        platform=plat,
        shop_domain=shop_domain,
        currency=_clean_currency(currency),
        synced_at=datetime.now(timezone.utc).isoformat(),
        data_freshness_seconds=max(0, int(freshness_seconds)),
        orders=orders,
        products=products,
        customers=customers,
        warnings=list(warnings or []),
    )


def fmt_num(v: Any, lang: str, digits: Optional[int] = None) -> str:
    """Number for a sentence: 62.410 in Turkish/German, 62,410 in English; decimals only where they matter."""
    if digits is None:
        digits = 0 if abs(float(v or 0)) >= 100 or float(v or 0) == int(float(v or 0)) else 2
    return _num(v, lang, digits)


def fmt_sum(v: Any, lang: str) -> str:
    """A measured amount for a sentence, with its cents. The screen converts it into the shown currency: a figure
    rounded to whole dollars first would differ from the card beside it by up to half a dollar at that rate."""
    n = round(float(v or 0), 2)
    return _num(n, lang, 0 if n == int(n) else 2)


def _num(v: Any, lang: str, digits: int = 0) -> str:
    s = f"{float(v or 0):,.{digits}f}"
    return s if lang == "en" else s.replace(",", "\0").replace(".", ",").replace("\0", ".")


def order_count(pnl: Dict[str, Any], lang: str) -> str:
    """'3' while every order counts as a sale, otherwise '3 (2 not refunded)': all orders the store holds, then those in the sales."""
    kept = int((pnl or {}).get("orders") or 0)
    total = int((pnl or {}).get("total_orders") or kept)
    word = {"en": "not refunded", "de": "nicht erstattet"}.get(lang, "iade edilmemiş")
    return fmt_num(total, lang) if total <= kept else f"{fmt_num(total, lang)} ({fmt_num(kept, lang)} {word})"
