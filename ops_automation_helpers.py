"""Alert engine and AI/heuristic invoice scanner helpers for OPS Intelligence."""

from __future__ import annotations

import base64
import json
import os
import re
from datetime import datetime, date
from typing import Any, Dict, List, Optional

from openai import OpenAI

import ai_client


def compute_live_alerts(
    profit_data: Optional[Dict[str, Any]],
    ad_rows: Optional[List[Dict[str, Any]]],
    tax_dates: Optional[List[Dict[str, Any]]] = None,
    min_roas: float = 2.5,
    target_margin: float = 20.0,
) -> Dict[str, Any]:
    """Build prioritized actionable alerts from live profit SKUs, ad ROAS, and tax deadlines."""
    alerts: List[Dict[str, Any]] = []
    pdata = profit_data if isinstance(profit_data, dict) else {}
    cur = str(pdata.get("currency") or "TRY")
    skus = pdata.get("skus") if isinstance(pdata.get("skus"), list) else []

    for s in skus:
        title = str(s.get("title") or s.get("sku") or "SKU")
        sku_code = str(s.get("sku") or "")
        margin = float(s.get("net_margin_pct") or 0.0)
        net_profit = float(s.get("net_profit") or 0.0)
        ret_pct = float(s.get("return_rate_pct") or 0.0)
        inv = int(s.get("inventory") or 0)
        sold = int(s.get("units_sold") or 0)
        days_left = s.get("days_of_stock_left")
        reord = str(s.get("reorder_status") or "")

        if s.get("status") == "losing" or net_profit < 0:
            alerts.append({
                "id": f"bleed_{sku_code or title}",
                "severity": "critical",
                "kind": "profit_bleed",
                "target_page": "sku-profit",
                "target_sub": "skus",
                "title": f"Kâr Erimesi: {title}",
                "detail": f"Katkı kârı {net_profit:,.0f} {cur} (marj %{margin:.1f}). Fiyat artışı veya reklam durdurma önerilir.",
                "metric": f"%{margin:.1f}",
            })
        elif ret_pct >= 12.0 and sold > 0:
            alerts.append({
                "id": f"ret_{sku_code or title}",
                "severity": "warning",
                "kind": "high_returns",
                "target_page": "sku-profit",
                "target_sub": "skus",
                "title": f"Yüksek İade Oranı: {title}",
                "detail": f"İade oranı %{ret_pct:.1f}. Gidiş-dönüş kargo kaybı net kârınızı eritiyor.",
                "metric": f"%{ret_pct:.1f}",
            })
        elif 0 < sold and margin < float(target_margin) and len(alerts) < 8:
            alerts.append({
                "id": f"lowm_{sku_code or title}",
                "severity": "warning",
                "kind": "low_margin",
                "target_page": "sku-profit",
                "target_sub": "sim",
                "title": f"Hedef Marj Altı: {title}",
                "detail": f"Mevcut marj %{margin:.1f}; hedef marjınız %{float(target_margin):.0f} altında.",
                "metric": f"%{margin:.1f}",
            })

        if reord in ("out_of_stock", "critical") or (sold > 0 and inv <= 5):
            days_txt = f"{days_left} gün" if days_left is not None else "kritik"
            alerts.append({
                "id": f"stk_{sku_code or title}",
                "severity": "critical" if inv <= 0 else "warning",
                "kind": "stock_critical",
                "target_page": "sku-profit",
                "target_sub": "forecast",
                "title": f"Kritik Stok: {title}",
                "detail": f"Kalan stok: {inv} adet ({days_txt}). Satış hızını kaybetmeden tedarik geçin.",
                "metric": f"{inv} ad.",
            })

    arb = pdata.get("channel_arbitrage") if isinstance(pdata.get("channel_arbitrage"), list) else []
    for a in arb[:2]:
        gap = float(a.get("margin_gap_pct") or 0.0)
        if gap >= 8.0:
            alerts.append({
                "id": f"arb_{a.get('sku') or a.get('title')}",
                "severity": "opportunity",
                "kind": "arbitrage",
                "target_page": "sku-profit",
                "target_sub": "arbitrage",
                "title": f"Kanal Arbitraj Fırsatı: {a.get('title')}",
                "detail": f"En kârlı kanal ({str(a.get('best_channel') or '').upper()}) diğerine göre +{gap:.1f} puan daha kârlı.",
                "metric": f"+{gap:.1f} puan",
            })

    for ad in (ad_rows or [])[:30]:
        spend = float(ad.get("spend") or 0.0)
        rev = float(ad.get("revenue") or 0.0)
        clicks = int(ad.get("clicks") or 0)
        if spend <= 0:
            continue
        roas = (rev / spend) if spend > 0 else 0.0
        cname = str(ad.get("campaign_name") or ad.get("channel") or "Kampanya")
        if (rev == 0 and spend >= 150 and clicks >= 15) or (0 < roas < float(min_roas)):
            alerts.append({
                "id": f"ad_{ad.get('id') or cname}",
                "severity": "critical" if roas < max(1.0, float(min_roas) * 0.65) else "warning",
                "kind": "low_roas",
                "target_page": "ads",
                "target_sub": "",
                "title": f"Düşük ROAS Kampanyası: {cname}",
                "detail": f"ROAS {roas:.2f}× (Hedef: {float(min_roas):.1f}× · Harcama: {spend:,.0f}). Bütçe revizyonu önerilir.",
                "metric": f"{roas:.2f}×",
            })

    today = date.today()
    for td in (tax_dates or []):
        due_s = str(td.get("due_date") or "")[:10]
        try:
            d_obj = datetime.strptime(due_s, "%Y-%m-%d").date()
            diff = (d_obj - today).days
            if 0 <= diff <= 14:
                alerts.append({
                    "id": f"tax_{due_s}_{td.get('title','')[:12]}",
                    "severity": "warning",
                    "kind": "tax_due",
                    "target_page": "tax",
                    "target_sub": "",
                    "title": f"Vergi Tarihi Yaklaşıyor: {td.get('title')}",
                    "detail": f"Son tarih {due_s} ({diff} gün kaldı). Vergi kasası rezervinizi kontrol edin.",
                    "metric": f"{diff}g",
                })
        except Exception:
            pass

    sev_rank = {"critical": 0, "warning": 1, "opportunity": 2}
    alerts.sort(key=lambda x: sev_rank.get(x.get("severity", "warning"), 9))
    alerts = alerts[:18]

    counts = {
        "critical": sum(1 for a in alerts if a["severity"] == "critical"),
        "warning": sum(1 for a in alerts if a["severity"] == "warning"),
        "opportunity": sum(1 for a in alerts if a["severity"] == "opportunity"),
        "total": len(alerts),
    }
    return {"alerts": alerts, "counts": counts, "checked_at": datetime.utcnow().isoformat() + "Z"}


def format_alerts_digest_text(alerts_payload: Dict[str, Any]) -> str:
    """Render concise plain-text alert summary for Telegram / Slack / Email dispatch."""
    alerts = alerts_payload.get("alerts") or []
    counts = alerts_payload.get("counts") or {}
    if not alerts:
        return "OPS Intelligence: Tüm mağaza, stok ve ROAS metrikleri sağlıklı; aktif kritik alarm yok."
    lines = [
        f"🚨 OPS Canlı Risk Radarı ({counts.get('critical', 0)} Kritik · {counts.get('warning', 0)} Uyarı · {counts.get('opportunity', 0)} Fırsat)",
        "",
    ]
    for a in alerts[:8]:
        ico = "🔴" if a["severity"] == "critical" else ("🟡" if a["severity"] == "warning" else "🟢")
        lines.append(f"{ico} {a['title']} [{a.get('metric', '')}]")
        lines.append(f"   {a['detail']}")
    return "\n".join(lines)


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
