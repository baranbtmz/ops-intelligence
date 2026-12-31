"""
Real disk-backed SQLite implementation of the Supabase table query interface for
isolated QA & restart-durability integration tests (never touches production Supabase).
"""
from __future__ import annotations

import json
import os
import re
import sqlite3
import time
from types import SimpleNamespace
from typing import Any, Dict, List, Optional


# Tables that predate the versioned migrations (created straight in Supabase), copied from the production
# column list on 2026-12-30. Everything else is built from migrations/*.sql, so this double follows the real schema.
_LEGACY_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS ad_campaigns_expenses (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, channel TEXT NOT NULL DEFAULT 'meta', campaign_name TEXT NOT NULL, spend REAL NOT NULL DEFAULT 0,
  revenue REAL NOT NULL DEFAULT 0, clicks INTEGER NOT NULL DEFAULT 0, impressions INTEGER NOT NULL DEFAULT 0, cpc REAL NOT NULL DEFAULT 0,
  roas REAL NOT NULL DEFAULT 0, ctr REAL NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'USD', source TEXT NOT NULL DEFAULT 'manual',
  period_date TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ad_channel_connections (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, channel TEXT NOT NULL, account_id TEXT NOT NULL DEFAULT '', account_name TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '', refresh_token TEXT NOT NULL DEFAULT '', currency TEXT NOT NULL DEFAULT 'USD', last_synced_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS analyses (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, shop_name TEXT, health_score INTEGER, total_revenue REAL, findings JSONB,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS automation_rules (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, name TEXT NOT NULL, metric TEXT NOT NULL, operator TEXT NOT NULL, threshold REAL NOT NULL,
  action_type TEXT NOT NULL DEFAULT 'email_alert', is_active BOOLEAN NOT NULL DEFAULT TRUE, last_triggered_at TEXT,
  last_result TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS community_answers (
  id INTEGER PRIMARY KEY, question_id INTEGER NOT NULL, author_email TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '', body TEXT NOT NULL,
  is_accepted BOOLEAN NOT NULL DEFAULT FALSE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS community_questions (
  id INTEGER PRIMARY KEY, author_email TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, body TEXT NOT NULL,
  bounty_analyses INTEGER NOT NULL DEFAULT 5, status TEXT NOT NULL DEFAULT 'open', accepted_answer_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS community_templates (
  id INTEGER PRIMARY KEY, author_email TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'layout', title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '', payload_json JSONB NOT NULL DEFAULT '{}', clones_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS daily_digest_settings (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, enabled BOOLEAN NOT NULL DEFAULT FALSE, recipient_email TEXT NOT NULL DEFAULT '',
  send_hour_utc INTEGER NOT NULL DEFAULT 6, shop_domain TEXT NOT NULL DEFAULT '', last_sent_date TEXT NOT NULL DEFAULT '', last_sent_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, channel_email BOOLEAN NOT NULL DEFAULT TRUE, channel_telegram BOOLEAN NOT NULL DEFAULT FALSE,
  channel_slack BOOLEAN NOT NULL DEFAULT FALSE, telegram_bot_token TEXT NOT NULL DEFAULT '', telegram_chat_id TEXT NOT NULL DEFAULT '',
  slack_webhook_url TEXT NOT NULL DEFAULT '', UNIQUE (user_email)
);
CREATE TABLE IF NOT EXISTS feedback_submissions (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, user_name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'feedback',
  category TEXT NOT NULL DEFAULT 'feature', task_id TEXT NOT NULL DEFAULT '', rating INTEGER, title TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '', bonus_awarded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  peer_status TEXT NOT NULL DEFAULT 'pending', helpful_votes INTEGER NOT NULL DEFAULT 0, unhelpful_votes INTEGER NOT NULL DEFAULT 0,
  peer_reward_granted BOOLEAN NOT NULL DEFAULT FALSE, peer_voters JSONB NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS marketplace_connections (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))), user_email TEXT NOT NULL, channel TEXT NOT NULL, store_label TEXT NOT NULL DEFAULT '',
  store_identifier TEXT NOT NULL, region TEXT NOT NULL DEFAULT 'TR', currency TEXT NOT NULL DEFAULT 'TRY',
  credentials_json JSONB NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'connected', last_orders_count INTEGER NOT NULL DEFAULT 0,
  last_products_count INTEGER NOT NULL DEFAULT 0, last_error TEXT NOT NULL DEFAULT '', last_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_email, channel, store_identifier)
);
CREATE TABLE IF NOT EXISTS meta_connections (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, ad_account_id TEXT NOT NULL DEFAULT '', ad_account_name TEXT NOT NULL DEFAULT '',
  access_token TEXT NOT NULL DEFAULT '', available_accounts JSONB NOT NULL DEFAULT '[]', last_synced_at TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_email)
);
CREATE TABLE IF NOT EXISTS profit_sku_configs (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, shop_domain TEXT NOT NULL DEFAULT '', sku_key TEXT NOT NULL,
  product_title TEXT NOT NULL DEFAULT '', unit_cost REAL NOT NULL DEFAULT 0, default_cogs_pct REAL NOT NULL DEFAULT 35,
  shipping_per_order REAL NOT NULL DEFAULT 0, gateway_fee_pct REAL NOT NULL DEFAULT 2.9, gateway_fee_fixed REAL NOT NULL DEFAULT 0.30,
  currency TEXT NOT NULL DEFAULT 'USD', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS referrals (
  id INTEGER PRIMARY KEY, referrer_email TEXT NOT NULL, referral_code TEXT NOT NULL, referred_email TEXT NOT NULL,
  reward_granted BOOLEAN NOT NULL DEFAULT FALSE, bonus_analyses INTEGER NOT NULL DEFAULT 15, discount_percent INTEGER NOT NULL DEFAULT 20,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS refund_requests (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, charge_id TEXT NOT NULL DEFAULT '', amount REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD', reason TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending', reviewed_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TEXT
);
CREATE TABLE IF NOT EXISTS store_benchmarks (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, consent_given BOOLEAN NOT NULL DEFAULT FALSE, consent_version TEXT NOT NULL DEFAULT 'v1.0',
  consent_given_at TEXT, industry TEXT NOT NULL DEFAULT 'general', revenue_band TEXT NOT NULL DEFAULT '5k_25k', profit_margin REAL NOT NULL DEFAULT 0,
  repeat_rate REAL NOT NULL DEFAULT 0, refund_rate REAL NOT NULL DEFAULT 0, ad_spend_ratio REAL NOT NULL DEFAULT 0,
  benchmark_score INTEGER NOT NULL DEFAULT 50, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  verification_tier TEXT NOT NULL DEFAULT 'self_reported', UNIQUE (user_email)
);
CREATE TABLE IF NOT EXISTS tax_profiles (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, country TEXT NOT NULL DEFAULT 'TR', business_type TEXT NOT NULL DEFAULT 'sole',
  revenue_ytd REAL NOT NULL DEFAULT 0, expenses_ytd REAL NOT NULL DEFAULT 0, reserve_saved REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'TRY', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_email)
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL DEFAULT '', plan TEXT DEFAULT 'free',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP, stores JSONB DEFAULT '[]', analyses_this_month INTEGER DEFAULT 0, last_analysis TEXT,
  is_active BOOLEAN DEFAULT TRUE, bonus_analyses INTEGER NOT NULL DEFAULT 0, referral_code TEXT, referred_by TEXT, UNIQUE (email)
);
CREATE TABLE IF NOT EXISTS workspace_ai_memory (
  id INTEGER PRIMARY KEY, user_email TEXT NOT NULL, context_key TEXT NOT NULL DEFAULT 'general', feedback_type TEXT NOT NULL DEFAULT 'edited',
  original_summary TEXT NOT NULL DEFAULT '', user_correction TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""

MIGRATIONS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "migrations")


def _statements(sql: str) -> List[str]:
    sql = re.sub(r"--[^\n]*", "", sql)
    # Function bodies hold semicolons of their own. SQLite has no such functions: ops_credit.py runs the same rules in Python.
    sql = re.sub(r"\$\$.*?\$\$", "$$body$$", sql, flags=re.S)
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
                head = " ".join(st.split()[:4]).upper()
                if head.startswith(("CREATE TABLE", "CREATE INDEX", "CREATE UNIQUE INDEX")):
                    conn.execute(_to_sqlite(st))
                elif "ROW LEVEL SECURITY" in st.upper() or head.startswith("REVOKE ALL"):
                    continue
                elif name >= "012" and head.startswith(("CREATE OR REPLACE FUNCTION", "REVOKE ALL ON", "GRANT EXECUTE ON", "UPDATE PUBLIC.", "INSERT INTO PUBLIC.")):
                    continue  # functions have a Python twin; the data steps have nothing to do in an empty database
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
        self._filters: list[tuple[str, str, Any]] = []
        self._payload: Any = None
        self._order_col: Optional[str] = None
        self._order_desc: bool = False
        self._limit_n: Optional[int] = None
        self._offset: int = 0
        self._on_conflict: Optional[str] = None
        self._count: Optional[str] = None
        self._head: bool = False

    def select(self, cols: str = "*", count: Optional[str] = None, head: bool = False):
        self._op = "select"
        self._cols = cols
        self._count, self._head = count, head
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

    def contains(self, col: str, val: Any):
        raise NotImplementedError(f"contains({col}) is not modelled; ignoring the filter would return other tenants' rows")

    def lt(self, col: str, val: Any):
        self._filters.append((col, "<", val))
        return self

    def gte(self, col: str, val: Any):
        self._filters.append((col, ">=", val))
        return self

    def range(self, start: int, end: int):
        self._offset, self._limit_n = start, end - start + 1
        return self

    def eq(self, col: str, val: Any):
        self._filters.append((col, "=", val))
        return self

    def gte(self, col: str, val: Any):
        self._filters.append((col, ">=", val))
        return self

    def like(self, col: str, pattern: str):
        self._filters.append((col, "LIKE", pattern))
        return self

    def in_(self, col: str, vals: Any):
        self._filters.append((col, "IN", list(vals)))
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
        self.db.calls += 1
        if self.db.delay_s:
            time.sleep(self.db.delay_s)  # the trip to a hosted database, which a local file does not have

        conn = self.db._conn()
        try:
            return self._execute(conn)
        finally:
            conn.close()  # a refused insert must not keep the file locked for the next caller

    def _execute(self, conn: sqlite3.Connection):
        cur = conn.cursor()
        info = cur.execute(f"PRAGMA table_info({self.table})").fetchall()
        known_cols = [r[1] for r in info]
        types = {r[1]: str(r[2]).upper() for r in info}
        pk_cols = [r[1] for r in info if r[5]]
        if not known_cols:
            raise sqlite3.OperationalError(f"PGRST205: no such table: {self.table}")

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
            stored = dict(self._payload)
            if "id" in known_cols and "id" not in stored and self._op == "insert":
                stored["id"] = cur.lastrowid
            return SimpleNamespace(data=[_coerce_out(stored, types)])

        where_sql = ""
        where_vals: list[Any] = []
        if self._filters:
            where_sql = " WHERE " + " AND ".join(f"{c} IN ({', '.join('?' * len(v))})" if op == "IN" else f"{c} {op} ?" for c, op, v in self._filters)
            where_vals = [x for _, op, v in self._filters for x in (v if op == "IN" else [v])]

        if self._op == "update":
            row = {k: _prep_val(k, v) for k, v in (self._payload or {}).items()}
            sets = ", ".join(f"{k} = ?" for k in row.keys())
            # Like PostgREST: the rows that were changed, even when the change takes them out of the filter.
            rows = cur.execute(f"UPDATE {self.table} SET {sets}{where_sql} RETURNING *", list(row.values()) + where_vals).fetchall()
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows])

        if self._op == "delete":
            rows = cur.execute(f"SELECT * FROM {self.table}{where_sql}", where_vals).fetchall()
            cur.execute(f"DELETE FROM {self.table}{where_sql}", where_vals)
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows])

        # select
        total = cur.execute(f"SELECT COUNT(*) FROM {self.table}{where_sql}", where_vals).fetchone()[0] if self._count else None
        if self._head:
            return SimpleNamespace(data=[], count=total)
        sql = f"SELECT * FROM {self.table}{where_sql}"
        if self._order_col and self._order_col in known_cols:
            sql += f" ORDER BY {self._order_col} {'DESC' if self._order_desc else 'ASC'}"
        if self._limit_n is not None:
            sql += f" LIMIT {int(self._limit_n)} OFFSET {int(self._offset)}"
        rows = cur.execute(sql, where_vals).fetchall()
        return SimpleNamespace(data=[_coerce_out(dict(r), types) for r in rows], count=total)


class SQLiteSupabaseDB:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.fail_writes = False
        self.fail_reads = False
        self.delay_s = 0.0
        self.calls = 0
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
