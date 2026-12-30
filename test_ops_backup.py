"""Backup, encryption, 7-day retention and a restore between two throwaway PostgreSQL servers. Synthetic data only."""
import glob
import json
import os
import re
import sys
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import pytest
import requests

from scripts.qa.temp_postgres import TempPostgres, available

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ROOT, "backup"))
import ops_backup as ob  # noqa: E402

SECRET = "synthetic-test-secret-" + "x" * 24
T0 = datetime(2027, 1, 1, 2, tzinfo=timezone.utc)


class MemoryS3:
    """The four calls the backup makes, in the shape boto3 answers them."""
    def __init__(self):
        self.files = {}

    def put_object(self, Bucket, Key, Body, ContentType):
        self.files[Key] = Body

    def get_object(self, Bucket, Key):
        import io
        return {"Body": io.BytesIO(self.files[Key])}

    def list_objects_v2(self, Bucket, Prefix):
        return {"Contents": [{"Key": k} for k in self.files if k.startswith(Prefix)], "IsTruncated": False}

    def delete_object(self, Bucket, Key):
        del self.files[Key]


def _database(schema=True):
    pg = TempPostgres()
    pg.sql("drop table public.users, public.feedback_submissions;")
    if schema:
        with open(os.path.join(ROOT, "backup", "base_schema.sql"), encoding="utf-8") as fh:
            pg.sql(fh.read())
        pg.migrate()
    return pg


def _serve(pg, methods):
    """The part of the Supabase REST interface that the backup uses, on top of a real database."""
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            methods.append(self.command)
            u = urlparse(self.path)
            q = {k: v[0] for k, v in parse_qs(u.query).items()}
            table = u.path[len("/rest/v1/"):]
            if not table:
                cols = pg.rows("select c.relname tab, a.attname col, format_type(a.atttypid, a.atttypmod) f, exists (select 1 from pg_index i where i.indrelid = c.oid and i.indisprimary and a.attnum = any(i.indkey)) pk "
                               "from pg_class c join pg_attribute a on a.attrelid = c.oid where c.relkind = 'r' and c.relnamespace = 'public'::regnamespace and a.attnum > 0 and not a.attisdropped order by c.relname, a.attnum")
                spec = {}
                for c in cols:
                    spec.setdefault(c["tab"], {"properties": {}})["properties"][c["col"]] = {"format": c["f"], "description": "Note:\nThis is a Primary Key.<pk/>" if c["pk"] else ""}
                body, rng = json.dumps({"definitions": spec}).encode(), "*/*"
            else:
                order = f"order by {q['order']}" if q.get("order") else ""
                body = pg.sql(f"select coalesce(json_agg(t), '[]') from (select * from public.{table} {order} limit {int(q['limit'])} offset {int(q['offset'])}) t").encode()
                rng = "0-0/" + pg.sql(f"select count(*) from public.{table}")
            self.send_response(200)
            self.send_header("Content-Range", rng)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_POST = do_PATCH = do_PUT = do_DELETE = do_GET

    srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_port}"


SYNTHETIC = """
insert into public.users (id, email, name, password_hash, stores, bonus_analyses) values
  (3, 'a@example.invalid', 'Çağrı Ünlü', 'synthetic-hash', '[{"shop":"synthetic.myshopify.invalid","token":"SYNTHETIC-TOKEN"}]', 5), (41, 'b@example.invalid', 'It''s "B"', 'synthetic-hash-2', '[]', 0);
insert into public.community_questions (id, author_email, title, body) overriding system value values (7, 'a@example.invalid', 'Soru', E'line\\nline $$ $d$ quote');
insert into public.community_answers (question_id, author_email, body) values (7, 'b@example.invalid', 'answer');
insert into public.ledger_entries (id, user_email, description, entry_type, amount, entry_date) values ('l1', 'a@example.invalid', 'exact', 'income', 12345678901234567890.123456789, '2026-12-30');
insert into public.ops_user_state (user_email, state_key, value_json) values ('a@example.invalid', 'my_ops', '{"n": 0.1, "big": 9007199254740993, "empty": null}');
insert into public.hq_funnel_events (session_id, event, day) select 's' || g, 'visit', '2026-12-30' from generate_series(1, 2345) g;
"""


@pytest.fixture(scope="module")
def live():
    assert available(), "PostgreSQL is needed for this test"
    pg, methods = _database(), []
    pg.sql(SYNTHETIC)
    srv, url = _serve(pg, methods)
    yield pg, url, methods
    srv.shutdown()
    pg.stop()


def _content(pg):
    return {t: pg.sql(f"select count(*) || ':' || coalesce(md5(string_agg(to_jsonb(x)::text, '|' order by to_jsonb(x)::text)), '') from public.{t} x") for t in sorted(ob.EXPECTED)}


def test_backup_and_restore_between_two_databases(live):
    pg, url, methods = live
    before, s3 = _content(pg), MemoryS3()
    store = ob.S3Store(s3, "test")
    result = ob.run(requests.Session(), url, SECRET, store, T0)
    assert result["tables"] == len(ob.EXPECTED) == 45 and result["rows"] == sum(int(v.split(":")[0]) for v in before.values()) > 2 * ob.PAGE
    assert set(methods) == {"GET"} and _content(pg) == before, "the live database is only read"
    blob = s3.files[result["name"]]
    for readable in (b"example.invalid", b"SYNTHETIC-TOKEN", b"manifest", b"users", b"PK\x03\x04"):
        assert readable not in blob

    shown = ob.drill(store, SECRET)
    assert shown["rows"] == result["rows"] and shown["tables"] == 45
    assert not glob.glob(os.path.join(tempfile.gettempdir(), "ops-drill-*")), "the throwaway copy is gone"
    with pytest.raises(ob.BackupError, match="previous backup"):
        ob.run(requests.Session(), url, SECRET + "another", store, T0 + timedelta(days=1))
    assert list(s3.files) == [result["name"]]

    recovery = _database()
    try:
        ob.restore(recovery.sql, blob, SECRET)
        assert _content(recovery) == before
        assert recovery.sql("insert into public.users (email, name, password_hash) values ('n@example.invalid', 'n', 'h') returning id") == "42"
        assert recovery.sql("select public.ops_credit_check()") == pg.sql("select public.ops_credit_check()")
        assert recovery.sql("select count(*) from pg_tables where schemaname = 'public' and not rowsecurity") == "0"
        with pytest.raises(ob.BackupError, match="not empty"):
            ob.restore(recovery.sql, blob, SECRET)
    finally:
        recovery.stop()


def test_wrong_key_changed_file_and_weak_key_are_refused():
    blob = ob.encrypt(b"synthetic", SECRET)
    assert ob.decrypt(blob, SECRET) == b"synthetic" and ob.encrypt(b"synthetic", SECRET) != blob
    for bad, key in ((blob, SECRET + "y"), (blob[:-1] + bytes([blob[-1] ^ 1]), SECRET), (blob[:10] + bytes([blob[10] ^ 1]) + blob[11:], SECRET)):
        with pytest.raises(ob.BackupError):
            ob.decrypt(bad, key)
    with pytest.raises(ob.BackupError):
        ob.encrypt(b"x", "short")


def test_seven_days_stay_and_a_failed_backup_deletes_nothing(live, monkeypatch):
    pg, url, _ = live
    s3 = MemoryS3()
    store = ob.S3Store(s3, "test")
    s3.files["daily/not-ours.txt"] = b"stays"
    small = ob.encrypt(b"x", SECRET)
    for d in (0, 1, 2, 3, 4, 5, 6, 9):
        s3.files[f"daily/ops-{T0 + timedelta(days=d):%Y%m%dT%H%M%SZ}.opsbak"] = small
    held = dict(s3.files)
    real = s3.get_object
    monkeypatch.setattr(s3, "get_object", lambda **k: real(**k) if k["Key"] in held else {"Body": __import__("io").BytesIO(b"broken")})
    with pytest.raises(ob.BackupError, match="nothing was deleted"):
        ob.run(requests.Session(), url, SECRET, store, T0 + timedelta(days=10))
    assert set(held) <= set(s3.files)
    monkeypatch.undo()
    s3.files = dict(held)
    assert ob.run(requests.Session(), url, SECRET, store, T0 + timedelta(days=10))["kept"] == 7
    assert [n[10:18] for n in store.names()] == ["20270103", "20270104", "20270105", "20270106", "20270107", "20270110", "20270111"]
    assert "daily/not-ours.txt" in s3.files
    ob.check(store, SECRET, T0 + timedelta(days=11))
    with pytest.raises(ob.BackupError, match="too old"):
        ob.check(store, SECRET, T0 + timedelta(days=12))


def test_empty_answer_and_missing_table_are_not_a_backup():
    pg = _database()
    srv, url = _serve(pg, [])
    try:
        with pytest.raises(ob.BackupError, match="looks empty"):
            ob.export(requests.Session(), url)
        pg.sql("drop table public.ledger_entries")
        with pytest.raises(ob.BackupError, match="ledger_entries"):
            ob.export(requests.Session(), url)
    finally:
        srv.shutdown()
        pg.stop()


def test_every_table_is_expected_and_live_is_never_a_restore_target(monkeypatch, capsys):
    sql = "".join(open(p, encoding="utf-8").read() for p in [os.path.join(ROOT, "backup", "base_schema.sql"), *glob.glob(os.path.join(ROOT, "migrations", "*.sql"))])
    assert {t.lower() for t in re.findall(r"create table if not exists (?:public\.)?(\w+)", sql, re.I)} == ob.EXPECTED
    monkeypatch.setenv("SUPABASE_URL", "https://syntheticref.supabase.co")
    monkeypatch.setenv("RESTORE_DATABASE_URL", "postgresql://postgres:SYNTHETIC-PASSWORD@db.syntheticref.supabase.co/postgres")
    with pytest.raises(ob.BackupError, match="live database"):
        ob._recovery_sql()
    monkeypatch.delenv("BACKUP_S3_ENDPOINT", raising=False)
    monkeypatch.setenv("SUPABASE_KEY", "SYNTHETIC-KEY")
    monkeypatch.setenv("BACKUP_ENCRYPTION_KEY", SECRET)
    assert ob.main(["run"]) == 1
    out = capsys.readouterr().out
    assert "FAILED" in out and "SYNTHETIC" not in out and SECRET not in out and "syntheticref" not in out
