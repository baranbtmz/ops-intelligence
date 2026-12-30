"""#15, E241-09 — the drawing under an Ask OPS answer uses the engine's own figures, and stays away when they are missing."""
import re

import pytest

import ask_ops_answers
import ops_hq_v2
from test_exp24_engine_contract import _ask, _day, _engine, _node

ADS = {"total_spend": 300.0, "roas": 2.0, "channels": [
    {"channel": "meta", "spend": 200.0, "revenue": 560.0, "roas": 2.8}, {"channel": "tiktok", "spend": 100.0, "revenue": 40.0, "roas": 0.4}]}


def _store():
    nodes = [_node(i, i * 2) for i in range(1, 11)]  # 20 days: an order quantity needs two weeks of history
    return _engine(nodes, ads=[{"channel": "meta", "spend": 200.0, "revenue": 560.0, "period_date": _day(2)}, {"channel": "tiktok", "spend": 100.0, "revenue": 40.0, "period_date": _day(2)}])


def _evidence(q, **kw):
    return _ask(q, _store(), **kw)["reply"]["evidence"]


def test_profit_drawing_adds_up_to_sales():
    lp = _store()
    ev = _ask("What is my net profit?", lp)["reply"]["evidence"]
    assert sum(r["value"] for r in ev["chart"]["rows"]) == pytest.approx(lp["pnl"]["net_sales"], abs=0.02)
    assert ev["chart"]["rows"][0]["value"] == pytest.approx(lp["pnl"]["net_profit"])


def test_stock_drawing_and_step_match_the_reorder_list():
    lp = _store()
    reply = _ask("Which products need restocking?", lp)["reply"]
    sku = next(s for s in lp["skus"] if s["reorder_status"] in ("critical", "out_of_stock"))
    rows = reply["evidence"]["chart"]["rows"]
    assert [r["label"] for r in rows] == [sku["title"]] and rows[0]["value"] == pytest.approx(sku["days_of_stock_left"])
    first = reply["recommended_actions"][0]
    assert str(sku["suggested_reorder_qty"]) in first["title"] and first["target_page"] == "inventory"


def test_ads_line_is_the_break_even_named_in_the_answer():
    reply = _ask("Is my ad spend paying for itself?", _store(), ads=ADS)["reply"]
    mark = reply["evidence"]["chart"]["mark"]["value"]
    assert float(re.search(r"break-even of (\d+\.\d+)", reply["headline"]).group(1)) == pytest.approx(mark, abs=0.006)
    assert [r["tone"] for r in reply["evidence"]["chart"]["rows"]] == ["good", "bad"]
    assert "TikTok" in reply["recommended_actions"][0]["title"]


def test_tax_gap_is_due_minus_saved():
    tax = {"calculations": {"estimated_tax_due": 1000.0, "reserve_gap": 600.0, "reserve_coverage_pct": 40}, "profile": {"reserve_saved": 400.0, "currency": "TRY"}}
    reply = _ask("Have I set enough aside for tax?", _store(), tax=tax)["reply"]
    assert [r["value"] for r in reply["evidence"]["chart"]["rows"]] == [1000.0, 400.0]
    assert "600" in reply["recommended_actions"][0]["title"]


def test_missing_figures_give_no_drawing_and_no_invented_step():
    for q in ("Is my ad spend paying for itself?", "Are customers coming back?", "What is the forecast for next month?"):
        ev = _evidence(q)
        assert ev is None or ev["intent"] != "ads"
        assert not ev or all(r["value"] is not None for r in ev["chart"]["rows"])
    assert _ask("Which products need restocking?", {"connected": False})["reply"]["evidence"] is None


@pytest.mark.parametrize("q", ["Wie ist mein Nettogewinn?", "What is my net profit & margin status?", "Kârlılık ve marj durumum nedir?"])
def test_the_suggested_profit_question_is_understood(q):
    assert ask_ops_answers.detect_intent(q.lower()) == "profit"


def test_follow_ups_do_not_repeat_the_question():
    reply = _ask("Which products need restocking?", _store())["reply"]
    assert reply["follow_ups"] and all(ask_ops_answers.detect_intent(f.lower()) != "stock" for f in reply["follow_ups"])


def test_customer_texts_use_the_menu_names_not_arrows():
    lp = _store()
    for lang in ("tr", "en", "de"):
        b = ops_hq_v2.build_daily_brief("paths@ops.test", live_profit=lp, lang=lang)
        actions = ops_hq_v2._default_actions("paths@ops.test", b, lang=lang)
        text = " ".join(str(v) for x in b["items"] + actions for v in x.values())
        assert "->" not in text and "İçgörüler" not in text and "Erkenntnisse" not in text
        assert all(a["title"] and a["suggested_action"] for a in actions)


def test_a_postponed_action_can_be_started():
    """The Start button on a postponed action used to be refused by the server."""
    ops_hq_v2._MEM_ACTIONS["snooze@ops.test"] = [{"id": "a1", "status": "New", "title": "t"}]
    ops_hq_v2.update_coo_action("snooze@ops.test", "a1", "Snoozed", snoozed_until=_day(-3))
    row = ops_hq_v2.update_coo_action("snooze@ops.test", "a1", "In Progress")
    assert row["status"] == "In Progress" and row["snoozed_until"] == ""
    with pytest.raises(ValueError, match="Önce başlat"):
        ops_hq_v2._validate_action_transition("New", "Verified", "tr")
