"""An invented company for the founder panel's browser tests. Every name and address here is made up."""
from datetime import datetime, timedelta, timezone

import ops_hq_v2

NAMES = ("Lale Atölye", "Kuzey Kahve", "Mavi Defter", "Ada Seramik", "Çınar Deri", "Pera Mum", "Nar Kozmetik", "Yosun Outdoor", "Defne Sabun", "Tuna Bisiklet",
         "Koza İpek", "Rüzgâr Spor", "Sade Mutfak", "Poyraz Çay", "Ilgın Takı", "Bahar Çiçek", "Toprak Saksı", "Deniz Havlu", "Zeytin Dalı", "Gece Lambası",
         "Kırlangıç Oyuncak", "Ayaz Mont", "Pamuk Bebek", "Meşe Mobilya", "Fener Kitap", "Söğüt Kalem", "Işık Optik", "Dere Balıkçılık", "Vadi Bal", "Kum Saati",
         "Yelken Çanta", "Hisar Bakır", "Orman Doğa", "Su Terazisi")
DAYS = (3, 6, 9, 14, 17, 21, 25, 28, 34, 39, 46, 55, 62, 70, 84, 95, 101, 118, 126, 140, 152, 167, 181, 199, 215, 230, 244, 262, 275, 290, 301, 315, 322, 330)
PAID = {1: "growth", 4: "starter", 8: "growth", 10: "scale", 13: "growth", 16: "starter", 19: "growth", 23: "scale", 26: "growth", 30: "starter"}


def seed(db, founder: str):
    """Fills the database and returns the stand-in for the Stripe lookup."""
    now = datetime.now(timezone.utc)
    ago = lambda d: (now - timedelta(days=d)).isoformat()
    stripe = {}
    rows = [{"email": founder, "name": "QA Founder", "plan": "scale", "created_at": ago(400)}, {"email": "deneme@example.com", "name": "Deneme", "plan": "scale", "created_at": ago(20)}]
    for i, (name, days) in enumerate(zip(NAMES, DAYS)):
        email, plan = f"musteri{i}@magaza-{i}.com.tr", PAID.get(i, "free")
        stores = [] if i % 4 == 3 else [{"platform": "shopify", "domain": f"magaza-{i}.myshopify.com", "status": "connected", "scope": "read_customers,read_orders,read_products", "updated_at": ago(i % 3)}]
        if plan != "free" and i % 2:
            stripe[email] = {"plan": plan, "status": "active", "cancel_at_period_end": i == 19, "created_at": ago(max(1, days - 4)), "current_period_end": ago(-12), "monthly_usd": {"starter": 19.0, "growth": 49.0, "scale": 99.0}[plan], "canceled_at": None}
            if i == 13:
                stripe[email]["status"] = "past_due"
        elif plan != "free" and i != 30 and stores:
            stores[0].update(billing_provider="shopify", billing_plan=plan, billing_status="active", billing_updated_at=ago(max(1, days - 6)))
        rows.append({"email": email, "name": name, "plan": plan, "created_at": ago(days), "stores": stores, "analyses_this_month": 0 if i % 3 == 2 or not stores else 4 + i % 9,
                     "last_analysis": ago(i % 5) if stores and i % 3 != 2 else None, "referred_by": "OPS-LALE" if i in (6, 12, 20) else None})
    for row in rows:
        db.table("users").insert(row).execute()
    for i, channel, error in ((1, "trendyol", ""), (8, "etsy", ""), (10, "amazon", "Amazon anahtarının süresi doldu")):
        db.table("marketplace_connections").insert({"user_email": f"musteri{i}@magaza-{i}.com.tr", "channel": channel, "store_label": NAMES[i], "store_identifier": f"{channel}-{i}",
                                                    "last_orders_count": 120 + i, "last_products_count": 40 + i, "last_error": error, "last_synced_at": ago(0)}).execute()
    db.table("refund_requests").insert({"user_email": "musteri16@magaza-16.com.tr", "amount": 19, "reason": "Mağazamı kapatıyorum"}).execute()
    db.table("feedback_submissions").insert({"user_email": "musteri8@magaza-8.com.tr", "user_name": NAMES[8], "title": "Kargo maliyeti", "message": "Kargo firmasına göre ayrı maliyet girebilmek isterim.", "rating": 4}).execute()
    # A name that would run as code if the panel forgot to escape it.
    db.table("feedback_submissions").insert({"user_email": "musteri0@magaza-0.com.tr", "user_name": "<img src=x onerror=window.__xss=1>", "title": "<b>deneme</b>", "message": "Teşekkürler", "rating": 5}).execute()
    for i in range(24):
        for feature, inp, out in (("ask_ops", 5200, 900), ("assistant", 9100, 700), ("invoice", 2400, 500)):
            db.table("ai_usage_events").insert({"id": f"seed-{i}-{feature}", "day": (now - timedelta(days=i)).strftime("%Y-%m-%d"), "feature": feature, "model": "gpt-4o-mini",
                                                "input_tokens": inp * (12 + i % 7) * 10, "cached_tokens": 0, "output_tokens": out * (12 + i % 5) * 10}).execute()
    ops_hq_v2.state_put(db, ops_hq_v2.HQ_STATE_OWNER, "hq_mrr_history", {(now - timedelta(days=d)).strftime("%Y-%m-%d"): {"mrr_usd": 180 + (30 - d) * 6, "paying": 4, "accounts": 30} for d in range(30, 0, -1)})
    return lambda: stripe
