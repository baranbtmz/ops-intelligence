"""Local server for the App Store listing captures. It never touches production and changes no product file.

It runs the normal QA harness with one difference: the invented sample store sells in US dollars and its names are in
English, because the listing is in English. The dollar prices are the lira prices divided by ten; sales pattern, stock
and every calculation are the product's own code.

Run from the repository root:  python app-store-assets/listing-2026-12/source/sample_store_usd.py
"""
import re
import runpy
import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
src = (ROOT / "ops_demo.py").read_text(encoding="utf-8")


def swap(old: str, new: str, count: int = 1) -> None:
    global src
    assert src.count(old) >= count, f"ops_demo.py changed, not found: {old}"
    src = src.replace(old, new)


start, end = src.index("PRODUCTS = ["), src.index("_MONTH_FACTOR")
src = src[:start] + '''PRODUCTS = [
    ("AUR-SERUM-30", "Peptide Serum 30 ml", "Skin care", 69.0, 19.5, 21, 26),
    ("AUR-CREAM-50", "Ceramide Barrier Cream", "Skin care", 54.0, 16.8, 162, 20),
    ("AUR-CLEANSER", "Amino Gel Cleanser", "Skin care", 38.0, 11.2, 12, 17),
    ("AUR-SPF-50", "Mineral Sunscreen SPF 50", "Sun care", 46.0, 15.4, 240, 14),
    ("AUR-MIST-100", "Rose Water Toner", "Skin care", 31.0, 12.6, 180, 9),
    ("AUR-GUA-TOOL", "Obsidian Gua Sha", "Accessories", 29.0, 21.2, 95, 6),
    ("AUR-MASK-SET", "Overnight Mask Set", "Sets", 72.0, None, 64, 5),
    ("AUR-LIP-BALM", "Shea Lip Balm", "Accessories", 14.5, 3.8, 0, 3),
]
''' + src[end:]
swap('"currency": "TRY"', '"currency": "USD"', 4)
swap('"country": "TR", "business_type": "ltd"', '"country": "US", "business_type": "ltd"')
swap('"customer_country": "TR"', '"customer_country": "US"')
swap('"shipping_per_order": 48', '"shipping_per_order": 4.8')
swap('"gateway_fee_fixed": 3,', '"gateway_fee_fixed": 0.3,')
swap('round((ytd - expenses) * 0.25 * 0.68, -2)', 'round((ytd - expenses) * 0.21 * 0.68, -2)')
# One channel: the listing is about a store on Shopify, and marketplace fees have their own lira defaults.
swap('"trendyol" if rng.random() < 0.28 else "shopify"', '("shopify", rng.random())[0]')
src = re.sub(r'"marketplace_connections": \[\{.*?\}\],', '"marketplace_connections": [],', src, count=1, flags=re.S)
src = re.sub(r'3\.9, 4\.1\)', '3.9, 0.41)', src)
src = re.sub(r'3\.5, 5\.2\)', '3.5, 0.52)', src)
src = re.sub(r'1\.2, 2\.6\)', '1.2, 0.26)', src)
for old, new in {
    '"Demo Kullanıcısı"': '"Alex Sample"', "Aurellia Atelier (Örnek Mağaza)": "Aurellia Atelier (Sample store)",
    "Serum · Geniş Kitle": "Serum · Broad audience", "Alışveriş · Marka Dışı": "Shopping · Non-brand", "Video Denemesi": "Video test",
    "En az %20 net kâr marjı": "At least 20% net margin", "Yeni kampanyalarda net marj %20 altına inmesin.": "New campaigns should keep the net margin above 20%.",
    "Tedarik süresi 10-14 gün": "Lead time 10 to 14 days", "Serum ve temizleyici siparişini 14 günlük stok kalmadan ver.": "Reorder serum and cleanser while 14 days of stock are left.",
    "En çok satanların stok kontrolü": "Stock check of the best sellers", "Serum ve temizleyici için tedarik süresi 10-14 gün.": "Lead time for serum and cleanser is 10 to 14 days.",
    "Trendyol mağazası açıldı": "Second warehouse opened", "Örnek kilometre taşı": "Sample milestone",
    "Meta serum kampanyasının bütçesi artırıldı": "Raised the budget of the Meta serum campaign",
}.items():
    swap(old, new)

demo = types.ModuleType("ops_demo")
demo.__file__ = str(ROOT / "ops_demo.py")
sys.modules["ops_demo"] = demo
exec(compile(src, demo.__file__, "exec"), demo.__dict__)
runpy.run_path(str(ROOT / "scripts/qa/local_qa_harness.py"), run_name="__main__")
