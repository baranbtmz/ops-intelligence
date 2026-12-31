"""Reads the package catalogue (plans.js), the one place for prices, store limits, monthly analyses and package texts."""
import json
from pathlib import Path


def _load() -> dict:
    text = (Path(__file__).resolve().parent / "plans.js").read_text(encoding="utf-8")
    start = text.index("window.OPS_PLANS = ") + len("window.OPS_PLANS = ")
    return json.loads(text[start:text.index("\n};", start) + 2])


CATALOG = _load()
PLANS = CATALOG["plans"]
COSTS = CATALOG["costs"]


def card_items(surface: str, plan_key: str, lang: str) -> list[str]:
    plan = PLANS[plan_key]
    return [item.replace("{stores}", str(plan["max_stores"])).replace("{analyses}", str(plan["analyses"])) for item in CATALOG["cards"][lang][surface][plan_key]["items"]]


def price_line() -> str:
    return ", ".join(f"{p['name']} ${p['price']}/mo ({p['max_stores']} store{'s' if p['max_stores'] > 1 else ''}, {p['analyses']} analyses a month)" for p in PLANS.values() if p["price"] and not p.get("legacy"))
