"""An invented company for the founder panel's browser tests. Every name and address here is made up."""
from datetime import datetime, timedelta, timezone

import ops_circle
import ops_hq_founder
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
    # One customer left twelve days ago.
    stripe["musteri22@magaza-22.com.tr"] = {"plan": "starter", "status": "canceled", "cancel_at_period_end": False, "created_at": ago(150), "current_period_end": ago(12), "monthly_usd": 19.0, "canceled_at": ago(12)}
    day = lambda d: (now - timedelta(days=d)).strftime("%Y-%m-%d")
    for i, age in enumerate(DAYS):  # usage has been recorded for 75 days; every third account never came back
        if i % 3 != 2:
            ops_hq_v2.state_put(db, f"musteri{i}@magaza-{i}.com.tr", ops_hq_founder.ACTIVITY_KEY, sorted(day(d) for d in range(i % 5, min(age, 75) + 1, 4)))
    for i in range(240):
        for depth, event in enumerate(("homepage_visit", "demo_interaction", "homepage_to_register_click", "pricing_view", "auth_register_view", "register_completed")):
            if i % (1, 3, 4, 5, 6, 12)[depth] == 0:
                db.table("hq_funnel_events").insert({"session_id": f"seed-{i}", "event": event, "day": day(i % 60)}).execute()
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
    seed_circle(db, ago)
    ops_hq_v2.state_put(db, ops_hq_v2.HQ_STATE_OWNER, "hq_mrr_history", {(now - timedelta(days=d)).strftime("%Y-%m-%d"): {"mrr_usd": 180 + (30 - d) * 6, "paying": 4, "accounts": 30} for d in range(30, 0, -1)})
    return lambda: stripe


def seed_circle(db, ago):
    """Community content waiting for the founder: reports, an appeal and paid, waiting and reversed rewards."""
    mail = lambda i: f"musteri{i}@magaza-{i}.com.tr"
    handle = lambda i: ops_circle._default_circle_handle(mail(i))
    put = lambda table, **row: db.table(table).insert(row).execute()
    for i in (2, 5, 9):
        put("ops_circle_profiles", user_email=mail(i), display_name=f"OPS Üyesi {i}", handle=handle(i), sector="Genel E-Ticaret", created_at=ago(40), updated_at=ago(40))
    put("ops_circle_posts", id="qa-post-ad", user_email=mail(2), author_name="OPS Üyesi 2", author_handle=handle(2), sector="Genel E-Ticaret", title="Takipçi satışı", body="Uygun fiyata takipçi. Profilimden yazın, bugün indirim var.", kind="lesson", status="hidden", created_at=ago(2))
    put("ops_circle_comments", id="qa-comment-1", post_id="qa-post-ad", user_email=mail(5), author_name="OPS Üyesi 5", author_handle=handle(5), body="<img src=x onerror=window.__xss=1> Bu saçmalığı kim yazıyor?", status="visible", created_at=ago(1))
    question = db.table("community_questions").insert({"author_email": mail(9), "author_name": "OPS Üyesi 9", "title": "En ucuz kargo hangisi?", "body": "Küçük paketlerde hangi firmayı kullanıyorsunuz?"}).execute().data[0]
    for target, who, reason in (("post:qa-post-ad", (5, 9, 12), "Reklam"), ("comment:qa-comment-1", (9,), "Hakaret"), (f"question:{question['id']}", (2,), "Konu dışı"), ("post:qa-silindi", (6,), "Reklam")):
        for i in who:
            put("feedback_submissions", user_email=mail(i), user_name="", kind="feedback", category="moderation", task_id=f"report:{target}", title="İçerik Bildirimi", message=reason, created_at=ago(1))
    put("feedback_submissions", user_email=mail(6), user_name="", kind="task", category="mission", task_id="mt_layout_template", title="Sabah düzeni", message="Güne siparişlerle başlıyorum, sonra biten ürünlere bakıyorum.", peer_status="rejected", created_at=ago(4))
    ops_hq_v2.state_put(db, mail(6), "mission_appeals", [{"task_id": "mt_layout_template", "reason": "Yanıtım kendi düzenimi anlatıyordu, neden yetersiz bulunduğunu anlamadım.", "status": "pending_review", "at": ago(1)}])
    for k, (i, amount, reason, status, note) in enumerate(((6, 5, "mission", "applied", ""), (9, 2, "review", "applied", ""), (12, 5, "answer", "queued", ""), (5, 10, "clone", "reversed", "Kendi ikinci hesabıyla kullanmış"), (2, 1, "memory", "applied", ""),
                                                                    (9, 5, "mission_peer", "applied", ""), (12, 2, "review", "applied", ""), (6, 2, "review", "applied", ""), (9, 1, "memory", "applied", ""), (2, 5, "mission", "applied", ""))):
        put("ops_reward_ledger", id=f"qa-reward-{k}", user_email=mail(i), amount=amount, reason=reason, status=status, note=note, created_at=ago(k / 3), updated_at=ago(k / 3))
    # Patterns worth a look: two members rewarding each other, and one text sent in by two members.
    for k, (i, other) in enumerate(((9, 12), (12, 9), (9, 12))):
        put("ops_reward_ledger", id=f"qa-reward-pair-{k}", user_email=mail(i), amount=2, reason="review", counterpart=mail(other), status="applied", note="", created_at=ago(6 + k), updated_at=ago(6 + k))
    for i in (2, 9):
        put("feedback_submissions", user_email=mail(i), user_name="", kind="task", category="mission", task_id="mt_layout_template", title="Sabah düzeni", message="Her sabah önce kargo bekleyenlere, sonra iadelere bakıyorum.", peer_status="approved", created_at=ago(5))
    put("ops_circle_audit", id="qa-audit-1", actor="qa", action="reward_reversed", target="qa-reward-3", note="Kendi ikinci hesabıyla kullanmış", created_at=ago(1))
