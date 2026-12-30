"""Analysis credits and usage: one atomic step per change (Audit #003, A003-05).

On the real database each step is a Postgres function from migrations/012_atomic_credits.sql, so the balance, its
ledger row and the limits change together or not at all. The demo workspace, the memory store and the SQLite test
double have no such functions; for them the same rules are written here in Python, behind one lock.
test_ops_credit.py runs the same scenarios on both. Change them together.
"""
from __future__ import annotations

import hashlib
import logging
import os
import secrets
import threading
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional

from ops_hq_v2 import DurablePersistenceError

logger = logging.getLogger("ops.credit")
Row = Dict[str, Any]

MAX_DAILY_CREDITS = 25
MAX_WEEKLY_CREDITS = 60
STALE_RESERVATION_MINUTES = 30
_LOCK = threading.RLock()


def monthly_budget() -> int:
    """Credits the whole community may earn in a calendar month. OPS_CIRCLE_MONTHLY_BUDGET changes it."""
    try:
        return max(0, int(os.getenv("OPS_CIRCLE_MONTHLY_BUDGET", "2000")))
    except ValueError:
        return 2000


def _caps() -> Row:
    return {"p_daily": MAX_DAILY_CREDITS, "p_weekly": MAX_WEEKLY_CREDITS, "p_month": monthly_budget()}


def clean_email(email: str) -> str:
    return (email or "").lower().strip()


def key_id(prefix: str, *parts: Any) -> str:
    return f"{prefix}-" + hashlib.sha256("|".join(str(p) for p in parts).encode()).hexdigest()[:20]


def _call(db: Any, name: str, args: Row) -> Any:
    try:
        if hasattr(db, "rpc"):
            return db.rpc(name, args).execute().data
        with _LOCK:
            return _LOCAL[name](_Store(db), **args)
    except Exception as exc:
        raise DurablePersistenceError(f"{name} failed, nothing was changed: {type(exc).__name__}: {exc}") from exc


# ── What the rest of the product calls ─────────────────────────────────────────────────────────────
def grant(db: Any, email: str, amount: int, reason: str, key: str, *, counterpart: str = "", note: str = "", limited: bool = True, per_day: int = 0) -> Row:
    """Add credits once per `key`. status: applied, queued (a limit is reached, paid later), repeat, mutual (two members
    reward each other in turn), day_limit (this kind already paid often enough today) or no_account.
    limited=False is for credits outside the community budget, such as an invitation or a gift from the OPS team."""
    return _call(db, "ops_credit_grant", {
        "p_id": key_id("rw", key), "p_email": clean_email(email), "p_amount": int(amount), "p_reason": reason, "p_counterpart": clean_email(counterpart),
        "p_note": (note or "").strip()[:300], "p_limited": limited, "p_per_day": per_day, **_caps()})


def settle(db: Any, email: str) -> List[Row]:
    """Pay what waits in the queue as far as the limits allow. Answers with the rows paid just now."""
    return _call(db, "ops_credit_settle", {"p_email": clean_email(email), **_caps()}) or []


def reverse(db: Any, ledger_id: str, actor: str, note: str) -> Row:
    return _call(db, "ops_credit_reverse", {"p_id": ledger_id, "p_note": (note or "").strip()[:300], "p_actor": clean_email(actor), "p_audit_id": f"ca-{secrets.token_hex(10)}"})


def vote(db: Any, submission_id: Any, voter: str, helpful: bool, counted: bool, *, author_amount: int, voter_amount: int, per_day: int) -> Row:
    who = clean_email(voter)
    return _call(db, "ops_mission_vote", {
        "p_submission": int(submission_id), "p_voter": who, "p_helpful": helpful, "p_counted": counted, "p_author_id": key_id("rw", f"mission_peer:{submission_id}"),
        "p_author_amount": author_amount, "p_voter_id": key_id("rw", f"review:{submission_id}:{who}"), "p_voter_amount": voter_amount, "p_per_day": per_day, **_caps()})


def reserve_analysis(db: Any, email: str, plan_limit: int, kind: str, request_id: str = "", *, allow_bonus: bool = True) -> Row:
    """Take one analysis right before the work starts. status: reserved, denied, running, repeat or no_account.
    The same request_id never takes a second right; after a failed analysis it may be used again."""
    who = clean_email(email)
    row_id = key_id("ua", who, request_id or secrets.token_hex(16))
    out = _call(db, "ops_analysis_reserve", {"p_id": row_id, "p_email": who, "p_plan_limit": int(plan_limit), "p_kind": kind, "p_allow_bonus": allow_bonus, "p_stale_minutes": STALE_RESERVATION_MINUTES})
    return {**out, "id": row_id}


def finish_analysis(db: Any, email: str, reservation_id: str, done: bool) -> None:
    """Never raises: the member already has the result. A right left open is given back after 30 minutes."""
    try:
        _call(db, "ops_analysis_finish", {"p_id": reservation_id, "p_email": clean_email(email), "p_done": done})
    except DurablePersistenceError as exc:
        logger.error("Analysis right %s could not be closed: %s", reservation_id, exc)


def check(db: Any) -> List[Row]:
    """Accounts whose balance is not what their ledgers add up to. Changes nothing."""
    return _call(db, "ops_credit_check", {}) or []


def month_usage(user: Optional[Row]) -> Row:
    """What `users` says about this month. A counter left over from an earlier month counts as zero."""
    u = user or {}
    current = (u.get("usage_period") or str(u.get("last_analysis") or "")[:7]) == _period()
    # Rows read without the two date columns cannot be judged; their counter is shown as it is.
    if not current and "usage_period" not in u and "last_analysis" not in u:
        current = True
    return {"used": int(u.get("analyses_this_month") or 0) if current else 0, "bonus_used": int(u.get("bonus_used_this_month") or 0) if current else 0}


# ── The same rules without Postgres ────────────────────────────────────────────────────────────────
def _now() -> datetime:
    return datetime.now(timezone.utc)


def _period() -> str:
    return _now().strftime("%Y-%m")


def _dt(value: Any) -> datetime:
    try:
        d = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return datetime(1970, 1, 1, tzinfo=timezone.utc)
    return (d if d.tzinfo else d.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)


class _Store:
    def __init__(self, db: Any):
        self.real = db is not None
        if db is None:
            from ops_circle import _MEM_DB
            db = _MEM_DB
        self.db = db

    def read(self, table: str, **eq: Any) -> List[Row]:
        q = self.db.table(table).select("*")
        for k, v in eq.items():
            q = q.eq(k, v)
        return [dict(r) for r in q.execute().data or []]

    def insert(self, table: str, row: Row) -> None:
        self.db.table(table).insert(row).execute()

    def update(self, table: str, row_id: Any, changes: Row, col: str = "id") -> None:
        self.db.table(table).update(changes).eq(col, row_id).execute()

    def user(self, email: str) -> Optional[Row]:
        rows = self.read("users", email=email) if self.real else []
        if rows:
            return rows[0]
        if self.real and not email.endswith(".invalid"):
            return None
        # Without a database, and for sample members of the demo, the ledger itself is the balance.
        return {"ledger_only": True, "bonus_analyses": sum(int(r["amount"]) for r in self.read("ops_reward_ledger", user_email=email) if r["status"] == "applied")}

    def save_user(self, email: str, user: Row, changes: Row) -> None:
        if not user.get("ledger_only"):
            self.update("users", email, changes, "email")


def _settle(s: _Store, p_email: str, p_daily: int, p_weekly: int, p_month: int) -> List[Row]:
    rows = s.read("ops_reward_ledger", user_email=p_email)
    queued = sorted((r for r in rows if r["status"] == "queued"), key=lambda r: str(r["created_at"]))
    user = s.user(p_email) if queued else None
    if not user:
        return []
    today = _now().date()
    counts = [r for r in rows if r["status"] == "applied" and r.get("limited", True)]
    day = sum(int(r["amount"]) for r in counts if _dt(r.get("applied_at")).date() >= today)
    week = sum(int(r["amount"]) for r in counts if _dt(r.get("applied_at")).date() >= today - timedelta(days=6))
    month = sum(int(r["amount"]) for r in s.read("ops_reward_ledger", status="applied") if r.get("limited", True) and _dt(r.get("applied_at")).strftime("%Y-%m") == _period())
    balance, paid = int(user.get("bonus_analyses") or 0), []
    for r in queued:
        n = int(r["amount"])
        if day + n > p_daily or week + n > p_weekly or month + n > p_month:
            break
        s.update("ops_reward_ledger", r["id"], {"status": "applied", "applied_at": _now().isoformat(), "updated_at": _now().isoformat()})
        day, week, month, balance = day + n, week + n, month + n, balance + n
        paid.append({"id": r["id"], "amount": n})
    if paid:
        s.save_user(p_email, user, {"bonus_analyses": balance})
    return paid


def _grant(s: _Store, p_id: str, p_email: str, p_amount: int, p_reason: str, p_counterpart: str, p_note: str, p_limited: bool, p_per_day: int, p_daily: int, p_weekly: int, p_month: int) -> Row:
    if p_limited and p_amount <= 0:
        raise ValueError("limited credits must be positive")
    user = s.user(p_email)
    if not user:
        return {"status": "no_account", "granted": 0, "balance": 0, "paid": []}
    balance, amount, status, paid = int(user.get("bonus_analyses") or 0), p_amount, "", []
    since, today, now = _now() - timedelta(days=30), _now().date(), _now().isoformat()
    row = {"id": p_id, "user_email": p_email, "reason": p_reason, "counterpart": p_counterpart, "note": p_note, "limited": p_limited, "recovered": 0, "created_at": now, "updated_at": now}
    if s.read("ops_reward_ledger", id=p_id):
        status = "repeat"
    elif p_counterpart and any(r["reason"] == p_reason and r["status"] != "reversed" and _dt(r["created_at"]) > since for r in s.read("ops_reward_ledger", user_email=p_counterpart, counterpart=p_email)):
        status = "mutual"
    elif p_per_day > 0 and sum(1 for r in s.read("ops_reward_ledger", user_email=p_email, reason=p_reason) if _dt(r["created_at"]).date() == today) >= p_per_day:
        status = "day_limit"
    elif p_limited:
        s.insert("ops_reward_ledger", {**row, "amount": amount, "status": "queued", "applied_at": None})
    else:
        amount = max(p_amount, -balance)
        balance += amount
        s.insert("ops_reward_ledger", {**row, "amount": amount, "status": "applied", "applied_at": now})
        s.save_user(p_email, user, {"bonus_analyses": balance})
        status = "applied"
    if p_limited:
        paid = _settle(s, p_email, p_daily, p_weekly, p_month)
        balance = int((s.user(p_email) or {}).get("bonus_analyses") or 0)
        status = status or s.read("ops_reward_ledger", id=p_id)[0]["status"]
    return {"status": status, "granted": amount if status == "applied" else 0, "balance": balance, "paid": paid}


def _reverse(s: _Store, p_id: str, p_note: str, p_actor: str, p_audit_id: str) -> Row:
    rows = s.read("ops_reward_ledger", id=p_id)
    if not rows:
        return {"status": "missing"}
    r, recovered = rows[0], 0
    if r["status"] == "reversed":
        return {"status": "already"}
    user = s.user(r["user_email"])
    if r["status"] == "applied" and user:
        balance = int(user.get("bonus_analyses") or 0)
        recovered = min(int(r["amount"]), balance)
        s.save_user(r["user_email"], user, {"bonus_analyses": balance - recovered})
    s.update("ops_reward_ledger", p_id, {"status": "reversed", "recovered": recovered, "note": p_note, "updated_at": _now().isoformat()})
    s.insert("ops_circle_audit", {"id": p_audit_id, "actor": p_actor, "action": "reward_reversed", "target": p_id, "note": p_note, "created_at": _now().isoformat()})
    return {"status": "reversed", "amount": int(r["amount"]), "was": r["status"], "recovered": recovered}


def _reserve(s: _Store, p_id: str, p_email: str, p_plan_limit: int, p_kind: str, p_allow_bonus: bool, p_stale_minutes: int) -> Row:
    user = s.user(p_email)
    if not user:
        return {"status": "no_account", "used": 0, "limit": 0, "bonus": 0}
    period, now, balance, usage = _period(), _now().isoformat(), int(user.get("bonus_analyses") or 0), month_usage({"usage_period": None, "last_analysis": None, **user})
    used, bonus_used = usage["used"], usage["bonus_used"]
    for r in s.read("ops_usage_ledger", user_email=p_email, status="reserved"):
        if _dt(r["updated_at"]) >= _now() - timedelta(minutes=p_stale_minutes):
            continue
        s.update("ops_usage_ledger", r["id"], {"status": "released", "updated_at": now})
        bonus = 1 if r["source"] == "bonus" else 0
        balance += bonus
        if r["period"] == period:
            used, bonus_used = max(0, used - 1), max(0, bonus_used - bonus)
    known = s.read("ops_usage_ledger", id=p_id)
    status, source = {"reserved": "running", "settled": "repeat"}.get(known[0]["status"] if known else "", ""), None
    if not status:
        source = "plan" if used - bonus_used < p_plan_limit else "bonus" if p_allow_bonus and balance > 0 else None
        status = "reserved" if source else "denied"
        if source:
            used += 1
            if source == "bonus":
                balance, bonus_used = balance - 1, bonus_used + 1
            row = {"period": period, "source": source, "status": "reserved", "updated_at": now}
            if known:
                s.update("ops_usage_ledger", p_id, row)
            else:
                s.insert("ops_usage_ledger", {"id": p_id, "user_email": p_email, "kind": p_kind, "created_at": now, **row})
    s.save_user(p_email, user, {"usage_period": period, "analyses_this_month": used, "bonus_used_this_month": bonus_used, "bonus_analyses": balance})
    return {"status": status, "source": source, "used": used, "limit": p_plan_limit + bonus_used + balance, "bonus": balance}


def _finish(s: _Store, p_id: str, p_email: str, p_done: bool) -> Row:
    rows, user = s.read("ops_usage_ledger", id=p_id, user_email=p_email), s.user(p_email)
    if not rows:
        return {"status": "missing"}
    r = rows[0]
    if p_done and user:
        s.save_user(p_email, user, {"last_analysis": _now().isoformat()})
    if r["status"] != "reserved":
        return {"status": r["status"]}
    s.update("ops_usage_ledger", p_id, {"status": "settled" if p_done else "released", "updated_at": _now().isoformat()})
    if not p_done and user:
        bonus = 1 if r["source"] == "bonus" else 0
        changes = {"bonus_analyses": int(user.get("bonus_analyses") or 0) + bonus}
        if r["period"] == user.get("usage_period") == _period():
            changes.update(analyses_this_month=max(0, int(user.get("analyses_this_month") or 0) - 1), bonus_used_this_month=max(0, int(user.get("bonus_used_this_month") or 0) - bonus))
        s.save_user(p_email, user, changes)
    return {"status": "settled" if p_done else "released", "source": r["source"]}


def _vote(s: _Store, p_submission: int, p_voter: str, p_helpful: bool, p_counted: bool, p_author_id: str, p_author_amount: int, p_voter_id: str, p_voter_amount: int, p_per_day: int, p_daily: int, p_weekly: int, p_month: int) -> Row:
    rows = s.read("feedback_submissions", id=p_submission, kind="task")
    if not rows:
        return {"status": "missing"}
    r = rows[0]
    voters, was = list(r.get("peer_voters") or []), r.get("peer_status") or "pending"
    if p_voter in voters:
        return {"status": "repeat"}
    yes, no = int(r.get("helpful_votes") or 0) + int(p_counted and p_helpful), int(r.get("unhelpful_votes") or 0) + int(p_counted and not p_helpful)
    status = was if was != "pending" else "approved" if yes >= 2 else "rejected" if no >= 2 and yes == 0 else "pending"
    s.update("feedback_submissions", p_submission, {"peer_voters": voters + [p_voter], "helpful_votes": yes, "unhelpful_votes": no, "peer_status": status, "peer_reward_granted": bool(r.get("peer_reward_granted")) or status == "approved"})
    caps = {"p_daily": p_daily, "p_weekly": p_weekly, "p_month": p_month}
    author = _grant(s, p_author_id, r["user_email"], p_author_amount, "mission_peer", "", "", True, 0, **caps) if status == "approved" and was == "pending" else None
    voter = _grant(s, p_voter_id, p_voter, p_voter_amount, "review", "", "", True, p_per_day, **caps) if p_counted else None
    return {"status": "voted", "peer_status": status, "was": was, "author": author, "voter": voter}


def _check(s: _Store) -> List[Row]:
    out = []
    for u in s.read("users"):
        want = sum(int(r["amount"]) if r["status"] == "applied" else int(r["amount"]) - int(r.get("recovered") or 0) for r in s.read("ops_reward_ledger", user_email=u["email"]) if r["status"] == "applied" or (r["status"] == "reversed" and r.get("applied_at")))
        want -= sum(1 for g in s.read("ops_usage_ledger", user_email=u["email"], source="bonus") if g["status"] in ("reserved", "settled"))
        if int(u.get("bonus_analyses") or 0) != want:
            out.append({"user_id": u.get("id"), "balance": int(u.get("bonus_analyses") or 0), "expected": want})
    return out


_LOCAL: Dict[str, Callable[..., Any]] = {
    "ops_credit_settle": _settle, "ops_credit_grant": _grant, "ops_credit_reverse": _reverse, "ops_analysis_reserve": _reserve,
    "ops_analysis_finish": _finish, "ops_mission_vote": _vote, "ops_credit_check": _check,
}
