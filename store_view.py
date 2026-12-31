"""Several Shopify stores in one set of figures.

Every store keeps its own currency, products and costs. Here they are brought into the workspace's one currency and told apart
where two stores use the same product code. What cannot be converted is left out and named, never added as if it were one currency."""
from __future__ import annotations

from datetime import date
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd

import fx_rates

ALL_STORES = "*"  # a cost or setting saved for the whole workspace, in the currency of its row
DEFAULTS_KEY = "__STORE_DEFAULTS__"


def is_store_name(value: Any) -> bool:
    """False for a joined label such as "a.myshopify.com + Trendyol (12)", which names no single store."""
    text = str(value or "").strip()
    return bool(text) and text != ALL_STORES and not any(c in text for c in " +()")


def in_currency(orders: Optional[pd.DataFrame], products: Optional[pd.DataFrame], customers: List[Dict[str, Any]], have: str, need: str,
                fx: fx_rates.Rate = fx_rates.rate) -> Tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], List[Dict[str, Any]], int]:
    """One store's data in the workspace's currency, and how many orders had no rate and are left out."""
    if not have or not need or have == need:
        return orders, products, customers, 0
    left_out = 0
    if products is not None and not products.empty:
        products = fx_rates.convert_products(products, have, need, fx)
    if orders is not None and not orders.empty:
        orders, left_out = fx_rates.convert_orders(orders, have, need, fx)
    today = fx(have, need, date.today())
    if today is None:
        return orders, products, [], left_out  # what they spent cannot be stated in this currency
    return orders, products, [{**c, "total_spent": float(c.get("total_spent") or 0) * today} for c in customers if isinstance(c, dict)], left_out


def _variants(products: Optional[pd.DataFrame]) -> List[Tuple[str, str]]:
    if products is None or products.empty or "sku" not in products.columns:
        return []
    return [(str(p.get("sku") or "").strip(), str(p.get("variant_id") or p.get("product_id") or "").strip()) for p in products.to_dict("records")]


def tell_apart(frames: Dict[str, Optional[pd.DataFrame]]) -> Dict[str, Optional[pd.DataFrame]]:
    """A code used by two stores names two products: each has its own stock and price."""
    used: Dict[str, set] = {}
    for shop, frame in frames.items():
        for code, _ in _variants(frame):
            if code:
                used.setdefault(code, set()).add(shop)
    twice = {code for code, shops in used.items() if len(shops) > 1}
    if not twice:
        return frames
    out: Dict[str, Optional[pd.DataFrame]] = {}
    for shop, frame in frames.items():
        if frame is not None and not frame.empty and "sku" in frame.columns:
            frame = frame.copy()
            shared = frame["sku_shared"] if "sku_shared" in frame.columns else [False] * len(frame)
            frame["sku_shared"] = [str(code or "").strip() in twice or old is True or str(old) == "True" for code, old in zip(frame["sku"], shared)]
        out[shop] = frame
    return out


def costs(rows: List[Dict[str, Any]], frames: Dict[str, Optional[pd.DataFrame]], currencies: Dict[str, str], base: str,
          fx: fx_rates.Rate = fx_rates.rate) -> List[Dict[str, Any]]:
    """The product costs and settings that count for the stores on screen, in `base`. The latest entry comes last and wins.

    A cost whose currency has no rate is left out: the product then shows an estimated cost, not a wrong one."""
    def money(row: Dict[str, Any], have: str) -> Optional[Dict[str, Any]]:
        have = fx_rates.code(have)
        if not have or not base or have == base:
            return row
        factor = fx(have, base, date.today())
        if factor is None:
            return None
        return {**row, "currency": base, **{k: float(row[k]) * factor for k in ("unit_cost", "shipping_per_order", "gateway_fee_fixed") if row.get(k) is not None}}

    here = {shop: _variants(frame) for shop, frame in frames.items()}
    split = {code for frame in frames.values() if frame is not None and not frame.empty and "sku_shared" in frame.columns
             for code, shared in zip(frame["sku"], frame["sku_shared"]) if shared is True or str(shared) == "True"}
    out: List[Dict[str, Any]] = []
    for row in rows:
        shop, key = str(row.get("shop_domain") or "").strip(), str(row.get("sku_key") or "").strip()
        if key.startswith("__") and key != DEFAULTS_KEY:
            out.append(row)
            continue
        if shop in frames:
            row = money(row, currencies.get(shop, ""))
        elif shop == ALL_STORES:
            row = money(row, str(row.get("currency") or ""))
        elif is_store_name(shop):
            continue  # belongs to a store that is not on screen
        if row is None:
            continue
        code, _, variant = key.rpartition("#")
        if code and code not in split and any(v == (code, variant) for vs in here.values() for v in vs):
            out.append({**row, "sku_key": code})  # saved while two stores were on screen, now only one is
        elif shop in frames and key in split:
            out += [{**row, "sku_key": f"{key[:80]}#{v}"[:120]} for c, v in here[shop] if c == key]
        else:
            out.append(row)
    return sorted(out, key=lambda r: str(r.get("updated_at") or "")[:26])
