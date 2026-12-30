"""OPS Circle: the members' community (#19).

Everything a member sees or earns here goes through this file: profiles, feed, comments, follows, weekly
challenges, volunteer missions, the reward ledger and moderation.

Three rules hold everywhere:
  * Members see each other by display name and handle. E-mail addresses never leave the server.
  * Figures of a business are private until its owner turns sharing on, and then only as percentages.
  * A credit is a ledger row with a fixed id. The same contribution cannot be paid twice.
"""
from __future__ import annotations

import hashlib
import math
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional, Tuple

import ops_demo
import ops_hq_v2 as hq
from ops_hq_v2 import DurablePersistenceError, _lang_pick, _member_code, contains_pii_or_secret, state_get, state_put

Row = Dict[str, Any]
Text3 = Tuple[str, str, str]


class CircleInput(ValueError):
    """Something the member can correct, said in their language."""

    status = 400

    def __init__(self, tr: str, en: str, de: str):
        super().__init__(tr)
        self.texts = (tr, en, de)

    def text(self, lang: str) -> str:
        return _lang_pick(lang, *self.texts)


class CircleLimit(CircleInput):
    status = 429


class CircleForbidden(CircleInput):
    status = 403


class CircleMissing(CircleInput, KeyError):
    status = 404

    def __init__(self) -> None:
        super().__init__("Bu içerik artık yok.", "This content no longer exists.", "Dieser Inhalt existiert nicht mehr.")


# ── Storage ────────────────────────────────────────────────────────────────────────────────────────
# Without a configured database (local runs, unit tests) the same queries run against process memory.
_MEM_TABLES: Dict[str, List[Row]] = {"ops_circle_posts": [], "ops_circle_profiles": [], "ops_circle_notifications": []}
_MEM_CIRCLE_POSTS = _MEM_TABLES["ops_circle_posts"]
_MEM_CIRCLE_PROFILES = _MEM_TABLES["ops_circle_profiles"]
_MEM_CIRCLE_NOTIFS = _MEM_TABLES["ops_circle_notifications"]


class _MemQuery(ops_demo.DemoQuery):
    max_rows = 5000

    def _workspace(self) -> Dict[str, Any]:
        return {"tables": _MEM_TABLES}


class _MemDB:
    def table(self, name: str) -> _MemQuery:
        return _MemQuery("", name)


_MEM_DB = _MemDB()


def _run(db: Any, table: str, build: Callable[[Any], Any]) -> List[Row]:
    try:
        return [dict(r) for r in build((_MEM_DB if db is None else db).table(table)).execute().data or []]
    except Exception as exc:
        raise DurablePersistenceError(f"OPS Circle storage failed for {table}: {exc}") from exc


def _read(db: Any, table: str, build: Callable[[Any], Any] = lambda q: q) -> List[Row]:
    return _run(db, table, lambda t: build(t.select("*")))


def _insert(db: Any, table: str, row: Row) -> bool:
    """False when a row with this key is already there. That is how repeats are recognised."""
    try:
        (_MEM_DB if db is None else db).table(table).insert(row).execute()
        return True
    except Exception as exc:
        text = f"{getattr(exc, 'code', '')} {exc}".lower()
        if "23505" in text or "unique constraint" in text or "duplicate key" in text:
            return False
        raise DurablePersistenceError(f"OPS Circle storage failed for {table}: {exc}") from exc


def _in(db: Any, table: str, col: str, values: List[str], extra: Callable[[Any], Any] = lambda q: q) -> List[Row]:
    vals = sorted({v for v in values if v})
    out: List[Row] = []
    for i in range(0, len(vals), 60):  # ids travel in the request address, which has a length limit
        out += _read(db, table, lambda q, part=vals[i:i + 60]: extra(q.in_(col, part)).limit(1000))
    return out


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: Optional[datetime] = None) -> str:
    return (dt or _now()).isoformat()


def _dt(value: Any) -> datetime:
    try:
        d = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return datetime(1970, 1, 1, tzinfo=timezone.utc)
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def _clean(email: str) -> str:
    return (email or "").lower().strip()


def _key(*parts: str) -> str:
    return hashlib.sha256("|".join(parts).encode()).hexdigest()[:20]


def _norm(text: str) -> str:
    return re.sub(r"\W+", " ", (text or "").lower()).strip()


# ── Catalogue ──────────────────────────────────────────────────────────────────────────────────────
CIRCLE_SECTORS = ["Kozmetik & Bakım", "Moda & Tekstil", "Ev & Yaşam", "Teknoloji & Aksesuar", "Gıda & Takviye", "Genel E-Ticaret"]
# The Turkish name is the stored key; the other two are what English and German members read.
_SECTOR_LABELS = {
    "Kozmetik & Bakım": ("Beauty & Care", "Kosmetik & Pflege"),
    "Moda & Tekstil": ("Fashion & Textiles", "Mode & Textil"),
    "Ev & Yaşam": ("Home & Living", "Haus & Wohnen"),
    "Teknoloji & Aksesuar": ("Tech & Accessories", "Technik & Zubehör"),
    "Gıda & Takviye": ("Food & Supplements", "Lebensmittel & Supplements"),
    "Genel E-Ticaret": ("General E-Commerce", "Allgemeiner E-Commerce"),
}
_TOPIC_LABELS = {
    "Kârlılık": ("Profitability", "Rentabilität"), "Fiyatlama": ("Pricing", "Preise"), "Reklam": ("Advertising", "Werbung"),
    "Stok": ("Stock", "Lager"), "Kargo": ("Shipping", "Versand"), "İade": ("Returns", "Retouren"),
    "Müşteri": ("Customers", "Kunden"), "Vergi": ("Tax", "Steuer"), "Genel": ("General", "Allgemein"),
}
CIRCLE_TOPICS = list(_TOPIC_LABELS)
POST_KINDS = ("win", "lesson", "question")
VISIBLE = ("visible", "cleared")  # cleared: reported, reviewed by OPS HQ and found fine

_WEEK, _MONTH = ("Bu Hafta", "This week", "Diese Woche"), ("Aylık", "Monthly", "Monatlich")
CIRCLE_CHALLENGES: List[Dict[str, Any]] = [
    {"id": "chl-margin-lift", "fam": "finance", "icon": "financial", "cadence": "week", "period": _WEEK, "metric": "net_margin_pct",
     "title": ("Haftalık Katkı Marjı Koruma", "Weekly Contribution Margin Protection", "Deckungsbeitrag der Woche sichern"),
     "desc": ("İndirim veya kargo revizyonuyla birim katkı kârını koruyan paylaşımlar", "Posts on protecting unit contribution by changing discounts or shipping", "Beiträge zum Schutz des Deckungsbeitrags durch Rabatt- oder Versandanpassung"),
     "why": ("Küçük bir indirim, satış artmadan kârın büyük kısmını götürebilir.", "A small discount can take most of the profit without lifting sales.", "Ein kleiner Rabatt kann den Großteil des Gewinns kosten, ohne den Absatz zu heben."),
     "plan_hint": ("Örneğin: Tek üründe %15 yerine ikinci ürüne %10 indirim deneyeceğim.", "For example: I will offer 10% on the second item instead of 15% on a single one.", "Zum Beispiel: 10 % auf den zweiten Artikel statt 15 % auf einen einzelnen.")},
    {"id": "chl-stock-turns", "fam": "inventory", "icon": "inventory", "cadence": "week", "period": _WEEK, "metric": "",
     "title": ("Stok Devir & Nakit Serbestleştirme", "Stock Turnover & Cash Release", "Lagerumschlag & Liquidität"),
     "desc": ("Atıl stoğu eritip ana SKU güvenliğini artıran stratejiler", "Strategies that clear idle stock and protect your main SKUs", "Strategien, um Altbestand abzubauen und Haupt-SKUs abzusichern"),
     "why": ("Rafta bekleyen ürün, çok satana ayıramadığın nakittir.", "Idle stock is cash you cannot put into your best sellers.", "Ladenhüter binden Geld, das deinen Bestsellern fehlt."),
     "plan_hint": ("Örneğin: 90 gündür satmayan üç ürünü en çok satanların yanında önereceğim.", "For example: I will suggest three products unsold for 90 days next to my best sellers.", "Zum Beispiel: Drei seit 90 Tagen unverkaufte Artikel neben Bestsellern empfehlen.")},
    {"id": "chl-repeat-cohort", "fam": "customers", "icon": "customer", "cadence": "month", "period": _MONTH, "metric": "",
     "title": ("2. Sipariş Sadakat Akışı", "Second-Order Loyalty Flow", "Zweitkauf-Treueablauf"),
     "desc": ("İlk kez alan müşteriyi tekrar alıcıya dönüştüren kampanyalar", "Campaigns that turn first-time buyers into repeat buyers", "Kampagnen, die Erstkäufer zu Stammkunden machen"),
     "why": ("İkinci siparişte yeni müşteri bulma masrafı yoktur.", "A second order carries no acquisition cost.", "Eine zweite Bestellung verursacht keine Neukundenkosten."),
     "plan_hint": ("Örneğin: Teslimattan 20 gün sonra kullanım önerisi içeren bir mesaj göndereceğim.", "For example: I will send a usage tip 20 days after delivery.", "Zum Beispiel: 20 Tage nach Lieferung einen Anwendungstipp senden.")},
]
_CHALLENGE = {c["id"]: c for c in CIRCLE_CHALLENGES}

PEER_BONUS = 5
_SHARES_TEXT = ("Yalnızca yazdığın yanıt. Mağaza verin eklenmez.", "Only the answer you write. No store data is attached.", "Nur deine Antwort. Shopdaten werden nicht angehängt.")
CIRCLE_MISSIONS: List[Dict[str, Any]] = [
    {"id": "mt_ai_workflow", "reward": 5, "minutes": 3, "fam": "future", "icon": "ask",
     "title": ("En çok zaman kazandıran soru", "The question that saves you most time", "Die Frage, die am meisten Zeit spart"),
     "ask": ("OPS'a sorduğun hangi soru işini en çok hızlandırıyor? Hangi kararı kolaylaştırıyor?", "Which question to OPS speeds your work up most? Which decision does it ease?", "Welche Frage an OPS beschleunigt deine Arbeit am meisten? Welche Entscheidung erleichtert sie?"),
     "purpose": ("Asistanın hazır soruları gerçek ihtiyaçlara göre yenilenir.", "The assistant's suggested questions are renewed around real needs.", "Die Vorschlagsfragen des Assistenten richten sich nach echtem Bedarf.")},
    {"id": "mt_integration_vote", "reward": 5, "minutes": 2, "fam": "marketing", "icon": "marketing",
     "title": ("Sıradaki satış kanalı", "The next sales channel", "Der nächste Vertriebskanal"),
     "ask": ("Shopify dışında ilk hangi kanalı bağlamak istersin? Bugün o kanalda neyi göremiyorsun?", "Which channel would you connect first besides Shopify? What can you not see there today?", "Welchen Kanal würdest du neben Shopify zuerst verbinden? Was siehst du dort heute nicht?"),
     "purpose": ("Hangi bağlantının önce yapılacağına bu yanıtlar karar verir.", "These answers decide which connection is built first.", "Diese Antworten entscheiden, welche Anbindung zuerst kommt.")},
    {"id": "mt_bug_ux_report", "reward": 10, "minutes": 5, "fam": "products", "icon": "settings",
     "title": ("Kafa karıştıran bir yer bul", "Find something confusing", "Finde eine unklare Stelle"),
     "ask": ("Panelde anlamadığın bir ifade, düğme ya da yavaş ekran hangisi? Ne bekliyordun, ne oldu?", "Which wording, button or slow screen confused you? What did you expect and what happened?", "Welche Formulierung, Schaltfläche oder langsame Ansicht war unklar? Was hast du erwartet, was geschah?"),
     "purpose": ("Bildirilen her yer düzeltme listesine girer.", "Every reported spot goes onto the fix list.", "Jede gemeldete Stelle kommt auf die Korrekturliste.")},
    {"id": "mt_layout_template", "reward": 5, "minutes": 2, "fam": "finance", "icon": "sun",
     "title": ("Sabahın ilk üç bilgisi", "The first three facts of the morning", "Die ersten drei Fakten am Morgen"),
     "ask": ("Sabah paneli açınca en üstte hangi üç bilgiyi görmek istersin ve neden?", "Which three facts do you want on top in the morning, and why?", "Welche drei Fakten willst du morgens zuerst sehen und warum?"),
     "purpose": ("Günlük özetin sıralaması buna göre iyileştirilir.", "The order of the daily brief is improved with this.", "Damit wird die Reihenfolge des Tagesüberblicks verbessert.")},
    {"id": "mt_sector_term", "reward": 5, "minutes": 3, "fam": "market", "icon": "memory",
     "title": ("Sektöründen bir terimi açıkla", "Explain a term from your sector", "Erkläre einen Begriff aus deiner Branche"),
     "ask": ("Sektöründe sık geçen bir terimi, yeni başlayan birine anlatır gibi açıkla. Bir örnek ekle.", "Explain a common term from your sector as if to a beginner. Add an example.", "Erkläre einen gängigen Begriff deiner Branche wie für Einsteiger. Mit Beispiel."),
     "purpose": ("Sözlük, raporlarda sektörüne uygun dil kullanılmasını sağlar.", "The glossary lets reports speak your sector's language.", "Das Glossar lässt Berichte die Sprache deiner Branche sprechen.")},
    {"id": "mt_wrong_suggestion", "reward": 5, "minutes": 4, "fam": "tax", "icon": "insights",
     "title": ("İşine uymayan bir öneri", "A suggestion that did not fit", "Eine Empfehlung, die nicht passte"),
     "ask": ("OPS'un hangi önerisi senin işine uymadı? Doğrusu ne olurdu? Tutar veya müşteri adı yazma.", "Which OPS suggestion did not fit your business? What would have been right? Leave out amounts and customer names.", "Welche OPS-Empfehlung passte nicht? Was wäre richtig gewesen? Bitte keine Beträge oder Kundennamen."),
     "purpose": ("Yanlış önerilerin nedeni bulunur ve kuralı düzeltilir.", "The cause of wrong suggestions is found and its rule corrected.", "Die Ursache falscher Empfehlungen wird gefunden und die Regel korrigiert.")},
]
_MISSION = {m["id"]: m for m in CIRCLE_MISSIONS}
TASK_REWARDS = {m["id"]: m["reward"] for m in CIRCLE_MISSIONS}


def circle_sector_label(sector: str, lang: str) -> str:
    labels = _SECTOR_LABELS.get(sector)
    return _lang_pick(lang, sector, *labels) if labels else sector


def circle_topic_label(topic: str, lang: str) -> str:
    labels = _TOPIC_LABELS.get(topic)
    return _lang_pick(lang, topic, *labels) if labels else topic


# ── What may be written ────────────────────────────────────────────────────────────────────────────
_PHONE_RE = re.compile(r"(?<![\d.,])\+?\d(?:[\s().-]?\d){9,14}(?![\d.,]?\d)")
_LINK_RE = re.compile(r"https?://|www\.|wa\.me/|t\.me/", re.I)
_MONEY_RE = re.compile(r"[₺$€£]\s?\d|\d[\d.,]*\s?(?:k|bin|mio|m|milyon|million)?\s?(?:[₺$€£]|(?:tl|try|usd|eur|gbp|lira|dolar|euro|dollars?|avro)\b)", re.I)


def _check_text(*parts: str) -> None:
    joined = " \n ".join(p for p in parts if p)
    if contains_pii_or_secret(joined) or _PHONE_RE.search(joined):
        raise CircleInput("Metinde e-posta, telefon veya gizli anahtar var. Onu çıkarıp tekrar dene.",
                          "The text contains an e-mail, phone number or secret key. Remove it and try again.",
                          "Der Text enthält eine E-Mail, Telefonnummer oder einen geheimen Schlüssel. Bitte entfernen.")
    if _LINK_RE.search(joined):
        raise CircleInput("Topluluk güvenliği için bağlantı paylaşılamıyor. Bağlantıyı çıkarıp tekrar dene.",
                          "Links cannot be shared, to keep the community safe. Remove the link and try again.",
                          "Zum Schutz der Community sind Links nicht möglich. Bitte entfernen.")


def _check_money(*parts: str) -> None:
    if _MONEY_RE.search(" \n ".join(p for p in parts if p)):
        raise CircleInput("Metinde para tutarı var ama finansal gizliliğin açık. Yüzdeyle anlatabilir ya da bu paylaşım için rakam paylaşımını açabilirsin.",
                          "The text contains an amount of money while your financial privacy is on. Use a percentage, or allow figures for this post.",
                          "Der Text enthält einen Geldbetrag, während deine Finanzen verborgen sind. Nutze Prozentangaben oder erlaube Zahlen für diesen Beitrag.")


def _rate(db: Any, table: str, email: str, limit: int, tr: str, en: str, de: str) -> List[Row]:
    rows = _read(db, table, lambda q: q.eq("user_email", email).gte("created_at", _iso(_now() - timedelta(days=1))).limit(limit + 1))
    if len(rows) >= limit:
        raise CircleLimit(tr, en, de)
    return rows


# ── Profiles, follows and blocks ───────────────────────────────────────────────────────────────────
_PROFILE_COLUMNS = ("user_email", "display_name", "handle", "sector", "bio", "hide_financials", "challenge_opt_in", "joined_sectors",
                    "discoverable", "show_achievements", "created_at", "updated_at")


def _default_circle_handle(email: str) -> str:
    # Never built from the address: other members see it, and it must be unique for follow and block.
    return f"@uye-{_member_code(email)}"


def _stored_profile(db: Any, email: str) -> Optional[Row]:
    rows = _read(db, "ops_circle_profiles", lambda q: q.eq("user_email", email).limit(1))
    return rows[0] if rows else None


def _following(db: Any, email: str) -> List[str]:
    return [r["handle"] for r in _read(db, "ops_circle_follows", lambda q: q.eq("user_email", email).limit(1000))]


def get_circle_profile(db: Any, email: str) -> Dict[str, Any]:
    clean = _clean(email)
    row = _stored_profile(db, clean)
    prof = {
        "user_email": clean, "display_name": f"OPS Üyesi {_member_code(clean)[:4].upper()}", "handle": _default_circle_handle(clean),
        "sector": "Genel E-Ticaret", "bio": "", "hide_financials": True, "challenge_opt_in": False, "joined_sectors": ["Genel E-Ticaret"],
        "discoverable": True, "show_achievements": False,
        **{k: v for k, v in (row or {}).items() if v is not None},
        "is_new": row is None, "following_handles": _following(db, clean),
    }
    prof["handle"] = prof["handle"] or _default_circle_handle(clean)
    return prof


def _store_profile(db: Any, prof: Row) -> None:
    row = {k: prof[k] for k in _PROFILE_COLUMNS if prof.get(k) is not None}
    row.setdefault("created_at", _iso())
    row["updated_at"] = _iso()
    _run(db, "ops_circle_profiles", lambda t: t.upsert(row, on_conflict="user_email"))


def _member(db: Any, email: str) -> Row:
    """The profile of someone who is about to write. From here on other members can see the name."""
    prof = get_circle_profile(db, email)
    if prof["is_new"]:
        _store_profile(db, prof)
    return prof


def _email_of(db: Any, handle: str) -> str:
    rows = _read(db, "ops_circle_profiles", lambda q: q.eq("handle", handle).limit(1))
    return rows[0]["user_email"] if rows else ""


def update_circle_profile(db: Any, email: str, payload: Dict[str, Any], *, context: Optional[Callable[[], Dict[str, Any]]] = None) -> Dict[str, Any]:
    clean = _clean(email)
    cur = get_circle_profile(db, clean)
    for field, limit in (("display_name", 60), ("bio", 240)):
        if payload.get(field) is not None:
            text = str(payload[field]).strip()[:limit]
            _check_text(text)
            if text or field == "bio":
                cur[field] = text
    if payload.get("sector") in CIRCLE_SECTORS:
        cur["sector"] = payload["sector"]
    for flag in ("hide_financials", "challenge_opt_in", "discoverable", "show_achievements"):
        if payload.get(flag) is not None:
            cur[flag] = bool(payload[flag])
    if payload.get("toggle_sector") in CIRCLE_SECTORS:
        joined, sec = list(cur.get("joined_sectors") or []), payload["toggle_sector"]
        cur["joined_sectors"] = [s for s in joined if s != sec] if sec in joined else joined + [sec]
    if payload.get("toggle_challenge_id"):
        cur["challenge_opt_in"] = toggle_challenge(db, clean, str(payload["toggle_challenge_id"]), context=context)
    if payload.get("toggle_follow"):
        _toggle_follow(db, clean, cur, str(payload["toggle_follow"]).strip()[:40])
    if any(payload.get(k) is not None for k in ("display_name", "bio", "sector", "hide_financials", "challenge_opt_in", "discoverable", "show_achievements", "toggle_sector", "toggle_challenge_id")):
        _store_profile(db, cur)
    return get_circle_profile(db, clean)


def _toggle_follow(db: Any, email: str, me: Row, handle: str) -> None:
    if not handle or handle == me["handle"]:
        return
    if handle in me["following_handles"]:
        _run(db, "ops_circle_follows", lambda t: t.delete().eq("user_email", email).eq("handle", handle))
        return
    _rate(db, "ops_circle_follows", email, 60, "Bugün çok sayıda üyeyi takip ettin. Yarın devam edebilirsin.", "You followed many members today. You can continue tomorrow.", "Du folgst heute schon vielen neuen Mitgliedern. Morgen geht es weiter.")
    owner = _email_of(db, handle)
    if not owner and not _read(db, "ops_circle_posts", lambda q: q.eq("author_handle", handle).limit(1)):
        raise CircleMissing()
    if owner and me["handle"].lower() in hq.get_blocked_authors(db, owner):
        raise CircleForbidden("Bu üyeyi takip edemezsin.", "You cannot follow this member.", "Du kannst diesem Mitglied nicht folgen.")
    if _insert(db, "ops_circle_follows", {"user_email": email, "handle": handle, "created_at": _iso()}) and owner:
        _notify(db, owner, "follow", me, me["handle"], key=f"follow:{email}:{handle}")


# ── Notifications ──────────────────────────────────────────────────────────────────────────────────
_NOTE_TEXT: Dict[str, Text3] = {
    "like": ("{a} paylaşımını beğendi.", "{a} liked your post.", "{a} gefällt dein Beitrag."),
    "comment": ("{a} paylaşımına yorum yaptı.", "{a} commented on your post.", "{a} hat deinen Beitrag kommentiert."),
    "answer": ("{a} soruna yanıt verdi.", "{a} answered your question.", "{a} hat deine Frage beantwortet."),
    "reply": ("{a} yorumuna yanıt verdi.", "{a} replied to your comment.", "{a} hat auf deinen Kommentar geantwortet."),
    "helpful": ("{a} yorumunu faydalı buldu.", "{a} found your comment helpful.", "{a} fand deinen Kommentar hilfreich."),
    "accepted": ("{a} yanıtını çözüm olarak seçti.", "{a} picked your answer as the solution.", "{a} hat deine Antwort als Lösung gewählt."),
    "follow": ("{a} seni takip etmeye başladı.", "{a} started following you.", "{a} folgt dir jetzt."),
    "reward": ("Katkın karşılığında {n} analiz hakkı hesabına eklendi.", "{n} analyses were added to your account for your contribution.", "Für deinen Beitrag wurden dir {n} Analysen gutgeschrieben."),
    "mission_approved": ("Görev yanıtın topluluk tarafından onaylandı.", "Your mission answer was approved by the community.", "Deine Missionsantwort wurde von der Community bestätigt."),
    "mission_rejected": ("Görev yanıtın geliştirilmeli bulundu. İtiraz edebilirsin.", "Your mission answer was marked as needing work. You can appeal.", "Deine Missionsantwort braucht laut Community Nacharbeit. Du kannst Einspruch erheben."),
    "appeal_approved": ("İtirazın kabul edildi.", "Your appeal was accepted.", "Dein Einspruch wurde angenommen."),
    "appeal_rejected": ("İtirazın incelendi ve ilk karar korundu.", "Your appeal was reviewed and the first decision stands.", "Dein Einspruch wurde geprüft, die erste Entscheidung bleibt."),
    "hidden": ("Bir içeriğin bildirildiği için inceleme bitene kadar gizlendi.", "Something you wrote was reported and is hidden until it is reviewed.", "Ein Inhalt von dir wurde gemeldet und ist bis zur Prüfung verborgen."),
    "restored": ("İçeriğin incelendi ve yeniden yayında.", "Your content was reviewed and is visible again.", "Dein Inhalt wurde geprüft und ist wieder sichtbar."),
    "removed": ("Bir içeriğin topluluk kurallarına uymadığı için kaldırıldı.", "Something you wrote was removed for breaking the community rules.", "Ein Inhalt von dir wurde wegen eines Regelverstoßes entfernt."),
}


def _notify(db: Any, owner: str, kind: str, actor: Optional[Row] = None, target: str = "", *, amount: int = 0, key: str = "") -> None:
    """One row per event. With a key the same event (like, unlike, like again) is announced only once."""
    owner = _clean(owner)
    if not owner or owner.endswith(".invalid"):  # sample members of the demo have no mailbox to read
        return
    if actor and str(actor.get("handle") or "").lower() in hq.get_blocked_authors(db, owner):
        return
    _insert(db, "ops_circle_notifications", {
        "id": f"cn-{_key(owner, key) if key else secrets.token_hex(10)}", "user_email": owner, "kind": kind, "target_id": target, "amount": amount,
        "actor_name": (actor or {}).get("display_name") or "", "actor_handle": (actor or {}).get("handle") or "", "is_read": False, "created_at": _iso(),
    })


def _notifications(db: Any, email: str, lang: str) -> List[Row]:
    rows = _read(db, "ops_circle_notifications", lambda q: q.eq("user_email", email).order("created_at", desc=True).limit(30))
    return [{
        "id": r["id"], "kind": r["kind"], "target_id": r.get("target_id") or "", "read": bool(r.get("is_read")), "at": r["created_at"],
        "text": _lang_pick(lang, *_NOTE_TEXT.get(r["kind"], ("", "", ""))).format(a=r.get("actor_name") or "", n=r.get("amount") or 0),
    } for r in rows]


def mark_notifications_read(db: Any, email: str) -> None:
    _run(db, "ops_circle_notifications", lambda t: t.update({"is_read": True}).eq("user_email", _clean(email)).eq("is_read", False))


# ── Posts ──────────────────────────────────────────────────────────────────────────────────────────
def _find(db: Any, table: str, row_id: str) -> Row:
    rows = _read(db, table, lambda q: q.eq("id", row_id).limit(1))
    if not rows:
        raise CircleMissing()
    return rows[0]


def _is_open_to(row: Row, email: str) -> bool:
    return (row.get("status") or "visible") in VISIBLE or _clean(row.get("user_email")) == email


def _public(db: Any, rows: List[Row], email: str, lang: str, *, is_demo: bool = False, blocked: Optional[set] = None) -> List[Row]:
    """Posts as another member may see them: no address, no hidden figure, no comment of a blocked member."""
    blocked = set(hq.get_blocked_authors(db, email)) if blocked is None else blocked
    ids = [r["id"] for r in rows]
    comments = sorted(_in(db, "ops_circle_comments", "post_id", ids), key=lambda c: str(c.get("created_at")))
    comments = [c for c in comments if _is_open_to(c, email) and str(c.get("author_handle") or "").lower() not in blocked]
    reactions: Dict[Tuple[str, str], List[str]] = {}
    for r in _in(db, "ops_circle_reactions", "target_id", ids + [c["id"] for c in comments]):
        reactions.setdefault((r["target_id"], r["kind"]), []).append(r["user_email"])
    names = {p["user_email"]: p.get("display_name") for p in _in(db, "ops_circle_profiles", "user_email", [_clean(x.get("user_email")) for x in rows + comments])}
    by_post: Dict[str, List[Row]] = {}
    for c in comments:
        who = reactions.get((c["id"], "helpful"), [])
        by_post.setdefault(c["post_id"], []).append({
            "id": c["id"], "parent_id": c.get("parent_id") or "", "author_name": names.get(c["user_email"]) or c.get("author_name") or "OPS Üyesi",
            "author_handle": c.get("author_handle") or "", "body": c["body"], "created_at": str(c.get("created_at") or ""),
            "is_mine": c["user_email"] == email, "helpful_count": len(who), "helpful_by_me": email in who, "hidden": (c.get("status") or "visible") not in VISIBLE,
        })
    out = []
    for r in rows:
        hide = bool(r.get("hide_financials", True))
        likes, saves = reactions.get((r["id"], "like"), []), reactions.get((r["id"], "save"), [])
        mine, comms = _clean(r.get("user_email")) == email, by_post.get(r["id"], [])
        verified = r.get("verified_json") or {}
        out.append({
            "id": r["id"], "kind": r.get("kind") if r.get("kind") in POST_KINDS else "lesson",
            "author_name": names.get(_clean(r.get("user_email"))) or r.get("author_name") or "OPS Üyesi", "author_handle": r.get("author_handle") or "",
            "sector": r.get("sector") or "Genel E-Ticaret", "sector_label": circle_sector_label(r.get("sector") or "Genel E-Ticaret", lang),
            "tag": r.get("tag") or "Genel", "tag_label": circle_topic_label(r.get("tag") or "Genel", lang),
            "title": r.get("title") or "", "body": r.get("body") or "", "slides": list(r.get("slides_json") or []), "challenge_id": r.get("challenge_id") or "",
            "metric_badge": "" if hide else r.get("metric_badge") or "", "hide_financials": hide,
            "verified": None if not verified or (hide and verified.get("financial")) else verified,
            "likes_count": len(likes), "liked_by_me": email in likes, "saved_by_me": email in saves,
            "comments": comms, "comments_count": len(comms), "accepted_comment_id": r.get("accepted_comment_id") or "",
            "is_mine": mine, "is_demo": is_demo, "hidden": (r.get("status") or "visible") not in VISIBLE, "created_at": str(r.get("created_at") or ""),
        })
        if mine:
            out[-1]["saves_count"] = len(saves)  # how often others keep it is feedback for the author, not a public score
    return out


def _clean_slides(raw: Any) -> List[Row]:
    out = []
    for s in (raw or [])[:6]:
        title, text = str((s or {}).get("title") or "").strip()[:60], str((s or {}).get("text") or "").strip()[:220]
        if title or text:
            out.append({"title": title, "text": text})
    return out


def create_circle_post(db: Any, email: str, payload: Dict[str, Any], *, is_demo: bool = False, lang: str = "tr", context: Optional[Callable[[], Dict[str, Any]]] = None) -> Dict[str, Any]:
    clean = _clean(email)
    title, body = str(payload.get("title") or "").strip()[:140], str(payload.get("body") or "").strip()[:1500]
    slides = _clean_slides(payload.get("slides"))
    if len(title) < 3 and len(body) < 5:
        raise CircleInput("Bir başlık ya da kısa bir açıklama yaz.", "Write a title or a short description.", "Schreibe einen Titel oder eine kurze Beschreibung.")
    texts = [title, body] + [x for s in slides for x in (s["title"], s["text"])]
    _check_text(*texts)
    prof = get_circle_profile(db, clean)
    hide = bool(prof["hide_financials"]) if payload.get("hide_financials") is None else bool(payload["hide_financials"])
    if hide:
        _check_money(*texts)
    tag = str(payload.get("tag") or "Genel").strip()
    kind = str(payload.get("kind") or ("question" if tag == "Soru" else "lesson")).strip()
    recent = _rate(db, "ops_circle_posts", clean, 10, "Bugün 10 paylaşım yaptın. Yarın devam edebilirsin.", "You shared 10 posts today. You can continue tomorrow.", "Du hast heute 10 Beiträge geteilt. Morgen geht es weiter.")
    same = _norm(f"{title} {body}")
    if any(_norm(f"{r.get('title')} {r.get('body')}") == same for r in recent):
        raise CircleInput("Bunu bugün zaten paylaştın.", "You already shared this today.", "Das hast du heute schon geteilt.")
    verified: Row = {}
    if payload.get("verified_key"):
        # The figure comes from the member's own records at this moment, never from the request.
        verified = next((c for c in verified_wins(db, clean, context() if context else {}) if c["key"] == payload["verified_key"]), {})
        if not verified:
            raise CircleInput("Bu sonuç artık verinden doğrulanamıyor. Sayfayı yenileyip tekrar dene.", "This result can no longer be verified from your data. Refresh and try again.", "Dieses Ergebnis lässt sich nicht mehr aus deinen Daten bestätigen. Bitte neu laden.")
        if verified["financial"] and hide:
            raise CircleInput("Bu sonuç finansal veriden geliyor. Paylaşmak için rakam paylaşımını açman gerekir.", "This result comes from financial data. Allow figures for this post to share it.", "Dieses Ergebnis stammt aus Finanzdaten. Erlaube Zahlen für diesen Beitrag, um es zu teilen.")
    challenge_id = str(payload.get("challenge_id") or "")
    entry = _entry(db, clean, challenge_id) if challenge_id in _CHALLENGE else None
    metric = "" if hide else str(payload.get("metric_badge") or "").strip()[:64]
    _check_text(metric)
    if prof["is_new"]:
        _store_profile(db, prof)
    now = _iso()
    post = {
        "id": f"cp-{secrets.token_hex(8)}", "user_email": clean, "author_name": prof["display_name"], "author_handle": prof["handle"],
        "sector": payload["sector"] if payload.get("sector") in CIRCLE_SECTORS else prof["sector"],
        "title": title or body[:60], "body": body, "kind": kind if kind in POST_KINDS else "lesson", "tag": tag if tag in CIRCLE_TOPICS else "Genel",
        "slides_json": slides, "verified_json": verified, "status": "visible", "accepted_comment_id": "", "challenge_id": challenge_id if entry else "",
        "metric_badge": metric, "hide_financials": 1 if hide else 0, "created_at": now, "updated_at": now,
    }
    _run(db, "ops_circle_posts", lambda t: t.insert(post))
    if entry and entry.get("result_text") and not entry.get("post_id"):
        _update_entry(db, entry, {"post_id": post["id"]})
    return _public(db, [post], clean, lang, is_demo=is_demo)[0]


def get_circle_post(db: Any, email: str, post_id: str, *, lang: str = "tr", is_demo: bool = False) -> Dict[str, Any]:
    clean, row = _clean(email), _find(db, "ops_circle_posts", post_id)
    if not _is_open_to(row, clean) or str(row.get("author_handle") or "").lower() in hq.get_blocked_authors(db, clean):
        raise CircleMissing()
    return _public(db, [row], clean, lang, is_demo=is_demo)[0]


def delete_circle_post(db: Any, email: str, post_id: str) -> None:
    clean, row = _clean(email), _find(db, "ops_circle_posts", post_id)
    if _clean(row.get("user_email")) != clean:
        raise CircleForbidden("Yalnızca kendi paylaşımını silebilirsin.", "You can only delete your own posts.", "Du kannst nur eigene Beiträge löschen.")
    _drop_posts(db, [row["id"]])


def _drop_posts(db: Any, ids: List[str]) -> None:
    if not ids:
        return
    below = [c["id"] for c in _in(db, "ops_circle_comments", "post_id", ids)]
    # The post goes first: if a later step fails, what is left behind is not reachable for anyone.
    for table, col, values in (("ops_circle_posts", "id", ids), ("ops_circle_comments", "post_id", ids), ("ops_circle_reactions", "target_id", ids + below)):
        for i in range(0, len(values), 60):
            _run(db, table, lambda t, part=values[i:i + 60]: t.delete().in_(col, part))


def _reachable_post(db: Any, email: str, me: Row, post_id: str) -> Row:
    row = _find(db, "ops_circle_posts", post_id)
    if not _is_open_to(row, email):
        raise CircleMissing()
    owner = _clean(row.get("user_email"))
    if owner != email and me["handle"].lower() in hq.get_blocked_authors(db, owner):
        raise CircleForbidden("Bu paylaşıma katılamazsın.", "You cannot take part in this post.", "Du kannst dich an diesem Beitrag nicht beteiligen.")
    return row


def _set_reaction(db: Any, email: str, target_id: str, kind: str, on: Optional[bool]) -> bool:
    """True when it was newly added. `on` makes a repeated tap harmless; without it the state is toggled."""
    there = bool(_read(db, "ops_circle_reactions", lambda q: q.eq("target_id", target_id).eq("user_email", email).eq("kind", kind).limit(1)))
    want = (not there) if on is None else bool(on)
    if want and not there:
        _rate(db, "ops_circle_reactions", email, 400, "Bugün çok fazla tepki verdin. Yarın devam edebilirsin.", "You reacted a lot today. You can continue tomorrow.", "Du hast heute sehr oft reagiert. Morgen geht es weiter.")
        return _insert(db, "ops_circle_reactions", {"target_id": target_id, "user_email": email, "kind": kind, "created_at": _iso()})
    if there and not want:
        _run(db, "ops_circle_reactions", lambda t: t.delete().eq("target_id", target_id).eq("user_email", email).eq("kind", kind))
    return False


def react_circle_post(db: Any, email: str, post_id: str, action: str = "like", *, on: Optional[bool] = None, is_demo: bool = False, lang: str = "tr") -> Dict[str, Any]:
    clean, act = _clean(email), (action or "like").strip().lower()
    if act not in ("like", "save"):
        raise CircleInput("Bu tepki desteklenmiyor.", "This reaction is not supported.", "Diese Reaktion wird nicht unterstützt.")
    me = get_circle_profile(db, clean)
    row = _reachable_post(db, clean, me, post_id)
    if _set_reaction(db, clean, post_id, act, on) and act == "like" and _clean(row["user_email"]) != clean:
        _member(db, clean)
        _notify(db, row["user_email"], "like", me, post_id, key=f"like:{post_id}:{clean}")
    return _public(db, [row], clean, lang, is_demo=is_demo)[0]


def comment_circle_post(db: Any, email: str, post_id: str, body: str, *, parent_id: str = "", is_demo: bool = False, lang: str = "tr") -> Dict[str, Any]:
    clean, text = _clean(email), (body or "").strip()[:800]
    if len(text) < 2:
        raise CircleInput("Yorum en az 2 karakter olmalı.", "A comment needs at least 2 characters.", "Ein Kommentar braucht mindestens 2 Zeichen.")
    _check_text(text)
    me = get_circle_profile(db, clean)
    if me["hide_financials"]:
        _check_money(text)
    row = _reachable_post(db, clean, me, post_id)
    recent = _rate(db, "ops_circle_comments", clean, 60, "Bugün 60 yorum yazdın. Yarın devam edebilirsin.", "You wrote 60 comments today. You can continue tomorrow.", "Du hast heute 60 Kommentare geschrieben. Morgen geht es weiter.")
    if any(r["post_id"] == post_id and _norm(r["body"]) == _norm(text) for r in recent):
        raise CircleInput("Bu yorumu zaten yazdın.", "You already wrote this comment.", "Diesen Kommentar hast du schon geschrieben.")
    parent = None
    if parent_id:
        parent = _find(db, "ops_circle_comments", parent_id)
        if parent["post_id"] != post_id:
            raise CircleMissing()
    if me["is_new"]:
        _store_profile(db, me)
    _run(db, "ops_circle_comments", lambda t: t.insert({
        "id": f"cc-{secrets.token_hex(8)}", "post_id": post_id, "parent_id": (parent.get("parent_id") or parent["id"]) if parent else "", "user_email": clean,
        "author_name": me["display_name"], "author_handle": me["handle"], "body": text, "status": "visible", "created_at": _iso(),
    }))
    owner, replied = _clean(row["user_email"]), _clean((parent or {}).get("user_email"))
    if replied and replied != clean:
        _notify(db, replied, "reply", me, post_id)
    if owner not in (clean, replied):
        _notify(db, owner, "answer" if row.get("kind") == "question" else "comment", me, post_id)
    return _public(db, [row], clean, lang, is_demo=is_demo)[0]


def _comment_post(db: Any, comment: Row) -> Row:
    return _find(db, "ops_circle_posts", comment["post_id"])


def react_circle_comment(db: Any, email: str, comment_id: str, *, on: Optional[bool] = None, lang: str = "tr", is_demo: bool = False) -> Dict[str, Any]:
    clean, comment = _clean(email), _find(db, "ops_circle_comments", comment_id)
    if comment["user_email"] == clean:
        raise CircleInput("Kendi yorumunu faydalı olarak işaretleyemezsin.", "You cannot mark your own comment as helpful.", "Du kannst deinen eigenen Kommentar nicht als hilfreich markieren.")
    me = get_circle_profile(db, clean)
    row = _reachable_post(db, clean, me, comment["post_id"])
    if _set_reaction(db, clean, comment_id, "helpful", on):
        _member(db, clean)
        _notify(db, comment["user_email"], "helpful", me, row["id"], key=f"helpful:{comment_id}:{clean}")
    return _public(db, [row], clean, lang, is_demo=is_demo)[0]


def delete_circle_comment(db: Any, email: str, comment_id: str, *, lang: str = "tr", is_demo: bool = False) -> Dict[str, Any]:
    clean, comment = _clean(email), _find(db, "ops_circle_comments", comment_id)
    row = _comment_post(db, comment)
    if clean not in (comment["user_email"], _clean(row["user_email"])):
        raise CircleForbidden("Yalnızca kendi yorumunu veya kendi paylaşımındaki yorumları silebilirsin.", "You can delete your own comments and comments on your own posts.", "Du kannst eigene Kommentare und Kommentare unter eigenen Beiträgen löschen.")
    _run(db, "ops_circle_comments", lambda t: t.delete().eq("id", comment_id))
    _run(db, "ops_circle_comments", lambda t: t.update({"parent_id": ""}).eq("parent_id", comment_id))  # replies of others stay
    return _public(db, [row], clean, lang, is_demo=is_demo)[0]


ANSWER_REWARD = 5


def accept_circle_answer(db: Any, email: str, post_id: str, comment_id: str, *, lang: str = "tr", is_demo: bool = False) -> Dict[str, Any]:
    clean, row, comment = _clean(email), _find(db, "ops_circle_posts", post_id), _find(db, "ops_circle_comments", comment_id)
    if _clean(row["user_email"]) != clean:
        raise CircleForbidden("Çözümü yalnızca soruyu soran seçebilir.", "Only the person who asked can pick the solution.", "Nur wer gefragt hat, kann die Lösung wählen.")
    if row.get("kind") != "question" or comment["post_id"] != post_id or comment["user_email"] == clean:
        raise CircleInput("Bu yorum çözüm olarak seçilemez.", "This comment cannot be picked as the solution.", "Dieser Kommentar kann nicht als Lösung gewählt werden.")
    done = _run(db, "ops_circle_posts", lambda t: t.update({"accepted_comment_id": comment_id, "updated_at": _iso()}).eq("id", post_id).eq("accepted_comment_id", ""))
    if not done:
        raise CircleInput("Bu soru için çözüm zaten seçildi.", "A solution was already picked for this question.", "Für diese Frage wurde bereits eine Lösung gewählt.")
    _notify(db, comment["user_email"], "accepted", get_circle_profile(db, clean), post_id)
    reward = grant_reward(db, comment["user_email"], ANSWER_REWARD, "answer", f"answer:{post_id}", counterpart=clean)
    return {"post": _public(db, [{**row, "accepted_comment_id": comment_id}], clean, lang, is_demo=is_demo)[0], "reward": reward["granted"], "reward_status": reward["status"]}


# ── Verified results from the member's own records ─────────────────────────────────────────────────
def verified_wins(db: Any, email: str, context: Optional[Dict[str, Any]]) -> List[Row]:
    """Improvements OPS measured itself. Only percentages and points: an amount of money never leaves the account."""
    lp = (context or {}).get("live_profit") or {}
    cur, prev = lp.get("current_period_pnl") or {}, lp.get("previous_pnl") or {}
    base = {"measured_at": _iso()[:10], "sample": bool(lp.get("demo"))}
    out: List[Row] = []
    if lp.get("connected") and int(prev.get("orders") or 0) >= 10 and int(cur.get("orders") or 0) >= 10:
        period = {**base, "financial": True, "period_start": cur.get("start"), "period_end": cur.get("end"), "days": 30}
        a, b = prev.get("net_margin_pct"), cur.get("net_margin_pct")
        if a is not None and b is not None and b - a >= 0.5:
            out.append({**period, "key": "margin_up", "topic": "Kârlılık", "unit": "points", "value": round(b - a, 1), "before": a, "after": b})
        for key, field, topic in (("orders_up", "orders", "Reklam"), ("profit_up", "net_profit", "Kârlılık")):
            p, c = float(prev.get(field) or 0), float(cur.get(field) or 0)
            if p > 0 and (c / p - 1) * 100 >= 3:
                pct = round((c / p - 1) * 100, 1)
                out.append({**period, "key": key, "topic": topic, "unit": "percent", "value": pct, "before": 100, "after": round(100 + pct, 1)})
    done = [a for a in _read(db, "ops_actions", lambda q: q.eq("user_email", _clean(email)).limit(500)) if a.get("status") in ("Completed", "Verified") and _dt(a.get("updated_at")) > _now() - timedelta(days=30)]
    if done:
        out.append({**base, "financial": False, "key": "actions_done", "topic": "Genel", "unit": "count", "value": len(done), "days": 30})
    return out


# ── Challenges: against one's own start, never against another shop's revenue ──────────────────────
MIN_COHORT = 5


def _period_key(challenge: Row, at: Optional[datetime] = None) -> str:
    d = at or _now()
    if challenge["cadence"] == "month":
        return d.strftime("%Y-%m")
    iso = d.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


def _period_end(challenge: Row) -> str:
    d = _now().date()
    if challenge["cadence"] == "month":
        return ((d.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1)).isoformat()
    return (d + timedelta(days=6 - d.weekday())).isoformat()


def _entry(db: Any, email: str, challenge_id: str) -> Optional[Row]:
    key = _period_key(_CHALLENGE[challenge_id])
    rows = _read(db, "ops_circle_entries", lambda q: q.eq("user_email", email).eq("challenge_id", challenge_id).eq("period_key", key).limit(1))
    return rows[0] if rows else None


def _update_entry(db: Any, entry: Row, changes: Row) -> None:
    _run(db, "ops_circle_entries", lambda t: t.update({**changes, "updated_at": _iso()}).eq("user_email", entry["user_email"]).eq("challenge_id", entry["challenge_id"]).eq("period_key", entry["period_key"]))


def _challenge_figure(challenge: Row, context: Optional[Dict[str, Any]]) -> Optional[float]:
    metric = challenge["metric"]
    live = hq.snapshot_measurable_metrics(context).get("live_sync") or {}
    return live.get(metric) if metric else None


def toggle_challenge(db: Any, email: str, challenge_id: str, *, context: Optional[Callable[[], Dict[str, Any]]] = None) -> bool:
    """Join or leave. Returns whether the member is in any challenge afterwards."""
    if challenge_id not in _CHALLENGE:
        raise CircleInput("Bu yarışma artık açık değil.", "This challenge is no longer open.", "Diese Challenge ist nicht mehr offen.")
    ch, entry = _CHALLENGE[challenge_id], _entry(db, email, challenge_id)
    if entry:
        _run(db, "ops_circle_entries", lambda t: t.delete().eq("user_email", email).eq("challenge_id", challenge_id).eq("period_key", entry["period_key"]))
        return any(_entry(db, email, c) for c in _CHALLENGE if c != challenge_id)
    start = _challenge_figure(ch, context()) if ch["metric"] and context else None
    _insert(db, "ops_circle_entries", {
        "user_email": email, "challenge_id": challenge_id, "period_key": _period_key(ch), "plan_text": "", "result_text": "", "post_id": "",
        "baseline_json": {} if start is None else {"metric": ch["metric"], "value": start}, "created_at": _iso(), "updated_at": _iso(),
    })
    return True


def save_challenge_step(db: Any, email: str, challenge_id: str, step: str, text: str) -> Row:
    clean, body = _clean(email), (text or "").strip()[:400]
    entry = _entry(db, clean, challenge_id) if challenge_id in _CHALLENGE else None
    if not entry:
        raise CircleInput("Önce bu yarışmaya katıl.", "Join this challenge first.", "Nimm zuerst an dieser Challenge teil.")
    if step not in ("plan", "result") or len(body) < 15:
        raise CircleInput("En az bir cümle yaz (15 karakter).", "Write at least one sentence (15 characters).", "Schreibe mindestens einen Satz (15 Zeichen).")
    _check_text(body)
    if step == "result" and not entry.get("plan_text"):
        raise CircleInput("Önce ne deneyeceğini yaz.", "Write down what you will try first.", "Schreibe zuerst auf, was du ausprobierst.")
    _update_entry(db, entry, {f"{step}_text": body})
    return _challenge_rows(db, clean, "tr", only=challenge_id)[0]


def _steps_done(entry: Row) -> int:
    return sum(1 for k in ("plan_text", "result_text", "post_id") if entry.get(k))


def _challenge_rows(db: Any, email: str, lang: str, only: str = "") -> List[Row]:
    out = []
    for ch in CIRCLE_CHALLENGES:
        if only and ch["id"] != only:
            continue
        key = _period_key(ch)
        entries = _read(db, "ops_circle_entries", lambda q: q.eq("challenge_id", ch["id"]).eq("period_key", key).limit(1000))
        mine = next((e for e in entries if e["user_email"] == email), None)
        shared = [p for p in _read(db, "ops_circle_posts", lambda q: q.eq("challenge_id", ch["id"]).order("created_at", desc=True).limit(200)) if p.get("status") in VISIBLE and _period_key(ch, _dt(p.get("created_at"))) == key]
        big = len(entries) >= MIN_COHORT
        out.append({
            "id": ch["id"], "fam": ch["fam"], "icon": ch["icon"], "cadence": ch["cadence"], "ends_on": _period_end(ch),
            **{k: _lang_pick(lang, *ch[k]) for k in ("title", "desc", "period", "why", "plan_hint")},
            "joined": mine is not None, "entries_count": len(shared), "measured": bool(ch["metric"]),
            # A handful of participants could be recognised, so a small group stays unnamed and uncounted.
            "participants": len(entries) if big else None,
            "finished_pct": round(100 * sum(1 for e in entries if _steps_done(e) == 3) / len(entries)) if big else None,
            "my_entry": None if not mine else {
                "plan": mine.get("plan_text") or "", "result": mine.get("result_text") or "", "post_id": mine.get("post_id") or "",
                "steps_done": _steps_done(mine), "start_value": (mine.get("baseline_json") or {}).get("value"),
            },
        })
    return out


# ── Reward ledger ──────────────────────────────────────────────────────────────────────────────────
MAX_DAILY_CREDITS = 25
MAX_WEEKLY_CREDITS = 60
MAX_PAID_REVIEWS_PER_DAY = 5
MAX_PAID_MEMORIES_PER_DAY = 3
_REASONS: Dict[str, Text3] = {
    "mission": ("Görev ilk kontrolden geçti", "Mission passed the first check", "Mission hat die erste Prüfung bestanden"),
    "mission_peer": ("Görev topluluk onayı aldı", "Mission approved by the community", "Mission von der Community bestätigt"),
    "review": ("Başka bir üyenin katkısını değerlendirdin", "You reviewed another member's contribution", "Du hast einen Beitrag geprüft"),
    "answer": ("Yanıtın çözüm seçildi", "Your answer became the solution", "Deine Antwort wurde zur Lösung"),
    "clone": ("Şablonun bir üyenin işine yaradı", "Your template helped a member", "Deine Vorlage hat jemandem geholfen"),
    "memory": ("OPS'a işinle ilgili bir kural öğrettin", "You taught OPS a rule about your business", "Du hast OPS eine Regel beigebracht"),
    "manual": ("OPS ekibi ekledi", "Added by the OPS team", "Vom OPS-Team hinzugefügt"),
}


def monthly_budget() -> int:
    """Credits the whole community may earn in a calendar month. OPS_CIRCLE_MONTHLY_BUDGET changes it."""
    try:
        return max(0, int(os.getenv("OPS_CIRCLE_MONTHLY_BUDGET", "2000")))
    except ValueError:
        return 2000


def _month_spent(db: Any) -> int:
    start, before, total = _now().replace(day=1, hour=0, minute=0, second=0, microsecond=0), None, 0
    while True:
        rows = _read(db, "ops_reward_ledger", lambda q: (q.gte("created_at", _iso(start)) if before is None else q.gte("created_at", _iso(start)).lt("created_at", before)).order("created_at", desc=True).limit(500))
        total += sum(int(r["amount"]) for r in rows if r.get("status") in ("pending", "applied"))
        if len(rows) < 500:
            return total
        before = rows[-1]["created_at"]


def _own_ledger(db: Any, email: str) -> List[Row]:
    return _read(db, "ops_reward_ledger", lambda q: q.eq("user_email", email).order("created_at", desc=True).limit(500))


def _spent(rows: List[Row], days: int) -> int:
    first = (_now() - timedelta(days=days - 1)).date()
    return sum(int(r["amount"]) for r in rows if r.get("status") in ("pending", "applied") and _dt(r.get("updated_at") or r.get("created_at")).date() >= first)


def _balance(db: Any, email: str) -> Optional[int]:
    if db is None:
        return sum(int(r["amount"]) for r in _own_ledger(db, email) if r["status"] == "applied")
    rows = _run(db, "users", lambda t: t.select("bonus_analyses").eq("email", email).limit(1))
    return int(rows[0].get("bonus_analyses") or 0) if rows else None


def _add_to_balance(db: Any, email: str, delta: int) -> None:
    """Compare and set, so two credits at the same moment both count."""
    if db is None or email.endswith(".invalid"):
        return  # without a database the ledger itself is the balance; sample members of the demo have no account
    for _ in range(6):
        rows = _run(db, "users", lambda t: t.select("bonus_analyses").eq("email", email).limit(1))
        if not rows:
            raise DurablePersistenceError("Reward account not found")
        have = rows[0].get("bonus_analyses")
        after = max(0, int(have or 0) + delta)
        done = _run(db, "users", lambda t: t.update({"bonus_analyses": after}).eq("email", email) if have is None else t.update({"bonus_analyses": after}).eq("email", email).eq("bonus_analyses", have))
        if done:
            return
    raise DurablePersistenceError("Reward balance changed too often to update")


def _move(db: Any, row_id: str, before: str, after: str, note: str = "") -> bool:
    changes = {"status": after, "updated_at": _iso(), **({"note": note} if note else {})}
    return bool(_run(db, "ops_reward_ledger", lambda t: t.update(changes).eq("id", row_id).eq("status", before)))


def _settle(db: Any, email: str) -> None:
    """Pay what is queued, oldest first, as far as the limits allow. Whoever moves a row out of 'queued' pays it."""
    rows = _own_ledger(db, email)
    queued = [r for r in reversed(rows) if r.get("status") == "queued"]
    if not queued:
        return
    today, week, month = _spent(rows, 1), _spent(rows, 7), _month_spent(db)
    for r in queued:
        n = int(r["amount"])
        if today + n > MAX_DAILY_CREDITS or week + n > MAX_WEEKLY_CREDITS or month + n > monthly_budget():
            return
        if not _move(db, r["id"], "queued", "pending"):
            continue
        try:
            _add_to_balance(db, email, n)
        except Exception:
            _move(db, r["id"], "pending", "queued")
            raise
        _move(db, r["id"], "pending", "applied")
        today, week, month = today + n, week + n, month + n
        _notify(db, email, "reward", None, r["id"], amount=n, key=f"reward:{r['id']}")


def _paid_because_of(db: Any, email: str, other: str, reason: str) -> bool:
    since = _now() - timedelta(days=30)
    return any(r.get("counterpart") == other and r["reason"] == reason and r.get("status") != "reversed" and _dt(r.get("created_at")) > since for r in _own_ledger(db, email))


def grant_reward(db: Any, email: str, amount: int, reason: str, key: str, *, counterpart: str = "") -> Dict[str, Any]:
    """Pay a verified contribution once. `key` names the contribution; a repeat of the same key pays nothing.

    status: applied (paid now), queued (a limit is reached, paid later), repeat, mutual (two members reward each
    other in turn for the same kind of thing, which is not paid)."""
    clean, other = _clean(email), _clean(counterpart)
    if not clean or amount <= 0:
        return {"granted": 0, "status": "repeat", "balance": 0}
    if other and _paid_because_of(db, other, clean, reason):
        return {"granted": 0, "status": "mutual", "balance": _balance(db, clean) or 0}
    row_id = f"rw-{_key(key)}"
    fresh = _insert(db, "ops_reward_ledger", {"id": row_id, "user_email": clean, "amount": int(amount), "reason": reason, "counterpart": other, "status": "queued", "note": "", "created_at": _iso(), "updated_at": _iso()})
    _settle(db, clean)
    if not fresh:
        return {"granted": 0, "status": "repeat", "balance": _balance(db, clean) or 0}
    rows = _read(db, "ops_reward_ledger", lambda q: q.eq("id", row_id).limit(1))
    status = rows[0]["status"] if rows else "queued"
    return {"granted": int(amount) if status == "applied" else 0, "status": status, "balance": _balance(db, clean) or 0}


def reverse_reward(db: Any, ledger_id: str, actor: str, note: str) -> Row:
    row = _find(db, "ops_reward_ledger", ledger_id)
    if len((note or "").strip()) < 5:
        raise CircleInput("Geri alma nedenini yaz.", "Write why it is reversed.", "Bitte den Grund angeben.")
    if row["status"] == "applied" and _move(db, ledger_id, "applied", "reversed", note.strip()[:300]):
        _add_to_balance(db, row["user_email"], -int(row["amount"]))
    elif not (row["status"] in ("queued", "pending") and _move(db, ledger_id, row["status"], "reversed", note.strip()[:300])):
        raise CircleInput("Bu ödül zaten geri alınmış.", "This reward was already reversed.", "Diese Gutschrift wurde bereits zurückgenommen.")
    _audit(db, actor, "reward_reversed", ledger_id, note)
    return {"id": ledger_id, "status": "reversed"}


def reward_summary(db: Any, email: str, lang: str) -> Dict[str, Any]:
    clean = _clean(email)
    _settle(db, clean)
    rows = _own_ledger(db, clean)
    return {
        "balance": _balance(db, clean), "earned_today": _spent(rows, 1), "earned_week": _spent(rows, 7), "daily_limit": MAX_DAILY_CREDITS, "weekly_limit": MAX_WEEKLY_CREDITS,
        "earned_total": sum(int(r["amount"]) for r in rows if r["status"] == "applied"), "queued": sum(int(r["amount"]) for r in rows if r["status"] == "queued"),
        "history": [{"amount": int(r["amount"]), "status": r["status"], "at": r["created_at"], "label": _lang_pick(lang, *_REASONS.get(r["reason"], _REASONS["manual"]))} for r in rows[:12]],
    }


# ── Missions ───────────────────────────────────────────────────────────────────────────────────────
def check_mission_answer(message: str) -> List[Row]:
    """The objective part of the check. The same list is shown to the member before they send."""
    words = [w for w in _norm(message).split() if len(w) > 1]
    return [{"key": "length", "ok": len((message or "").strip()) >= 30}, {"key": "words", "ok": len(words) >= 5 and len(set(words)) >= 4},
            {"key": "privacy", "ok": not (contains_pii_or_secret(message) or _PHONE_RE.search(message or "") or _MONEY_RE.search(message or ""))}]


def submit_mission(db: Any, email: str, task_id: str, title: str, message: str, category: str = "mission", rating: Optional[int] = None) -> Dict[str, Any]:
    clean = _clean(email)
    answers = _read(db, "feedback_submissions", lambda q: q.eq("kind", "task").eq("task_id", task_id).order("created_at", desc=True).limit(500))
    mine = next(iter(_read(db, "feedback_submissions", lambda q: q.eq("user_email", clean).eq("kind", "task").eq("task_id", task_id).limit(1))), None)
    key = f"mission:{clean}:{task_id}"
    if mine is None:
        failed = {c["key"] for c in check_mission_answer(message) if not c["ok"]}
        if "privacy" in failed:
            raise CircleInput("Yanıtta e-posta, telefon, gizli anahtar veya para tutarı var. Onu çıkarıp tekrar gönder.", "The answer contains an e-mail, phone number, secret key or amount of money. Remove it and send again.", "Die Antwort enthält E-Mail, Telefonnummer, Schlüssel oder Geldbetrag. Bitte entfernen.")
        if failed:
            raise CircleInput("Yanıt biraz daha açıklama istiyor: en az 30 karakter ve 5 kelime.", "The answer needs a little more: at least 30 characters and 5 words.", "Die Antwort braucht etwas mehr: mindestens 30 Zeichen und 5 Wörter.")
        if any(_norm(r.get("message")) == _norm(message) for r in answers):
            raise CircleInput("Bu yanıt başka bir üyeninkiyle aynı. Kendi deneyimini yaz.", "This answer is the same as another member's. Write your own experience.", "Diese Antwort gleicht der eines anderen Mitglieds. Schreibe deine eigene Erfahrung.")
        _member(db, clean)
        _run(db, "feedback_submissions", lambda t: t.insert({
            "user_email": clean, "user_name": "", "kind": "task", "category": (category or "mission")[:40], "task_id": task_id, "rating": rating,
            "title": title, "message": message, "bonus_awarded": TASK_REWARDS[task_id],
        }))
    # Also after a repeat: when the first request stored the answer but could not pay, this pays it. The key keeps it to once.
    reward = grant_reward(db, clean, TASK_REWARDS[task_id], "mission", key)
    return {"already_claimed": mine is not None, **reward}


def peer_queue(db: Any, email: str) -> List[Row]:
    clean, blocked = _clean(email), set(hq.get_blocked_authors(db, email))
    rows = _read(db, "feedback_submissions", lambda q: q.eq("kind", "task").order("created_at", desc=True).limit(60))
    names = {p["user_email"]: p for p in _in(db, "ops_circle_profiles", "user_email", [_clean(r.get("user_email")) for r in rows])}
    items = []
    for r in rows:
        author = _clean(r.get("user_email"))
        handle = _default_circle_handle(author)
        if author == clean or handle.lower() in blocked or clean in [_clean(v) for v in r.get("peer_voters") or []] or r.get("peer_status") in ("approved", "rejected") or r.get("task_id") not in _MISSION:
            continue
        if not all(c["ok"] for c in check_mission_answer(r.get("message") or "")):
            continue  # answers from before the check may hold a contact detail; they are not shown to others
        items.append({"id": r.get("id"), "author_label": (names.get(author) or {}).get("display_name") or f"OPS Üyesi {_member_code(author)[:4].upper()}", "author_handle": handle, "task_id": r["task_id"],
                      "message": r.get("message") or "", "helpful_votes": int(r.get("helpful_votes") or 0), "unhelpful_votes": int(r.get("unhelpful_votes") or 0), "created_at": r.get("created_at")})
    return items[:8]


def _account_too_new(db: Any, email: str) -> bool:
    if db is None:
        return False
    rows = _run(db, "users", lambda t: t.select("created_at").eq("email", email).limit(1))
    created = rows[0].get("created_at") if rows else None
    return bool(created) and _dt(created) > _now() - timedelta(days=3)


def review_mission(db: Any, email: str, submission_id: Any, decision: str) -> Dict[str, Any]:
    clean = _clean(email)
    if decision not in ("helpful", "needs_work"):
        raise CircleInput("Bu karar desteklenmiyor.", "This decision is not supported.", "Diese Entscheidung wird nicht unterstützt.")
    row = _find(db, "feedback_submissions", submission_id)
    author, voters = _clean(row.get("user_email")), [_clean(v) for v in row.get("peer_voters") or []]
    if row.get("kind", "task") != "task":
        raise CircleMissing()
    if author == clean:
        raise CircleInput("Kendi katkını onaylayamazsın.", "You cannot review your own contribution.", "Du kannst deinen eigenen Beitrag nicht prüfen.")
    if clean in voters:
        err = CircleInput("Bu katkıyı zaten değerlendirdin.", "You already reviewed this contribution.", "Du hast diesen Beitrag schon geprüft.")
        err.status = 409
        raise err
    # Two members who approve each other in turn, or a brand-new account, do not move the decision.
    mutual = any(author in [_clean(v) for v in r.get("peer_voters") or []] for r in _read(db, "feedback_submissions", lambda q: q.eq("user_email", clean).eq("kind", "task").limit(100)))
    counted = not mutual and not _account_too_new(db, clean)
    helpful = int(row.get("helpful_votes") or 0) + (1 if counted and decision == "helpful" else 0)
    unhelpful = int(row.get("unhelpful_votes") or 0) + (1 if counted and decision == "needs_work" else 0)
    status, was = row.get("peer_status") or "pending", row.get("peer_status") or "pending"
    if was == "pending":
        status = "approved" if helpful >= 2 else "rejected" if unhelpful >= 2 and helpful == 0 else "pending"
    _run(db, "feedback_submissions", lambda t: t.update({"peer_voters": voters + [clean], "helpful_votes": helpful, "unhelpful_votes": unhelpful, "peer_status": status, "peer_reward_granted": status == "approved" or bool(row.get("peer_reward_granted"))}).eq("id", submission_id))
    author_paid = 0
    if status == "approved" and was != "approved":
        author_paid = _approve_mission(db, author, row, "mission_approved")
    elif status == "rejected" and was != "rejected":
        _notify(db, author, "mission_rejected", None, str(row.get("task_id") or ""), key=f"mission_rejected:{submission_id}")
    mine = _own_ledger(db, clean)
    today = _now().date()
    paid_today = sum(1 for r in mine if r["reason"] == "review" and _dt(r["created_at"]).date() == today)
    reward = grant_reward(db, clean, 2, "review", f"review:{submission_id}:{clean}") if counted and paid_today < MAX_PAID_REVIEWS_PER_DAY else {"granted": 0, "balance": _balance(db, clean) or 0}
    return {"peer_status": status, "counted": counted, "reviewer_bonus": reward["granted"], "author_bonus_granted": author_paid, "bonus_analyses": reward["balance"]}


def _approve_mission(db: Any, author: str, row: Row, note: str) -> int:
    paid = grant_reward(db, author, PEER_BONUS, "mission_peer", f"mission_peer:{row.get('id')}")["granted"]
    _notify(db, author, note, None, str(row.get("task_id") or ""), key=f"{note}:{row.get('id')}")
    return paid


def _mission_rows(db: Any, email: str, lang: str) -> List[Row]:
    sent = {r.get("task_id"): r for r in _read(db, "feedback_submissions", lambda q: q.eq("user_email", email).eq("kind", "task").order("created_at", desc=False).limit(200))}
    claims, appeals = state_get(db, email, "mission_claims"), {a["task_id"]: a for a in reversed(state_get(db, email, "mission_appeals", []))}
    out = []
    for m in CIRCLE_MISSIONS:
        r, appeal = sent.get(m["id"]), appeals.get(m["id"])
        status = "open" if not r else {"approved": "approved", "rejected": "rejected"}.get(r.get("peer_status") or "", "in_review")
        if not r and m["id"] in claims:
            status = "taken"
        out.append({
            "id": m["id"], "fam": m["fam"], "icon": m["icon"], "minutes": m["minutes"], "reward": m["reward"], "peer_bonus": PEER_BONUS, "status": status,
            **{k: _lang_pick(lang, *m[k]) for k in ("title", "ask", "purpose")}, "shares": _lang_pick(lang, *_SHARES_TEXT),
            "my_answer": (r or {}).get("message") or "", "helpful_votes": int((r or {}).get("helpful_votes") or 0), "appeal": (appeal or {}).get("status") or "",
        })
    order = {"taken": 0, "rejected": 1, "open": 2, "in_review": 3, "approved": 4}
    return sorted(out, key=lambda x: order[x["status"]])


def appeal_mission(db: Any, email: str, task_id: str, reason: str) -> None:
    clean, text = _clean(email), (reason or "").strip()[:500]
    if len(text) < 8:
        raise CircleInput("İtiraz nedenini en az 8 karakterle yaz.", "Explain your appeal in at least 8 characters.", "Begründe deinen Einspruch mit mindestens 8 Zeichen.")
    _check_text(text)
    if not _read(db, "feedback_submissions", lambda q: q.eq("user_email", clean).eq("kind", "task").eq("task_id", task_id).limit(1)):
        raise CircleInput("Bu görev için gönderdiğin bir yanıt yok.", "You have not sent an answer for this mission.", "Du hast für diese Mission keine Antwort gesendet.")
    appeals = state_get(db, clean, "mission_appeals", [])
    if any(a["task_id"] == task_id and a.get("status") == "pending_review" for a in appeals):
        raise CircleInput("Bu görev için itirazın zaten inceleniyor.", "Your appeal for this mission is already under review.", "Dein Einspruch zu dieser Mission wird bereits geprüft.")
    state_put(db, clean, "mission_appeals", ([{"task_id": task_id, "reason": text, "status": "pending_review", "at": _iso()}] + appeals)[:50])


# ── Achievements: about the member's own habits, never a rank ──────────────────────────────────────
_ACHIEVEMENTS: List[Tuple[str, str, int, Text3, Text3]] = [
    ("first_share", "wand", 1, ("İlk söz", "First word", "Erstes Wort"), ("Bir deneyimini paylaş", "Share one experience", "Teile eine Erfahrung")),
    ("listener", "comment", 5, ("İyi dinleyici", "Good listener", "Guter Zuhörer"), ("Beş paylaşıma yorum yaz", "Comment on five posts", "Kommentiere fünf Beiträge")),
    ("helper", "heart", 3, ("Yol gösteren", "Guide", "Wegweiser"), ("Yorumların üç kez faydalı bulunsun", "Have your comments found helpful three times", "Drei hilfreiche Kommentare")),
    ("solver", "check", 1, ("Çözümü bulan", "Problem solver", "Problemlöser"), ("Bir yanıtın çözüm seçilsin", "Have an answer picked as the solution", "Eine Antwort wird zur Lösung")),
    ("contributor", "gift", 1, ("Güvenilir katkı", "Trusted contributor", "Verlässlicher Beitrag"), ("Bir görevin topluluk onayı alsın", "Get one mission approved", "Eine Mission wird bestätigt")),
    ("finisher", "flag", 1, ("Sözünü tutan", "Follow-through", "Durchgezogen"), ("Bir yarışmanın üç adımını bitir", "Finish all three steps of a challenge", "Schließe eine Challenge ab")),
    ("steady", "trophy", 3, ("İstikrarlı", "Steady", "Beständig"), ("Üç ayrı dönemde yarışma bitir", "Finish challenges in three periods", "Challenges in drei Zeiträumen abschließen")),
    ("curious", "bookmark", 3, ("Meraklı", "Curious", "Neugierig"), ("Denemek istediğin üç fikri kaydet", "Save three ideas you want to try", "Speichere drei Ideen")),
]


def achievements(db: Any, email: str, lang: str) -> List[Row]:
    clean = _clean(email)
    own = lambda table, n=500: _read(db, table, lambda q: q.eq("user_email", clean).limit(n))
    posts, comments, entries = own("ops_circle_posts"), own("ops_circle_comments"), own("ops_circle_entries")
    own_ids, comment_ids = {p["id"] for p in posts}, [c["id"] for c in comments]
    helpful = [r for r in _in(db, "ops_circle_reactions", "target_id", comment_ids) if r["kind"] == "helpful"]
    solved = [p for p in _in(db, "ops_circle_posts", "id", [c["post_id"] for c in comments]) if p.get("accepted_comment_id") in comment_ids]
    finished = [e for e in entries if _steps_done(e) == 3]
    approved = _read(db, "feedback_submissions", lambda q: q.eq("user_email", clean).eq("kind", "task").eq("peer_status", "approved").limit(50))
    saved = _read(db, "ops_circle_reactions", lambda q: q.eq("user_email", clean).eq("kind", "save").limit(50))
    counts = {"first_share": len(posts), "listener": len({c["post_id"] for c in comments} - own_ids), "helper": len(helpful), "solver": len(solved), "contributor": len(approved),
              "finisher": len(finished), "steady": len({e["period_key"] for e in finished}), "curious": len(saved)}
    rows = [{"key": k, "icon": icon, "title": _lang_pick(lang, *title), "desc": _lang_pick(lang, *desc), "have": min(counts[k], need), "need": need, "earned": counts[k] >= need} for k, icon, need, title, desc in _ACHIEVEMENTS]
    return sorted(rows, key=lambda r: (r["earned"], -r["have"] / r["need"]))  # what is closest to done comes first


# ── The screen ─────────────────────────────────────────────────────────────────────────────────────
PAGE = 20
_WHY: Dict[str, Text3] = {
    "following": ("Takip ettiğin biri", "Someone you follow", "Du folgst dieser Person"),
    "sector": ("Senin sektörün", "Your sector", "Deine Branche"),
    "joined": ("Katıldığın topluluk", "A community you joined", "Community, der du folgst"),
    "waiting": ("Yanıt bekliyor", "Waiting for an answer", "Wartet auf Antwort"),
    "challenge": ("Katıldığın yarışma", "A challenge you joined", "Deine Challenge"),
}


def _rank(post: Row, prof: Row, mine: set) -> Tuple[float, str]:
    """Newer first, moved up by what connects the post to this member. The strongest link is shown as the reason."""
    if post["is_mine"]:
        return 30.0 - (_now() - _dt(post["created_at"])).total_seconds() / 3600 / 6, ""
    links = {
        "following": 40 if post["author_handle"] in prof["following_handles"] else 0,
        "challenge": 26 if post["challenge_id"] in mine else 0,
        "waiting": 24 if post["kind"] == "question" and not post["accepted_comment_id"] and post["comments_count"] == 0 else 0,
        "sector": 20 if post["sector"] == prof["sector"] and post["sector"] != "Genel E-Ticaret" else 0,
        "joined": 14 if post["sector"] in (prof["joined_sectors"] or []) and post["sector"] != "Genel E-Ticaret" else 0,
    }
    age = (_now() - _dt(post["created_at"])).total_seconds() / 3600
    helpful = sum(c["helpful_count"] for c in post["comments"])
    why = max(links, key=lambda k: links[k])
    return sum(links.values()) + 6 * math.log1p(post["likes_count"] + 2 * helpful + post["comments_count"]) - age / 6, why if links[why] else ""


def _next_step(prof: Row, posts: List[Row], challenges: List[Row], missions: List[Row], queue: List[Row]) -> Row:
    if prof["is_new"] or not prof.get("bio"):
        return {"key": "profile", "target": "profile"}
    pending = next((c for c in challenges if c["my_entry"] and c["my_entry"]["steps_done"] < 3), None)
    if pending:
        return {"key": "challenge", "target": "challenges", "id": pending["id"], "label": pending["title"], "step": pending["my_entry"]["steps_done"] + 1}
    waiting = next((p for p in posts if p["kind"] == "question" and not p["is_mine"] and not p["comments_count"]), None)
    if waiting:
        return {"key": "answer", "target": "post", "id": waiting["id"], "label": waiting["title"]}
    if queue:
        return {"key": "review", "target": "missions", "count": len(queue)}
    mission = next((m for m in missions if m["status"] in ("open", "taken")), None)
    if mission:
        return {"key": "mission", "target": "missions", "id": mission["id"], "label": mission["title"], "reward": mission["reward"], "minutes": mission["minutes"]}
    return {"key": "share", "target": "compose"}


def get_circle_bundle(db: Any, email: str, *, tab: str = "feed", sector: str = "", topic: str = "", before: str = "", is_demo: bool = False, lang: str = "tr") -> Dict[str, Any]:
    clean = _clean(email)
    prof, blocked = get_circle_profile(db, clean), set(hq.get_blocked_authors(db, clean))
    sector, topic = sector if sector in CIRCLE_SECTORS else "", topic if topic in CIRCLE_TOPICS else ""

    def page(q: Any) -> Any:
        q = q.eq("sector", sector) if sector else q
        q = q.eq("tag", topic) if topic else q
        return (q.lt("created_at", before) if before else q).order("created_at", desc=True).limit(PAGE * 3)

    if tab == "following":
        rows = _in(db, "ops_circle_posts", "author_handle", prof["following_handles"] + [prof["handle"]], page)
    elif tab == "saved":
        saves = _read(db, "ops_circle_reactions", lambda q: q.eq("user_email", clean).eq("kind", "save").order("created_at", desc=True).limit(300))
        rows = _in(db, "ops_circle_posts", "id", [s["target_id"] for s in saves], page)
    elif tab == "profile":
        rows = _read(db, "ops_circle_posts", lambda q: page(q.eq("user_email", clean)))
    else:
        rows = _read(db, "ops_circle_posts", page)
    fetched = len(rows)
    rows = sorted((r for r in rows if _is_open_to(r, clean) and str(r.get("author_handle") or "").lower() not in blocked), key=lambda r: str(r.get("created_at")), reverse=True)
    if tab == "challenges":
        rows = [r for r in rows if r.get("challenge_id")]
    more = len(rows) > PAGE or fetched >= PAGE * 3
    rows = rows[:PAGE]
    posts = _public(db, rows, clean, lang, is_demo=is_demo, blocked=blocked)
    challenges = _challenge_rows(db, clean, lang)
    if tab == "feed":
        joined = {c["id"] for c in challenges if c["joined"]}
        scored = [(*_rank(p, prof, joined), p) for p in posts]
        posts = [{**p, "why": _lang_pick(lang, *_WHY[why]) if why else ""} for _, why, p in sorted(scored, key=lambda x: -x[0])]
    out: Dict[str, Any] = {"posts": posts, "next_before": str(rows[-1].get("created_at")) if rows and more else ""}
    if before:
        return out  # "show more" needs the next posts and nothing else

    missions, queue, notes = _mission_rows(db, clean, lang), peer_queue(db, clean), _notifications(db, clean, lang)
    week = [r for r in _read(db, "ops_circle_posts", lambda q: q.gte("created_at", _iso(_now() - timedelta(days=7))).order("created_at", desc=True).limit(500)) if (r.get("status") or "visible") in VISIBLE]
    voices = {_clean(r.get("user_email")) for r in week}
    in_sector: Dict[str, set] = {}
    for p in _read(db, "ops_circle_profiles", lambda q: q.limit(1000)) if tab == "explore" else []:
        for s in {p.get("sector"), *(p.get("joined_sectors") or [])}:
            in_sector.setdefault(s, set()).add(p["user_email"])
    out.update({
        "is_demo": is_demo, "profile": {k: v for k, v in prof.items() if k != "user_email"},
        "sectors": [{"name": s, "label": circle_sector_label(s, lang), "joined": s in (prof["joined_sectors"] or []), "posts_week": sum(1 for r in week if r.get("sector") == s),
                     "members": len(in_sector[s]) if len(in_sector.get(s, ())) >= MIN_COHORT else None} for s in CIRCLE_SECTORS],
        "topics": [{"name": t, "label": circle_topic_label(t, lang)} for t in CIRCLE_TOPICS],
        "challenges": challenges, "missions": missions, "peer_queue": queue, "notifications": notes, "unread": sum(1 for n in notes if not n["read"]),
        "blocked_authors": sorted(blocked), "blocked_members": [{"handle": h, "name": _name_of(db, h)} for h in sorted(blocked)], "rewards": reward_summary(db, clean, lang),
        "pulse": {"posts": len(week), "questions": sum(1 for r in week if r.get("kind") == "question" and not r.get("accepted_comment_id")), "members": len(voices) if len(voices) >= MIN_COHORT else None},
        "next_step": _next_step(prof, posts, challenges, missions, queue),
    })
    if tab == "explore":
        out["people"] = _suggested(db, clean, prof, blocked, lang)
    if tab == "profile":
        out["achievements"] = achievements(db, clean, lang)
        out["followers"] = len(_read(db, "ops_circle_follows", lambda q: q.eq("handle", prof["handle"]).limit(1000)))
    return out


def _name_of(db: Any, handle: str) -> str:
    rows = _read(db, "ops_circle_posts", lambda q: q.eq("author_handle", handle).limit(1)) if handle.startswith("@") else []
    return rows[0].get("author_name") or handle if rows else handle


def _suggested(db: Any, email: str, prof: Row, blocked: set, lang: str) -> List[Row]:
    """People who wrote something recently and agreed to be found."""
    seen: Dict[str, Row] = {}
    for r in _read(db, "ops_circle_posts", lambda q: q.order("created_at", desc=True).limit(200)):
        h = r.get("author_handle") or ""
        if h and h not in seen and _clean(r["user_email"]) != email and h not in prof["following_handles"] and h.lower() not in blocked and (r.get("status") or "visible") in VISIBLE:
            seen[h] = r
    people = {p["handle"]: p for p in _in(db, "ops_circle_profiles", "handle", list(seen))}
    rows = [{"handle": h, "name": (people.get(h) or {}).get("display_name") or r.get("author_name") or h, "sector_label": circle_sector_label((people.get(h) or {}).get("sector") or r.get("sector") or "", lang),
             "same_sector": ((people.get(h) or {}).get("sector") or r.get("sector")) == prof["sector"], "last_title": r.get("title") or ""}
            for h, r in seen.items() if (people.get(h) or {}).get("discoverable", True)]
    return sorted(rows, key=lambda x: not x["same_sector"])[:8]


def in_language(data: Any, lang: str, is_demo: bool) -> Any:
    """The name OPS gives a member who has not chosen one, and the sample community, in the reader's language.
    What a member wrote is never touched."""
    if lang not in ("en", "de"):
        return data
    import ops_demo
    pick = 0 if lang == "en" else 1

    def walk(v: Any) -> Any:
        if isinstance(v, dict):
            return {k: walk(x) for k, x in v.items()}
        if isinstance(v, list):
            return [walk(x) for x in v]
        if not isinstance(v, str):
            return v
        if is_demo and v in ops_demo.CIRCLE_TEXT:
            return ops_demo.CIRCLE_TEXT[v][pick]
        return re.sub(r"^OPS Üyesi(?= [0-9A-F]{4}$|$)", ("OPS Member", "OPS-Mitglied")[pick], v)

    return walk(data)


def get_member(db: Any, email: str, handle: str, *, lang: str = "tr", is_demo: bool = False) -> Dict[str, Any]:
    clean, handle = _clean(email), handle.strip()[:40]
    me, blocked = get_circle_profile(db, clean), set(hq.get_blocked_authors(db, clean))
    rows = _read(db, "ops_circle_profiles", lambda q: q.eq("handle", handle).limit(1))
    raw = [r for r in _read(db, "ops_circle_posts", lambda q: q.eq("author_handle", handle).order("created_at", desc=True).limit(30)) if _is_open_to(r, clean)]
    if (not rows and not raw) or handle.lower() in blocked:
        raise CircleMissing()
    p = rows[0] if rows else {}
    sector = p.get("sector") or (raw[0].get("sector") if raw else "Genel E-Ticaret")
    return {
        "handle": handle, "name": p.get("display_name") or (raw[0].get("author_name") if raw else handle), "bio": p.get("bio") or "", "sector_label": circle_sector_label(sector, lang),
        "is_me": handle == me["handle"], "following": handle in me["following_handles"], "since": str(p.get("created_at") or (raw[-1].get("created_at") if raw else ""))[:10],
        "followers": len(_read(db, "ops_circle_follows", lambda q: q.eq("handle", handle).limit(1000))),
        "achievements": [a for a in achievements(db, p["user_email"], lang) if a["earned"]] if p.get("show_achievements") else [],
        "posts": _public(db, raw, clean, lang, is_demo=is_demo, blocked=blocked),
    }


def leave_circle(db: Any, email: str) -> None:
    """Remove everything this member put into the community. Earned credits and their ledger stay."""
    clean, prof = _clean(email), get_circle_profile(db, email)
    _drop_posts(db, [p["id"] for p in _read(db, "ops_circle_posts", lambda q: q.eq("user_email", clean).limit(1000))])
    for table in ("ops_circle_comments", "ops_circle_reactions", "ops_circle_follows", "ops_circle_entries", "ops_circle_notifications", "ops_circle_profiles"):
        _run(db, table, lambda t: t.delete().eq("user_email", clean))
    _run(db, "ops_circle_follows", lambda t: t.delete().eq("handle", prof["handle"]))
    _run(db, "ops_circle_notifications", lambda t: t.delete().eq("actor_handle", prof["handle"]))


# ── Moderation ─────────────────────────────────────────────────────────────────────────────────────
REPORTS_TO_HIDE = 3
_REPORT_TABLES = {"post": "ops_circle_posts", "comment": "ops_circle_comments"}
# Older community areas. OPS HQ can read what was reported there and close the report; hiding exists only for Circle.
_OLDER_REPORTS = {"question": ("community_questions", "title", "body"), "answer": ("community_answers", "", "body"), "template": ("community_templates", "title", "description")}


def check_report(db: Any, email: str, target_type: str, target_id: str) -> None:
    clean, row = _clean(email), _find(db, _REPORT_TABLES[target_type], target_id)
    if not _is_open_to(row, clean):
        raise CircleMissing()
    if _clean(row["user_email"]) == clean:
        raise CircleInput("Kendi içeriğini bildiremezsin. İstersen silebilirsin.", "You cannot report your own content. You can delete it.", "Du kannst eigene Inhalte nicht melden, aber löschen.")
    recent = [r for r in _read(db, "feedback_submissions", lambda q: q.eq("user_email", clean).eq("category", "moderation").order("created_at", desc=True).limit(50)) if _dt(r.get("created_at")) > _now() - timedelta(days=1)]
    if len(recent) >= 20:
        raise CircleLimit("Bugün 20 bildirim gönderdin. Yarın devam edebilirsin.", "You sent 20 reports today. You can continue tomorrow.", "Du hast heute 20 Meldungen gesendet. Morgen geht es weiter.")


def after_report(db: Any, target_type: str, target_id: str) -> bool:
    """Three different members are enough to hide something until OPS HQ has looked at it."""
    table = _REPORT_TABLES.get(target_type)
    if not table:
        return False
    rows = _read(db, "feedback_submissions", lambda q: q.eq("category", "moderation").eq("task_id", f"report:{target_type}:{target_id}").limit(100))
    if len({_clean(r["user_email"]) for r in rows if (r.get("peer_status") or "pending") == "pending"}) < REPORTS_TO_HIDE:
        return False
    hidden = _run(db, table, lambda t: t.update({"status": "hidden"}).eq("id", target_id).eq("status", "visible"))
    if hidden:
        _notify(db, hidden[0]["user_email"], "hidden", None, target_id if target_type == "post" else hidden[0]["post_id"], key=f"hidden:{target_id}")
    return bool(hidden)


def _audit(db: Any, actor: str, action: str, target: str, note: str = "") -> None:
    _run(db, "ops_circle_audit", lambda t: t.insert({"id": f"ca-{secrets.token_hex(10)}", "actor": _clean(actor), "action": action, "target": target, "note": (note or "").strip()[:300], "created_at": _iso()}))


def _close_report(db: Any, actor: str, target_type: str, target_id: str, note: str) -> Row:
    """Only for reports that restore and remove cannot settle: deleted content and the older community areas."""
    if target_type in _REPORT_TABLES and _read(db, _REPORT_TABLES[target_type], lambda q: q.eq("id", target_id).limit(1)):
        raise CircleInput("Bu içerik hâlâ duruyor. Yayında bırak veya kaldır.", "This content still exists. Keep it or remove it.", "Dieser Inhalt existiert noch. Behalten oder entfernen.")
    if not _run(db, "feedback_submissions", lambda t: t.update({"peer_status": "rejected"}).eq("category", "moderation").eq("task_id", f"report:{target_type}:{target_id}")):
        raise CircleMissing()
    _audit(db, actor, "report_close", f"{target_type}:{target_id}", note)
    return {"id": target_id, "status": "closed"}


def moderate(db: Any, actor: str, target_type: str, target_id: str, decision: str, note: str = "") -> Row:
    if decision == "close":
        return _close_report(db, actor, target_type, target_id, note)
    if target_type not in _REPORT_TABLES or decision not in ("restore", "remove"):
        raise CircleInput("Bu karar desteklenmiyor.", "This decision is not supported.", "Diese Entscheidung wird nicht unterstützt.")
    row, status = _find(db, _REPORT_TABLES[target_type], target_id), "cleared" if decision == "restore" else "removed"
    _run(db, _REPORT_TABLES[target_type], lambda t: t.update({"status": status}).eq("id", target_id))
    _run(db, "feedback_submissions", lambda t: t.update({"peer_status": "approved" if decision == "remove" else "rejected"}).eq("category", "moderation").eq("task_id", f"report:{target_type}:{target_id}"))
    _audit(db, actor, f"content_{decision}", f"{target_type}:{target_id}", note)
    if decision == "remove" or row.get("status") in ("hidden", "removed"):
        _notify(db, row["user_email"], "removed" if decision == "remove" else "restored", None, target_id if target_type == "post" else row["post_id"])
    return {"id": target_id, "status": status}


def _appeal_states(db: Any) -> List[Tuple[str, List[Row]]]:
    if db is not None:
        try:
            rows = db.table("ops_user_state").select("*").eq("state_key", "mission_appeals").limit(1000).execute().data or []
            return [(r["user_email"], list(r["value_json"] or [])) for r in rows]
        except Exception as exc:
            if not hq._table_missing(exc):
                raise DurablePersistenceError(f"Appeals could not be read: {exc}") from exc
    return [(e, list(v)) for (e, k), v in hq._MEM_STATE.items() if k == "mission_appeals"]


def decide_appeal(db: Any, actor: str, appeal_id: str, decision: str, note: str = "") -> Row:
    if decision not in ("approve", "reject"):
        raise CircleInput("Bu karar desteklenmiyor.", "This decision is not supported.", "Diese Entscheidung wird nicht unterstützt.")
    for email, appeals in _appeal_states(db):
        for a in appeals:
            if f"{_member_code(email)}:{a['task_id']}" != appeal_id or a.get("status") != "pending_review":
                continue
            row = _read(db, "feedback_submissions", lambda q: q.eq("user_email", email).eq("kind", "task").eq("task_id", a["task_id"]).limit(1))
            paid = 0
            if decision == "approve" and row:
                _run(db, "feedback_submissions", lambda t: t.update({"peer_status": "approved", "peer_reward_granted": True}).eq("id", row[0]["id"]))
                paid = _approve_mission(db, email, row[0], "appeal_approved")
            else:
                _notify(db, email, "appeal_rejected", None, a["task_id"])
            a.update(status="approved" if decision == "approve" else "rejected", decided_at=_iso())
            state_put(db, email, "mission_appeals", appeals)
            _audit(db, actor, f"appeal_{decision}", appeal_id, note)
            return {"id": appeal_id, "status": a["status"], "paid": paid}
    raise CircleMissing()


def _older_content(db: Any, kind: str, target_id: str) -> List[Row]:
    if kind not in _OLDER_REPORTS or not target_id.isdigit():
        return []
    table, title, body = _OLDER_REPORTS[kind]
    return [{"title": r.get(title) or "", "body": r.get(body) or ""} for r in _read(db, table, lambda q: q.eq("id", int(target_id)).limit(1))]


def hq_queue(db: Any) -> Dict[str, Any]:
    """What OPS HQ has to decide, and what was paid. Members appear by handle here as well."""
    groups: Dict[str, List[Row]] = {}
    for r in _read(db, "feedback_submissions", lambda q: q.eq("category", "moderation").order("created_at", desc=True).limit(500)):
        if (r.get("peer_status") or "pending") == "pending":
            groups.setdefault(str(r.get("task_id") or ""), []).append(r)
    reports = []
    for ref, rows in groups.items():
        _, kind, target_id = (ref.split(":", 2) + ["", ""])[:3]
        found = _read(db, _REPORT_TABLES[kind], lambda q: q.eq("id", target_id).limit(1)) if kind in _REPORT_TABLES else _older_content(db, kind, target_id)
        reports.append({"type": kind, "id": target_id, "reporters": len({r["user_email"] for r in rows}), "reasons": sorted({r.get("message") or "" for r in rows})[:5], "first_at": rows[-1].get("created_at"),
                        "status": "legacy" if found and kind not in _REPORT_TABLES else found[0].get("status") if found else "deleted", "author_handle": found[0].get("author_handle") or "" if found else "",
                        "title": found[0].get("title") or "" if found else "", "body": found[0].get("body") or "" if found else ""})
    appeals = []
    for email, items in _appeal_states(db):
        for a in items:
            if a.get("status") == "pending_review":
                row = _read(db, "feedback_submissions", lambda q: q.eq("user_email", email).eq("kind", "task").eq("task_id", a["task_id"]).limit(1))
                appeals.append({"id": f"{_member_code(email)}:{a['task_id']}", "task_id": a["task_id"], "mission": _lang_pick("tr", *_MISSION[a["task_id"]]["title"]) if a["task_id"] in _MISSION else a["task_id"],
                                "reason": a["reason"], "answer": row[0].get("message") if row else "", "at": a.get("at")})
    ledger = _read(db, "ops_reward_ledger", lambda q: q.order("created_at", desc=True).limit(100))
    return {
        "reports": sorted(reports, key=lambda r: -r["reporters"]), "appeals": appeals, "budget": {"month_limit": monthly_budget(), "month_spent": _month_spent(db)},
        "ledger": [{"id": r["id"], "member": _default_circle_handle(r["user_email"]), "amount": r["amount"], "kind": r["reason"], "reason": _lang_pick("tr", *_REASONS.get(r["reason"], _REASONS["manual"])), "status": r["status"], "note": r.get("note") or "", "at": r["created_at"]} for r in ledger],
        "audit": [{k: r.get(k) for k in ("action", "target", "note", "created_at")} for r in _read(db, "ops_circle_audit", lambda q: q.order("created_at", desc=True).limit(50))],
    }
