"""Isolated interactive demo workspaces (EXP24 / Issue #20).

A demo visitor gets a private in-memory database with the same interface as the real one, seeded with a sample
store. Every screen then runs the production code path, so the demo cannot drift from the product, and a demo
token has no way to reach a real merchant's rows. Orders are generated, never copied from a customer."""
from __future__ import annotations

import copy
import random
import re
import secrets
import threading
import uuid
from contextvars import ContextVar
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from typing import Any, Callable, Dict, List, Optional

import tax_model

DEMO_EMAIL_SUFFIX = "@ops-demo.local"
DEMO_SHOP_DOMAIN = "aurellia-demo.example"
DEMO_SHOP_NAME = "Aurellia Atelier (Örnek Mağaza)"
STATE_KEY = "demo_workspace"
MAX_ROWS_PER_TABLE = 300
MAX_TEXT = 4000
MAX_LIVE_WORKSPACES = 500  # oldest idle ones leave process memory; their stored copy stays
EXPIRE_DAYS = 14

_LOCK = threading.RLock()
_DEMO_WORKSPACES: Dict[str, Dict[str, Any]] = {}
current_demo_email: ContextVar[str] = ContextVar("ops_current_demo_email", default="")


class DemoLimitError(Exception):
    """A demo workspace is full."""


def is_demo_email(email: Optional[str]) -> bool:
    return bool(email and str(email).lower().strip().endswith(DEMO_EMAIL_SUFFIX))


# ── Requests a demo token may not make: they would reach another company or a real person ──────────
_BLOCKED = [(m, re.compile(p)) for m, p in (
    ("*", r"^/(admin|ops-hq)(/|$)"),
    ("*", r"^/payments/"),
    ("*", r"^/shopify/(connect|callback|app|billing)"),
    ("*", r"^/ads/(meta|google|tiktok)/(login|connect|sync|disconnect|callback)"),
    ("*", r"^/analysis/run$"),
    ("*", r"^/ai/ask$"),
    ("POST", r"^/marketplaces/"),
    ("DELETE", r"^/marketplaces/"),
    ("POST", r"^/(digest/send-now|alerts/dispatch|finance/scan-invoice|referrals/claim|team/invite)$"),
    ("POST", r"^/cobuild/automations/evaluate$"),
    ("PUT", r"^/user/plan$"),
)]


def is_blocked(method: str, path: str) -> bool:
    return any(m in ("*", method.upper()) and rx.search(path) for m, rx in _BLOCKED)


# ── Sample store ───────────────────────────────────────────────────────────────────────────────────
# sku, title, category, price, unit cost (None = not entered yet), stock, popularity
PRODUCTS = [
    ("AUR-SERUM-30", "Peptit Serum 30 ml", "Cilt Bakımı", 690.0, 195.0, 21, 26),
    ("AUR-CREAM-50", "Seramid Bariyer Kremi", "Cilt Bakımı", 540.0, 168.0, 162, 20),
    ("AUR-CLEANSER", "Amino Jel Temizleyici", "Cilt Bakımı", 380.0, 112.0, 12, 17),
    ("AUR-SPF-50", "Mineral Güneş Kremi SPF 50", "Güneş", 460.0, 154.0, 240, 14),
    ("AUR-MIST-100", "Gül Suyu Tonik", "Cilt Bakımı", 310.0, 126.0, 180, 9),
    ("AUR-GUA-TOOL", "Obsidyen Gua Sha", "Aksesuar", 290.0, 212.0, 95, 6),
    ("AUR-MASK-SET", "Gece Maskesi Seti", "Set", 720.0, None, 64, 5),
    ("AUR-LIP-BALM", "Shea Dudak Balmı", "Aksesuar", 145.0, 38.0, 0, 3),
]
_MONTH_FACTOR = [0.86, 0.90, 0.95, 0.97, 1.02, 0.96, 0.93, 0.98, 1.04, 1.08, 1.32, 1.18]
_WEEKDAY_FACTOR = [0.92, 0.90, 0.96, 1.0, 1.08, 1.18, 1.12]
_cache: Dict[str, Any] = {}


def _utc_today() -> date:
    return datetime.now(timezone.utc).date()


def history_start(today: date) -> date:
    y, m = (today.year - 1, today.month + 1) if today.month < 12 else (today.year, 1)
    return date(y, m, 1)


def tax_books_year(today: date) -> int:
    """In the first weeks of January a sample store would owe no tax and plan nothing, so its books are still last year's, and say so."""
    return today.year if (today - date(today.year, 1, 1)).days + 1 >= tax_model.MIN_SCENARIO_DAYS else today.year - 1


def _orders_of_day(day: date, today: date) -> List[Dict[str, Any]]:
    """The orders of one day depend only on the date, so yesterday looks the same tomorrow."""
    rng = random.Random(f"aurellia-{day.isoformat()}")
    age_months = (today - day).days / 30.4
    mean = 7.0 * _MONTH_FACTOR[day.month - 1] * _WEEKDAY_FACTOR[day.weekday()] * (1.018 ** (12 - age_months))
    out = []
    for n in range(max(1, int(round(rng.gauss(mean, 1.6))))):
        items = []
        for sku, title, _, price, _, _, weight in rng.choices(PRODUCTS, weights=[p[6] for p in PRODUCTS], k=rng.choice((1, 1, 1, 2, 2, 3))):
            hit = next((i for i in items if i["sku"] == sku), None)
            if hit:
                hit["quantity"] += 1
            else:
                items.append({"sku": sku, "variant_id": f"v-{sku}", "title": title, "quantity": 1, "price": price})
        total = sum(i["price"] * i["quantity"] for i in items)
        serial = day.toordinal() * 100 + n
        # About a third of orders come from a small loyal group, the rest from a wide one.
        customer = rng.randrange(160) if rng.random() < 0.34 else 1000 + rng.randrange(6000)
        roll = rng.random()
        out.append({
            "order_id": f"demo-{serial}", "order_number": f"#{serial % 1000000}",
            "created_at": datetime(day.year, day.month, day.day, 8 + rng.randrange(13), rng.randrange(60), tzinfo=timezone.utc).isoformat(),
            "financial_status": "refunded" if roll < 0.022 else ("partially_refunded" if roll < 0.03 else "paid"),
            "fulfillment_status": "fulfilled", "total_price": total, "subtotal_price": total, "total_tax": 0, "current_tax": 0,  # sample prices are before tax
            "refunded_amount": round(total * 0.4, 2) if 0.022 <= roll < 0.03 else 0,
            "line_items": items, "customer_email": f"ornek-musteri-{customer}@example.com", "customer_country": "TR",
            "channel": "trendyol" if rng.random() < 0.28 else "shopify",
        })
        if out[-1]["channel"] == "shopify" and serial % 9 == 0:  # a few buyers abroad, at a sample rate
            out[-1].update(paid_currency="EUR", paid_amount=round(total / 50.0, 2))
    return out


def sample_orders() -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    today = now.date()
    with _LOCK:
        if _cache.get("day") != today:
            start = history_start(today)
            _cache.update(day=today, orders=[o for i in range((today - start).days + 1) for o in _orders_of_day(start + timedelta(days=i), today)], frames={})
        return [o for o in _cache["orders"] if o["created_at"] <= now.isoformat()]


def sample_frames(channel: str):
    """(orders, products) DataFrames for one channel, in the shape the store connectors return."""
    from data_layer import DataTransformer
    orders = DataTransformer.orders_to_dataframe([o for o in sample_orders() if o["channel"] == channel])
    orders["channel"] = channel
    products = DataTransformer.products_to_dataframe([
        {"id": f"p-{sku}", "title": title, "product_type": cat,
         "variants": [{"id": f"v-{sku}", "sku": sku, "price": price, "cost": cost, "inventory_quantity": stock}]}
        for sku, title, cat, price, cost, stock, _ in PRODUCTS
    ]) if channel == "shopify" else None
    return orders, products


def _revenue_between(start: date, end: date) -> float:
    return sum(float(o["total_price"]) for o in sample_orders() if start.isoformat() <= o["created_at"][:10] <= end.isoformat() and o["financial_status"] != "refunded")


def _ad_rows(email: str, today: date) -> List[Dict[str, Any]]:
    """Weekly spend for the last ten weeks, monthly before that. One channel loses money on purpose."""
    spans, end = [], today - timedelta(days=1)
    for _ in range(10):
        spans.append((end - timedelta(days=6), end))
        end -= timedelta(days=7)
    while end > history_start(today):
        begin = max(history_start(today), end - timedelta(days=29))
        spans.append((begin, end))
        end = begin - timedelta(days=1)
    rows = []
    for begin, stop in spans:
        rev = _revenue_between(begin, stop)
        rng = random.Random(f"ads-{stop.isoformat()}")
        for ch, name, share, roas, cpc in (
            ("meta", "Serum · Geniş Kitle", 0.062, 3.9, 4.1), ("google", "Alışveriş · Marka Dışı", 0.034, 3.5, 5.2), ("tiktok", "Video Denemesi", 0.018, 1.2, 2.6),
        ):
            spend = round(rev * share * rng.uniform(0.92, 1.08), 2)
            value = round(spend * roas * rng.uniform(0.94, 1.06), 2)
            clicks = int(spend / cpc)
            rows.append({
                "id": stop.toordinal() * 10 + len(rows) % 10, "user_email": email, "channel": ch, "campaign_name": name, "spend": spend, "revenue": value,
                "clicks": clicks, "impressions": clicks * 48, "cpc": cpc, "ctr": 2.08, "roas": round(value / spend, 2) if spend else 0,
                "currency": "TRY", "source": "demo", "period_date": stop.isoformat(), "created_at": stop.isoformat() + "T21:00:00+00:00",
            })
    return rows


def _seed_tables(email: str) -> Dict[str, List[Dict[str, Any]]]:
    now = datetime.now(timezone.utc)
    today = now.date()

    def ago(n: int) -> str:
        return (today - timedelta(days=n)).isoformat()

    year = tax_books_year(today)
    ytd = round(_revenue_between(max(date(year, 1, 1), history_start(today)), min(today, date(year, 12, 31))), 2)
    expenses = round(ytd * 0.72, 2)
    return {
        "users": [{
            "id": f"demo-user-{email}", "email": email, "name": "Demo Kullanıcısı", "plan": "scale", "is_active": True, "is_admin": False,
            "analyses_used": 0, "bonus_analyses": 0, "referral_code": "DEMO", "created_at": ago(365) + "T09:00:00+00:00",
            "stores": [{
                "platform": "shopify", "status": "connected", "domain": DEMO_SHOP_DOMAIN, "shop_name": DEMO_SHOP_NAME, "is_demo": True,
                "access_token": "demo-no-credential", "token_expires_at": 4102444800, "scope": "read_orders,read_products,read_customers",
                "customers_auth_ok": True, "connected_at": ago(365), "last_synced_at": now.isoformat(),
            }],
        }],
        "marketplace_connections": [{
            "id": "demo-mp-trendyol", "user_email": email, "channel": "trendyol", "store_label": "Aurellia Trendyol (Örnek)", "store_identifier": "000000",
            "region": "TR", "currency": "TRY", "status": "connected", "credentials_json": {},
            "last_orders_count": sum(o["channel"] == "trendyol" for o in sample_orders()), "last_products_count": len(PRODUCTS), "last_synced_at": now.isoformat(), "created_at": ago(300), "updated_at": ago(1),
        }],
        "profit_sku_configs": [{
            "id": "demo-defaults", "user_email": email, "shop_domain": "", "sku_key": "__STORE_DEFAULTS__", "currency": "TRY", "shipping_per_order": 48,
            "gateway_fee_pct": 2.9, "gateway_fee_fixed": 3, "default_cogs_pct": 38, "updated_at": ago(20),
        }],
        "ad_campaigns_expenses": _ad_rows(email, today),
        "tax_profiles": [{
            "user_email": email, "country": "TR", "business_type": "ltd", "currency": "TRY", "revenue_ytd": ytd, "expenses_ytd": expenses,
            "reserve_saved": round((ytd - expenses) * 0.25 * 0.68, -2), "updated_at": ago(3),
        }],
        "ledger_entries": [
            {"id": f"demo-led-{i}", "user_email": email, "description": d, "entry_type": t, "amount": a, "currency": "TRY", "entry_date": ago(n), "source": "demo", "created_at": ago(n) + "T10:00:00+00:00", "updated_at": ago(n) + "T10:00:00+00:00"}
            for i, (d, t, a, n) in enumerate([
                ("Atölye kirası", "expense", 18500.0, 4), ("Ambalaj ve kutu alımı", "expense", 9400.0, 9),
                ("Pop-up stant satışı", "income", 26800.0, 12), ("Muhasebe hizmeti", "expense", 4200.0, 18), ("Kurumsal hediye siparişi", "income", 31500.0, 24)], 1)
        ],
        # Sample suppliers, so the purchase plan can be tried at once.
        "ops_user_state": [{"user_email": email, "state_key": "tax_answers", "updated_at": ago(3) + "T10:00:00+00:00", "value_json": {"tax_year": year}}, {"user_email": email, "state_key": "supply", "updated_at": ago(6) + "T10:00:00+00:00", "value_json": {
            "suppliers": [
                {"id": "sp_demo_lab", "name": "Örnek Kozmetik Üretim", "lead_days": 14, "default": True, "currency": "TRY", "min_amount": 15000},
                {"id": "sp_demo_tools", "name": "Örnek Aksesuar Toptan", "lead_days": 21, "default": False, "currency": "TRY"}],
            "products": {"AUR-GUA-TOOL": {"supplier": "sp_demo_tools"}, "AUR-SERUM-30": {"pack_size": 24}},
            "settings": {"budget": 45000, "service_level": 95, "currency": "TRY"}}}],
        **_seed_circle(ago),
    }


def _seed_circle(ago: Callable[[int], str]) -> Dict[str, List[Dict[str, Any]]]:
    """A small sample community. Every name says that it is a sample, and .invalid addresses cannot belong to anyone."""
    people = {
        "a": ("Örnek Üye · Cilt Bakımı", "@ornek-atolye", "Kozmetik & Bakım", "Örnek profil: Küçük bir atölyede serum ve temizleyici üretiyoruz."),
        "b": ("Örnek Üye · Ev", "@ornek-ev", "Ev & Yaşam", "Örnek profil: Keten ev tekstili. Stok planı üzerine notlar tutuyorum."),
        "c": ("Örnek Üye · Takı", "@ornek-taki", "Teknoloji & Aksesuar", "Örnek profil: El yapımı takı, iki kişilik ekip."),
        "d": ("Örnek Üye · Kahve", "@ornek-kahve", "Gıda & Takviye", "Örnek profil: Abonelikle kavrulmuş kahve."),
        "e": ("Örnek Üye · Çocuk Giyim", "@ornek-cocuk", "Moda & Tekstil", "Örnek profil: Organik pamuk çocuk giyim."),
    }
    at = lambda days, hour=9: f"{ago(days)}T{hour if days else 0:02d}:00:00+00:00"
    mail = lambda k: f"{k}@demo.invalid"

    def post(n: int, who: str, days: int, kind: str, tag: str, title: str, body: str, **extra: Any) -> Dict[str, Any]:
        name, handle, sector, _ = people[who]
        return {"id": f"demo-post-{n}", "user_email": mail(who), "author_name": name, "author_handle": handle, "sector": sector, "tag": tag, "kind": kind, "title": title, "body": body,
                "slides_json": [], "verified_json": {}, "status": "visible", "accepted_comment_id": "", "challenge_id": "", "metric_badge": "", "hide_financials": 1,
                "created_at": at(days), "updated_at": at(days), **extra}

    def comment(n: int, target: int, who: str, days: int, body: str, parent: str = "") -> Dict[str, Any]:
        return {"id": f"demo-c-{n}", "post_id": f"demo-post-{target}", "parent_id": parent, "user_email": mail(who), "author_name": people[who][0], "author_handle": people[who][1], "body": body, "status": "visible", "created_at": at(days, 14 + n % 6)}

    sample_win = {"key": "margin_up", "topic": "Kârlılık", "unit": "points", "value": 2.4, "before": 36.1, "after": 38.5, "days": 30, "financial": True, "sample": True, "measured_at": ago(2)}
    likes = {1: "bcd", 2: "ad", 3: "ab", 4: "abce", 5: "c", 6: "abd"}
    helpful = {1: "ac", 3: "be", 5: "a"}
    react = lambda target, who, kind: {"target_id": target, "user_email": mail(who), "kind": kind, "created_at": at(1)}
    return {
        "ops_circle_profiles": [{"user_email": mail(k), "display_name": n, "handle": h, "sector": s, "bio": b, "hide_financials": True, "challenge_opt_in": False, "joined_sectors": [s],
                                 "discoverable": True, "show_achievements": k in "ab", "created_at": at(60), "updated_at": at(60)} for k, (n, h, s, b) in people.items()],
        "ops_circle_posts": [
            post(1, "a", 1, "lesson", "Kargo", "Kargo payını görünce iki ürünü set yaptık",
                 "Örnek paylaşım: Tek ürünlü siparişlerde kargo, sepetin büyük bir kısmını alıyordu. Üç adımda nasıl ilerlediğimizi kaydırarak görebilirsin.",
                 slides_json=[{"title": "Önce baktık", "text": "Tek ürünlü siparişlerde kargonun sepetteki payını çıkardık."}, {"title": "Sonra denedik", "text": "En çok birlikte alınan iki ürünü set olarak öne aldık."}, {"title": "Şimdi izliyoruz", "text": "Set satışını ve iadeyi her pazartesi yan yana kontrol ediyoruz."}]),
            post(2, "b", 5, "lesson", "Stok", "Yavaş dönen stoğu nakde çevirme denemesi",
                 "Örnek paylaşım: 90 gündür satılmayan ürünleri ayırıp en çok satanların yanında önerdik. Sonucu iki hafta sonra burada yazacağım.", challenge_id="chl-stock-turns"),
            post(3, "c", 2, "question", "İade", "İade nedenini müşteriye nasıl soruyorsunuz?",
                 "Örnek soru: İade formunda neden alanı çoğu zaman boş kalıyor. Kısa ama işe yarayan bir soru öneriniz var mı?", accepted_comment_id="demo-c-3"),
            post(4, "d", 2, "win", "Kârlılık", "Marjı küçük paketle toparladık",
                 "Örnek paylaşım: İndirim yerine deneme paketi koyduk. Birim marj yükseldi, satış adedi aynı kaldı.", verified_json=sample_win, hide_financials=0),
            post(5, "e", 0, "question", "Fiyatlama", "Sezon sonu indirimini ne zaman başlatıyorsunuz?",
                 "Örnek soru: Erken başlayınca marj eriyor, geç başlayınca stok kalıyor. Karar verirken neye bakıyorsunuz?"),
            post(6, "a", 4, "lesson", "Müşteri", "İkinci siparişi hatırlatma değil, kullanım önerisi getirdi",
                 "Örnek paylaşım: Teslimattan 20 gün sonra indirim yerine kısa bir kullanım önerisi gönderdik. Yanıt veren müşteri sayısı arttı."),
        ],
        "ops_circle_comments": [
            comment(1, 1, "b", 1, "Sette iade oranı değişti mi?"),
            comment(3, 3, "a", 2, "Üç seçenek ve bir boş alan koyduk: beden, beklenti, hasar. Doldurma oranı belirgin arttı."),
            comment(4, 3, "e", 1, "Beden seçeneğine kalıp notu eklemek de işe yarıyor.", "demo-c-3"),
            comment(5, 4, "c", 1, "Deneme paketinin fiyatını neye göre belirlediniz?"),
        ],
        "ops_circle_reactions": [react(f"demo-post-{n}", w, "like") for n, who in likes.items() for w in who] + [react(f"demo-c-{n}", w, "helpful") for n, who in helpful.items() for w in who],
        "ops_circle_follows": [{"user_email": mail(w), "handle": "@ornek-atolye", "created_at": at(9)} for w in "bd"],
        "feedback_submissions": [
            {"id": 9001, "user_email": mail("b"), "user_name": "", "kind": "task", "category": "mission", "task_id": "mt_sector_term", "rating": None, "title": "", "bonus_awarded": 5, "peer_status": "pending", "helpful_votes": 1, "unhelpful_votes": 0,
             "peer_reward_granted": False, "peer_voters": [mail("a")], "message": "Örnek yanıt: Gramaj, kumaşın bir metrekaresinin ağırlığıdır. 160 gramaj yazlık, 240 gramaj kışlık havlu gibi düşünülebilir.", "created_at": at(2)},
            {"id": 9002, "user_email": mail("d"), "user_name": "", "kind": "task", "category": "mission", "task_id": "mt_layout_template", "rating": None, "title": "", "bonus_awarded": 5, "peer_status": "pending", "helpful_votes": 0, "unhelpful_votes": 0,
             "peer_reward_granted": False, "peer_voters": [], "message": "Örnek yanıt: Dünkü sipariş sayısı, bugün kargolanacaklar ve bitmek üzere olan ürünler. Çünkü günün işini bu üçü belirliyor.", "created_at": at(1)},
        ],
    }


# The sample community is written in Turkish; English and German visitors read these instead. Exact text only.
CIRCLE_TEXT = {
    "Örnek Üye · Cilt Bakımı": ("Sample Member · Skin Care", "Beispielmitglied · Hautpflege"),
    "Örnek Üye · Ev": ("Sample Member · Home", "Beispielmitglied · Wohnen"),
    "Örnek Üye · Takı": ("Sample Member · Jewellery", "Beispielmitglied · Schmuck"),
    "Örnek Üye · Kahve": ("Sample Member · Coffee", "Beispielmitglied · Kaffee"),
    "Örnek Üye · Çocuk Giyim": ("Sample Member · Kidswear", "Beispielmitglied · Kindermode"),
    "Örnek profil: Küçük bir atölyede serum ve temizleyici üretiyoruz.": ("Sample profile: We make serums and cleansers in a small workshop.", "Beispielprofil: Wir stellen Seren und Reiniger in einer kleinen Werkstatt her."),
    "Örnek profil: Keten ev tekstili. Stok planı üzerine notlar tutuyorum.": ("Sample profile: Linen home textiles. I keep notes on stock planning.", "Beispielprofil: Heimtextilien aus Leinen. Ich schreibe über Lagerplanung."),
    "Örnek profil: El yapımı takı, iki kişilik ekip.": ("Sample profile: Handmade jewellery, a team of two.", "Beispielprofil: Handgemachter Schmuck, ein Team aus zwei Personen."),
    "Örnek profil: Abonelikle kavrulmuş kahve.": ("Sample profile: Roasted coffee by subscription.", "Beispielprofil: Röstkaffee im Abo."),
    "Örnek profil: Organik pamuk çocuk giyim.": ("Sample profile: Organic cotton kidswear.", "Beispielprofil: Kindermode aus Bio-Baumwolle."),
    "Kargo payını görünce iki ürünü set yaptık": ("We saw what shipping costs us and paired two products", "Der Versandanteil brachte uns auf ein Set aus zwei Produkten"),
    "Örnek paylaşım: Tek ürünlü siparişlerde kargo, sepetin büyük bir kısmını alıyordu. Üç adımda nasıl ilerlediğimizi kaydırarak görebilirsin.": ("Sample post: On single-item orders, shipping took a large part of the basket. Swipe to see how we went about it in three steps.", "Beispielbeitrag: Bei Bestellungen mit nur einem Artikel fraß der Versand einen großen Teil des Warenkorbs. Wische durch unsere drei Schritte."),
    "Önce baktık": ("First we looked", "Zuerst hingesehen"),
    "Tek ürünlü siparişlerde kargonun sepetteki payını çıkardık.": ("We worked out the share of shipping in single-item baskets.", "Wir haben den Versandanteil bei Einzelbestellungen berechnet."),
    "Sonra denedik": ("Then we tried", "Dann ausprobiert"),
    "En çok birlikte alınan iki ürünü set olarak öne aldık.": ("We put the two products most often bought together up front as a set.", "Die zwei am häufigsten zusammen gekauften Produkte haben wir als Set nach vorn gestellt."),
    "Şimdi izliyoruz": ("Now we watch", "Jetzt beobachten wir"),
    "Set satışını ve iadeyi her pazartesi yan yana kontrol ediyoruz.": ("Every Monday we check set sales and returns side by side.", "Jeden Montag prüfen wir Set-Verkäufe und Retouren nebeneinander."),
    "Yavaş dönen stoğu nakde çevirme denemesi": ("Trying to turn slow stock into cash", "Versuch: langsamen Bestand zu Geld machen"),
    "Örnek paylaşım: 90 gündür satılmayan ürünleri ayırıp en çok satanların yanında önerdik. Sonucu iki hafta sonra burada yazacağım.": ("Sample post: We picked out products unsold for 90 days and suggested them next to our best sellers. I will post the result here in two weeks.", "Beispielbeitrag: Wir haben Produkte ohne Verkauf seit 90 Tagen neben den Bestsellern empfohlen. Das Ergebnis schreibe ich in zwei Wochen hier."),
    "İade nedenini müşteriye nasıl soruyorsunuz?": ("How do you ask customers why they return something?", "Wie fragt ihr Kunden nach dem Retourengrund?"),
    "Örnek soru: İade formunda neden alanı çoğu zaman boş kalıyor. Kısa ama işe yarayan bir soru öneriniz var mı?": ("Sample question: The reason field on our return form is usually left empty. Do you have a short question that works?", "Beispielfrage: Das Feld für den Grund bleibt im Retourenformular meist leer. Habt ihr eine kurze Frage, die funktioniert?"),
    "Marjı küçük paketle toparladık": ("A smaller pack brought our margin back", "Eine kleinere Packung hat unsere Marge gerettet"),
    "Örnek paylaşım: İndirim yerine deneme paketi koyduk. Birim marj yükseldi, satış adedi aynı kaldı.": ("Sample post: We offered a trial pack instead of a discount. Margin per unit went up and units sold stayed the same.", "Beispielbeitrag: Statt Rabatt gab es eine Probierpackung. Die Marge pro Stück stieg, die Absatzmenge blieb gleich."),
    "Sezon sonu indirimini ne zaman başlatıyorsunuz?": ("When do you start your end-of-season sale?", "Wann startet ihr den Saisonschlussverkauf?"),
    "Örnek soru: Erken başlayınca marj eriyor, geç başlayınca stok kalıyor. Karar verirken neye bakıyorsunuz?": ("Sample question: Start early and margin melts, start late and stock stays. What do you look at when you decide?", "Beispielfrage: Zu früh schmilzt die Marge, zu spät bleibt Ware liegen. Worauf achtet ihr bei der Entscheidung?"),
    "İkinci siparişi hatırlatma değil, kullanım önerisi getirdi": ("A usage tip, not a reminder, brought the second order", "Ein Anwendungstipp brachte die zweite Bestellung, keine Erinnerung"),
    "Örnek paylaşım: Teslimattan 20 gün sonra indirim yerine kısa bir kullanım önerisi gönderdik. Yanıt veren müşteri sayısı arttı.": ("Sample post: Twenty days after delivery we sent a short usage tip instead of a discount. More customers wrote back.", "Beispielbeitrag: 20 Tage nach der Lieferung schickten wir einen kurzen Anwendungstipp statt eines Rabatts. Mehr Kunden haben geantwortet."),
    "Sette iade oranı değişti mi?": ("Did the return rate change for the set?", "Hat sich die Retourenquote beim Set verändert?"),
    "Üç seçenek ve bir boş alan koyduk: beden, beklenti, hasar. Doldurma oranı belirgin arttı.": ("We offer three choices and one free field: size, expectation, damage. Far more people fill it in.", "Wir haben drei Optionen und ein freies Feld: Größe, Erwartung, Schaden. Deutlich mehr füllen es aus."),
    "Beden seçeneğine kalıp notu eklemek de işe yarıyor.": ("Adding a note on the fit next to the size option helps too.", "Ein Hinweis zur Passform bei der Größe hilft auch."),
    "Deneme paketinin fiyatını neye göre belirlediniz?": ("How did you set the price of the trial pack?", "Wie habt ihr den Preis der Probierpackung festgelegt?"),
    "Örnek yanıt: Gramaj, kumaşın bir metrekaresinin ağırlığıdır. 160 gramaj yazlık, 240 gramaj kışlık havlu gibi düşünülebilir.": ("Sample answer: GSM is the weight of one square metre of fabric. Think of 160 as a summer cloth and 240 as a winter one.", "Beispielantwort: Grammatur ist das Gewicht eines Quadratmeters Stoff. 160 ist eher Sommerware, 240 eher Winterware."),
    "Örnek yanıt: Dünkü sipariş sayısı, bugün kargolanacaklar ve bitmek üzere olan ürünler. Çünkü günün işini bu üçü belirliyor.": ("Sample answer: Yesterday's orders, what ships today and what is about to run out. These three decide the day.", "Beispielantwort: Bestellungen von gestern, Versand von heute und was bald ausgeht. Diese drei bestimmen den Tag."),
}


# The rest of the sample store: product names, notes and records. Replaced in the answers of a demo visitor who reads English or German.
SAMPLE_TEXT = {
    "Peptit Serum 30 ml": ("Peptide Serum 30 ml", "Peptid-Serum 30 ml"),
    "Seramid Bariyer Kremi": ("Ceramide Barrier Cream", "Ceramid-Barrierecreme"),
    "Amino Jel Temizleyici": ("Amino Gel Cleanser", "Amino-Reinigungsgel"),
    "Mineral Güneş Kremi SPF 50": ("Mineral Sunscreen SPF 50", "Mineralische Sonnencreme LSF 50"),
    "Gül Suyu Tonik": ("Rose Water Toner", "Rosenwasser-Toner"),
    "Obsidyen Gua Sha": ("Obsidian Gua Sha", "Obsidian-Gua-Sha"),
    "Gece Maskesi Seti": ("Night Mask Set", "Nachtmasken-Set"),
    "Shea Dudak Balmı": ("Shea Lip Balm", "Shea-Lippenbalsam"),
    "Serum · Geniş Kitle": ("Serum · Broad audience", "Serum · Breite Zielgruppe"),
    "Alışveriş · Marka Dışı": ("Shopping · Non-brand", "Shopping · Ohne Marke"),
    "Video Denemesi": ("Video test", "Video-Test"),
    "Demo Kullanıcısı": ("Demo User", "Demo-Nutzer"),
    DEMO_SHOP_NAME: ("Aurellia Atelier (Sample Store)", "Aurellia Atelier (Beispiel-Shop)"),
    "Aurellia Trendyol (Örnek)": ("Aurellia Trendyol (Sample)", "Aurellia Trendyol (Beispiel)"),
    "Örnek Kozmetik Üretim": ("Sample Cosmetics Lab", "Beispiel Kosmetikhersteller"),
    "Örnek Aksesuar Toptan": ("Sample Accessories Wholesale", "Beispiel Zubehörgroßhandel"),
    "Atölye kirası": ("Workshop rent", "Werkstattmiete"),
    "Ambalaj ve kutu alımı": ("Packaging and boxes", "Verpackung und Kartons"),
    "Pop-up stant satışı": ("Pop-up stand sales", "Verkauf am Pop-up-Stand"),
    "Muhasebe hizmeti": ("Accounting service", "Buchhaltung"),
    "Kurumsal hediye siparişi": ("Corporate gift order", "Firmengeschenke"),
    "Meta serum kampanyasının bütçesi artırıldı": ("Raised the budget of the Meta serum campaign", "Budget der Meta-Kampagne für das Serum erhöht"),
    "Örnek karar: Bütçe %15 artırıldı. Etkisi ciro ve marj üzerinden izlenecek.": ("Sample decision: Budget raised by 15%. We will watch its effect on revenue and margin.", "Beispielentscheidung: Budget um 15 % erhöht. Wir beobachten die Wirkung auf Umsatz und Marge."),
    "En çok satanların stok kontrolü": ("Stock check of the best sellers", "Bestandsprüfung der Bestseller"),
    "Serum ve temizleyici için tedarik süresi 10-14 gün.": ("Serum and cleanser take 10-14 days to arrive.", "Serum und Reiniger brauchen 10-14 Tage Lieferzeit."),
    "En az %20 net kâr marjı": ("At least 20% net profit margin", "Mindestens 20 % Nettomarge"),
    "Yeni kampanyalarda net marj %20 altına inmesin.": ("New campaigns must not push net margin below 20%.", "Neue Kampagnen dürfen die Nettomarge nicht unter 20 % drücken."),
    "Tedarik süresi 10-14 gün": ("Supplier lead time 10-14 days", "Lieferzeit 10-14 Tage"),
    "Serum ve temizleyici siparişini 14 günlük stok kalmadan ver.": ("Order serum and cleanser before stock falls to 14 days.", "Serum und Reiniger bestellen, bevor der Bestand auf 14 Tage fällt."),
    "Trendyol mağazası açıldı": ("Trendyol store opened", "Trendyol-Shop eröffnet"),
    "Örnek kilometre taşı": ("Sample milestone", "Beispiel-Meilenstein"),
}
_CATEGORY_TEXT = {"Cilt Bakımı": ("Skin Care", "Hautpflege"), "Güneş": ("Sun Care", "Sonnenschutz"), "Aksesuar": ("Accessories", "Zubehör")}
_SAMPLE_PATTERN = re.compile("|".join([re.escape(k) for k in sorted(SAMPLE_TEXT, key=len, reverse=True)] + [f'"{k}"' for k in _CATEGORY_TEXT]))


def in_reader_language(body: str, lang: str) -> str:
    """A JSON answer with the sample store's own words in the reader's language. Short category names only as whole values."""
    if lang not in ("en", "de"):
        return body
    pick = 0 if lang == "en" else 1
    return _SAMPLE_PATTERN.sub(lambda m: f'"{_CATEGORY_TEXT[m[0][1:-1]][pick]}"' if m[0][0] == '"' else SAMPLE_TEXT[m[0]][pick], body)


def reader_language(email: str, asked: str = "") -> str:
    """The language this visitor reads: the one just asked for, or the last one. Not every request names it."""
    with _LOCK:
        ws = _DEMO_WORKSPACES.get(email) or seed_demo_workspace(email)
        row = ws["tables"].setdefault("demo_reader", [])
        if asked and (not row or row[0]["lang"] != asked):
            row[:] = [{"id": 1, "lang": asked}]
            ws["dirty"] = True
        return row[0]["lang"] if row else "tr"


def _seed_story(email: str, db: "DemoDB") -> None:
    """Starter notes and rules, written through the same functions a merchant's clicks use."""
    import ops_hq_v2 as hq
    today = _utc_today()
    hq.upsert_journal_note(db, email, {
        "title": "Meta serum kampanyasının bütçesi artırıldı", "body": "Örnek karar: Bütçe %15 artırıldı. Etkisi ciro ve marj üzerinden izlenecek.",
        "category": "decision", "target_date": (today - timedelta(days=18)).isoformat(), "target_time": "11:00", "allow_ai_context": True, "client_request_id": "demo-seed-1",
    })
    soon = (today + timedelta(days=3)).isoformat()
    hq.upsert_journal_note(db, email, {
        "title": "En çok satanların stok kontrolü", "body": "Serum ve temizleyici için tedarik süresi 10-14 gün.", "category": "reminder",
        "target_date": soon, "target_time": "09:30", "reminder_at": f"{soon}T09:30", "recurrence": "weekly", "client_request_id": "demo-seed-2",
    })
    hq.upsert_coo_memory(email, "financial_targets", "En az %20 net kâr marjı", "Yeni kampanyalarda net marj %20 altına inmesin.", provenance="merchant_provided", fact_key="demo:min_margin", db=db)
    hq.upsert_coo_memory(email, "supplier_lead_times", "Tedarik süresi 10-14 gün", "Serum ve temizleyici siparişini 14 günlük stok kalmadan ver.", provenance="merchant_provided", fact_key="demo:lead_time", db=db)
    hq.add_growth_timeline_entry(db, email, {"event_type": "milestone", "title": "Trendyol mağazası açıldı", "summary": "Örnek kilometre taşı", "event_date": (today - timedelta(days=300)).isoformat()})


# ── Workspace lifecycle ────────────────────────────────────────────────────────────────────────────
# Set by main: load(email) -> stored tables or None, save(email, tables) -> bool. Without a store the demo
# still works and simply ends with the server process.
store_load: Optional[Callable[[str], Optional[Dict[str, Any]]]] = None
store_save: Optional[Callable[[str, Dict[str, Any]], bool]] = None


def new_demo_email() -> str:
    return f"demo+{secrets.token_hex(8)}{DEMO_EMAIL_SUFFIX}"


def seed_demo_workspace(demo_email: Optional[str] = None, *, reset: bool = False) -> Dict[str, Any]:
    key = (demo_email or "").lower().strip()
    if not is_demo_email(key):
        key = new_demo_email()
    with _LOCK:
        ws = _DEMO_WORKSPACES.get(key)
        if ws is None and not reset and store_load:
            tables = store_load(key)
            if tables:
                ws = _DEMO_WORKSPACES[key] = {"demo_email": key, "tables": tables, "dirty": False}
        if ws is None or reset:
            ws = _DEMO_WORKSPACES[key] = {"demo_email": key, "tables": _seed_tables(key), "dirty": True}
            _seed_story(key, DemoDB(key))
        ws["used_at"] = datetime.now(timezone.utc)
        for old in sorted(_DEMO_WORKSPACES, key=lambda k: _DEMO_WORKSPACES[k]["used_at"])[:max(0, len(_DEMO_WORKSPACES) - MAX_LIVE_WORKSPACES)]:
            _DEMO_WORKSPACES.pop(old)
        return ws


def flush(email: str) -> None:
    with _LOCK:
        ws = _DEMO_WORKSPACES.get(email)
        if not ws or not ws["dirty"] or not store_save:
            return
        tables = copy.deepcopy(ws["tables"])
        ws["dirty"] = False
    store_save(email, tables)


def db_for(email: str) -> "DemoDB":
    key = email.lower().strip()
    seed_demo_workspace(key)
    return DemoDB(key)


# ── The database double demo requests talk to ──────────────────────────────────────────────────────
_KEYS = {"users": ["email"], "tax_profiles": ["user_email"], "daily_digest_settings": ["user_email"], "ops_notification_prefs": ["user_email"],
         "ops_circle_profiles": ["user_email"], "ops_user_state": ["user_email", "state_key"], "cobuild_preferences": ["user_email"],
         "ops_circle_reactions": ["target_id", "user_email", "kind"], "ops_circle_follows": ["user_email", "handle"],
         "ops_circle_entries": ["user_email", "challenge_id", "period_key"]}


def _clip(v: Any) -> Any:
    return v[:MAX_TEXT] if isinstance(v, str) else copy.deepcopy(v)


class DemoDB:
    is_demo = True

    def __init__(self, email: str):
        self.email = email

    def table(self, name: str) -> "DemoQuery":
        return DemoQuery(self.email, name)


class DemoQuery:
    max_rows: Optional[int] = None

    def __init__(self, email: str, table: str):
        self._email, self._table = email, table
        self._op, self._payload, self._conflict = "select", None, None
        self._where: List[Callable[[Dict[str, Any]], bool]] = []
        self._orders: List[tuple] = []
        self._n: Optional[int] = None
        self._skip = 0

    def select(self, *_cols: str, **_kw: Any) -> "DemoQuery":
        return self

    def _write(self, op: str, payload: Any = None, on_conflict: Optional[str] = None) -> "DemoQuery":
        self._op, self._payload, self._conflict = op, payload, on_conflict
        return self

    def insert(self, payload: Any, **_kw: Any) -> "DemoQuery":
        return self._write("insert", payload)

    def upsert(self, payload: Any, on_conflict: Optional[str] = None, **_kw: Any) -> "DemoQuery":
        return self._write("upsert", payload, on_conflict)

    def update(self, payload: Any, **_kw: Any) -> "DemoQuery":
        return self._write("update", payload)

    def delete(self, **_kw: Any) -> "DemoQuery":
        return self._write("delete")

    def eq(self, col: str, val: Any) -> "DemoQuery":
        self._where.append(lambda r: r.get(col) == val or (r.get(col) is not None and str(r.get(col)) == str(val)))
        return self

    def in_(self, col: str, vals: Any) -> "DemoQuery":
        allowed = {str(v) for v in vals}
        self._where.append(lambda r: r.get(col) is not None and str(r.get(col)) in allowed)
        return self

    def gte(self, col: str, val: Any) -> "DemoQuery":
        self._where.append(lambda r: r.get(col) is not None and str(r.get(col)) >= str(val))
        return self

    def lt(self, col: str, val: Any) -> "DemoQuery":
        self._where.append(lambda r: r.get(col) is not None and str(r.get(col)) < str(val))
        return self

    def contains(self, col: str, val: Any) -> "DemoQuery":
        def _has(row_v: Any) -> bool:
            if isinstance(row_v, list):
                return all(any(isinstance(x, dict) and isinstance(w, dict) and w.items() <= x.items() or x == w for x in row_v) for w in (val if isinstance(val, list) else [val]))
            return isinstance(row_v, dict) and isinstance(val, dict) and val.items() <= row_v.items()
        self._where.append(lambda r: _has(r.get(col)))
        return self

    def order(self, col: str, desc: bool = False, **_kw: Any) -> "DemoQuery":
        self._orders.append((col, desc))
        return self

    def limit(self, n: int, **_kw: Any) -> "DemoQuery":
        self._n = int(n)
        return self

    def range(self, start: int, end: int) -> "DemoQuery":
        self._skip, self._n = int(start), int(end) - int(start) + 1
        return self

    def _insert_one(self, rows: List[Dict[str, Any]], payload: Dict[str, Any], keys: List[str]) -> Dict[str, Any]:
        if len(rows) >= (self.max_rows or MAX_ROWS_PER_TABLE):
            raise DemoLimitError(self._table)
        now = datetime.now(timezone.utc).isoformat()
        row = {"created_at": now, "updated_at": now, **{k: _clip(v) for k, v in payload.items()}}
        if keys == ["id"]:
            # The older tables use integer keys, and their routes parse them as integers.
            row.setdefault("id", str(uuid.uuid4()) if self._table.startswith("ops_") else secrets.randbits(40))
        if any(all(r.get(k) == row.get(k) for k in keys) for r in rows):
            raise ValueError(f"23505: duplicate key in demo table {self._table}")
        rows.append(row)
        return row

    def _workspace(self) -> Dict[str, Any]:
        return seed_demo_workspace(self._email)

    def execute(self) -> SimpleNamespace:
        with _LOCK:
            ws = self._workspace()
            rows = ws["tables"].setdefault(self._table, [])
            keys = _KEYS.get(self._table, ["id"])
            if self._op != "select":
                ws["dirty"] = True
            if self._op in ("insert", "upsert"):
                out = []
                for p in self._payload if isinstance(self._payload, list) else [self._payload]:
                    match = [c.strip() for c in self._conflict.split(",")] if self._conflict else keys
                    hit = next((r for r in rows if all(k in p and r.get(k) == p[k] for k in match)), None) if self._op == "upsert" else None
                    if hit is not None:
                        hit.update({k: _clip(v) for k, v in p.items()})
                    else:
                        hit = self._insert_one(rows, p, keys)
                    out.append(hit)
                return SimpleNamespace(data=copy.deepcopy(out), count=len(out))
            hits = [r for r in rows if all(f(r) for f in self._where)]
            if self._op == "update":
                for r in hits:
                    r.update({k: _clip(v) for k, v in self._payload.items()})
            elif self._op == "delete":
                rows[:] = [r for r in rows if not any(r is h for h in hits)]
            for col, desc in reversed(self._orders):
                hits.sort(key=lambda r: (r.get(col) is not None, str(r.get(col) if r.get(col) is not None else "")), reverse=desc)
            return SimpleNamespace(data=copy.deepcopy(hits[self._skip: self._skip + self._n] if self._n is not None else hits), count=len(hits))
