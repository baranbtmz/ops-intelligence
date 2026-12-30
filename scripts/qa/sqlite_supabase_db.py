"""
Real disk-backed SQLite implementation of the Supabase table query interface for
isolated QA & restart-durability integration tests (never touches production Supabase).
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
from types import SimpleNamespace
from typing import Any, Dict, List, Optional


# Tables that predate the versioned migrations (created straight in Supabase). Everything else is built
# from migrations/*.sql, so this double can never drift from the schema the product really ships with.
_LEGACY_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'growth',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  stores JSONB NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS profit_sku_configs (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  sku_key TEXT NOT NULL DEFAULT '',
  shop_domain TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS tax_profiles (
  user_email TEXT PRIMARY KEY,
  country TEXT NOT NULL DEFAULT 'TR',
  business_type TEXT NOT NULL DEFAULT 'sole',
  currency TEXT NOT NULL DEFAULT 'TRY',
  reserve_saved REAL NOT NULL DEFAULT 0,
  revenue_ytd REAL NOT NULL DEFAULT 0,
  expenses_ytd REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT ''
);
"""

MIGRATIONS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "migrations")


def _statements(sql: str) -> List[str]:
    sql = re.sub(r"--[^\n]*", "", sql)
    return [st.strip() for st in sql.split(";") if st.strip()]


def _to_sqlite(fragment: str) -> str:
    out = fragment.replace("public.", "")
    out = re.sub(r"::jsonb", "", out, flags=re.I)
    return re.sub(r"\bNOW\(\)", "CURRENT_TIMESTAMP", out, flags=re.I)


def apply_migrations(conn: sqlite3.Connection, migrations_dir: str = MIGRATIONS_DIR) -> None:
    """Replay the product's own Postgres migrations on SQLite (additive DDL subset). Unknown DDL fails loudly."""
    for name in sorted(f for f in os.listdir(migrations_dir) if f.endswith(".sql")):
        with open(os.path.join(migrations_dir, name), encoding="utf-8") as fh:
            for st in _statements(fh.read()):
                head = " ".join(st.split()[:3]).upper()
                if head.startswith(("CREATE TABLE", "CREATE INDEX", "CREATE UNIQUE INDEX")):
                    conn.execute(_to_sqlite(st))
                elif "ROW LEVEL SECURITY" in st.upper():
                    continue
                elif head.startswith("ALTER TABLE"):
                    m = re.match(r"ALTER TABLE\s+(?:IF EXISTS\s+)?public\.(\w+)\s+(.*)", st, flags=re.I | re.S)
                    table, clauses = m.group(1), re.split(r",\s*(?=ADD COLUMN)", m.group(2), flags=re.I)
                    have = {r[1] for r in conn.execute(f"PRAGMA table_info({table})")}
                    for cl in clauses:
                        cm = re.match(r"ADD COLUMN\s+(?:IF NOT EXISTS\s+)?(\w+)\s+(.*)", cl.strip(), flags=re.I | re.S)
                        if not cm:
                            raise ValueError(f"Unsupported migration clause in {name}: {cl[:80]}")
                        if cm.group(1) not in have:
                            conn.execute(f"ALTER TABLE {table} ADD COLUMN {cm.group(1)} {_to_sqlite(cm.group(2))}")
                else:
                    raise ValueError(f"Unsupported migration statement in {name}: {st[:80]}")


def _coerce_out(row: Dict[str, Any], types: Dict[str, str]) -> Dict[str, Any]:
    out = {}
    for k, v in row.items():
        if types.get(k) == "JSONB" and isinstance(v, str):
            try:
                out[k] = json.loads(v)
            except Exception:
                out[k] = v
        elif types.get(k) == "BOOLEAN" and v is not None:
            out[k] = bool(v)
        else:
            out[k] = v
    return out


class SQLiteTableQuery:
    def __init__(self, db: "SQLiteSupabaseDB", table_name: str):
        self.db = db
        self.table = table_name
        self._op = "select"
        self._cols = "*"
        self._filters: list[tuple[str, Any]] = []
        self._payload: Any = None
        self._order_col: Optional[str] = None
        self._order_desc: bool = False
        self._limit_n: Optional[int] = None
        self._on_conflict: Optional[str] = None

    def select(self, cols: str = "*"):
        self._op = "select"
        self._cols = cols
        return self

    def insert(self, payload: Dict[str, Any]):
        self._op = "insert"
        self._payload = dict(payload)
        return self

    def upsert(self, payload: Dict[str, Any], on_conflict: Optional[str] = None):
        self._op = "upsert"
        self._payload = dict(payload)
        self._on_conflict = on_conflict
        return self

    def update(self, payload: Dict[str, Any]):
        self._op = "update"
        self._payload = dict(payload)
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, col: str, val: Any):
        self._filters.append((col, val))
        return self

    def order(self, col: str, desc: bool = False):
        self._order_col = col
        self._order_desc = desc
        return self

    def limit(self, n: int):
        self._limit_n = n
        return self

    def execute(self):
        if self.db.fail_writes and self._op in ("insert", "upsert", "update", "delete"):
            raise sqlite3.OperationalError("Simulated SQLite durable write failure")
        if self.db.fail_reads and self._op == "select":
            raise sqlite3.OperationalError("Simulated SQLite read failure")

        conn = self.db._conn()
        cur = conn.cursor()
        info = cur.execute(f"PRAGMA table_info({self.table})").fetchall()
        known_cols = [r[1] for r in info]
        types = {r[1]: str(r[2]).upper() for r in info}
        pk_cols = [r[1] for r in info if r[5]]
        if not known_cols:
            return SimpleNamespace(data=[])

        def _prep_val(k: str, v: Any) -> Any:
            if types.get(k) == "JSONB" and not isinstance(v, str):
                return json.dumps(v)
            if isinstance(v, bool):
                return 1 if v else 0
            return v

        # PostgREST rejects unknown columns (PGRST204). Dropping them silently here is what hid the
        # missing ops_actions.target_page column from every earlier test run.
        if self._op in ("insert", "upsert", "update"):
            unknown = sorted(set(self._payload or {}) - set(known_cols))
            if unknown:
                raise sqlite3.OperationalError(f"PGRST204: column(s) {unknown} not found in table '{self.table}'")

        if self._op in ("insert", "upsert"):
            row = {k: _prep_val(k, v) for k, v in (self._payload or {}).items()}
            cols = ", ".join(row.keys())
            phs = ", ".join(["?"] * len(row))
            sql = f"INSERT INTO {self.table} ({cols}) VALUES ({phs})"
            if self._op == "upsert":
                # Same semantics as PostgREST merge-duplicates: columns left out of the payload survive.
                target = self._on_conflict or ", ".join(pk_cols)
                keys = {c.strip() for c in target.split(",")}
                sets = ", ".join(f"{k} = excluded.{k}" for k in row if k not in keys)
                sql += f" ON CONFLICT({target}) DO " + (f"UPDATE SET {sets}" if sets else "NOTHING")
            cur.execute(sql, list(row.values()))
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(self._payload, types)])

        where_sql = ""
        where_vals: list[Any] = []
        if self._filters:
            where_sql = " WHERE " + " AND ".join(f"{c} = ?" for c, _ in self._filters)
            where_vals = [v for _, v in self._filters]

        if self._op == "update":
            row = {k: _prep_val(k, v) for k, v in (self._payload or {}).items()}
            sets = ", ".join(f"{k} = ?" for k in row.keys())
            cur.execute(f"UPDATE {self.table} SET {sets}{where_sql}", list(row.values()) + where_vals)
            conn.commit()
            rows = cur.execute(f"SELECT * FROM {self.table}{where_sql}", where_vals).fetchall()
            return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows])

        if self._op == "delete":
            rows = cur.execute(f"SELECT * FROM {self.table}{where_sql}", where_vals).fetchall()
            cur.execute(f"DELETE FROM {self.table}{where_sql}", where_vals)
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows])

        # select
        sql = f"SELECT * FROM {self.table}{where_sql}"
        if self._order_col and self._order_col in known_cols:
            sql += f" ORDER BY {self._order_col} {'DESC' if self._order_desc else 'ASC'}"
        if self._limit_n is not None:
            sql += f" LIMIT {int(self._limit_n)}"
        rows = cur.execute(sql, where_vals).fetchall()
        return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows])


class SQLiteSupabaseDB:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.fail_writes = False
        self.fail_reads = False
        conn = self._conn()
        conn.executescript(_LEGACY_SCHEMA_SQL)
        apply_migrations(conn)
        conn.commit()
        conn.close()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(self.db_path, check_same_thread=False)
        c.row_factory = sqlite3.Row
        return c

    def table(self, table_name: str) -> SQLiteTableQuery:
        return SQLiteTableQuery(self, table_name)
