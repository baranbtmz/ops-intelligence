"""
E-Ticaret Operasyonel Analiz Sistemi
Adım 2: AI Analiz Motoru - OpenAI Entegrasyonu

Ek kurulum:
pip install openai --break-system-packages
"""

import os
import json
import time
from datetime import datetime, timedelta, timezone
from dataclasses import dataclass
from typing import Optional
import numpy as np
from openai import OpenAI
from dataclasses import field
from ai_client import create_json_response

# Adım 1'den içe aktar
from data_layer import run_pipeline, ShopifyConfig


# ─────────────────────────────────────────────
# KONFİGÜRASYON
# ─────────────────────────────────────────────

@dataclass
class AIConfig:
    api_key: str = ""
    model: str = field(default_factory=lambda: os.getenv("OPENAI_ANALYSIS_MODEL", "gpt-6-astra"))
    language: str = "en"
    use_mock_ai: bool = True


# ─────────────────────────────────────────────
# PROMPT ŞABLONLARI
# ─────────────────────────────────────────────

SYSTEM_PROMPT = """You are an operations analyst for e-commerce stores.
Your job is to analyze the supplied operational metrics, identify root causes, and produce a concrete prioritized action plan.

Return ONLY valid JSON. Do not include Markdown or extra text.
Language: {language}

Write 3 or 4 findings, the most important first. Write short: the merchant reads this on a phone. Every amount carries the currency code given in the data; never use another currency.

JSON structure:
{{
  "executive_summary": "2 sentences, at most 45 words",
  "overall_health_score": score between 0-100,
  "overall_health_label": "Critical | Poor | Average | Good | Excellent",
  "findings": [
    {{
      "area": "area name",
      "severity": "critical | warning | ok",
      "title": "at most 8 words",
      "root_cause": "one sentence, at most 25 words",
      "impact": "one sentence, at most 18 words",
      "recommendation": "one concrete step, at most 25 words",
      "priority": 1-5 (1=most urgent),
      "estimated_effort": "Low | Medium | High",
      "estimated_impact": "Low | Medium | High"
    }}
  ],
  "quick_wins": ["3 actions for this week, at most 15 words each"],
  "kpi_targets": {{
    "fulfillment_target_hours": number,
    "inventory_reorder_point": number,
    "target_cancellation_rate_pct": number
  }},
  "swot": {{
    "strengths": ["2 strengths, at most 10 words each"],
    "weaknesses": ["2 weaknesses, at most 10 words each"],
    "opportunities": ["2 opportunities, at most 10 words each"],
    "threats": ["2 risks, at most 10 words each"]
  }}
}}"""

ANALYSIS_PROMPT = """Analyze the following e-commerce operations data:

=== ORDER FULFILLMENT TIME ===
- Mean: {fulfillment_mean} hours
- Median: {fulfillment_median} hours
- P95: {fulfillment_p95} hours
- Orders over 72 hours: {orders_over_72h} ({orders_over_72h_pct}%)
- Status: {fulfillment_status}

=== INVENTORY ANALYSIS ===
- Average inventory turnover: {avg_turnover}x
- Number of critical stock variants: {critical_items_count}
- Critical products: {critical_items}
- Total product variants: {total_products}

=== REVENUE METRICS ===
- Total revenue: {total_revenue} {currency}
- Total orders: {total_orders}
- Valid orders: {valid_orders}
- Average order value: {aov} {currency}
- Cancellation rate: {cancellation_rate}%
- Fully refunded orders: {refund_rate}% of all orders
- Orders with a partial refund, not in that share: {partly_refunded}
- Average items per order: {avg_items}

Base every statement on the data above. If data is missing, state the limitation explicitly in JSON."""


# ─────────────────────────────────────────────
# MOCK AI YANITI (API key olmadan test için)
# ─────────────────────────────────────────────

MOCK_AI_RESPONSE = {
    "executive_summary": "Order fulfillment time is below the industry average, indicating good performance. However, critical stock levels detected in 3 products may lead to revenue loss and customer dissatisfaction. Cancellation and return rates are within acceptable limits, but there are cross-sell opportunities to increase average order value.",
    "overall_health_score": 68,
    "overall_health_label": "Average",
    "findings": [
        {
            "area": "Inventory Management",
            "severity": "critical",
            "title": "3 Products with Critical Stock Levels",
            "root_cause": "Coconut Shampoo (0 stock), Vitamin C Cream (9 units) and Midnight Oud Perfume (16 units) are at risk of stockout. Reorder points appear to be undefined in the supply chain.",
            "impact": "If these 3 products account for ~35% of total sales, stockouts could cause €13,000+ revenue loss in 90 days. Ad spend is also wasted if Meta Ads traffic is directed to out-of-stock products.",
            "recommendation": "Contact your supplier immediately. Place urgent order for Coconut Shampoo. Set 'reorder points' for all products in Shopify (minimum 30 units). Auto-pause Meta Ads for products when stock runs out.",
            "priority": 1,
            "estimated_effort": "Low",
            "estimated_impact": "High"
        },
        {
            "area": "Order Fulfillment",
            "severity": "ok",
            "title": "Fulfillment Time Under Control",
            "root_cause": "Median fulfillment is 12.1 hours and P95 is 39.5 hours. Only 1 order took more than 72 hours, which is competitive for a store outside Amazon Prime expectations.",
            "impact": "Current performance supports customer satisfaction. Fast shipping can be emphasized in marketing to improve conversion.",
            "recommendation": "Highlight fast shipping on product pages and in Meta Ads. Aim to bring P95 below 24 hours.",
            "priority": 4,
            "estimated_effort": "Low",
            "estimated_impact": "Medium"
        },
        {
            "area": "Revenue Optimization",
            "severity": "warning",
            "title": "AOV Increase Opportunity Available",
            "root_cause": "Average order value is €201. In beauty and cosmetics, cross-sell bundles such as serum + toner + cream can usually lift basket size by 20-30%.",
            "impact": "Raising AOV from €201 to €250 at the current order volume would create more than €9,800 in additional 90-day revenue.",
            "recommendation": "Add a frequently-bought-together offer in Shopify, launch skincare bundles, and test a cart upsell widget.",
            "priority": 2,
            "estimated_effort": "Medium",
            "estimated_impact": "High"
        },
        {
            "area": "Cancellation & Return Management",
            "severity": "ok",
            "title": "Cancellation and Return Rates Acceptable",
            "root_cause": "Cancellation is 3.5% and refund rate is 3.0%, both within a reasonable range for the category. There is still room to document return reasons more precisely.",
            "impact": "Current rates are manageable, but better product content and return-cause tracking can reduce avoidable losses further.",
            "recommendation": "Track return reasons in Shopify, strengthen product imagery and descriptions for frequently returned SKUs, and surface a clear satisfaction guarantee.",
            "priority": 5,
            "estimated_effort": "Low",
            "estimated_impact": "Low"
        },
        {
            "area": "Ad-Inventory Alignment",
            "severity": "warning",
            "title": "No Meta Ads and Inventory Synchronization",
            "root_cause": "Meta Ads budget may keep flowing to out-of-stock products, wasting ad spend and negatively impacting customer experience.",
            "impact": "If 20% of a €50 daily ad budget is sent to out-of-stock products, the store could waste roughly €300 per month.",
            "recommendation": "Check Shopify-Meta Catalog synchronization. Set up automation to pause ad sets when stock drops below 10 units (possible with Shopify Flow or Zapier).",
            "priority": 3,
            "estimated_effort": "Medium",
            "estimated_impact": "Medium"
        }
    ],
    "quick_wins": [
        "Contact the supplier for Coconut Shampoo today and place an urgent replenishment order.",
        "Pause Meta Ads ad sets for products with zero inventory inside the Shopify-linked catalog.",
        "Add a fast-shipping label to product pages so the store's fulfillment speed is visible to buyers."
    ],
    "kpi_targets": {
        "fulfillment_target_hours": 24,
        "inventory_reorder_point": 30,
        "target_cancellation_rate_pct": 2.5
    },
    "swot": {
        "strengths": [
            "Fast order fulfillment (median 12h) — competitive advantage vs industry average of 48h",
            "Low cancellation rate (3.5%) — well below the 5-8% cosmetics sector average",
            "Diverse product portfolio with strong margin potential"
        ],
        "weaknesses": [
            "Critical stock issues on 3 key products risk stockouts and lost revenue",
            "AOV of €201 below €250 target — cross-sell opportunities untapped",
            "No Meta Ads and inventory synchronization causing ad spend waste"
        ],
        "opportunities": [
            "Bundle creation (serum + toner + cream sets) could increase AOV by 20-30%",
            "German market expansion — fast fulfillment is a key differentiator in DE",
            "Win-back campaigns for at-risk customers with high historical spend"
        ],
        "threats": [
            "Stockouts on popular products could drive customers to competitors",
            "Rising Meta Ads CPM in cosmetics vertical increasing customer acquisition costs",
            "14-day return policy in EU markets if product descriptions are not accurate"
        ]
    }
}


def _clean_number(value, default=0):
    try:
        if value is None:
            return default
        if isinstance(value, float) and np.isnan(value):
            return default
        return float(value)
    except Exception:
        return default


def report_currency(report: dict) -> str:
    """The code every amount of the report is in, or "" when nobody stated it."""
    code = (report.get("shop") or {}).get("currency") or report.get("currency") or ""
    orders = report.get("orders_df")
    if not code and orders is not None and "currency" in getattr(orders, "columns", ()):
        codes = {str(c).strip().upper() for c in orders["currency"].dropna().unique()} - {""}
        code = codes.pop() if len(codes) == 1 else ""
    return str(code).strip().upper()


def _lang(language: str) -> str:
    code = str(language or "en").lower()[:2]
    return code if code in ("tr", "de") else "en"


def build_data_driven_analysis(report: dict, language: str = "en") -> dict:
    """The analysis OPS writes with its own rules, only from the store's data and in the merchant's language."""
    lang = _lang(language)
    pick = lambda tr, en, de: {"tr": tr, "en": en, "de": de}[lang]
    ft, inv, rev = (report.get(k) or {} for k in ("fulfillment_time", "inventory", "revenue"))
    products, critical = inv.get("details"), inv.get("critical_items")
    platform = {"woocommerce": "WooCommerce", "shopify": "Shopify"}.get(str(report.get("source_platform") or "").lower(), pick("mağaza", "store", "Shop"))
    currency = report_currency(report)

    def number(value: float, digits: int = 1) -> str:
        text = f"{value:,.{digits}f}"
        return text if lang == "en" else text.replace(",", "_").replace(".", ",").replace("_", ".")

    def percent(value: float) -> str:
        return f"%{number(value)}" if lang == "tr" else f"{number(value)} %" if lang == "de" else f"{number(value)}%"

    def money(value: float) -> str:
        return f"{number(value, 2)} {currency}".strip()

    total_orders = int(_clean_number(rev.get("total_orders"), 0))
    valid_orders = int(_clean_number(rev.get("valid_orders"), total_orders))
    revenue, aov = _clean_number(rev.get("total_revenue"), 0), _clean_number(rev.get("aov"), 0)
    cancel_rate, refund_rate = _clean_number(rev.get("cancellation_rate"), 0), _clean_number(rev.get("refund_rate"), 0)
    median = _clean_number(ft.get("median"), 0)
    fulfilled, over72 = int(_clean_number(ft.get("total_fulfilled"), 0)), int(_clean_number(ft.get("orders_over_72h"), 0))
    critical_count = len(critical) if critical is not None else 0
    product_count = len(products) if products is not None else 0
    names = [str(row.get("title") or pick("Adsız ürün", "Unnamed product", "Unbenanntes Produkt")) for _, row in critical.head(3).iterrows()] if critical_count else []
    listed = ", ".join(names)

    score = 100
    if critical_count:
        score -= min(35, 8 + critical_count * 2)
    if cancel_rate > 2.5:
        score -= min(20, (cancel_rate - 2.5) * 3)
    if refund_rate > 4:
        score -= min(15, (refund_rate - 4) * 2)
    if fulfilled == 0:
        score -= 10
    elif median > 24:
        score -= min(20, (median - 24) / 2)
    if total_orders < 30:
        score -= 8
    score = int(max(15, min(95, round(score))))
    label = "Excellent" if score >= 85 else "Good" if score >= 70 else "Average" if score >= 50 else "Critical"

    def finding(area, severity, priority, effort, weight, title, cause, impact, step):
        return {"area": pick(*area), "severity": severity, "title": pick(*title), "root_cause": pick(*cause), "impact": pick(*impact), "recommendation": pick(*step),
                "priority": priority, "estimated_effort": effort, "estimated_impact": weight}

    stock, delivery, quality = ("Stok", "Inventory", "Bestand"), ("Gönderim", "Fulfillment", "Versand"), ("Satış kalitesi", "Revenue Quality", "Umsatzqualität")
    findings = []
    if critical_count:
        findings.append(finding(stock, "critical", 1, "Medium", "High",
            (f"{critical_count} ürün kritik stok sınırının altında", f"{critical_count} products are below critical stock", f"{critical_count} Produkte liegen unter dem kritischen Bestand"),
            (f"{platform} verisinde stoğu az veya bitmiş görünen ürünlerin başında şunlar var: {listed}.", f"{platform} data shows low or no stock, first of all for: {listed}.", f"Laut {platform} ist der Bestand niedrig oder leer, vor allem bei: {listed}."),
            ("Stoğu biten ürün satılamaz, ona giden reklam parası da boşa harcanır.", "A product without stock cannot sell, and ads that lead to it are wasted.", "Ohne Bestand kein Verkauf, und Werbung dafür ist verloren."),
            ("Bu ürünleri tedarik et ve yeniden sipariş sınırı belirle. Stok gelene kadar reklamlarını durdur.", "Restock these products and set a reorder point. Pause their ads until stock arrives.", "Diese Produkte nachbestellen und einen Meldebestand festlegen. Werbung bis dahin pausieren.")))
    elif product_count:
        findings.append(finding(stock, "ok", 4, "Low", "Medium",
            ("Kritik stok görünmüyor", "No critical stockouts detected", "Kein kritischer Bestand"),
            (f"OPS {product_count} ürün ve varyanta baktı, kritik sınırın altında olan yok.", f"OPS looked at {product_count} products and variants; none is below the critical limit.", f"OPS hat {product_count} Produkte und Varianten geprüft; keines liegt unter der kritischen Grenze."),
            ("Stok yüzünden satış kaybı şu an beklenmiyor.", "No lost sales from stock are expected right now.", "Derzeit sind keine Ausfälle durch fehlenden Bestand zu erwarten."),
            ("Yavaş dönen ürünleri haftada bir gözden geçir.", "Review slow-moving products once a week.", "Langsamdreher einmal pro Woche prüfen.")))
    else:
        findings.append(finding(stock, "warning", 2, "Low", "High",
            ("Ürün verisi okunamadı", "No product data", "Keine Produktdaten"),
            (f"{platform} hiç ürün döndürmedi, bu yüzden stok değerlendirilemedi.", f"{platform} returned no products, so stock could not be judged.", f"{platform} hat keine Produkte geliefert, der Bestand ist daher nicht bewertbar."),
            ("Stok riski bilinmiyor.", "The stock risk is unknown.", "Das Bestandsrisiko ist unbekannt."),
            ("Ürün iznini kontrol et ve analizi yeniden çalıştır.", "Check the product permission and run the analysis again.", "Produktberechtigung prüfen und die Analyse wiederholen.")))

    if fulfilled == 0:
        findings.append(finding(delivery, "warning", 2, "Low", "High",
            ("Gönderim zamanı kayıtlı değil", "Fulfillment timestamps are missing", "Versandzeiten fehlen"),
            ("Siparişlerde gönderim kaydı yok, hazırlama süresi hesaplanamıyor.", "The orders carry no shipping records, so the handling time cannot be calculated.", "Die Bestellungen enthalten keine Versanddaten, die Bearbeitungszeit ist nicht berechenbar."),
            ("Gönderim hızın bilinmiyor.", "Your shipping speed is unknown.", "Ihre Versandgeschwindigkeit ist unbekannt."),
            (f"Ürünü gönderdiğinde siparişi {platform} içinde gönderildi olarak işaretle.", f"Mark orders as fulfilled in {platform} when you ship them.", f"Bestellungen beim Versand in {platform} als erfüllt markieren.")))
    else:
        slow = median > 24
        hours = number(median)
        findings.append(finding(delivery, "warning" if slow else "ok", 2 if slow else 4, "Medium" if slow else "Low", "High" if slow else "Medium",
            (f"Gönderim ortanca {hours} saat sürüyor", f"Median fulfillment is {hours} hours", f"Versand dauert im Median {hours} Stunden"),
            (f"Gönderilen {fulfilled} siparişin {over72} tanesi 72 saatten uzun sürdü.", f"{over72} of {fulfilled} fulfilled orders took longer than 72 hours.", f"{over72} von {fulfilled} versandten Bestellungen dauerten länger als 72 Stunden."),
            (("Geciken gönderim iptal ve iade isteğini artırabilir.", "Late shipping can lead to more cancellations and refunds.", "Später Versand kann zu mehr Stornos und Erstattungen führen.") if slow else ("Hızlı gönderim müşterinin güvenini artırır.", "Fast shipping builds trust.", "Schneller Versand schafft Vertrauen.")),
            (("Her gün önce 24 saatten eski ödenmiş siparişleri hazırla.", "Each day, prepare paid orders older than 24 hours first.", "Täglich zuerst bezahlte Bestellungen bearbeiten, die älter als 24 Stunden sind.") if slow else ("Gönderim süreni ürün sayfalarında göster.", "Show your shipping time on product pages.", "Versandzeit auf den Produktseiten zeigen."))))

    if total_orders:
        high = cancel_rate > 2.5 or refund_rate > 4
        findings.append(finding(quality, "warning" if high else "ok", 3 if high else 5, "Medium" if high else "Low", "Medium" if high else "Low",
            (("İptal veya iade oranına bakmak gerekiyor", "Cancellation or refund rate needs attention", "Storno- oder Erstattungsquote prüfen") if high else ("İptal ve iade oranı kontrol altında", "Cancellation and refund rates are controlled", "Storno- und Erstattungsquote unter Kontrolle")),
            (f"{total_orders} siparişte iptal oranı {percent(cancel_rate)}, tam iade oranı {percent(refund_rate)}.", f"Across {total_orders} orders, {percent(cancel_rate)} were cancelled and {percent(refund_rate)} fully refunded.", f"Von {total_orders} Bestellungen wurden {percent(cancel_rate)} storniert und {percent(refund_rate)} vollständig erstattet."),
            (("İade ve iptal net satışını düşürür.", "Refunds and cancellations lower net sales.", "Erstattungen und Stornos senken den Nettoumsatz.") if high else ("Satışının büyük kısmı sende kalıyor.", "Most of what you sell stays with you.", "Der größte Teil des Umsatzes bleibt bei Ihnen.")),
            (("Son iptal ve iadelerin nedenlerini tek tek yaz, en sık nedeni düzelt.", "Write down why the latest orders were cancelled or refunded and fix the most common reason.", "Gründe der letzten Stornos und Erstattungen notieren und den häufigsten beheben.") if high else ("İade nedenlerini kaydetmeye devam et.", "Keep recording refund reasons.", "Erstattungsgründe weiter erfassen."))))

    few = total_orders < 30
    summary = pick(
        f"OPS {total_orders} siparişi ve {product_count} ürünü inceledi. Net satış {money(revenue)}, ortalama sepet {money(aov)}.",
        f"OPS looked at {total_orders} orders and {product_count} products. Net sales are {money(revenue)}, the average order {money(aov)}.",
        f"OPS hat {total_orders} Bestellungen und {product_count} Produkte geprüft. Nettoumsatz {money(revenue)}, durchschnittliche Bestellung {money(aov)}.",
    ) if total_orders else pick(f"Henüz sipariş yok. OPS {product_count} ürünü inceledi.", f"There are no orders yet. OPS looked at {product_count} products.", f"Noch keine Bestellungen. OPS hat {product_count} Produkte geprüft.")
    if few and total_orders:
        summary += pick(" Sipariş sayısı az olduğu için sonuçları ön bilgi say.", " With so few orders, read this as a first impression.", " Bei so wenigen Bestellungen ist dies ein erster Eindruck.")
    first = min(findings, key=lambda f: f["priority"])
    return {
        "executive_summary": summary,
        "overall_health_score": score,
        "overall_health_label": label,
        "findings": findings,
        "quick_wins": [
            pick(f"Önce {names[0]} stoğunu yenile.", f"Restock {names[0]} first.", f"Zuerst {names[0]} nachbestellen.") if names else first["recommendation"],
            pick("24 saatten eski, gönderilmemiş siparişleri kontrol et.", "Check unshipped orders older than 24 hours.", "Nicht versandte Bestellungen prüfen, die älter als 24 Stunden sind."),
            pick(f"Paket teklifi denerken {money(aov)} ortalama sepeti başlangıç noktası al.", f"Use the {money(aov)} average order as the starting point for bundle tests.", f"Für Paketangebote die durchschnittliche Bestellung von {money(aov)} als Ausgangswert nehmen.")
            if valid_orders else pick("İlk siparişten önce ürün maliyetlerini gir.", "Enter product costs before the first order.", "Produktkosten vor der ersten Bestellung eintragen."),
        ],
        "kpi_targets": {"fulfillment_target_hours": 24, "inventory_reorder_point": 10, "target_cancellation_rate_pct": 2.5},
        "swot": {
            "strengths": [f["title"] for f in findings if f["severity"] == "ok"] or [pick(f"{platform} verisi bağlı", f"{platform} data is connected", f"{platform}-Daten sind verbunden")],
            "weaknesses": [f["title"] for f in findings if f["severity"] != "ok"] + ([pick(f"{total_orders} sipariş küçük bir örnek", f"{total_orders} orders are a small sample", f"{total_orders} Bestellungen sind eine kleine Stichprobe")] if few else []) or ["—"],
            "opportunities": [pick("Birlikte alınan ürünlerden paket yap", "Bundle products that are bought together", "Gemeinsam gekaufte Produkte bündeln")],
            "threats": [f["impact"] for f in findings if f["severity"] != "ok"][:2] or ["—"],
        },
    }


# ─────────────────────────────────────────────
# AI ANALİZ MOTORU
# ─────────────────────────────────────────────

class AIAnalysisEngine:
    """
    OpenAI ile operasyonel metrikleri yorumlar,
    kök neden analizi yapar ve aksiyon planı üretir.
    """

    def __init__(self, config: AIConfig):
        self.config = config
        if not config.use_mock_ai:
            api_key = config.api_key or os.environ.get("OPENAI_API_KEY", "")
            if not api_key:
                raise ValueError("OPENAI_API_KEY bulunamadı. AIConfig.api_key veya env var set edin.")
            self.client = OpenAI(api_key=api_key, timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "75")), max_retries=1)

    def _build_prompt(self, report: dict) -> str:
        """Metriklerden analiz prompt'u oluşturur"""
        ft  = report["fulfillment_time"]
        inv = report["inventory"]
        rev = report["revenue"]

        critical_items = inv.get("critical_items")
        if critical_items is not None and len(critical_items) > 0:
            critical_str = ", ".join(
                f"{row['title']} ({row['inventory']} units)"
                for _, row in critical_items.iterrows()
            )
        else:
            critical_str = "None"

        return ANALYSIS_PROMPT.format(
            currency              = report_currency(report) or "(currency not stated)",
            fulfillment_mean      = ft["mean"],
            fulfillment_median    = ft["median"],
            fulfillment_p95       = ft["p95"],
            orders_over_72h       = ft["orders_over_72h"],
            orders_over_72h_pct   = round(ft["orders_over_72h"] / max(ft["total_fulfilled"], 1) * 100, 1),
            fulfillment_status    = ft["status"],
            avg_turnover          = inv["avg_turnover"],
            critical_items_count  = len(inv["critical_items"]) if inv["critical_items"] is not None else 0,
            critical_items        = critical_str,
            total_products        = len(inv["details"]),
            total_revenue         = f"{rev['total_revenue']:,.2f}",
            total_orders          = rev["total_orders"],
            valid_orders          = rev["valid_orders"],
            aov                   = f"{rev['aov']:.2f}",
            cancellation_rate     = rev["cancellation_rate"],
            refund_rate           = rev["refund_rate"],
            partly_refunded       = rev.get("partly_refunded_orders", "not known"),
            avg_items             = rev["avg_items_per_order"],
        )

    def analyze(self, report: dict) -> dict:
        """
        Operasyonel raporu AI'ya gönderir, yapılandırılmış analiz döndürür.
        use_mock_ai=True ise API çağrısı yapılmaz.
        """

        if self.config.use_mock_ai:
            print("🤖 [FAST AI] Veri bazlı analiz yapılıyor...")
            return {
                "success": True,
                "model": "ops-rules-real-data",
                "prompt_tokens": 850,
                "completion_tokens": 620,
                "analysis": build_data_driven_analysis(report, self.config.language),
                "generated_at": datetime.now().isoformat(),
            }

        # ── Gerçek OpenAI API çağrısı ──
        print(f"🤖 [OpenAI] {self.config.model} ile analiz başlıyor...")

        lang = {"tr": "Turkish", "de": "German"}.get(_lang(self.config.language), "English")
        system = SYSTEM_PROMPT.format(language=lang)
        user_prompt = self._build_prompt(report)

        try:
            analysis, response = create_json_response(
                model=self.config.model, system=system, user=user_prompt,
                client=self.client, max_output_tokens=8000,
            )
            if not isinstance(analysis.get("findings"), list) or not isinstance(analysis.get("executive_summary"), str):
                raise ValueError("AI analysis is missing required fields")

            return {
                "success": True,
                "model": self.config.model,
                "prompt_tokens": response.usage.input_tokens,
                "completion_tokens": response.usage.output_tokens,
                "analysis": analysis,
                "generated_at": datetime.now().isoformat(),
            }

        except json.JSONDecodeError as e:
            return {"success": False, "error": "AI returned invalid JSON"}
        except Exception as e:
            return {"success": False, "error": str(e)}


# ─────────────────────────────────────────────
# RAPOR YAZICI
# ─────────────────────────────────────────────

class ReportFormatter:
    """AI çıktısını okunabilir formata dönüştürür"""

    SEVERITY_ICONS = {"critical": "🔴", "warning": "⚠️", "ok": "✅"}
    PRIORITY_LABELS = {1: "ACİL", 2: "Yüksek", 3: "Orta", 4: "Düşük", 5: "İzle"}

    @staticmethod
    def to_console(result: dict) -> None:
        """Terminale renkli çıktı (rich kütüphanesi)"""
        from rich.console import Console
        from rich.table import Table
        from rich.panel import Panel
        from rich.columns import Columns
        from rich import box

        console = Console()
        a = result["analysis"]

        # ── Skor Paneli
        score = a["overall_health_score"]
        color = "green" if score >= 70 else "yellow" if score >= 50 else "red"
        console.print(Panel(
            f"[bold {color}]Operasyonel Sağlık Skoru: {score}/100 — {a['overall_health_label']}[/bold {color}]\n\n"
            f"{a['executive_summary']}",
            title="🏥 Yönetici Özeti",
            border_style=color,
        ))

        # ── Bulgular Tablosu
        table = Table(title="📋 Operasyonel Bulgular", box=box.ROUNDED, show_lines=True)
        table.add_column("Öncelik",  width=8,  justify="center")
        table.add_column("Alan",     width=18)
        table.add_column("Sorun",    width=28)
        table.add_column("Kök Neden", width=35)
        table.add_column("Aksiyon",  width=35)
        table.add_column("Efor/Etki", width=12, justify="center")

        findings = sorted(a["findings"], key=lambda x: x["priority"])
        for f in findings:
            icon = ReportFormatter.SEVERITY_ICONS.get(f["severity"], "❓")
            pri_label = ReportFormatter.PRIORITY_LABELS.get(f["priority"], str(f["priority"]))
            pri_color = "red" if f["priority"] == 1 else "yellow" if f["priority"] <= 3 else "green"

            table.add_row(
                f"[{pri_color}]{icon}\n{pri_label}[/{pri_color}]",
                f["area"],
                f["title"],
                f["root_cause"][:120] + "..." if len(f["root_cause"]) > 120 else f["root_cause"],
                f["recommendation"][:120] + "..." if len(f["recommendation"]) > 120 else f["recommendation"],
                f"{f['estimated_effort']}\n{f['estimated_impact']}",
            )

        console.print(table)

        # ── Hızlı Kazanımlar
        console.print("\n[bold cyan]⚡ Bu Hafta Yapılacaklar (Quick Wins):[/bold cyan]")
        for i, qw in enumerate(a["quick_wins"], 1):
            console.print(f"  {i}. {qw}")

        # ── KPI Hedefleri
        kpi = a["kpi_targets"]
        console.print(f"\n[bold cyan]🎯 Hedef KPI'lar:[/bold cyan]")
        console.print(f"  Fulfillment Hedefi : {kpi['fulfillment_target_hours']} saat")
        console.print(f"  Yeniden Sipariş    : {kpi['inventory_reorder_point']} adet stok altı")
        console.print(f"  Maks İptal Oranı   : %{kpi['target_cancellation_rate_pct']}")

        # ── Meta bilgi
        console.print(f"\n[dim]Model: {result['model']} | "
                      f"Token: {result['prompt_tokens']}+{result['completion_tokens']} | "
                      f"{result['generated_at'][:19]}[/dim]")

    @staticmethod
    def to_json(result: dict, path: str = "analysis_report.json") -> None:
        """JSON dosyasına kaydet (Adım 3'te Streamlit okuyacak)"""
        # DataFrame'leri çıkar (JSON serialize edilemiyor)
        safe = {k: v for k, v in result.items() if k != "orders_df"}
        with open(path, "w", encoding="utf-8") as f:
            json.dump(safe, f, ensure_ascii=False, indent=2, default=str)
        print(f"💾 Rapor kaydedildi: {path}")


# ─────────────────────────────────────────────
# ANA PIPELINE (Adım 1 + 2 birleşik)
# ─────────────────────────────────────────────

# ─────────────────────────────────────────────
# 1. CHURN PREDICTION ENGINE
# ─────────────────────────────────────────────

def run_churn_prediction(orders_df, openai_client=None) -> dict:
    """
    Müşteri kaçış riski analizi.
    RFM (Recency, Frequency, Monetary) modeliyle churn riski hesaplar.
    """
    try:
        import pandas as pd
        now = pd.Timestamp.now(tz="UTC")

        if "customer_email" not in orders_df.columns:
            return {"error": "No customer data", "segments": [], "churn_rate": 0}

        # RFM hesapla
        rfm = orders_df.groupby("customer_email").agg(
            last_order=("created_at", "max"),
            frequency=("order_id", "count"),
            monetary=("total_price", "sum")
        ).reset_index()

        rfm["recency_days"] = (now - rfm["last_order"]).dt.days

        # Churn risk skoru (0-100)
        rfm["churn_risk"] = (
            (rfm["recency_days"] / rfm["recency_days"].max() * 60) +
            ((1 - rfm["frequency"] / rfm["frequency"].max()) * 25) +
            ((1 - rfm["monetary"] / rfm["monetary"].max()) * 15)
        ).clip(0, 100).round(1)

        # Segmentler
        rfm["segment"] = pd.cut(
            rfm["churn_risk"],
            bins=[0, 30, 60, 80, 100],
            labels=["Loyal", "At Risk", "High Risk", "Lost"]
        )

        segments = rfm["segment"].value_counts().to_dict()
        high_risk = rfm[rfm["churn_risk"] >= 60].sort_values("monetary", ascending=False)

        # Ortalama geri kazanım değeri
        avg_clv = rfm["monetary"].mean()

        return {
            "total_customers": len(rfm),
            "churn_rate": round((rfm["churn_risk"] >= 60).sum() / len(rfm) * 100, 1),
            "segments": {str(k): int(v) for k, v in segments.items()},
            "high_risk_count": int((rfm["churn_risk"] >= 60).sum()),
            "avg_customer_value": round(float(avg_clv), 2),
            "potential_revenue_at_risk": round(float(high_risk["monetary"].sum()), 2),
            "top_at_risk": high_risk[["recency_days","monetary","churn_risk"]].head(5).to_dict("records"),
            "recommendation": "Re-engage customers inactive for 30+ days with a personalized win-back email offering 15% discount.",
        }
    except Exception as e:
        return {"error": str(e), "segments": {}, "churn_rate": 0}


# ─────────────────────────────────────────────
# 2. PRICE ELASTICITY ENGINE
# ─────────────────────────────────────────────

def run_price_elasticity(orders_df, products_df) -> dict:
    """
    Hangi ürünün fiyatını artırabilirsin?
    Satış hızı ve fiyat ilişkisini analiz eder.
    """
    try:
        import pandas as pd

        results = []
        for _, product in products_df.iterrows():
            title = product.get("title", "Unknown")
            price = float(product.get("price", 0))
            stock = float(product.get("inventory", product.get("stock", 0)))
            cost  = float(product.get("cost", 0))
            if not pd.notna(cost):
                results.append({"product": title, "current_price": price, "margin_pct": None,
                    "elasticity_score": None, "recommendation": "add_cost_data", "suggested_price": price,
                    "additional_revenue_potential": 0, "image_url": product.get("image_url", "")})
                continue
            margin = ((price - cost) / price * 100) if price > 0 else 0

            # Bu ürünün sipariş sayısı
            if "product_title" in orders_df.columns:
                product_orders = orders_df[orders_df["product_title"].str.contains(title, na=False, case=False, regex=False)]
            else:
                product_orders = orders_df.head(0)  # boş

            order_count = len(product_orders)
            revenue = float(product_orders["total_price"].sum()) if len(product_orders) > 0 else price * 10

            # Elasticity score: yüksek margin + yüksek talep = fiyat artırılabilir
            elasticity_score = min(100, (margin * 0.5) + (min(order_count, 50) / 50 * 30) + (min(stock, 100) / 100 * 20))
            recommendation = "price_increase" if elasticity_score > 60 and margin < 60 else \
                            "bundle" if order_count > 10 else \
                            "discount" if stock > 80 else "maintain"

            price_increase_potential = round(price * 1.15, 2) if recommendation == "price_increase" else price
            additional_revenue = round((price_increase_potential - price) * max(order_count, 5), 2)

            results.append({
                "product": title,
                "current_price": price,
                "margin_pct": round(margin, 1),
                "elasticity_score": round(elasticity_score, 1),
                "recommendation": recommendation,
                "suggested_price": price_increase_potential,
                "additional_revenue_potential": additional_revenue,
                "image_url": product.get("image_url", ""),
            })

        results.sort(key=lambda x: x["additional_revenue_potential"], reverse=True)
        total_potential = sum(r["additional_revenue_potential"] for r in results if r["recommendation"] == "price_increase")

        return {
            "products": results[:10],
            "total_revenue_potential": round(total_potential, 2),
            "increase_candidates": sum(1 for r in results if r["recommendation"] == "price_increase"),
            "bundle_candidates": sum(1 for r in results if r["recommendation"] == "bundle"),
            "insight": f"Increasing prices on {sum(1 for r in results if r['recommendation'] == 'price_increase')} products by 15% could bring {total_potential:,.0f} more in the store's currency, if demand stays the same."
        }
    except Exception as e:
        return {"error": str(e), "products": [], "total_revenue_potential": 0}


# ─────────────────────────────────────────────
# 3. SEASONAL FORECASTING ENGINE
# ─────────────────────────────────────────────

def run_seasonal_forecast(orders_df, daily_sales=None) -> dict:
    """The next 30 days with the forecast every screen uses (`forecast_demand`). Too little history gives no figure.

    `daily_sales` is the {day: net sales} series of the revenue metrics. The expected total is spread over the days
    by how strong each weekday has been, once four of each are known."""
    try:
        import pandas as pd
        from analytics_ie_engine import forecast_demand

        when = pd.to_datetime(orders_df["created_at"], utc=True, errors="coerce")
        live = ~orders_df["fulfillment_status"].isin(["cancelled", "refunded"]) if "fulfillment_status" in orders_df else when.notna()
        orders = when[live].dt.date.value_counts()
        sales = daily_sales if daily_sales is not None else pd.to_numeric(orders_df["total_price"], errors="coerce").fillna(0)[live].groupby(when[live].dt.date).sum()
        today = datetime.now(timezone.utc).date()
        empty = {"status": "insufficient_history", "forecast_30_days": [], "total_predicted_revenue": None, "avg_daily_predicted": None}
        if not len(sales):
            return empty
        first = max(min(sales.index), today - timedelta(days=90))
        days = [first + timedelta(days=i) for i in range((today - first).days)]  # a day without orders is a zero; today is not over
        plan = forecast_demand([float(sales.get(d, 0) or 0) for d in days], 30)
        if plan["expected"] is None:
            return empty
        order_plan = forecast_demand([float(orders.get(d, 0)) for d in days], 30)
        coming = [today + timedelta(days=i) for i in range(1, 31)]
        weight = [1.0] * 30
        if len(days) >= 28 and plan["expected"] > 0:
            of_day = {w: [float(sales.get(d, 0) or 0) for d in days if d.weekday() == w] for w in range(7)}
            weight = [sum(of_day[d.weekday()]) / len(of_day[d.weekday()]) for d in coming]
        scale = 1 / sum(weight) if sum(weight) else 0
        forecast = [{"date": str(d), "predicted_revenue": round(plan["expected"] * w * scale, 2),
                     "predicted_orders": round((order_plan["expected"] or 0) * w * scale, 1), "confidence": plan["confidence"]} for d, w in zip(coming, weight)]
        known = len(days) >= 28
        return {
            "status": plan["status"],
            "forecast_30_days": forecast,
            "total_predicted_revenue": round(plan["expected"], 2),
            "range_low": round(plan["low"], 2),
            "range_high": round(plan["high"], 2),
            "avg_daily_predicted": round(plan["daily"], 2),
            "peak_day": max(forecast, key=lambda x: x["predicted_revenue"]) if known else {},
            "lowest_day": min(forecast, key=lambda x: x["predicted_revenue"]) if known else {},
            "insight": f"Expected net sales for the next 30 days: {plan['expected']:,.0f}, with a likely range of {plan['low']:,.0f} to {plan['high']:,.0f}. "
                       + (f"Tried on {plan['tested_weeks']} past weeks, it was off by {plan['error_pct']}% a week on average." if plan["error_pct"] is not None else "The history is too short to test this forecast."),
            "recommendation": "An estimate from past sales. Season, campaigns and price changes are not included.",
        }
    except Exception as e:
        return {"error": str(e), "forecast_30_days": [], "total_predicted_revenue": None}


# ─────────────────────────────────────────────
# 4. COMPETITOR BENCHMARKING ENGINE
# ─────────────────────────────────────────────

def run_competitor_benchmark(metrics: dict) -> dict:
    """
    Sektör ortalamasıyla karşılaştırma.
    E-ticaret kozmetik sektörü benchmark verileri kullanır.
    """
    # Sektör benchmark verileri (kozmetik D2C, AB)
    BENCHMARKS = {
        "fulfillment_hours": {"excellent": 12, "good": 24, "average": 48, "poor": 72, "label": "Order Fulfillment Time"},
        "cancellation_rate": {"excellent": 1.5, "good": 2.5, "average": 4.0, "poor": 7.0, "label": "Cancellation Rate %"},
        "refund_rate":       {"excellent": 2.0, "good": 4.0, "average": 6.0, "poor": 10.0, "label": "Refund Rate %"},
        "aov":               {"excellent": 85, "good": 60, "average": 40, "poor": 25, "label": "Average Order Value"},
        "repeat_rate":       {"excellent": 40, "good": 25, "average": 15, "poor": 8, "label": "Repeat Purchase Rate %"},
    }

    ft  = metrics.get("fulfillment_time", {})
    rev = metrics.get("revenue", {})

    user_values = {
        "fulfillment_hours": ft.get("median", 0),
        "cancellation_rate": rev.get("cancellation_rate", 0),
        "refund_rate":       rev.get("refund_rate", 0),
        "aov":               rev.get("aov", 0),
        "repeat_rate":       rev.get("repeat_rate", 15),
    }

    results = []
    total_score = 0

    if metrics.get("currency") != "EUR":
        BENCHMARKS.pop("aov")  # the reference order value is in EUR
    for key, bench in BENCHMARKS.items():
        user_val = user_values.get(key, 0)
        is_lower_better = key in ["fulfillment_hours", "cancellation_rate", "refund_rate"]

        if is_lower_better:
            if user_val <= bench["excellent"]:   rating, score = "Excellent", 100
            elif user_val <= bench["good"]:      rating, score = "Good", 75
            elif user_val <= bench["average"]:   rating, score = "Average", 50
            else:                                rating, score = "Below Average", 25
        else:
            if user_val >= bench["excellent"]:   rating, score = "Excellent", 100
            elif user_val >= bench["good"]:      rating, score = "Good", 75
            elif user_val >= bench["average"]:   rating, score = "Average", 50
            else:                                rating, score = "Below Average", 25

        total_score += score
        results.append({
            "metric": bench["label"],
            "your_value": user_val,
            "industry_average": bench["average"],
            "top_10_pct": bench["excellent"],
            "rating": rating,
            "score": score,
            "gap_to_excellent": round(abs(user_val - bench["excellent"]), 1),
        })

    overall_percentile = round(total_score / len(BENCHMARKS))
    return {
        "benchmarks": results,
        "overall_percentile": overall_percentile,
        "overall_rating": "Excellent" if overall_percentile >= 80 else "Good" if overall_percentile >= 60 else "Average" if overall_percentile >= 40 else "Below Average",
        "industry": "OPS reference values",
        "insight": f"Your score against fixed OPS reference values is {overall_percentile} of 100. It is not a comparison with other stores.",
        "top_strength": max(results, key=lambda x: x["score"])["metric"],
        "top_weakness": min(results, key=lambda x: x["score"])["metric"],
    }


# ─────────────────────────────────────────────
# MASTER ANALYSIS RUNNER
# ─────────────────────────────────────────────

def run_extended_analysis(report: dict, openai_client=None) -> dict:
    """Tüm gelişmiş analizleri çalıştırır"""
    orders_df  = report.get("orders_df")
    products_df = report.get("products_df")
    metrics    = {
        "fulfillment_time": report.get("fulfillment_time", {}),
        "revenue": report.get("revenue", {}),
        "inventory": report.get("inventory", {}),
        "currency": report_currency(report),
    }

    result = {}

    if orders_df is not None and len(orders_df) > 0:
        print("🔮 Churn Prediction çalışıyor...")
        result["churn"] = run_churn_prediction(orders_df, openai_client)

        print("💰 Price Elasticity analizi çalışıyor...")
        result["price_elasticity"] = run_price_elasticity(orders_df, products_df) if products_df is not None else {}

        print("📈 Seasonal Forecast hesaplanıyor...")
        result["forecast"] = run_seasonal_forecast(orders_df, (report.get("revenue") or {}).get("daily_revenue_series"))

    print("🏆 Competitor Benchmarking yapılıyor...")
    result["benchmark"] = run_competitor_benchmark(metrics)

    return result


def run_full_analysis(
    shopify_config: Optional[ShopifyConfig] = None,
    ai_config: Optional[AIConfig] = None,
) -> dict:
    """
    Tam pipeline:
    Veri Çek → Temizle → Metrikleri Hesapla → AI Analiz → Rapor
    """
    if shopify_config is None:
        shopify_config = ShopifyConfig(use_mock=True, mock_order_count=200)
    if ai_config is None:
        ai_config = AIConfig(use_mock_ai=True)

    # Adım 1: Veri
    print("\n" + "─"*50)
    print("ADIM 1: Veri Pipeline")
    print("─"*50)
    report = run_pipeline(shopify_config)

    # Adım 2: AI Analiz
    print("\n" + "─"*50)
    print("ADIM 2: AI Analiz Motoru")
    print("─"*50)
    engine = AIAnalysisEngine(ai_config)
    ai_result = engine.analyze(report)

    # API başarısız olursa Mock'a geri dön
    if not ai_result.get("success") or "analysis" not in ai_result:
        print(f"⚠️ API hatası: {ai_result.get('error', 'Bilinmeyen')} — Mock AI'ya geçiliyor")
        mock_engine = AIAnalysisEngine(AIConfig(use_mock_ai=True))
        ai_result = mock_engine.analyze(report)
        ai_result["api_fallback"] = True

    # Sonucu birleştir
    ai_result["metrics"] = {
        "fulfillment_time": {
            k: v for k, v in report["fulfillment_time"].items()
            if k != "fulfillment_hours_series"
        },
        "inventory": {
            k: (v.to_dict("records") if hasattr(v, "to_dict") else v)
            for k, v in report["inventory"].items()
            if k != "critical_items"
        },
        "revenue": report["revenue"],
    }
    ai_result["orders_df"]   = report["orders_df"]
    ai_result["products_df"] = report["products_df"]

    return ai_result


# ─────────────────────────────────────────────
# TEST
# ─────────────────────────────────────────────

if __name__ == "__main__":
    result = run_full_analysis()

    if result["success"]:
        ReportFormatter.to_console(result)
        ReportFormatter.to_json(result, "analysis_report.json")
    else:
        print(f"❌ Analiz başarısız: {result['error']}")
