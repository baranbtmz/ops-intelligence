"""Audit 003, A003-06 and A003-12: the server uses the service role, so its own filters are the tenant wall.

Every protected route is called by a stranger, with another tenant's row ids where the route takes one."""
import json
import re
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

import main
import ops_hq_v2
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

OWNER, STRANGER = "owner@tenant-a.test", "stranger@tenant-b.test"
MARK = "SECRETOFTENANTA"
# Shared by design: members read, answer, copy or judge each other's entries. Their own tests cover who may change them.
SHARED = {"ops_circle_posts", "ops_circle_profiles", "ops_circle_comments", "ops_circle_reactions", "ops_circle_follows", "ops_circle_entries",
          "community_questions", "community_answers", "community_templates", "feedback_submissions", "store_benchmarks"}


def _client():
    return TestClient(main.app, raise_server_exceptions=False)


def _rows(db, table, col):
    conn = db._conn()
    try:
        return [dict(r) for r in conn.execute(f"SELECT * FROM {table} WHERE {col} = ? ORDER BY rowid", (OWNER,))]
    finally:
        conn.close()


@pytest.fixture()
def tenants(tmp_path, monkeypatch):
    db = SQLiteSupabaseDB(str(tmp_path / "tenants.db"))
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "_real_supabase", lambda: db)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    for name in [n for n in dir(ops_hq_v2) if n.startswith("_MEM_")]:
        getattr(ops_hq_v2, name).clear() if not name.endswith("FUNNEL_SESSIONS") else None
    conn = db._conn()
    tables = {}
    for (table,) in conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchall():
        info = conn.execute(f"PRAGMA table_info({table})").fetchall()
        col = next((c["name"] for c in info if c["name"] in ("user_email", "author_email", "referrer_email")), None)
        if not col or table in SHARED:
            continue
        row = {}
        for c in info:
            kind = c["type"].upper()
            if c["name"] == col:
                row[col] = OWNER
            elif c["name"] == "id":
                row["id"] = 4242 if kind == "INTEGER" else f"row-of-{table}"
            elif c["name"] == "entry_type":
                row["entry_type"] = "income"
            elif kind == "TEXT" and not re.search(r"_at$|_date$|^at$|^day$|period", c["name"]):
                row[c["name"]] = f"{MARK}-{table}-{c['name']}"
            elif c["notnull"] and c["dflt_value"] is None:
                row[c["name"]] = "2026-12-01T00:00:00+00:00" if kind.startswith("T") else "[]" if kind == "JSONB" else 7
        conn.execute(f"INSERT INTO {table} ({','.join(row)}) VALUES ({','.join('?' * len(row))})", list(row.values()))
        tables[table] = col
    for email in (OWNER, STRANGER):
        conn.execute("INSERT INTO users (email, name, plan, stores) VALUES (?,?,?,?)", (email, f"{MARK}-name" if email == OWNER else "B", "scale", json.dumps([])))
    conn.commit()
    conn.close()
    assert len(tables) >= 18
    return db, tables, {"Authorization": f"Bearer {main.create_token(STRANGER, 'scale')}"}


def _protected():
    for r in main.app.routes:
        for d in getattr(getattr(r, "dependant", None), "dependencies", []):
            name = getattr(d.call, "__qualname__", "")
            if name in ("verify_token", "require_admin", "verify_read_or_owner_token") or name.startswith("verify_module_access"):
                for method in sorted(r.methods):
                    yield method, r.path, name


ROUTES = sorted(set(_protected()))


def test_no_protected_route_answers_without_a_valid_token(tenants):
    c = _client()
    assert len(ROUTES) > 120
    for method, path, _ in ROUTES:
        url = re.sub(r"\{\w+\}", "x", path)
        for headers in ({}, {"Authorization": "Bearer not.a.token"}):
            r = c.request(method, url, headers=headers, json={} if method != "GET" else None)
            assert r.status_code in (401, 403), (method, path, r.status_code)


def test_founder_routes_refuse_a_customer(tenants):
    _, _, stranger = tenants
    c = _client()
    admin = [(m, p) for m, p, n in ROUTES if n == "require_admin"]
    assert len(admin) >= 12
    for method, path in admin:
        r = c.request(method, re.sub(r"\{\w+\}", "x", path), headers=stranger, json={} if method != "GET" else None)
        assert r.status_code == 403, (method, path, r.status_code)


def test_a_stranger_reads_nothing_of_another_tenant(tenants):
    _, _, stranger = tenants
    c = _client()
    reads = [p for m, p, n in ROUTES if m == "GET" and n != "require_admin"]
    answered = 0
    for path in reads:
        r = c.get(re.sub(r"\{\w+\}", "x", path), headers=stranger, follow_redirects=False)
        assert MARK not in r.text and OWNER not in r.text, path
        answered += r.status_code == 200
    assert answered >= 20  # the check means little if the routes only fail


def test_another_tenants_ids_open_and_change_nothing(tenants):
    db, tables, stranger = tenants
    c = _client()
    before = {t: _rows(db, t, col) for t, col in tables.items()}
    ids = sorted({str(rows[0]["id"]) for rows in before.values() if rows and "id" in rows[0]})
    bodies = [{}, {"status": "Dismissed", "decision": "edit", "title": "taken", "value_text": "taken", "enabled": False, "new_status": "Dismissed", "actual_outcome": "x"}]
    for method, path, name in ROUTES:
        if name == "require_admin" or "{" not in path:
            continue
        for rid in ids:
            for body in bodies if method != "GET" else [None]:
                r = c.request(method, re.sub(r"\{\w+\}", rid, path), headers=stranger, json=body)
                assert MARK not in r.text and OWNER not in r.text, (method, path, rid)
    for table, col in tables.items():
        assert _rows(db, table, col) == before[table], table


def test_naming_another_owner_in_the_body_changes_nothing(tenants):
    db, tables, stranger = tenants
    c = _client()
    before = {t: _rows(db, t, col) for t, col in tables.items()}
    names = {"email": OWNER, "user_email": OWNER, "owner_email": OWNER, "id": "row-of-ops_business_memory", "memory_id": "row-of-ops_business_memory", "note_id": "row-of-ops_journal"}
    bodies = {
        "/v2/coo/memory": {"category": "business_goals", "title": "t", "value_text": "v"}, "/v2/coo/journal": {"body": "n", "title": "n"},
        "/ledger/items": {"description": "d", "type": "income", "amount": 5}, "/tax/profile": {"country": "TR", "business_type": "sole", "currency": "TRY"},
        "/ads/entry": {"channel": "meta", "campaign_name": "c", "spend": 1, "revenue": 1}, "/digest/settings": {"enabled": False},
        "/exp2/timeline": {"title": "t", "category": "campaign", "description": "d"}, "/exp2/preferences": {"density": "compact"},
        "/cobuild/ai-memory": {"user_correction": "x", "context_key": "general"}, "/v2/coo/momentum": {"title": "g"},
        "/exp2/actions": {"title": "a", "problem": "p"}, "/profit/sku": {"sku_key": "A", "unit_cost": 1},
    }
    stored = 0
    for path, body in bodies.items():
        r = c.post(path, headers=stranger, json={**names, **body})
        assert MARK not in r.text, path
        stored += r.status_code == 200
    assert stored >= 8
    for table, col in tables.items():
        assert _rows(db, table, col) == before[table], table


def test_a_token_signed_with_another_key_or_algorithm_is_refused():
    claims = {"sub": OWNER, "plan": "scale", "exp": 4102444800}
    c = _client()
    for token in (main.jwt.encode(claims, "k" * 40, algorithm="HS256"), main.jwt.encode(claims, None, algorithm="none")):
        assert c.get("/v2/coo/state", headers={"Authorization": f"Bearer {token}"}).status_code == 401


# Memory history (A003-06)

def test_memory_history_survives_a_restart_and_forgets_what_is_deleted(tmp_path):
    db = SQLiteSupabaseDB(str(tmp_path / "h.db"))
    row = ops_hq_v2.upsert_coo_memory(OWNER, "business_goals", "Goal", "Margin 25%", db=db)
    ops_hq_v2.decide_coo_memory(OWNER, row["id"], "edit", value_text="Margin 30%", db=db)
    ops_hq_v2._MEM_MEMORY_HISTORY.clear()
    again = SQLiteSupabaseDB(str(tmp_path / "h.db"))
    assert [(h["action"], h["value_text"]) for h in ops_hq_v2.memory_history(again, OWNER)] == [("edit", "Margin 30%"), ("saved", "Margin 25%")]
    assert ops_hq_v2.memory_history(again, STRANGER) == []
    ops_hq_v2.delete_coo_memory(OWNER, row["id"], db=again)
    left = ops_hq_v2.memory_history(again, OWNER)
    assert [h["action"] for h in left] == ["deleted"] and "Margin" not in json.dumps(left)


# Ceilings shared by every process (A003-06)

def test_a_ceiling_holds_across_processes_and_restarts(tmp_path):
    path = str(tmp_path / "u.db")
    SQLiteSupabaseDB(path)

    def call(_):
        return ops_hq_v2.take_usage_slots(_open(path), [("ip:1", 5), ("visitors", 100)])

    assert [call(0) for _ in range(7)] == [True] * 5 + [False] * 2
    ops_hq_v2._MEM_USAGE_SLOTS.clear()  # a new process
    assert call(0) is False
    conn = _open(path)._conn()
    stored = [dict(r) for r in conn.execute("SELECT * FROM ops_usage_slots")]
    assert len(stored) == 10 and "ip:1" not in json.dumps(stored)  # refused calls take no slot; the caller is not readable


def test_requests_that_arrive_together_never_pass_the_ceiling(tmp_path):
    path = str(tmp_path / "r.db")
    SQLiteSupabaseDB(path)
    with ThreadPoolExecutor(8) as pool:
        got = list(pool.map(lambda _: ops_hq_v2.take_usage_slots(_open(path), [("u:x", 5)]), range(24)))
    assert sum(got) <= 5


def test_ceilings_still_work_without_the_table():
    class Gone:
        def table(self, _):
            raise RuntimeError("PGRST205")

    ops_hq_v2._MEM_USAGE_SLOTS.clear()
    assert [ops_hq_v2.take_usage_slots(Gone(), [("k", 2)]) for _ in range(3)] == [True, True, False]


def _open(path):
    db = SQLiteSupabaseDB.__new__(SQLiteSupabaseDB)
    db.db_path, db.fail_writes, db.fail_reads = path, False, False
    return db
