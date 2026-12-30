"""Encrypted daily backup of the OPS database, kept apart from the database itself.

  python ops_backup.py daily     run, then drill (what the schedule starts)
  python ops_backup.py run       copy, encrypt, store, read back, then keep the newest 7 days
  python ops_backup.py check     fail when the newest backup is older than 26 hours or cannot be opened
  python ops_backup.py drill     restore the newest backup into a throwaway PostgreSQL inside this machine, then discard it
  python ops_backup.py restore   load the newest backup into an EMPTY recovery database (RESTORE_DATABASE_URL)

It only ever READS the live database (HTTP GET). Settings come from the environment and are never printed:
  SUPABASE_URL, SUPABASE_KEY (server role), BACKUP_ENCRYPTION_KEY (32+ random characters),
  BACKUP_S3_ENDPOINT, BACKUP_S3_BUCKET, BACKUP_S3_ACCESS_KEY_ID, BACKUP_S3_SECRET_ACCESS_KEY, BACKUP_S3_REGION
Encryption: AES-256-GCM; the key of each file is derived with HKDF-SHA256 from the secret and a random salt.
Tables are read one after another, not in one database snapshot. A table that changes while it is read is read again.
Database functions and indexes are not in the backup; they come from base_schema.sql and migrations/.
"""
from __future__ import annotations

import glob
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

KEEP_DAYS = 7
PAGE = 1000
MAGIC = b"OPSBAK01"
NAME = re.compile(r"^daily/ops-(\d{8})T\d{6}Z\.opsbak$")
TABLE = re.compile(r"^[a-z_][a-z0-9_]*$")
# A backup without one of these is a failed backup. A new table is copied without being listed here; a test keeps the list complete.
EXPECTED = frozenset("""
ad_campaigns_expenses ad_channel_connections ai_usage_events analyses automation_rules community_answers community_questions
community_templates daily_digest_settings feedback_submissions hq_funnel_events ledger_entries marketplace_connections
meta_connections model_predictions ops_actions ops_business_memory ops_circle_audit ops_circle_comments ops_circle_entries
ops_circle_follows ops_circle_notifications ops_circle_posts ops_circle_profiles ops_circle_reactions ops_conversations
ops_growth_timeline ops_hq_records ops_journal_notes ops_memory_history ops_momentum_goals ops_notification_prefs
ops_qa_defects ops_qa_runs ops_reward_ledger ops_usage_ledger ops_usage_slots ops_user_state profit_sku_configs referrals
refund_requests store_benchmarks tax_profiles users workspace_ai_memory
""".split())


class BackupError(Exception):
    """Its text is safe to log: no address, key or row."""


# ── Encryption ──────────────────────────────────────────────────────────────

def _file_key(secret: str, salt: bytes) -> bytes:
    if len(secret or "") < 32:
        raise BackupError("BACKUP_ENCRYPTION_KEY is missing or shorter than 32 characters")
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=salt, info=b"ops-backup-v1").derive(secret.encode())


def encrypt(plain: bytes, secret: str) -> bytes:
    salt, nonce = os.urandom(16), os.urandom(12)
    head = MAGIC + salt + nonce
    return head + AESGCM(_file_key(secret, salt)).encrypt(nonce, plain, head)


def key_id(secret: str) -> str:
    """Tells keys apart in the log without giving anything of the key away."""
    _file_key(secret, b"")
    return HKDF(algorithm=hashes.SHA256(), length=4, salt=b"", info=b"ops-backup-key-id").derive(secret.encode()).hex()


def decrypt(blob: bytes, secret: str) -> bytes:
    if blob[:8] != MAGIC:
        raise BackupError("not an OPS backup file")
    try:
        return AESGCM(_file_key(secret, blob[8:24])).decrypt(blob[24:36], blob[36:], blob[:36])
    except BackupError:
        raise
    except Exception:
        raise BackupError("wrong key, or the file was changed") from None


# ── Reading the live database ───────────────────────────────────────────────

def _get(session: Any, url: str, **kw: Any) -> Any:
    try:
        r = session.get(url, timeout=60, **kw)
    except Exception as exc:
        raise BackupError(f"database not reachable ({type(exc).__name__})") from None
    if r.status_code not in (200, 206):
        raise BackupError(f"database answered {r.status_code}")
    return r


def _read_table(session: Any, base: str, table: str, order: str) -> Dict[str, Any]:
    pages: List[bytes] = []
    rows, total = 0, None
    while total is None or rows < total:
        params = {"select": "*", "limit": PAGE, "offset": rows}
        if order:
            params["order"] = order
        r = _get(session, f"{base}/{table}", params=params, headers={"Prefer": "count=exact"})
        now = int(r.headers.get("Content-Range", "/x").rsplit("/", 1)[1]) if r.headers.get("Content-Range", "").rsplit("/", 1)[-1].isdigit() else None
        got = len(json.loads(r.content))
        if now is None or (total is not None and now != total) or (got == 0 and rows < now):
            raise BackupError(f"{table} changed while it was read")
        total, rows = now, rows + got
        if got:
            pages.append(r.content)  # as received: a number is never rounded on the way
    return {"rows": rows, "pages": pages}


def export(session: Any, url: str) -> bytes:
    base = url.rstrip("/") + "/rest/v1"
    spec = _get(session, base + "/").json().get("definitions") or {}
    missing = EXPECTED - set(spec)
    if missing:
        raise BackupError("tables not readable: " + ", ".join(sorted(missing)))
    manifest: Dict[str, Any] = {"format": 1, "started_at": datetime.now(timezone.utc).isoformat(), "tables": {}}
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for table in sorted(t for t in spec if TABLE.match(t)):
            props = spec[table].get("properties") or {}
            pk = [c for c, d in props.items() if "<pk" in str(d.get("description", ""))]
            for attempt in range(3):
                try:
                    data = _read_table(session, base, table, ",".join(pk))
                    break
                except BackupError:
                    if attempt == 2:
                        raise
            digest = hashlib.sha256()
            for i, page in enumerate(data["pages"]):
                z.writestr(f"data/{table}/{i:05d}.json", page)
                digest.update(page)
            manifest["tables"][table] = {"rows": data["rows"], "sha256": digest.hexdigest(), "columns": {c: d.get("format", "") for c, d in props.items()}}
        # A key without the server role sees every table as empty. That must not pass for a backup.
        if not manifest["tables"]["users"]["rows"]:
            raise BackupError("the users table looks empty; is SUPABASE_KEY the server role?")
        manifest["finished_at"] = datetime.now(timezone.utc).isoformat()
        z.writestr("manifest.json", json.dumps(manifest))
    return out.getvalue()


def open_archive(blob: bytes, secret: str) -> Dict[str, Any]:
    """Decrypt and check every table against the manifest."""
    with zipfile.ZipFile(io.BytesIO(decrypt(blob, secret))) as z:
        manifest = json.loads(z.read("manifest.json"))
        names = sorted(z.namelist())
        pages: Dict[str, List[bytes]] = {}
        for table, meta in manifest["tables"].items():
            pages[table] = [z.read(n) for n in names if n.startswith(f"data/{table}/")]
            if hashlib.sha256(b"".join(pages[table])).hexdigest() != meta["sha256"] or sum(len(json.loads(p)) for p in pages[table]) != meta["rows"]:
                raise BackupError(f"{table} in the backup does not match its manifest")
    return {"manifest": manifest, "pages": pages}


# ── Storage ─────────────────────────────────────────────────────────────────

class S3Store:
    def __init__(self, client: Any, bucket: str) -> None:
        self.client, self.bucket = client, bucket

    def put(self, name: str, blob: bytes) -> None:
        self.client.put_object(Bucket=self.bucket, Key=name, Body=blob, ContentType="application/octet-stream")

    def get(self, name: str) -> bytes:
        return self.client.get_object(Bucket=self.bucket, Key=name)["Body"].read()

    def names(self) -> List[str]:
        found: List[str] = []
        token: Dict[str, str] = {}
        while True:
            r = self.client.list_objects_v2(Bucket=self.bucket, Prefix="daily/", **token)
            found += [o["Key"] for o in r.get("Contents", [])]
            if not r.get("IsTruncated"):
                return sorted(n for n in found if NAME.match(n))
            token = {"ContinuationToken": r["NextContinuationToken"]}

    def delete(self, name: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=name)


def prune(store: Any) -> List[str]:
    """Keep every file of the newest 7 days that have one. Days without a backup never use up a place."""
    names = store.names()
    keep = set(sorted({NAME.match(n).group(1) for n in names})[-KEEP_DAYS:])
    old = [n for n in names if NAME.match(n).group(1) not in keep]
    for n in old:
        store.delete(n)
    return old


def run(session: Any, url: str, secret: str, store: Any, now: datetime | None = None) -> Dict[str, Any]:
    now = now or datetime.now(timezone.utc)
    before = store.names()
    if before:
        try:
            decrypt(store.get(before[-1]), secret)
        except BackupError:
            raise BackupError("the encryption key does not open the previous backup; nothing was written or deleted") from None
    blob = encrypt(export(session, url), secret)
    name = f"daily/ops-{now:%Y%m%dT%H%M%SZ}.opsbak"
    store.put(name, blob)
    # Old backups go only after the new one was read back from storage and opened.
    back = store.get(name)
    if back != blob:
        raise BackupError("the stored file differs from the one sent; nothing was deleted")
    tables = open_archive(back, secret)["manifest"]["tables"]
    removed = prune(store)
    return {"name": name, "key_id": key_id(secret), "bytes": len(blob), "tables": len(tables), "rows": sum(t["rows"] for t in tables.values()), "removed": len(removed), "kept": len(store.names())}


def check(store: Any, secret: str, now: datetime | None = None) -> Dict[str, Any]:
    names = store.names()
    if not names:
        raise BackupError("there is no backup")
    made = datetime.strptime(names[-1][10:-7], "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc)
    if (now or datetime.now(timezone.utc)) - made > timedelta(hours=26):
        raise BackupError(f"the newest backup is too old: {names[-1]}")
    tables = open_archive(store.get(names[-1]), secret)["manifest"]["tables"]
    return {"name": names[-1], "kept": len(names), "tables": len(tables), "rows": sum(t["rows"] for t in tables.values())}


# ── Restore, into an empty recovery database only ───────────────────────────

def restore(sql: Callable[[str], str], blob: bytes, secret: str) -> Dict[str, int]:
    """All or nothing: one transaction. Refuses a target that already holds a row or lacks a column."""
    archive = open_archive(blob, secret)
    tables = sorted(archive["pages"], key=lambda t: (t == "community_answers", t))  # after the questions they point to
    filled = [t for t in tables if archive["pages"][t]]
    have = json.loads(sql("select coalesce(json_object_agg(table_name, cols), '{}') from (select table_name, json_agg(column_name) cols from information_schema.columns where table_schema = 'public' group by 1) x"))
    for t in tables:
        lost = set(archive["manifest"]["tables"][t]["columns"]) - set(have.get(t, []))
        if lost:
            raise BackupError(f"the recovery database has no {t}: {', '.join(sorted(lost))}; run the schema files first")
    if sql(" union all ".join(f"(select '{t}' from public.{t} limit 1)" for t in tables)):
        raise BackupError("the recovery database is not empty; nothing was changed")
    script = ["begin;"]
    for t in filled:
        cols = ", ".join(f'"{c}"' for c in archive["manifest"]["tables"][t]["columns"])
        for page in archive["pages"][t]:
            text = page.decode()
            # Random quotes, so nothing a user typed can end the string and run as SQL.
            tag, body = ("$b" + os.urandom(8).hex() + "$" for _ in range(2))
            script.append(f"insert into public.{t} ({cols}) overriding system value select {cols} from json_populate_recordset(null::public.{t}, {tag}{text}{tag});")
            script.append(f"do {body} begin if exists (select to_jsonb(r) from json_populate_recordset(null::public.{t}, {tag}{text}{tag}) r except select to_jsonb(x) from public.{t} x) then raise exception '{t} was not restored exactly'; end if; end {body};")
        script.append(f"do $d$ begin if (select count(*) from public.{t}) <> {int(archive['manifest']['tables'][t]['rows'])} then raise exception '{t} has a wrong number of rows'; end if; end $d$;")
    # New rows must not reuse a restored number.
    script.append("""do $d$ declare c record; s text; begin
      for c in select table_name, column_name from information_schema.columns where table_schema = 'public' and data_type = 'bigint' loop
        s := pg_get_serial_sequence('public.' || quote_ident(c.table_name), c.column_name);
        if s is not null then execute format('select setval(%L, coalesce((select max(%I) from public.%I), 0) + 1, false)', s, c.column_name, c.table_name); end if;
      end loop; end $d$;""")
    sql("\n".join(script + ["commit;"]))
    return {t: archive["manifest"]["tables"][t]["rows"] for t in tables}


def _psql(command: List[str]) -> Callable[[str], str]:
    def sql(text: str) -> str:
        r = subprocess.run([*command, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate"], input=text, capture_output=True, text=True, encoding="utf-8")
        if r.returncode:  # the error code only; the full text could quote a row
            code = re.search(r"ERROR:\s+(\w{5})\b", r.stderr)
            raise BackupError(f"the recovery database refused a statement ({code.group(1) if code else 'no code'})")
        return r.stdout.strip()
    return sql


def drill(store: Any, secret: str) -> Dict[str, Any]:
    """Prove that the newest stored backup can be restored. The server has no network address and is deleted afterwards."""
    names = store.names()
    if not names:
        raise BackupError("there is no backup")
    blob = store.get(names[-1])
    here = os.path.dirname(os.path.abspath(__file__))
    found = sorted(glob.glob("/usr/lib/postgresql/*/bin"), key=lambda p: int(p.split("/")[4]))
    if not found:
        raise BackupError("PostgreSQL is not installed here")
    folder = tempfile.mkdtemp(prefix="ops-drill-")
    owner = ["runuser", "-u", "postgres", "--"] if os.geteuid() == 0 else []
    if owner:
        shutil.chown(folder, "postgres")
    data = os.path.join(folder, "data")

    def tool(name: str, *args: str) -> None:
        if subprocess.run([*owner, os.path.join(found[-1], name), "-D", data, *args], cwd=folder, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode:
            raise BackupError(f"the throwaway database did not start or stop ({name})")
    try:
        tool("initdb", "-U", "postgres", "-A", "trust", "-E", "UTF8", "--no-locale", "--no-sync")
        tool("pg_ctl", "-w", "-l", os.path.join(folder, "log"), "-o", f"-k {folder} -c listen_addresses='' -c fsync=off", "start")
        try:
            sql = _psql([os.path.join(found[-1], "psql"), "-h", folder, "-U", "postgres", "-d", "postgres"])
            sql("create role anon; create role authenticated; create role service_role bypassrls;")  # Supabase has these
            for path in [os.path.join(here, "base_schema.sql"), *sorted(glob.glob(os.path.join(here, "..", "migrations", "*.sql")))]:
                with open(path, encoding="utf-8") as fh:
                    sql("begin;\n" + fh.read() + "\ncommit;")
            rows = restore(sql, blob, secret)
            version = sql("show server_version").split()[0]
        finally:
            tool("pg_ctl", "-m", "immediate", "stop")
    finally:
        shutil.rmtree(folder, ignore_errors=True)
    return {"name": names[-1], "postgres": version, "tables": len(rows), "rows": sum(rows.values()), "contents": "identical to the backup"}


# ── Command line ────────────────────────────────────────────────────────────

def _env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise BackupError(f"{name} is not set")
    return value


def _store() -> S3Store:
    import boto3
    return S3Store(boto3.client("s3", endpoint_url=_env("BACKUP_S3_ENDPOINT"), region_name=os.environ.get("BACKUP_S3_REGION") or "auto",
                                aws_access_key_id=_env("BACKUP_S3_ACCESS_KEY_ID"), aws_secret_access_key=_env("BACKUP_S3_SECRET_ACCESS_KEY")), _env("BACKUP_S3_BUCKET"))


def _recovery_sql() -> Callable[[str], str]:
    target = _env("RESTORE_DATABASE_URL")
    live = re.sub(r"^https?://", "", _env("SUPABASE_URL")).split(".")[0]
    if live and live in target:
        raise BackupError("RESTORE_DATABASE_URL is the live database; a restore there is refused")

    return _psql(["psql", "-d", target])


def main(argv: List[str]) -> int:
    command = argv[0] if argv else ""
    try:
        if command == "daily":
            return main(["run"]) or main(["drill"])
        if command == "run":
            import requests
            key, session = _env("SUPABASE_KEY"), requests.Session()
            session.headers["apikey"] = key
            if not key.startswith("sb_"):
                session.headers["Authorization"] = f"Bearer {key}"
            result: Any = run(session, _env("SUPABASE_URL"), _env("BACKUP_ENCRYPTION_KEY"), _store())
        elif command == "check":
            result = check(_store(), _env("BACKUP_ENCRYPTION_KEY"))
        elif command == "drill":
            result = drill(_store(), _env("BACKUP_ENCRYPTION_KEY"))
        elif command == "restore":
            store, sql = _store(), _recovery_sql()
            check(store, _env("BACKUP_ENCRYPTION_KEY"))
            rows = restore(sql, store.get(store.names()[-1]), _env("BACKUP_ENCRYPTION_KEY"))
            result = {"tables": len(rows), "rows": sum(rows.values())}
        else:
            print("use: daily | run | check | drill | restore")
            return 2
    except BackupError as exc:
        print(f"OPS_BACKUP {command} FAILED: {exc}", flush=True)
        return 1
    except Exception as exc:  # the text of an unknown error may hold an address or a key
        print(f"OPS_BACKUP {command} FAILED: {type(exc).__name__}", flush=True)
        return 1
    print(f"OPS_BACKUP {command} ok {json.dumps(result)}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
