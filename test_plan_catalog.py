"""Prices, store limits, monthly analyses and package texts come from plans.js and from nowhere else."""
import json
import logging
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import main
import plans
import shopify_home

ROOT = Path(__file__).parent


def test_published_packages_are_unchanged():
    # A price or a limit changes only with the owner's approval. Then this table changes with it.
    assert {k: (p["price"], p["max_stores"], p["analyses"]) for k, p in plans.PLANS.items()} == {
        "free": (0, 1, 1), "starter": (19, 1, 10), "growth": (49, 3, 50), "scale": (99, 10, 500), "pro": (79, 3, 100)}
    assert main.PLANS is plans.PLANS
    assert [main.analysis_limit_for_plan(plans.PLANS[k]) for k in ("free", "starter", "growth", "scale", "pro")] == [1, 10, 50, 500, 100]


def test_every_surface_names_the_stores_and_analyses_of_each_paid_package():
    for lang, surfaces in plans.CATALOG["cards"].items():
        for surface, cards in surfaces.items():
            for key in ("starter", "growth", "scale"):
                text = " ".join(cards[key]["items"])
                assert "{stores}" in text and "{analyses}" in text, (lang, surface, key)
                filled = " ".join(plans.card_items(surface, key, lang))
                assert str(plans.PLANS[key]["analyses"]) in filled and "{" not in filled


def test_no_screen_writes_a_package_price_or_limit_by_hand():
    for name in ("pricing.js", "checkout.js", "marketplaces.html", "workspace-ai.js", "ads-tax.js", "shopify_home.py", "shopify-home.js"):
        source = (ROOT / name).read_text(encoding="utf-8")
        assert not re.search(r"\$(19|49|99)\b", source), name
        assert not re.search(r"\b(10|50|500)\s+(canlı |live |store )?(analiz|analyses|Analysen)", source), name
    assert not re.search(r"\$(19|49|99)/", (ROOT / "main.py").read_text(encoding="utf-8"))


@pytest.mark.parametrize("page,readers", [("index.html", ("pricing.js", "checkout.js")), ("app.html", ("workspace-ai.js", "ads-tax.js")), ("marketplaces.html", ("window.opsPlanCards",))])
def test_pages_load_the_catalogue_before_its_readers(page, readers):
    source = (ROOT / page).read_text(encoding="utf-8")
    assert source.index('src="plans.js') < min(source.index(r) for r in readers)


def test_shopify_home_shows_the_catalogue():
    page = shopify_home.render_home(shop="a.myshopify.com", api_key="k", app_token="t", install_url="", launch_url="", lang="en", plan_key="free", used=0, limit=1, scope="read_orders")
    for key in ("free", "starter", "growth", "scale"):
        for item in plans.card_items("shopify", key, "en"):
            assert item in page


@pytest.mark.skipif(not shutil.which("node"), reason="node is not installed")
def test_browser_and_server_read_the_same_cards():
    script = "global.window={};require('./plans.js');console.log(JSON.stringify(window.opsPlanCards('app','de')))"
    cards = json.loads(subprocess.run(["node", "-e", script], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    assert [(c["key"], c["price"]) for c in cards] == [("free", 0), ("starter", 19), ("growth", 49), ("scale", 99)]
    assert all(c["items"] == plans.card_items("app", c["key"], "de") for c in cards)


@pytest.mark.parametrize("amount,warned", [("49.00", False), ("59.00", True)])
def test_a_different_price_in_shopify_is_reported(caplog, amount, warned):
    sub = {"lineItems": [{"plan": {"pricingDetails": {"interval": "EVERY_30_DAYS", "price": {"amount": amount, "currencyCode": "USD"}}}}]}
    with caplog.at_level(logging.WARNING):
        main._warn_if_price_differs(sub, "growth")
    assert ("package catalogue" in caplog.text) is warned


def test_the_free_package_is_offered_on_every_surface_and_never_sold():
    for lang, surfaces in plans.CATALOG["cards"].items():
        for surface, cards in surfaces.items():
            assert list(cards) == ["free", "starter", "growth", "scale"], (lang, surface)  # the old Pro package is not for sale
        assert surfaces["site"]["free"]["name"] == surfaces["app"]["free"]["name"] == ("Standart" if lang == "tr" else "Standard")
    for row in plans.CATALOG["compare"]:
        assert row["from"] in ("free", "starter", "growth", "scale") and all(row[x] for x in ("tr", "en", "de"))
    for page in ("pricing.js", "marketplaces.html"):  # chosen by name: a new card must not move the recommendation
        source = (ROOT / page).read_text(encoding="utf-8")
        assert "i === 1" not in source and "app.html?auth=register" in source
