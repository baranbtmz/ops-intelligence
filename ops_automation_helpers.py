"""Alert engine and AI/heuristic invoice scanner helpers for OPS Intelligence."""

from __future__ import annotations

import base64
import json
import os
import re
from datetime import datetime, date
from typing import Any, Dict, List, Optional, Sequence

from openai import OpenAI

import ai_client
from commerce_model import fmt_num


# What the bell can speak about. An owner may switch a topic off (ops_hq_v2.MY_OPS_TOPICS).
ALERT_TOPICS = {"profit_bleed": "profit", "high_returns": "profit", "low_margin": "profit", "stock_critical": "stock", "low_roas": "ads", "tax_due": "tax", "arbitrage": "channels"}


def _pick(lang: str, tr: str, en: str, de: str) -> str:
    return en if lang == "en" else de if lang == "de" else tr


def _pct(v: float, lang: str) -> str:
    n = fmt_num(v, lang, 1)
    return _pick(lang, f"%{n}", f"{n}%", f"{n} %")


def _known(v: Any) -> Optional[float]:
    """None stays None: an unknown figure never raises an alert as if it were zero."""
    try:
        return None if v is None or v == "" else float(v)
    except (TypeError, ValueError):
        return None


def compute_live_alerts(
    profit_data: Optional[Dict[str, Any]],
    ad_rows: Optional[List[Dict[str, Any]]],
    tax_dates: Optional[List[Dict[str, Any]]] = None,
    min_roas: float = 2.5,
    target_margin: float = 20.0,
    lang: str = "tr",
    muted: Sequence[str] = (),
) -> Dict[str, Any]:
    """Prioritized alerts from product profit, stock, ad return and tax dates, in the reader's language. Topics in `muted` are only counted."""
    alerts: List[Dict[str, Any]] = []
    pdata = profit_data if isinstance(profit_data, dict) else {}
    cur = str(pdata.get("currency") or "")
    skus = pdata.get("skus") if isinstance(pdata.get("skus"), list) else []

    def add(kind: str, key: Any, severity: str, page: str, sub: str, title: str, detail: str, metric: str) -> None:
        prefix = {"profit_bleed": "bleed", "high_returns": "ret", "low_margin": "lowm", "stock_critical": "stk", "arbitrage": "arb", "low_roas": "ad", "tax_due": "tax"}[kind]
        alerts.append({"id": f"{prefix}_{key}", "severity": severity, "kind": kind, "topic": ALERT_TOPICS[kind], "target_page": page, "target_sub": sub, "title": title, "detail": detail, "metric": metric})

    low_margins = 0
    for s in skus:
        title = str(s.get("title") or s.get("sku") or "SKU")
        key = str(s.get("sku") or "") or title
        margin, net, ret, inv = (_known(s.get(k)) for k in ("net_margin_pct", "net_profit", "return_rate_pct", "inventory"))
        sold = int(_known(s.get("units_sold")) or 0)

        if net is not None and net < 0:
            shown = _pct(margin, lang) if margin is not None else ""
            add("profit_bleed", key, "critical", "sku-profit", "skus",
                _pick(lang, f"Zarar eden ürün: {title}", f"Losing money: {title}", f"Verlustbringer: {title}"),
                _pick(lang, f"Katkı kârı {fmt_num(net, lang)} {cur}. Fiyatını, maliyetini ve reklamını gözden geçir.", f"Contribution profit {fmt_num(net, lang)} {cur}. Review its price, cost and ads.", f"Deckungsbeitrag {fmt_num(net, lang)} {cur}. Prüfen Sie Preis, Kosten und Werbung."), shown)
        elif ret is not None and ret >= 12.0 and sold > 0:
            add("high_returns", key, "warning", "sku-profit", "skus",
                _pick(lang, f"İadesi yüksek: {title}", f"Many returns: {title}", f"Viele Retouren: {title}"),
                _pick(lang, f"İade oranı {_pct(ret, lang)}. İade kargosu kârından gidiyor.", f"Return rate {_pct(ret, lang)}. Return shipping comes out of your profit.", f"Retourenquote {_pct(ret, lang)}. Der Rückversand geht vom Gewinn ab."), _pct(ret, lang))
        elif margin is not None and sold > 0 and margin < float(target_margin) and low_margins < 8:
            low_margins += 1
            add("low_margin", key, "warning", "sku-profit", "sim",
                _pick(lang, f"Hedef marjın altında: {title}", f"Below your target margin: {title}", f"Unter Zielmarge: {title}"),
                _pick(lang, f"Marj {_pct(margin, lang)}, hedef {_pct(target_margin, lang)}.", f"Margin {_pct(margin, lang)}, target {_pct(target_margin, lang)}.", f"Marge {_pct(margin, lang)}, Ziel {_pct(target_margin, lang)}."), _pct(margin, lang))

        if inv is not None and sold > 0 and (str(s.get("reorder_status") or "") in ("out_of_stock", "critical") or inv <= 5):
            n, days = fmt_num(max(inv, 0), lang, 0), _known(s.get("days_of_stock_left"))
            left = "" if days is None or inv <= 0 else _pick(lang, f", yaklaşık {fmt_num(days, lang, 0)} günlük", f", about {fmt_num(days, lang, 0)} days", f", etwa {fmt_num(days, lang, 0)} Tage")
            add("stock_critical", key, "critical" if inv <= 0 else "warning", "sku-profit", "forecast",
                _pick(lang, f"Tükendi: {title}", f"Sold out: {title}", f"Ausverkauft: {title}") if inv <= 0 else _pick(lang, f"Stoğu azaldı: {title}", f"Running low: {title}", f"Bestand niedrig: {title}"),
                _pick(lang, f"Kalan stok: {n} adet{left}.", f"Left in stock: {n}{left}.", f"Restbestand: {n} Stück{left}."), _pick(lang, f"{n} adet", f"{n} left", f"{n} Stk."))

    # Only products really sold on two channels; an assumed margin is no reason to alert.
    arb = [a for a in (pdata.get("channel_arbitrage") if isinstance(pdata.get("channel_arbitrage"), list) else []) if a.get("mode") == "live_multi"]
    for a in arb[:2]:
        gap = _known(a.get("margin_gap_pct"))
        if gap is not None and gap >= 8.0:
            name, best = a.get("title"), str(a.get("best_channel") or "").capitalize()
            pts = fmt_num(gap, lang, 1)
            add("arbitrage", a.get("sku") or name, "opportunity", "sku-profit", "arbitrage",
                _pick(lang, f"Bir kanalda daha kârlı: {name}", f"Earns more on one channel: {name}", f"Auf einem Kanal rentabler: {name}"),
                _pick(lang, f"{best} kanalındaki marj {pts} puan daha yüksek.", f"The margin on {best} is {pts} points higher.", f"Die Marge auf {best} ist {pts} Punkte höher."), _pick(lang, f"+{pts} puan", f"+{pts} pts", f"+{pts} Pkt."))

    judged = set()  # the newest record of a campaign speaks for it
    for ad in (ad_rows or [])[:30]:
        spend, rev, clicks = _known(ad.get("spend")), _known(ad.get("revenue")), _known(ad.get("clicks")) or 0
        if not spend or spend <= 0 or rev is None:
            continue
        cname = str(ad.get("campaign_name") or ad.get("channel") or _pick(lang, "Kampanya", "Campaign", "Kampagne"))
        if cname in judged:
            continue
        judged.add(cname)
        roas = rev / spend
        if (rev == 0 and spend >= 150 and clicks >= 15) or (0 < roas < float(min_roas)):
            r, goal, spent = fmt_num(roas, lang, 2), fmt_num(min_roas, lang, 1), f"{fmt_num(spend, lang)} {str(ad.get('currency') or '')}".strip()
            add("low_roas", ad.get("id") or cname, "critical" if roas < max(1.0, float(min_roas) * 0.65) else "warning", "ads", "",
                _pick(lang, f"Reklam hedefin altında: {cname}", f"Ad below target: {cname}", f"Anzeige unter Ziel: {cname}"),
                _pick(lang, f"Harcanan her 1 birim {r} getirdi, hedef {goal}. Harcama: {spent}.", f"Each 1 spent brought back {r}; the target is {goal}. Spend: {spent}.", f"Jede ausgegebene 1 brachte {r}, Ziel {goal}. Ausgaben: {spent}."), f"{r}×")

    today = date.today()
    for td in (tax_dates or []):
        due = str(td.get("due_date") or "")[:10]
        try:
            diff = (datetime.strptime(due, "%Y-%m-%d").date() - today).days
        except ValueError:
            continue
        if 0 <= diff <= 14:
            name = td.get("title")
            when = _pick(lang, "bugün", "today", "heute") if diff == 0 else _pick(lang, f"{diff} gün kaldı", f"{diff} day{'' if diff == 1 else 's'} left", f"noch {diff} Tag{'' if diff == 1 else 'e'}")
            add("tax_due", f"{due}_{str(name or '')[:12]}", "warning", "tax", "",
                _pick(lang, f"Vergi tarihi yaklaşıyor: {name}", f"Tax date coming up: {name}", f"Steuertermin naht: {name}"),
                _pick(lang, f"Son gün {due} ({when}). Ayırdığın parayı kontrol et.", f"Due {due} ({when}). Check what you have set aside.", f"Fällig am {due} ({when}). Prüfen Sie Ihre Rücklage."), when)

    kept = [a for a in alerts if a["topic"] not in muted]
    hidden = len(alerts) - len(kept)
    kept.sort(key=lambda x: {"critical": 0, "warning": 1, "opportunity": 2}[x["severity"]])
    kept = kept[:18]
    counts = {k: sum(1 for a in kept if a["severity"] == k) for k in ("critical", "warning", "opportunity")}
    return {"alerts": kept, "counts": {**counts, "total": len(kept)}, "hidden": hidden, "checked_at": datetime.utcnow().isoformat() + "Z"}


def format_alerts_digest_text(alerts_payload: Dict[str, Any], lang: str = "tr") -> str:
    """Render concise plain-text alert summary for Telegram / Slack / Email dispatch."""
    alerts = alerts_payload.get("alerts") or []
    counts = alerts_payload.get("counts") or {}
    hidden = int(alerts_payload.get("hidden") or 0)
    left_out = [_pick(lang, f"Kapattığın konularda {hidden} uyarı daha var.", f"{hidden} more in topics you switched off.", f"{hidden} weitere in ausgeschalteten Themen.")] if hidden else []
    if not alerts:
        return "\n".join([_pick(lang, "OPS Intelligence: Şu an uyarı yok.", "OPS Intelligence: No alerts right now.", "OPS Intelligence: Derzeit keine Hinweise.")] + left_out)
    c, w, o = (counts.get(k, 0) for k in ("critical", "warning", "opportunity"))
    lines = [_pick(lang, f"OPS uyarıları ({c} kritik, {w} uyarı, {o} fırsat)", f"OPS alerts ({c} critical, {w} warnings, {o} opportunities)", f"OPS Hinweise ({c} kritisch, {w} Warnungen, {o} Chancen)"), ""]
    for a in alerts[:8]:
        ico = "🔴" if a["severity"] == "critical" else ("🟡" if a["severity"] == "warning" else "🟢")
        lines.append(f"{ico} {a['title']}" + (f" [{a['metric']}]" if a.get("metric") else ""))
        lines.append(f"   {a['detail']}")
    return "\n".join(lines + ([""] + left_out if left_out else []))


def _heuristic_extract_invoice(text: str, filename: str = "") -> Dict[str, Any]:
    low = (text + " " + filename).lower()
    vendor = "Fatura / Gider"
    category = "other"
    if any(k in low for k in ("meta", "facebook", "instagram")):
        vendor = "Meta Platforms (Reklam Faturası)"
        category = "ad_spend"
    elif any(k in low for k in ("google", "adwords", "youtube")):
        vendor = "Google Ads"
        category = "ad_spend"
    elif "tiktok" in low:
        vendor = "TikTok Ads"
        category = "ad_spend"
    elif any(k in low for k in ("aras", "yurtiçi", "yurtici", "mng", "ups", "dhl", "fedex", "kargo", "shipping", "ptt", "hepsijet", "trendyol express")):
        vendor = "Kargo & Lojistik Faturası"
        category = "shipping"
    elif any(k in low for k in ("shopify", "trendyol", "amazon", "etsy", "aws", "railway", "openai")):
        vendor = "Platform & Yazılım Aboneliği"
        category = "software"
    elif any(k in low for k in ("tedarik", "toptan", "supplier", "kumaş", "üretim", "imlat", "imalat")):
        vendor = "Tedarik / Ürün Alımı (COGS)"
        category = "cogs"

    cur = "TRY"
    if "$" in text or "usd" in low:
        cur = "USD"
    elif "€" in text or "eur" in low:
        cur = "EUR"

    nums = []
    for m in re.findall(r"(?<!\d)(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)", text):
        norm = m.replace(".", "").replace(",", ".") if ("," in m and "." in m and m.rfind(",") > m.rfind(".")) else (
            m.replace(",", "") if ("," in m and "." in m and m.rfind(".") > m.rfind(",")) else m.replace(",", ".")
        )
        try:
            v = float(norm)
            if 1.0 <= v <= 10_000_000.0:
                nums.append(v)
        except Exception:
            pass
    amount = max(nums) if nums else 0.0
    vat_amount = round(amount * (0.20 / 1.20), 2) if amount > 0 else 0.0

    date_m = re.search(r"(\d{4}-\d{2}-\d{2}|\d{2}[./]\d{2}[./]\d{4})", text)
    dt = date.today().isoformat()
    if date_m:
        raw_d = date_m.group(1)
        if "-" in raw_d:
            dt = raw_d
        else:
            parts = re.split(r"[./]", raw_d)
            if len(parts) == 3:
                dt = f"{parts[2]}-{parts[1]}-{parts[0]}"

    return {
        "vendor": vendor,
        "category": category,
        "type": "expense",
        "amount": round(amount, 2),
        "vat_amount": vat_amount,
        "currency": cur,
        "date": dt,
        "summary": f"{vendor} için otomatik okunan belge kaydı.",
        "source": "heuristic",
    }


def scan_invoice_document(
    file_bytes: Optional[bytes],
    filename: str,
    content_type: str,
    raw_text: str = "",
    openai_api_key: str = "",
) -> Dict[str, Any]:
    """Extract structured expense + VAT details from uploaded receipt image/PDF or raw text."""
    text_sample = (raw_text or "").strip()
    if not text_sample and file_bytes:
        try:
            decoded = file_bytes.decode("utf-8", errors="ignore")
            printable = " ".join(re.findall(r"[A-Za-z0-9ğüşöçıİĞÜŞÖÇ.,:/$€₺@\-_%+]{2,}", decoded))
            text_sample = printable[:6000]
        except Exception:
            text_sample = ""

    mime = (content_type or "").lower()
    fname_low = (filename or "").lower()
    is_image = mime.startswith("image/") or fname_low.endswith((".png", ".jpg", ".jpeg", ".webp"))
    is_pdf = "pdf" in mime or fname_low.endswith(".pdf")

    if openai_api_key and (file_bytes or text_sample):
        try:
            client = OpenAI(api_key=openai_api_key, timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "45")), max_retries=1)
            sys_msg = (
                "You extract structured bookkeeping fields from invoices/receipts. "
                "Return strict JSON object with keys: vendor (string), category (one of: ad_spend, shipping, cogs, software, tax, other), "
                "type (always 'expense' unless credit note then 'income'), amount (number, total payable amount), "
                "vat_amount (number, 0 if not shown), currency (TRY, USD, or EUR), date (YYYY-MM-DD), summary (short concise note)."
            )
            user_content: List[Dict[str, Any]] = [{"type": "input_text", "text": f"Filename: {filename}\nExtract invoice totals, vendor, VAT, currency, date.\n{text_sample[:3000]}"}]
            if file_bytes and is_image and len(file_bytes) <= 4_500_000:
                img_mime = mime if mime.startswith("image/") else "image/jpeg"
                b64 = base64.b64encode(file_bytes).decode("ascii")
                user_content.append({"type": "input_image", "image_url": f"data:{img_mime};base64,{b64}"})
            elif file_bytes and is_pdf and len(file_bytes) <= 4_500_000:
                b64 = base64.b64encode(file_bytes).decode("ascii")
                user_content.append({"type": "input_file", "filename": filename or "invoice.pdf", "file_data": f"data:application/pdf;base64,{b64}"})

            resp = client.responses.create(
                model=os.getenv("OPENAI_INVOICE_MODEL", "gpt-4o-mini"),
                input=[{"role": "system", "content": sys_msg}, {"role": "user", "content": user_content}],
                text={"format": {"type": "json_object"}},
                max_output_tokens=600,
                store=False,
            )
            ai_client.report_usage("invoice", resp)
            parsed = json.loads(resp.output_text)
            if isinstance(parsed, dict) and (parsed.get("vendor") or parsed.get("amount") is not None):
                parsed["amount"] = round(float(parsed.get("amount") or 0.0), 2)
                parsed["vat_amount"] = round(float(parsed.get("vat_amount") or 0.0), 2)
                parsed["currency"] = str(parsed.get("currency") or "TRY").upper()[:3]
                parsed["type"] = "income" if parsed.get("type") == "income" else "expense"
                parsed["source"] = "openai"
                return parsed
        except Exception:
            pass

    return _heuristic_extract_invoice(text_sample, filename)
