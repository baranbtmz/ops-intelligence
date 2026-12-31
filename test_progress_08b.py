"""Plan 08B: a measured result compares whole weeks around the finished work, and a week holds its own steps only."""
from datetime import datetime, timedelta, timezone

import pytest

import ops_hq_v2 as hq

NOW = datetime.now(timezone.utc)
TODAY = NOW.date()


def iso(days_ago):
    return (NOW - timedelta(days=days_ago)).isoformat()


def store(after_day, before=100.0, after=100.0, history=60, noise=8, **more):
    """A connected store whose daily sales change after the day that many days ago. Its totals always grow."""
    daily = []
    for ago in range(history, 0, -1):
        base = before if ago >= after_day else after
        daily.append({"date": (TODAY - timedelta(days=ago)).isoformat(), "revenue": base + (noise if ago % 2 else -noise), "orders": 3, "kept": base / 4})
    return {"live_profit": {"connected": True, "currency": "TRY", "time_zone": "UTC", "demand_forecast": {"daily_actuals": daily},
                            "pnl": {"net_sales": 90000.0, "net_profit": 30000.0, "net_margin_pct": 33.0, "orders": 900}, **more}}


def action(done_ago):
    return {"id": "a", "title": "Packaging", "status": "Completed", "updated_at": iso(0), "related_metrics": [
        {"key": "baseline", "at": iso(40), "sources": {"live_sync": {"currency": "TRY", "net_sales": 50000.0, "net_profit": 15000.0, "net_margin_pct": 30.0, "orders": 500, "at": iso(40)}}},
        {"key": "done", "at": iso(done_ago)}]}


@pytest.mark.parametrize("after, result", [(150.0, "improved"), (60.0, "declined"), (101.0, "unclear")])
def test_only_a_clear_change_around_the_day_it_was_done_counts(after, result):
    m = hq.measure_action_outcome(action(16), "live_sync", store(16, after=after), lang="en")
    assert m["result"] == result and m["effect"]["days"] == 14 and m["causal_attribution"] == "observed_only"
    assert m["text"].startswith("14 days before and after")
    assert ("do not read a result" in m["text"]) == (result == "unclear")
    assert ("may not be the only cause" in m["text"]) == (result != "unclear")


def test_growing_totals_are_never_an_improvement():
    m = hq.measure_action_outcome(action(16), "live_sync", store(16, after=60.0))
    assert m["changes"][0]["delta"] > 0 and m["result"] == "declined"


@pytest.mark.parametrize("lang, word", [("tr", "günü ölçülebilir"), ("en", "can be measured from"), ("de", "messbar")])
def test_too_early_names_the_day_and_nothing_is_verified(lang, word):
    row = action(3)
    with pytest.raises(hq.MeasurementUnavailable) as err:
        hq._apply_action_evidence(row, "Completed", "Verified", "live_sync", "looks good", store(3, after=300.0), lang=lang)
    ready = TODAY - timedelta(days=3) + timedelta(days=8)
    assert word in str(err.value) and hq._day_words(ready.isoformat(), lang) in str(err.value)
    assert "measurement" not in row and not row.get("verified_at")


def test_days_that_cannot_be_read_give_no_result():
    with pytest.raises(hq.MeasurementUnavailable):
        hq.measure_action_outcome(action(16), "live_sync", store(16, after=300.0, history=18))


def test_the_sample_store_shows_the_loop_without_claiming_an_effect():
    m = hq.measure_action_outcome(action(0), "live_sync", store(1, demo=True))
    assert m["is_sample"] and m["result"] == "totals_only" and m["effect"] is None


def test_a_later_note_does_not_move_the_day_it_was_done():
    row = {"id": "a", "status": "In Progress", "updated_at": iso(30)}
    hq._apply_action_evidence(row, "In Progress", "Completed", "self_reported", "", store(16))
    first = hq._metrics_entry(row, "done")["at"]
    hq._apply_action_evidence(row, "Completed", "Completed", "self_reported", "a note", store(16))
    assert hq._metrics_entry(row, "done")["at"] == first
    old = {"id": "b", "status": "Completed", "updated_at": iso(20)}  # finished before OPS kept this day
    hq._apply_action_evidence(old, "Completed", "Completed", "self_reported", "a note", store(16))
    assert hq._metrics_entry(old, "done")["at"] == old["updated_at"]


def test_business_memory_learns_only_measured_changes():
    def learned(m):
        act = {"id": "a", "title": "Packaging", "status": "Verified", "actual_outcome": "I feel richer", "estimated_impact": "+20%", "measurement": m}
        rows = hq.sync_living_memory_from_context(None, "m@ops.test", raw_mem=[], live_profit={}, tax_summary={}, actions=[act], lang="en")
        return [r for r in rows if r.get("category") == "verified_outcomes"]

    assert learned({"result": "improved", "text": "old way"}) == []
    assert learned({"result": "unclear", "effect": {"days": 14}, "text": "x"}) == []
    kept = learned({"result": "improved", "effect": {"days": 14}, "text": "Sales went up 50%"})
    assert [r["value_text"] for r in kept] == ["Sales went up 50%"]


def test_a_new_week_starts_empty_and_keeps_what_was_finished(monkeypatch):
    email = "w@ops.test"
    monday = NOW - timedelta(days=TODAY.weekday())
    goals = [{"id": "old", "title": "Old", "status": "completed", "updated_at": (monday - timedelta(days=2)).isoformat(), "evidence_type": "self_reported"},
             {"id": "open", "title": "Open", "status": "active", "updated_at": (monday - timedelta(days=20)).isoformat(), "evidence_type": "self_reported"},
             {"id": "new", "title": "New", "status": "completed", "updated_at": NOW.isoformat(), "evidence_type": "self_reported"},
             {"id": "undated", "title": "Undated", "status": "completed", "evidence_type": "self_reported"}]
    monkeypatch.setitem(hq._MEM_GOALS, email, goals)
    mom = hq.get_coo_v2_state(None, email, live_profit={"time_zone": "UTC"}, tax_summary={}, shopify_stores=[])["momentum"]
    assert [g["id"] for g in mom["goals"]] == ["open", "new", "undated"] and [g["id"] for g in mom["earlier_goals"]] == ["old"]
    assert (mom["weekly_objectives_completed"], mom["weekly_objectives_total"]) == (2, 3)
    assert mom["week_start"] == monday.date().isoformat() and len(hq._MEM_GOALS[email]) == 4
