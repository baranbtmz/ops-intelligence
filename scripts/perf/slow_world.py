"""Give the isolated QA server the waiting times of the real one, so speed can be measured without touching production.

Used by local_qa_harness.py when OPS_QA_PERF is set. Sign-in and /auth/me run the product's own code here.
  OPS_QA_DB_DELAY_MS    one trip to the database
  OPS_QA_RTT_MS         one round trip between the visitor and the API
  OPS_QA_SHOP_DELAY_MS  downloading a store's orders from Shopify
"""
from __future__ import annotations

import asyncio
import os
import time


def _ms(name: str, default: float) -> float:
    return float(os.environ.get(name) or default) / 1000


class RoundTrip:
    def __init__(self, app, seconds: float):
        self.app, self.seconds = app, seconds

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            await asyncio.sleep(self.seconds)
        await self.app(scope, receive, send)


def install(main, ops_demo, db, shop: str, email: str, password: str, real_frames, overrides) -> None:
    main.app.router.routes[:] = [r for r in main.app.router.routes if getattr(r, "endpoint", None) not in overrides]
    row = db.table("users").select("*").eq("email", email).execute().data[0]
    stores = [{**s, "access_token": "qa-token", "token_expires_at": time.time() + 86400, "scope": "read_orders,read_products,read_customers"} for s in row["stores"]]
    db.table("users").update({"password_hash": main.hash_password(password), "stores": stores}).eq("email", email).execute()

    shop_delay = _ms("OPS_QA_SHOP_DELAY_MS", 1200)
    downloads = {"n": 0}

    def pipeline(config, allow_partial=True):
        downloads["n"] += 1
        time.sleep(shop_delay)
        orders, products = ops_demo.sample_frames("shopify")
        return {"orders_df": orders, "products_df": products, "raw_customers": [], "customers_auth_ok": True, "customers_auth_error": ""}

    main.run_shopify_live_pipeline = pipeline
    main._get_live_shopify_dfs = real_frames

    @main.app.get("/qa/counters")
    def counters():
        return {"db_calls": db.calls, "shop_downloads": downloads["n"]}

    @main.app.post("/qa/cold")
    def cold():
        main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
        return {"ok": True}

    main.app.add_middleware(RoundTrip, seconds=_ms("OPS_QA_RTT_MS", 0))
    db.delay_s = _ms("OPS_QA_DB_DELAY_MS", 0)
