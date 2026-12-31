"""Plan 08A: a decision is measured over equal weeks, a long delivery reaches the daily brief, every note can be taken along."""
from datetime import date, datetime, timedelta, timezone

import pytest

import decision_effect
import ops_hq_v2
import profit_digest
import shop_redaction
from test_exp24_persistence import A, B, _hdr, env  # noqa: F401

LAST = date(2026, 12, 30)


def days(n, revenue=lambda i: 100.0, kept=lambda i: 40.0):
    return [{"date": (LAST - timedelta(days=n - 1 - i)).isoformat(), "revenue": revenue(i), "orders": 2, "kept": kept(i)} for i in range(n)]


def test_equal_weeks_on_both_sides_and_not_the_day_itself():
    # Day 60 of 90 is the decision: 100 a day before, 5000 on the day, 150 after.
    d = days(90, lambda i: 100.0 + i % 2 if i < 60 else 5000.0 if i == 60 else 150.0 + i % 2)
    e = decision_effect.compare(d[60]["date"], d)
    assert (e["status"], e["days"]) == ("ok", 28)
    assert e["before"]["sales"] == 28 * 100 + 14 and e["after"]["sales"] == 28 * 150 + 14
    assert e["before"]["orders"] == 56 and e["before"]["kept"] == 28 * 40
    assert e["change_pct"] == 49.8 and e["clear"]
    assert (date.fromisoformat(e["end"]) - date.fromisoformat(e["start"])).days == 56


def test_only_whole_weeks_that_are_over_count():
    d = days(60)
    assert decision_effect.compare(d[60 - 1 - 20]["date"], d)["days"] == 14
    e = decision_effect.compare(d[-6]["date"], d)
    assert e == {"status": "too_early", "ready_on": (date.fromisoformat(d[-6]["date"]) + timedelta(days=8)).isoformat()}
    # On that day the answer is really there.
    later = d + [{"date": (LAST + timedelta(days=i)).isoformat(), "revenue": 100.0, "orders": 1, "kept": 40.0} for i in (1, 2)]
    assert decision_effect.compare(d[-6]["date"], later)["status"] == "ok"
    assert decision_effect.compare(d[6]["date"], d)["status"] == "no_before"
    assert decision_effect.compare(d[7]["date"], d)["days"] == 7
    assert decision_effect.compare("2020-01-01", d)["status"] == "no_before" and decision_effect.compare("", d)["status"] == "no_data" == decision_effect.compare("2026-12-01", [])["status"]


def test_ordinary_ups_and_downs_are_not_called_a_change():
    noisy = days(60, lambda i: [20.0, 300.0, 90.0, 10.0, 250.0, 60.0, 130.0][i % 7] + (20 if i > 40 else 0))
    e = decision_effect.compare(noisy[40]["date"], noisy)
    assert e["change_pct"] > 0 and not e["clear"]
    same = decision_effect.compare(days(60)[40]["date"], days(60))
    assert same["change_pct"] == 0 and not same["clear"]
    none = decision_effect.compare(days(60)[40]["date"], days(60, lambda i: 0.0 if i < 41 else 50.0))
    assert none["change_pct"] is None  # nothing before: no percentage of zero


def test_other_records_of_the_same_days_are_counted():
    d = days(90)
    lp = {"connected": True, "currency": "USD", "demand_forecast": {"daily_actuals": d}, "pnl": {"net_sales": 1}}
    today = datetime.now(timezone.utc).date()
    shift = (today - timedelta(days=1)) - LAST
    d[:] = [{**x, "date": (date.fromisoformat(x["date"]) + shift).isoformat()} for x in d]
    notes = [{"id": str(k), "category": c, "title": "x", "target_date": (today - timedelta(days=ago)).isoformat()} for k, (c, ago) in enumerate([("decision", 30), ("marketing", 25), ("general", 25), ("decision", 80)])]
    out = {r["note_id"]: r for r in ops_hq_v2.compare_journal_decisions_with_outcomes(notes, live_profit=lp)}
    assert out["0"]["effect"]["status"] == "ok" and out["0"]["effect"]["others"] == 1
    assert ops_hq_v2.compare_journal_decisions_with_outcomes(notes)[0]["effect"] is None  # no store, no figure


def sku(title, left, status, order_in=0, qty=50, lead=35):
    return {"sku_key": title, "sku": title, "title": title, "image_url": "", "inventory": 10, "days_of_stock_left": left, "suggested_reorder_qty": qty, "delivery_days": lead, "pace_basis": "ok",
            "orders_with_product": 9, "units_sold": 30, "gross_revenue": 100.0, "reorder_status": status, "stock_basis": "stocked", "supply": lead and {"order_in_days": order_in, "order_qty": qty}}


def test_a_long_delivery_reaches_the_brief_and_nothing_is_said_twice():
    rows = [sku("Far", 28.0, "warning"), sku("Fine", 60.0, "healthy", order_in=12), sku("Low", 5.0, "critical"), sku("Ordered", 25.0, "warning", qty=0), sku("No supplier", 20.0, "warning", lead=None)]
    watch = profit_digest._stock_watch(rows)
    assert watch["order_now"]["count"] == 1 and watch["order_now"]["rows"][0]["title"] == "Far"
    lp = {"connected": True, "pnl": {"net_sales": 100.0, "orders": 3}, "stock_watch": watch, "critical_stock_skus": 1}
    for lang, words in (("tr", "35 günde"), ("en", "35 days"), ("de", "35 Tage")):
        items = {i["id"]: i for i in ops_hq_v2.build_daily_brief("a@example.com", live_profit=lp, lang=lang)["items"]}
        assert words in items["brief-order-time"]["what_happened"] and "50" in items["brief-order-time"]["action_title"]
        assert "Far" not in str(items["brief-stock"])
    lp["stock_watch"] = profit_digest._stock_watch(rows[1:])
    assert "brief-order-time" not in [i["id"] for i in ops_hq_v2.build_daily_brief("a@example.com", live_profit=lp)["items"]]
    assert "act-brief-order-time" in shop_redaction.STORE_BRIEFS  # it names products of the store, so it goes with the store


def test_every_note_can_be_taken_along_and_only_by_its_owner(env):
    client, db, _ = env
    for i in range(255):
        ops_hq_v2.upsert_journal_note(db, A, {"title": f"n{i}", "target_date": "2026-12-01"})
    notes = client.get("/v2/coo/journal", headers=_hdr(A)).json()["notes"]
    assert len(notes) == 255
    assert client.get("/v2/coo/journal", headers=_hdr(B)).json()["notes"] == []
