"""OPS HQ, plan 08D: goal against actual revenue, tracked risks and campaigns, gross margin, market share and the feature table."""
from datetime import timedelta

import pytest

import main
import ops_hq_founder as hq
import ops_hq_records as records
import ops_hq_v2
from test_ops_hq_founder import FOUNDER, NOW, client, customer, db, founder_headers, pulse  # noqa: F401

HISTORY = [{"day": (NOW - timedelta(days=d)).strftime("%Y-%m-%d"), "mrr_usd": 400 - d * 4} for d in range(40, -1, -1)]
CAMPAIGN = {"name": "Kâr kaçağı testi", "status": "Running", "audience": "Shopify, ayda 50 ile 500 sipariş", "channel": "Instagram", "hypothesis": "Örnek mağazayı açanların %5'i kayıt olur",
            "measure": "Kayıt sayısı", "stop_rule": "100 $ sonunda 3 kayıttan az", "budget_cap_usd": 100}


def goal(start=200, target=800, set_days=60, left=60):
    return {"target_mrr_usd": target, "by": (NOW + timedelta(days=left)).strftime("%Y-%m-%d"), "set_on": (NOW - timedelta(days=set_days)).strftime("%Y-%m-%d"), "start_mrr_usd": start}


def test_goal_compares_today_with_an_even_path_and_names_the_needed_and_measured_pace():
    g = records.goal_progress(goal(), 400, HISTORY, NOW)
    assert (g["state"], g["expected_today_usd"], g["gap_usd"], g["needed_per_month_usd"]) == ("behind", 500, 400, 200)
    assert g["pace_per_month_usd"] == 120 and g["days_left"] == 60
    assert records.goal_progress(goal(), 500, HISTORY, NOW)["state"] == "ahead"
    assert records.goal_progress(goal(), 800, HISTORY, NOW)["state"] == "reached"
    assert records.goal_progress(goal(left=0), 400, HISTORY, NOW)["state"] == "missed"


def test_goal_with_unknown_revenue_is_unknown_and_a_short_history_has_no_pace():
    g = records.goal_progress(goal(), None, HISTORY, NOW)
    assert g["state"] == "unknown" and g["gap_usd"] is None and g["needed_per_month_usd"] is None and g["pace_per_month_usd"] is None
    g = records.goal_progress(goal(start=None), 400, HISTORY[-5:], NOW)
    assert g["state"] == "unknown" and g["expected_today_usd"] is None and g["pace_per_month_usd"] is None and g["needed_per_month_usd"] == 200
    assert records.goal_progress(None, 400, [], NOW)["state"] == "unreadable" and records.goal_progress({}, 400, [], NOW)["state"] == "none"


def test_goal_remembers_only_a_fresh_starting_revenue():
    by = (NOW + timedelta(days=90)).strftime("%Y-%m-%d")
    save = lambda h: records.clean_goal({"target_mrr_usd": 900, "by": by}, NOW, h)["start_mrr_usd"]
    assert save({"2026-12-29": {"mrr_usd": 40}}) == 40 and save({"2026-12-10": {"mrr_usd": 40}}) is None
    for bad in ({"target_mrr_usd": 900}, {"by": by}, {"target_mrr_usd": 0, "by": by}, {"target_mrr_usd": 900, "by": "2026-12-31"}, {"target_mrr_usd": "nan", "by": by}, {"target_mrr_usd": 900, "by": "x"}):
        with pytest.raises(ValueError):
            records.clean_goal(bad, NOW, {})


def test_a_failed_read_never_empties_the_saved_records(monkeypatch, db):
    records.save(db, "campaigns", CAMPAIGN, now=NOW)
    monkeypatch.setattr(ops_hq_v2, "state_get", lambda *a, **k: (_ for _ in ()).throw(ops_hq_v2.DurablePersistenceError("down")))
    wrote = []
    monkeypatch.setattr(ops_hq_v2, "state_put", lambda *a, **k: wrote.append(a))
    with pytest.raises(ops_hq_v2.DurablePersistenceError):
        records.save(db, "campaigns", CAMPAIGN, now=NOW)
    assert wrote == []


def test_risks_keep_their_text_and_carry_status_next_step_and_check_date(db):
    records.save(db, "risks", {"id": "R-003", "probability": "2", "impact": "4", "status": "Reduced", "next_step": "Vergi ekranını öne çıkar", "review_on": "2027-01-15"}, now=NOW)
    own = records.save(db, "risks", {"description": "Tek kişiye bağlı destek", "category": "Operations", "probability": 4, "impact": 3}, now=NOW)["record"]
    rows = {r["id"]: r for r in records.risks(db)}
    assert len(rows) == 6 and rows["R-003"]["description"].startswith("Shopify") and rows["R-003"]["risk_score"] == 8 and rows["R-003"]["review_on"] == "2027-01-15"
    assert own["id"] == "R-101" and rows["R-101"]["own"] and rows["R-001"]["status"] == "Active"
    with pytest.raises(ValueError, match="neden kapandığını"):
        records.save(db, "risks", {"id": "R-101", "description": "Tek kişiye bağlı destek", "probability": 4, "impact": 3, "status": "Closed"}, now=NOW)
    for bad in ({"probability": 6, "impact": 3}, {"probability": 1.5, "impact": 3}, {"impact": 3}):
        with pytest.raises(ValueError):
            records.save(db, "risks", {"id": "R-001", **bad}, now=NOW)


def test_a_campaign_cannot_start_without_a_hypothesis_a_measure_a_cap_and_a_stop_rule(db):
    for key in ("audience", "channel", "hypothesis", "measure", "stop_rule", "budget_cap_usd"):
        with pytest.raises(ValueError, match="başlamadan önce"):
            records.save(db, "campaigns", {**CAMPAIGN, key: None}, now=NOW)
    c = records.save(db, "campaigns", {**CAMPAIGN, "spent_usd": 120}, now=NOW)["record"]
    assert c["started_on"] == "2026-12-30" and c["ended_on"] is None
    with pytest.raises(ValueError, match="sonucunu"):
        records.save(db, "campaigns", {**CAMPAIGN, "id": c["id"], "status": "Finished"}, now=NOW + timedelta(days=9))
    done = records.save(db, "campaigns", {**CAMPAIGN, "id": c["id"], "status": "Stopped", "spent_usd": 120, "result": "2 kayıt"}, now=NOW + timedelta(days=9))["record"]
    assert done["started_on"] == "2026-12-30" and done["ended_on"] == "2027-01-08"
    rows = {r["id"]: r for r in records.campaigns(db)}
    assert rows[c["id"]]["over_budget"] and not rows["CAM-001"]["over_budget"] and rows["CAM-001"]["status"] == "Planned" and len(rows) == 4


def test_gross_margin_and_market_share_stay_unknown_until_both_sides_are_known(db):
    paid = [customer(i, "growth", True, "active") for i in range(4)]
    p = pulse(paid, db)
    assert p["gross_margin"]["pct"] is None and "girilmedi" in p["gross_margin"]["reason"]
    assert p["market_share"]["share_pct"] is None and p["market_share"]["reason"]
    assert hq.build_gross_margin(20, 200, 10)["pct"] == 85
    assert all(hq.build_gross_margin(*known)["pct"] is None for known in ((20, 200, None), (None, 200, 10), (20, None, 10), (20, 0, 10)))
    with pytest.raises(ValueError, match="içindedir"):
        hq.clean_inputs({"monthly_fixed_cost_usd": 10, "monthly_service_cost_usd": 20}, NOW)
    market = {"stores": 2000, "scope": "Türkiye'deki Shopify mağazaları", "source_url": "https://example.com/report", "checked_on": "2026-12-30"}
    records.save(db, "market", market, now=NOW)
    assert pulse(paid, db)["market_share"]["share_pct"] == 0.2
    assert pulse(paid, db, readable=False)["market_share"]["share_pct"] is None
    for bad in ({"source_url": "javascript:alert(1)"}, {"source_url": None}, {"scope": ""}, {"checked_on": "2027-02-01"}, {"stores": 1.5}):
        with pytest.raises(ValueError):
            records.save(db, "market", {**market, **bad}, now=NOW)


def test_every_feature_row_covers_every_vendor_and_every_vendor_names_its_source():
    names = {v["key"] for v in hq.FEATURE_SOURCES}
    assert {v["name"] for v in hq.FEATURE_SOURCES} == {c["name"] for c in hq.COMPETITORS}
    for f in hq.FEATURES:
        assert set(f["vendors"]) == names and set(f["vendors"].values()) | {f["ops"]} <= {"yes", "partly", "not_stated"}
        assert f["ops"] == "yes" or f["ops_note"], f["label"]
    assert all(u.startswith("https://") for v in hq.FEATURE_SOURCES for u in v["urls"]) and all(v["checked_at"] for v in hq.FEATURE_SOURCES)


def test_records_are_founder_only_and_reach_the_panel(client):
    merchant = {"Authorization": f"Bearer {main.create_token('merchant@brand.com', 'scale')}"}
    for kind in records.KEYS:
        assert client.post(f"/ops-hq/records/{kind}", json=CAMPAIGN).status_code in (401, 403)
        assert client.post(f"/ops-hq/records/{kind}", json=CAMPAIGN, headers=merchant).status_code == 403
    post = lambda kind, body: client.post(f"/ops-hq/records/{kind}", json=body, headers=founder_headers())
    assert post("campaigns", CAMPAIGN).json()["durable"] is True
    assert post("campaigns", {**CAMPAIGN, "id": "CAM-999"}).status_code == 404 and post("other", {}).status_code == 404
    assert post("risks", {"id": "R-001"}).status_code == 400
    assert post("goal", {"target_mrr_usd": 900, "by": (main.datetime.now() + timedelta(days=90)).strftime("%Y-%m-%d")}).status_code == 200
    snap = client.get("/ops-hq/overview", headers=founder_headers()).json()["ops_hq"]
    assert snap["campaigns"][-1]["name"] == CAMPAIGN["name"] and len(snap["risks"]) == 5
    assert client.get("/admin/customers", headers=founder_headers()).json()["founder_pulse"]["goal"]["target_mrr_usd"] == 900
    assert post("goal", {}).status_code == 200
    assert client.get("/admin/customers", headers=founder_headers()).json()["founder_pulse"]["goal"]["state"] == "none"


def test_campaign_visits_are_counted_from_its_own_link_only(client, db):
    c = client.post("/ops-hq/records/campaigns", json={**CAMPAIGN, "spent_usd": 30}, headers=founder_headers()).json()["record"]
    for sid, steps in ((f"{c['id']}-aa", ("homepage_visit", "demo_interaction", "register_completed")), (f"{c['id']}-bb", ("homepage_visit",)), ("CAM-1011-cc", ("homepage_visit",)), ("s-dd", ("homepage_visit", "register_completed"))):
        for event in steps:
            client.post("/telemetry/funnel", json={"event": event, "session_id": sid})
    rows = {r["id"]: r for r in client.get("/ops-hq/overview", headers=founder_headers()).json()["ops_hq"]["campaigns"]}
    assert rows[c["id"]]["visits"] == {"visits": 2, "tried": 1, "registered": 1, "cost_per_registration_usd": 30}
    assert rows["CAM-001"]["visits"] is None and rows["CAM-001"]["proposal"] and rows["CAM-001"]["budget_cap_usd"] is None and not rows[c["id"]]["proposal"]
    db.fail_reads = True
    assert records.campaign_visits(db, c) is None


def test_expansion_needs_every_condition_and_unknown_is_not_met():
    assert records.expansion_gate(60, 3, 10, 0)["open"] is True
    for case in ((None, 3, 10, 0), (60, None, 10, 0), (60, 3, None, 0), (60, 3, 10, None), (49, 3, 10, 0), (60, 6, 10, 0), (60, 3, -1, 0), (60, 3, 10, 2)):
        assert records.expansion_gate(*case)["open"] is False
