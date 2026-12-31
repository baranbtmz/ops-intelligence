"""OPS Circle (#19): privacy between members, rewards exactly once, limits, moderation and honest numbers.

Runs on the SQLite double, which replays migrations/*.sql, so a column missing from the migration fails here."""
import os
import re
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("JWT_SECRET", "local-test-secret-minimum-32-characters-long")

import main
import ops_circle
import ops_credit
import ops_demo
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

ANSWER = "Sabah ilk olarak dünkü siparişleri ve biten ürünleri görmek istiyorum."
LP = {"connected": True, "currency": "TRY", "pnl": {"net_sales": 1000, "orders": 40, "net_margin_pct": 22.0, "net_profit": 220},
      "current_period_pnl": {"orders": 40, "net_sales": 1000, "net_profit": 220, "net_margin_pct": 22.0, "start": "2026-12-01", "end": "2026-12-30"},
      "previous_pnl": {"orders": 30, "net_sales": 900, "net_profit": 180, "net_margin_pct": 20.0}}


class Circle:
    def __init__(self, db):
        self.db, self.c = db, TestClient(main.app)

    def add(self, name, days=30):
        email = f"{name}@shop.test"
        created = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        self.db.table("users").insert({"email": email, "name": f"{name.title()} Gerçekisim", "plan": "growth", "created_at": created}).execute()
        return {"Authorization": f"Bearer {main.create_token(email, 'growth')}"}

    def post(self, who, path, body=None, code=200):
        r = self.c.post(path, headers=who, json=body or {})
        assert r.status_code == code, r.text
        return r.json()

    def get(self, who, path="/v2/circle", code=200):
        r = self.c.get(path, headers=who)
        assert r.status_code == code, r.text
        return r.json()

    def share(self, who, title="Kargo dersi", body="Kutuyu küçülttük ve kargo payı düştü", **kw):
        return self.post(who, "/v2/circle/posts", {"title": title, "body": body, **kw})["post"]

    def balance(self, name):
        return self.db.table("users").select("*").eq("email", f"{name}@shop.test").execute().data[0]["bonus_analyses"]


@pytest.fixture
def circle(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "circle.db"))
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"hq@shop.test"})
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda email, *a, **k: {"live_profit": LP})

    async def no_mail(*a, **k):
        return True
    monkeypatch.setattr(main, "send_email", no_mail)
    ops_hq_v2._MEM_STATE.clear()
    return Circle(db)


# ── Privacy between members ────────────────────────────────────────────────────────────────────────
def test_no_answer_for_another_member_contains_an_address_or_account_name(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    post = circle.share(b)
    circle.post(b, f"/v2/circle/posts/{post['id']}/comment", {"body": "Detay isteyen olursa yazabilirim"})
    circle.post(b, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    q = circle.post(b, "/cobuild/qa/questions", {"title": "ROAS nasıl okunur", "body": "İadeleri düşüyor musunuz acaba?"})["question"]
    circle.post(b, f"/cobuild/qa/questions/{q['id']}/answers", {"body": "Kendi notum: iadeler düşülmeli."})
    circle.post(b, "/cobuild/templates", {"title": "Sabah düzeni", "kind": "layout"})
    handle = circle.get(a)["posts"][0]["author_handle"]
    for path in ("/v2/circle", "/v2/circle?tab=explore", f"/v2/circle/members/{handle}", f"/v2/circle/posts/{post['id']}", "/cobuild/peer-queue", "/cobuild/qa", "/cobuild/templates"):
        text = str(circle.get(a, path)).lower()
        assert "burak" not in text and "gerçekisim" not in text and "@shop.test" not in text, path
    assert circle.get(a, "/cobuild/peer-queue")["items"] and circle.get(a, "/cobuild/qa")["questions"] and circle.get(a, "/cobuild/templates")["templates"]


@pytest.mark.parametrize("text", ["Marjım 12.500 TL arttı", "Kârım ₺4500 oldu", "ayda 3k $ kazandık", "10 bin lira fark etti"])
def test_amounts_need_the_members_permission(circle, text):
    a, b = circle.add("ayse"), circle.add("burak")
    r = circle.post(a, "/v2/circle/posts?lang=en", {"title": "Sonuç", "body": text}, 400)
    assert "financial privacy" in r["detail"]
    ok = circle.share(a, body=text, hide_financials=False, metric_badge="+3 puan")
    assert ok["metric_badge"] == "+3 puan"
    assert circle.share(a, "Yüzde", "Marj 2,1 puan arttı, iade %4 oldu, 90 günde", metric_badge="+3 puan")["metric_badge"] == ""
    assert not next(p for p in circle.get(b)["posts"] if p["title"] == "Yüzde")["metric_badge"]


@pytest.mark.parametrize("text", ["Bana yaz: 0532 111 22 33", "+90 532 111 22 33 ara", "ali@firma.com", "bak https://site.com", "www.site.com"])
def test_contact_details_and_links_are_refused_everywhere(circle, text):
    a = circle.add("ayse")
    pid = circle.share(a)["id"]
    circle.post(a, "/v2/circle/posts", {"title": "Merhaba", "body": text}, 400)
    circle.post(a, "/v2/circle/posts", {"title": "Merhaba", "body": "Slaytta gizli", "slides": [{"title": "x", "text": text}]}, 400)
    circle.post(a, f"/v2/circle/posts/{pid}/comment", {"body": text}, 400)
    circle.post(a, "/v2/circle/profile", {"bio": text}, 400)


def test_a_verified_result_comes_from_the_members_records_and_needs_permission(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    wins = {w["key"]: w for w in circle.get(a, "/v2/circle/wins")["wins"]}
    assert wins["margin_up"]["value"] == 2.0 and wins["orders_up"]["value"] == 33.3
    assert not re.search(r"\b(1000|900|220|180)\b", str(wins))  # percentages and points only
    circle.post(a, "/v2/circle/posts", {"title": "Marj", "body": "Marj arttı bizde", "verified_key": "margin_up"}, 400)
    circle.post(a, "/v2/circle/posts", {"title": "Marj", "body": "Marj arttı bizde", "verified_key": "invented", "hide_financials": False}, 400)
    circle.share(a, "Marj", "Marj arttı bizde", verified_key="margin_up", hide_financials=False)
    assert circle.get(b)["posts"][0]["verified"]["value"] == 2.0


def test_leaving_removes_what_the_member_wrote(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    pa, pb = circle.share(a), circle.share(b, "Stok dersi", "Haftalık sayım yapıyoruz artık")
    circle.post(a, f"/v2/circle/posts/{pb['id']}/comment", {"body": "Bizde de öyle"})
    circle.post(b, f"/v2/circle/posts/{pa['id']}/react", {"action": "like"})
    circle.post(b, "/v2/circle/profile", {"toggle_follow": pa["author_handle"]})
    assert circle.c.delete("/v2/circle/me", headers=a).status_code == 200
    for t in ("ops_circle_posts", "ops_circle_comments", "ops_circle_reactions", "ops_circle_follows", "ops_circle_profiles", "ops_circle_entries"):
        assert not [r for r in circle.db.table(t).select("*").execute().data if "ayse" in str(r) or pa["author_handle"] in str(r) or pa["id"] in str(r)], t
    assert circle.get(b)["posts"][0]["comments"] == []


# ── Conversation ───────────────────────────────────────────────────────────────────────────────────
def test_reactions_are_idempotent_and_announced_once(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    pid = circle.share(b)["id"]
    for on in (True, True, False, True):
        post = circle.post(a, f"/v2/circle/posts/{pid}/react", {"action": "like", "on": on})["post"]
    assert post["likes_count"] == 1 and post["liked_by_me"]
    notes = circle.get(b)
    assert [n["kind"] for n in notes["notifications"]] == ["like"] and notes["unread"] == 1
    circle.post(b, "/v2/circle/notifications/read")
    assert circle.get(b)["unread"] == 0


def test_replies_helpful_marks_and_deleting_a_comment(circle):
    a, b, d = circle.add("ayse"), circle.add("burak"), circle.add("deniz")
    pid = circle.share(b)["id"]
    first = circle.post(a, f"/v2/circle/posts/{pid}/comment", {"body": "Kutu ölçüsü neydi?"})["post"]["comments"][0]
    post = circle.post(b, f"/v2/circle/posts/{pid}/comment", {"body": "20 santim", "parent_id": first["id"]})["post"]
    reply = post["comments"][1]
    assert reply["parent_id"] == first["id"] and circle.get(a)["notifications"][0]["kind"] == "reply"
    circle.post(b, f"/v2/circle/comments/{reply['id']}/helpful", {}, 400)
    assert circle.post(a, f"/v2/circle/comments/{reply['id']}/helpful", {"on": True})["post"]["comments"][1]["helpful_count"] == 1
    assert circle.c.delete(f"/v2/circle/comments/{first['id']}", headers=d).status_code == 403
    left = circle.c.delete(f"/v2/circle/comments/{first['id']}", headers=a).json()["post"]["comments"]
    assert [(c["body"], c["parent_id"]) for c in left] == [("20 santim", "")]  # the reply of someone else stays


def test_saved_and_followed_posts_do_not_disappear_behind_newer_ones(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    old = circle.share(b)
    circle.post(a, f"/v2/circle/posts/{old['id']}/react", {"action": "save"})
    circle.post(a, "/v2/circle/profile", {"toggle_follow": old["author_handle"]})
    for i in range(130):
        at = (datetime.now(timezone.utc) + timedelta(seconds=i + 1)).isoformat()
        circle.db.table("ops_circle_posts").insert({"id": f"x{i}", "user_email": f"m{i}@shop.test", "author_handle": f"@m{i}", "title": f"Not {i}", "created_at": at}).execute()
    assert [p["id"] for p in circle.get(a, "/v2/circle?tab=saved")["posts"]] == [old["id"]]
    assert [p["id"] for p in circle.get(a, "/v2/circle?tab=following")["posts"]] == [old["id"]]
    seen, page = set(), circle.get(a, "/v2/circle?tab=explore")
    while True:
        ids = {p["id"] for p in page["posts"]}
        assert not ids & seen
        seen |= ids
        if not page["next_before"]:
            break
        page = circle.c.get("/v2/circle", params={"tab": "explore", "before": page["next_before"]}, headers=a).json()
    assert len(seen) == 131


def test_feed_says_why_a_post_is_shown_and_filters(circle):
    a, b, d = circle.add("ayse"), circle.add("burak"), circle.add("deniz")
    circle.post(a, "/v2/circle/profile", {"sector": "Ev & Yaşam"})
    circle.share(b, sector="Ev & Yaşam", tag="Kargo")
    circle.share(d, "Reklam sorusu", "Hangi kanal önce denenmeli sizce?", kind="question", tag="Reklam")
    posts = {p["title"]: p for p in circle.get(a, "/v2/circle?lang=en")["posts"]}
    assert posts["Kargo dersi"]["why"] == "Your sector" and posts["Reklam sorusu"]["why"] == "Waiting for an answer"
    assert posts["Kargo dersi"]["tag_label"] == "Shipping"
    assert [p["tag"] for p in circle.get(a, "/v2/circle?topic=Reklam")["posts"]] == ["Reklam"]


def test_a_blocked_member_is_gone_in_both_directions(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    mine, theirs = circle.share(a), circle.share(b, "Stok dersi", "Haftalık sayım yapıyoruz artık")
    circle.post(b, f"/v2/circle/posts/{mine['id']}/comment", {"body": "Önemsiz bir not"})
    circle.post(a, "/cobuild/block", {"author_handle": theirs["author_handle"]})
    seen = circle.get(a)
    assert [p["id"] for p in seen["posts"]] == [mine["id"]] and seen["posts"][0]["comments"] == []
    assert seen["blocked_members"][0]["name"].startswith("OPS Üyesi")
    circle.get(a, f"/v2/circle/members/{theirs['author_handle']}", 404)
    circle.post(b, f"/v2/circle/posts/{mine['id']}/comment", {"body": "Bir not daha"}, 403)
    circle.post(b, f"/v2/circle/posts/{mine['id']}/react", {"action": "like"}, 403)


def test_daily_limits_and_duplicates(circle):
    a = circle.add("ayse")
    circle.share(a)
    circle.post(a, "/v2/circle/posts", {"title": "Kargo  DERSİ".replace("İ", "i"), "body": "Kutuyu küçülttük ve kargo payı düştü!"}, 400)
    for i in range(9):
        circle.share(a, f"Not {i}", f"Farklı metin numara {i}")
    r = circle.post(a, "/v2/circle/posts?lang=de", {"title": "Noch einer", "body": "Noch ein Beitrag"}, 429)
    assert "Morgen" in r["detail"]


# ── Rewards: exactly once, within limits, never in turn ────────────────────────────────────────────
def test_a_mission_pays_once_and_only_for_a_real_answer(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    send = lambda who, msg, code=200: circle.post(who, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": msg}, code)
    send(a, "çok iyi", 400)
    send(a, "iyi iyi iyi iyi iyi iyi iyi iyi iyi", 400)
    assert send(a, ANSWER)["bonus_awarded"] == 5 and send(a, ANSWER + " Tekrar.")["bonus_awarded"] == 0
    assert circle.balance("ayse") == 5
    send(b, ANSWER.upper().replace("İ", "i"), 400)  # someone else's answer
    assert circle.balance("burak") == 0


def test_a_reward_that_could_not_be_paid_is_paid_later_and_not_twice(circle, monkeypatch):
    a = circle.add("ayse")
    real = ops_credit._LOCAL["ops_credit_grant"]
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", lambda *x, **k: (_ for _ in ()).throw(RuntimeError("down")))
    circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER}, 503)
    assert circle.balance("ayse") == 0
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", real)
    again = circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    assert again["bonus_awarded"] == 5 and circle.balance("ayse") == 5  # the answer was stored; the retry pays it
    assert circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})["bonus_awarded"] == 0
    assert circle.balance("ayse") == 5 and ops_credit.check(circle.db) == []


def test_an_answer_accepted_without_payment_is_paid_by_the_retry(circle, monkeypatch):
    a, b = circle.add("ayse"), circle.add("burak")
    pid = circle.share(a, "Soru", "Stok sayımını ne sıklıkta yapıyorsunuz?", kind="question")["id"]
    cid = circle.post(b, f"/v2/circle/posts/{pid}/comment", {"body": "Haftada bir sayıyoruz"})["post"]["comments"][0]["id"]
    real = ops_credit._LOCAL["ops_credit_grant"]
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", lambda *x, **k: (_ for _ in ()).throw(RuntimeError("down")))
    circle.post(a, f"/v2/circle/posts/{pid}/accept", {"comment_id": cid}, 503)
    monkeypatch.setitem(ops_credit._LOCAL, "ops_credit_grant", real)
    for _ in range(2):
        circle.post(a, f"/v2/circle/posts/{pid}/accept", {"comment_id": cid}, 400)
    assert circle.balance("burak") == 5


def test_daily_weekly_and_monthly_limits_queue_instead_of_losing(circle, monkeypatch):
    a = circle.add("ayse")
    states = [ops_circle.grant_reward(circle.db, "ayse@shop.test", 10, "answer", f"k{i}")["status"] for i in range(3)]
    assert states == ["applied", "applied", "queued"] and circle.balance("ayse") == 20
    assert circle.get(a)["rewards"]["queued"] == 10
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    circle.db.table("ops_reward_ledger").update({"applied_at": yesterday}).eq("status", "applied").execute()
    monkeypatch.setenv("OPS_CIRCLE_MONTHLY_BUDGET", "0")
    assert circle.get(a)["rewards"]["queued"] == 10 and circle.balance("ayse") == 20
    monkeypatch.delenv("OPS_CIRCLE_MONTHLY_BUDGET")
    after = circle.get(a)["rewards"]
    assert after["queued"] == 0 and after["balance"] == 30 and circle.balance("ayse") == 30


def _submission(circle, name):
    return circle.db.table("feedback_submissions").select("*").eq("user_email", f"{name}@shop.test").execute().data[0]["id"]


def test_peer_review_pays_the_author_once_and_ignores_mutual_and_new_accounts(circle):
    a, b, d, new = circle.add("ayse"), circle.add("burak"), circle.add("deniz"), circle.add("yeni", days=0)
    for who, task in ((a, "mt_layout_template"), (b, "mt_ai_workflow")):
        circle.post(who, "/feedback", {"kind": "task", "task_id": task, "message": f"{ANSWER} {task}"})
    sid = _submission(circle, "ayse")
    assert circle.post(new, "/cobuild/peer-review", {"submission_id": sid, "decision": "helpful"})["counted"] is False
    one = circle.post(b, "/cobuild/peer-review", {"submission_id": sid, "decision": "helpful"})
    assert one["reviewer_bonus"] == 2 and one["peer_status"] == "pending"
    circle.post(b, "/cobuild/peer-review", {"submission_id": sid, "decision": "helpful"}, 409)
    back = circle.post(a, "/cobuild/peer-review", {"submission_id": _submission(circle, "burak"), "decision": "helpful"})
    assert back["counted"] is False and back["reviewer_bonus"] == 0  # burak approved ayse, so this does not count
    two = circle.post(d, "/cobuild/peer-review", {"submission_id": sid, "decision": "helpful"})
    assert two["peer_status"] == "approved" and two["author_bonus_granted"] == 5 and circle.balance("ayse") == 10
    mission = next(m for m in circle.get(a)["missions"] if m["id"] == "mt_layout_template")
    assert mission["status"] == "approved"


def test_an_accepted_answer_pays_once_and_not_in_turn(circle):
    a, b = circle.add("ayse"), circle.add("burak")

    def ask_and_accept(asker, helper, n):
        pid = circle.share(asker, f"Soru {n}", "Stok sayımını ne sıklıkta yapıyorsunuz?", kind="question")["id"]
        cid = circle.post(helper, f"/v2/circle/posts/{pid}/comment", {"body": f"Haftada bir, yanıt {n}"})["post"]["comments"][0]["id"]
        circle.post(helper, f"/v2/circle/posts/{pid}/accept", {"comment_id": cid}, 403)
        first = circle.post(asker, f"/v2/circle/posts/{pid}/accept", {"comment_id": cid})
        circle.post(asker, f"/v2/circle/posts/{pid}/accept", {"comment_id": cid}, 400)
        return first
    assert ask_and_accept(a, b, 1)["reward"] == 5
    turn = ask_and_accept(b, a, 2)
    assert turn["reward"] == 0 and turn["reward_status"] == "mutual" and turn["post"]["accepted_comment_id"]
    assert circle.balance("burak") == 5 and circle.balance("ayse") == 0


def test_template_clones_and_memory_rules_cannot_be_farmed(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    tid = circle.post(a, "/cobuild/templates", {"title": "Sabah düzeni", "kind": "layout"})["template"]["id"]
    counts = [circle.post(b, f"/cobuild/templates/{tid}/clone")["clones_count"] for _ in range(3)]
    circle.post(a, f"/cobuild/templates/{tid}/clone")
    assert counts == [1, 1, 1] and circle.balance("ayse") == 10
    for text in ("KDV yüzde yirmi", "KDV  yüzde yirmi!", "Kargo dahil hesapla", "İadeyi düş", "Hafta pazartesi başlar"):
        circle.post(b, "/cobuild/ai-memory", {"user_correction": text})
    assert circle.balance("burak") == 3


def test_reversing_a_reward_needs_hq_and_a_reason(circle):
    a, hq = circle.add("ayse"), circle.add("hq")
    circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    circle.get(a, "/ops-hq/circle/queue", 403)
    row = circle.get(hq, "/ops-hq/circle/queue")["ledger"][0]
    path = f"/ops-hq/circle/rewards/{row['id']}/reverse"
    circle.post(a, path, {"note": "Kendim denedim"}, 403)
    circle.post(hq, path, {"note": ""}, 400)
    circle.post(hq, path, {"note": "Kopya içerik"})
    circle.post(hq, path, {"note": "Kopya içerik"}, 400)
    assert circle.balance("ayse") == 0
    assert circle.get(hq, "/ops-hq/circle/queue")["audit"][0]["action"] == "reward_reversed"


def test_rejection_can_be_appealed_once_and_hq_decides(circle):
    a, b, d, hq = circle.add("ayse"), circle.add("burak"), circle.add("deniz"), circle.add("hq")
    circle.post(a, "/cobuild/missions/appeal", {"task_id": "mt_layout_template", "reason": "Yanıtım yeterliydi"}, 400)
    circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    for who in (b, d):
        circle.post(who, "/cobuild/peer-review", {"submission_id": _submission(circle, "ayse"), "decision": "needs_work"})
    assert circle.get(a)["missions"][0]["status"] == "rejected" or any(m["status"] == "rejected" for m in circle.get(a)["missions"])
    circle.post(a, "/cobuild/missions/appeal", {"task_id": "mt_layout_template", "reason": "Yanıtım yeterliydi"})
    circle.post(a, "/cobuild/missions/appeal", {"task_id": "mt_layout_template", "reason": "Yanıtım yeterliydi"}, 400)
    appeal = circle.get(hq, "/ops-hq/circle/queue")["appeals"][0]
    assert appeal["answer"] == ANSWER and "@shop.test" not in str(appeal)
    assert circle.post(hq, "/ops-hq/circle/appeal", {"appeal_id": appeal["id"], "decision": "approve"})["paid"] == 5
    circle.post(hq, "/ops-hq/circle/appeal", {"appeal_id": appeal["id"], "decision": "approve"}, 404)
    assert circle.balance("ayse") == 10


# ── Challenges ─────────────────────────────────────────────────────────────────────────────────────
def test_a_challenge_is_three_own_steps_and_a_small_group_stays_uncounted(circle):
    a, b = circle.add("ayse"), circle.add("burak")
    step = lambda who, s, text, code=200: circle.post(who, "/v2/circle/challenges/chl-margin-lift/step", {"step": s, "text": text}, code)
    step(a, "plan", "İkinci ürüne indirim deneyeceğim", 400)
    for who in (a, b):
        circle.post(who, "/v2/circle/profile", {"toggle_challenge_id": "chl-margin-lift"})
    step(a, "result", "İkinci üründe indirim işe yaradı", 400)
    step(a, "plan", "İkinci ürüne indirim deneyeceğim")
    step(a, "result", "İkinci üründe indirim işe yaradı")
    circle.share(a, challenge_id="chl-margin-lift")
    ch = circle.get(a)["challenges"][0]
    assert ch["my_entry"]["steps_done"] == 3 and ch["my_entry"]["start_value"] == 22.0
    assert ch["participants"] is None and ch["finished_pct"] is None  # two people could be recognised
    assert "start_value" not in str(circle.get(b)["posts"]) and circle.balance("ayse") == 0
    for i in range(3):
        circle.post(circle.add(f"uye{i}"), "/v2/circle/profile", {"toggle_challenge_id": "chl-margin-lift"})
    ch = circle.get(a)["challenges"][0]
    assert ch["participants"] == 5 and ch["finished_pct"] == 20
    got = {x["key"]: x["earned"] for x in circle.get(a, "/v2/circle?tab=profile")["achievements"]}
    assert got["finisher"] and got["first_share"] and not got["steady"]


# ── Moderation ─────────────────────────────────────────────────────────────────────────────────────
def test_three_reports_hide_a_post_until_hq_decides(circle):
    owner, hq = circle.add("sahip"), circle.add("hq")
    members = [circle.add(f"uye{i}") for i in range(4)]
    pid = circle.share(owner)["id"]
    for m in (members[0], members[0], members[1]):
        circle.post(m, f"/v2/circle/posts/{pid}/report", {"reason": "Reklam"})
    assert circle.get(members[3])["posts"]
    circle.post(members[2], f"/v2/circle/posts/{pid}/report")
    assert circle.get(members[3])["posts"] == [] and circle.get(owner)["posts"][0]["hidden"]
    circle.post(members[3], f"/v2/circle/posts/{pid}/comment", {"body": "Hâlâ yazabilir miyim"}, 404)
    assert circle.get(hq, "/ops-hq/circle/queue")["reports"][0]["reporters"] == 3
    circle.post(hq, "/ops-hq/circle/moderate", {"target_type": "post", "target_id": pid, "decision": "restore"})
    assert circle.get(members[3])["posts"] and circle.get(hq, "/ops-hq/circle/queue")["reports"] == []


def test_a_comment_can_be_reported_and_removed(circle):
    a, b, hq = circle.add("ayse"), circle.add("burak"), circle.add("hq")
    pid = circle.share(a)["id"]
    cid = circle.post(b, f"/v2/circle/posts/{pid}/comment", {"body": "Kötü bir söz"})["post"]["comments"][0]["id"]
    circle.post(b, f"/v2/circle/comments/{cid}/report", {}, 400)
    circle.post(a, f"/v2/circle/comments/{cid}/report", {"reason": "Hakaret"})
    circle.post(hq, "/ops-hq/circle/moderate", {"target_type": "comment", "target_id": cid, "decision": "remove"})
    assert circle.get(a)["posts"][0]["comments"] == []


def test_a_removed_post_can_be_put_back_and_its_owner_hears_both(circle):
    a, b, hq = circle.add("ayse"), circle.add("burak"), circle.add("hq")
    pid = circle.share(a)["id"]
    circle.post(b, f"/v2/circle/posts/{pid}/report", {"reason": "Reklam"})
    for decision in ("remove", "restore"):
        circle.post(hq, "/ops-hq/circle/moderate", {"target_type": "post", "target_id": pid, "decision": decision})
    assert circle.get(b)["posts"][0]["id"] == pid
    kinds = [r["kind"] for r in circle.db.table("ops_circle_notifications").select("*").eq("user_email", "ayse@shop.test").execute().data]
    assert sorted(k for k in kinds if k in ("removed", "restored")) == ["removed", "restored"]


def test_reports_without_a_circle_decision_can_be_read_and_closed(circle):
    a, b, hq = circle.add("ayse"), circle.add("burak"), circle.add("hq")
    q = circle.post(a, "/cobuild/qa/questions", {"title": "ROAS nasıl okunur", "body": "İadeleri düşüyor musunuz acaba?"})["question"]
    circle.post(b, "/cobuild/report", {"target_type": "question", "target_id": q["id"], "reason": "Konu dışı"})
    pid, kept = circle.share(a)["id"], circle.share(a, title="Stok dersi", body="Yavaş ürünleri ayda bir kontrol ediyoruz")["id"]
    for x in (pid, kept):
        circle.post(b, f"/v2/circle/posts/{x}/report", {"reason": "Reklam"})
    circle.c.delete(f"/v2/circle/posts/{pid}", headers=a)
    rows = {r["type"] + r["status"]: r for r in circle.get(hq, "/ops-hq/circle/queue")["reports"]}
    assert rows["questionlegacy"]["body"].startswith("İadeleri") and "@shop.test" not in str(rows)
    close = lambda r, code=200, who=hq: circle.post(who, "/ops-hq/circle/moderate", {"target_type": r["type"], "target_id": r["id"], "decision": "close"}, code)
    close(rows["questionlegacy"], 403, b)
    close(rows["questionlegacy"])
    close(rows["postdeleted"])
    close(rows["postvisible"], 400)
    close({"type": "question", "id": "999"}, 404)
    left = circle.get(hq, "/ops-hq/circle/queue")
    assert [r["id"] for r in left["reports"]] == [kept] and left["audit"][0]["action"] == "report_close"


# ── Demo, languages, outages ───────────────────────────────────────────────────────────────────────
def test_demo_community_is_labelled_works_and_never_reaches_live(circle):
    d = circle.c.post("/demo/session").json()
    h = {"Authorization": f"Bearer {d['token']}"}
    b = circle.get(h)
    assert b["is_demo"] and all("Örnek" in p["author_name"] for p in b["posts"]) and b["peer_queue"]
    pid = next(p["id"] for p in b["posts"] if p["kind"] == "question" and not p["accepted_comment_id"])
    circle.post(h, f"/v2/circle/posts/{pid}/comment", {"body": "Stok ömrüne bakıyorum"})
    circle.post(h, "/cobuild/peer-review", {"submission_id": b["peer_queue"][0]["id"], "decision": "helpful"})
    circle.post(h, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    assert circle.get(h)["rewards"]["balance"] >= 5
    for t in ("ops_circle_posts", "ops_circle_comments", "ops_reward_ledger", "feedback_submissions"):
        assert circle.db.table(t).select("*").execute().data == []
    live = circle.get(circle.add("ayse"))
    assert live["posts"] == [] and live["pulse"] == {"posts": 0, "questions": 0, "members": None}


@pytest.mark.parametrize("lang", ["en", "de"])
def test_server_words_follow_the_language(circle, lang):
    a = circle.add("ayse")
    circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    b = circle.get(a, f"/v2/circle?tab=profile&lang={lang}")
    texts = [s["label"] for s in b["sectors"]] + [t["label"] for t in b["topics"]] + [n["text"] for n in b["notifications"]] + [h["label"] for h in b["rewards"]["history"]]
    texts += [x[k] for x in b["challenges"] for k in ("title", "desc", "period", "why", "plan_hint")] + [x[k] for x in b["missions"] for k in ("title", "ask", "purpose", "shares")] + [x[k] for x in b["achievements"] for k in ("title", "desc")]
    assert texts and not re.search("[ığşİĞŞ]", " ".join(texts))


def test_an_outage_is_not_an_empty_community(circle):
    a = circle.add("ayse")
    circle.db.fail_reads = True
    circle.get(a, code=503)


# ── Sector comparison and credit history ───────────────────────────────────────────────────────────
JOIN = {"consent_accepted": True, "industry": "fashion", "revenue_band": "5k_25k", "profit_margin": 22, "repeat_rate": 25, "refund_rate": 6, "ad_spend_ratio": 20}


def test_looking_at_the_comparison_shares_nothing_and_unknown_figures_stay_unknown(circle):
    a = circle.add("ayse")
    c = circle.get(a, "/v2/circle/compare?industry=fashion")["compare"]
    cards = {x["key"]: x for x in c["cards"]}
    assert (c["opted_in"], c["peers"], c["industry"]) == (False, None, "fashion")
    assert cards["profit_margin"]["own"] == 22.0 and cards["ad_spend_ratio"]["own"] is None and cards["repeat_rate"]["own"] is None
    assert circle.db.table("store_benchmarks").select("*").execute().data == []


def test_the_first_load_carries_the_ratios_so_the_comparison_need_not_work_them_out_again(circle, monkeypatch):
    a = circle.add("ayse")
    rest = {"db": circle.db, "user_name": "", "shopify_stores": [], "tax_summary": {}, "upcoming_dates": [], "ads_summary": {}, "ledger_items": []}
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda *_: {"live_profit": LP, **rest})
    full = circle.get(a, "/v2/circle/compare")["compare"]
    own = circle.get(a, "/exp2/bundle?lang=tr")["own_ratios"]
    assert own["values"] == {c["key"]: c["own"] for c in full["cards"]} and (own["sample"], own["days"]) == (full["sample"], full["days"])
    monkeypatch.setattr(main, "_collect_exp2_context_sync", lambda *_: pytest.fail("worked out twice"))
    light = circle.get(a, "/v2/circle/compare?own=0")["compare"]
    assert [{**c, "own": own["values"][c["key"]]} for c in light["cards"]] == full["cards"]


def test_other_members_appear_only_as_the_average_of_a_large_enough_group(circle):
    names = ["ayse", "burak", "cem", "derya", "ece"]
    for i, n in enumerate(names[:4]):
        circle.post(circle.add(n), "/cobuild/benchmark/consent", {**JOIN, "profit_margin": 20 + i})
    first = circle.get(circle.add("zeki"), "/v2/circle/compare?industry=fashion")["compare"]
    assert first["peers"] is None and all(x["peer_avg"] is None for x in first["cards"])
    circle.post(circle.add(names[4]), "/cobuild/benchmark/consent", JOIN)
    seen = circle.c.get("/v2/circle/compare?industry=fashion", headers=circle.add("yeni"))
    body = seen.json()["compare"]
    assert body["peers"] == 5 and body["same_sector"] is True and body["cards"][0]["peer_avg"] is not None
    assert "@shop.test" not in seen.text and "score" not in seen.text
    other = circle.get(circle.add("baska"), "/v2/circle/compare?industry=food")["compare"]
    assert other["peers"] == 5 and other["same_sector"] is False  # the page must say that this group is mixed


def test_the_average_gives_nobodys_figure_away(circle):
    def seen(who, industry="fashion"):
        return circle.get(who, f"/v2/circle/compare?industry={industry}")["compare"]

    people = [circle.add(f"uye{i}") for i in range(10)]
    for i, p in enumerate(people[:5]):
        circle.post(p, "/cobuild/benchmark/consent", {**JOIN, "profit_margin": 10 + i})
    outside = circle.add("disarida")
    first = seen(outside)
    assert first["peers"] == 5 and first["cards"][0]["peer_avg"] == 12.0  # all five count, none is dropped
    assert seen(people[0])["peers"] is None  # a member needs five others, not four
    # The average does not move with one new member, only once five more take part.
    for i, p in enumerate(people[5:]):
        circle.post(p, "/cobuild/benchmark/consent", {**JOIN, "profit_margin": 40 + i})
        now = seen(outside)
        assert (now["peers"], now["cards"][0]["peer_avg"] == 12.0) == ((5, True) if i < 4 else (10, False))
    # Changing the own figures does not move what a member sees of the others.
    before = seen(people[9])["cards"][0]["peer_avg"]
    for margin in (0, 60):
        circle.post(people[9], "/cobuild/benchmark/consent", {**JOIN, "profit_margin": margin})
        assert seen(people[9])["cards"][0]["peer_avg"] == before
    old = circle.c.get("/cobuild/benchmark?industry=food", headers=outside).json()["comparison"]
    assert old["segment_peer_count"] is None  # that a sector has only one or two shops is not told


def test_a_missing_figure_is_not_averaged_as_zero():
    rows = [{"repeat_rate": 20.0}] * 5
    assert main._weighted_trimmed_avg(rows + [{"repeat_rate": None}], "repeat_rate") == 20.0
    assert main._weighted_trimmed_avg(rows[:4] + [{"repeat_rate": None}], "repeat_rate") is None


def test_a_member_name_cannot_be_worked_out_from_the_address(monkeypatch):
    import hashlib
    mail = "ayse@shop.test"
    code = ops_hq_v2._member_code(mail)
    assert code != hashlib.sha256(f"ops-circle:{mail}".encode()).hexdigest()[:8] and code == ops_hq_v2._member_code(" Ayse@shop.test ")
    monkeypatch.setenv("JWT_SECRET", "another-secret-another-secret-another")
    assert ops_hq_v2._member_code(mail) != code


def test_consent_is_needed_said_in_the_members_language_and_can_be_taken_back(circle):
    a = circle.add("ayse")
    r = circle.c.post("/cobuild/benchmark/consent?lang=en", headers=a, json={**JOIN, "consent_accepted": False})
    assert r.status_code == 400 and "consent" in r.json()["detail"]
    circle.post(a, "/cobuild/benchmark/consent", JOIN)
    assert circle.get(a, "/v2/circle/compare")["compare"]["opted_in"] is True
    circle.post(a, "/cobuild/benchmark/withdraw")
    assert circle.db.table("store_benchmarks").select("*").execute().data == []
    circle.post(a, "/cobuild/benchmark/consent", JOIN)
    assert circle.c.delete("/v2/circle/me", headers=a).status_code == 200  # leaving Circle leaves nothing behind
    assert circle.db.table("store_benchmarks").select("*").execute().data == []


def test_an_outage_never_reads_as_not_joined(circle, monkeypatch):
    a = circle.add("ayse")
    circle.post(a, "/cobuild/benchmark/consent", JOIN)
    real = circle.db.table

    def broken(name):
        if name == "store_benchmarks":
            raise RuntimeError("down")
        return real(name)
    monkeypatch.setattr(circle.db, "table", broken)
    circle.get(a, "/v2/circle/compare", 503)
    circle.get(a, "/cobuild/benchmark", 503)


def test_the_credit_history_shows_what_was_earned_and_what_was_spent(circle):
    a = circle.add("ayse")
    circle.post(a, "/feedback", {"kind": "task", "task_id": "mt_layout_template", "message": ANSWER})
    now = datetime.now(timezone.utc).isoformat()
    for i, (source, status) in enumerate([("bonus", "settled"), ("plan", "settled"), ("bonus", "released")]):
        circle.db.table("ops_usage_ledger").insert({"id": f"u{i}", "user_email": "ayse@shop.test", "period": now[:7], "source": source, "status": status, "created_at": now, "updated_at": now}).execute()
    r = circle.get(a)["rewards"]
    assert r["used_total"] == 1 and [h["amount"] for h in r["history"] if h["status"] == "used"] == [-1]
    assert circle.get(circle.add("burak"))["rewards"]["history"] == []
