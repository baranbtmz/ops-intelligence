"""
Real disk-backed SQLite implementation of the Supabase table query interface for
isolated QA & restart-durability integration tests (never touches production Supabase).
"""
from __future__ import annotations

import json
import sqlite3
from types import SimpleNamespace
from typing import Any, Dict, List, Optional


_JSON_COLS = {"messages", "related_metrics", "tags", "metadata", "summary", "defects", "screenshots", "stores", "liked_emails_json", "saved_emails_json", "comments_json", "following_handles", "joined_sectors", "pinned_modules_json"}
_BOOL_COLS = {"onboarding_completed", "is_admin", "reminder_completed", "pinned", "allow_ai_context", "hide_financials", "challenge_opt_in", "hot_corner_enabled"}

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'growth',
  is_admin INTEGER NOT NULL DEFAULT 0,
  stores TEXT NOT NULL DEFAULT '[]'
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
CREATE TABLE IF NOT EXISTS ops_qa_runs (
  id TEXT PRIMARY KEY,
  commit_sha TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'passed',
  summary TEXT NOT NULL DEFAULT '{}',
  defects TEXT NOT NULL DEFAULT '[]',
  screenshots TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_qa_defects (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL DEFAULT '',
  defect_key TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  severity TEXT NOT NULL DEFAULT 'medium',
  title TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  description TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY',
  entry_date TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_actions (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  evidence_text TEXT NOT NULL DEFAULT '',
  suggested_action TEXT NOT NULL DEFAULT '',
  impact_score REAL NOT NULL DEFAULT 50,
  urgency_score REAL NOT NULL DEFAULT 50,
  confidence_score REAL NOT NULL DEFAULT 50,
  ease_score REAL NOT NULL DEFAULT 50,
  priority_score REAL NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'New',
  owner TEXT NOT NULL DEFAULT 'Founder',
  due_date TEXT NOT NULL DEFAULT '',
  estimated_impact TEXT NOT NULL DEFAULT '',
  actual_outcome TEXT NOT NULL DEFAULT '',
  measurement_plan TEXT NOT NULL DEFAULT '',
  dismissal_reason TEXT NOT NULL DEFAULT '',
  snoozed_until TEXT NOT NULL DEFAULT '',
  target_page TEXT NOT NULL DEFAULT 'insights',
  client_request_id TEXT NOT NULL DEFAULT '',
  measurement_source TEXT NOT NULL DEFAULT 'self_reported',
  verified_measurement TEXT NOT NULL DEFAULT '',
  evidence_type TEXT NOT NULL DEFAULT 'self_reported',
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sqlite_actions_idem ON ops_actions(user_email, client_request_id) WHERE client_request_id <> '';
CREATE TABLE IF NOT EXISTS ops_business_memory (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  value_text TEXT NOT NULL,
  provenance TEXT NOT NULL DEFAULT 'merchant_provided',
  confidence TEXT NOT NULL DEFAULT 'high',
  retention_days INTEGER NOT NULL DEFAULT 365,
  relevance REAL NOT NULL DEFAULT 1.0,
  tags TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_momentum_goals (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL,
  target_value REAL,
  current_value REAL,
  unit TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  evidence_type TEXT NOT NULL DEFAULT 'self_reported',
  week_key TEXT NOT NULL DEFAULT '',
  weight REAL NOT NULL DEFAULT 1.0,
  due_date TEXT NOT NULL DEFAULT '',
  period_label TEXT NOT NULL DEFAULT '',
  measurement_source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_conversations (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL,
  messages TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_growth_timeline (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  evidence_text TEXT NOT NULL DEFAULT '',
  metric_before TEXT NOT NULL DEFAULT '',
  metric_after TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'observed',
  causal_attribution TEXT NOT NULL DEFAULT 'observed_only',
  event_date TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_notification_prefs (
  user_email TEXT PRIMARY KEY,
  brief_frequency TEXT NOT NULL DEFAULT 'daily',
  timezone_name TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  motivation_tone TEXT NOT NULL DEFAULT 'analytical_supportive',
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  onboarding_completed INTEGER NOT NULL DEFAULT 0,
  pinned_modules_json TEXT NOT NULL DEFAULT '["stage3d","financial","tax","marketing"]',
  preferred_language TEXT NOT NULL DEFAULT 'tr',
  preferred_theme TEXT NOT NULL DEFAULT 'system',
  hot_corner_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_circle_posts (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'OPS Üyesi',
  author_handle TEXT NOT NULL DEFAULT '@member',
  sector TEXT NOT NULL DEFAULT 'Genel E-Ticaret',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT 'Paylaşım',
  challenge_id TEXT NOT NULL DEFAULT '',
  metric_badge TEXT NOT NULL DEFAULT '',
  hide_financials INTEGER NOT NULL DEFAULT 1,
  likes_count INTEGER NOT NULL DEFAULT 0,
  liked_emails_json TEXT NOT NULL DEFAULT '[]',
  saved_emails_json TEXT NOT NULL DEFAULT '[]',
  comments_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_circle_profiles (
  user_email TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'OPS Kurucu',
  handle TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT 'Genel E-Ticaret',
  bio TEXT NOT NULL DEFAULT '',
  hide_financials INTEGER NOT NULL DEFAULT 1,
  challenge_opt_in INTEGER NOT NULL DEFAULT 0,
  following_handles TEXT NOT NULL DEFAULT '[]',
  joined_sectors TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ops_journal_notes (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  target_date TEXT NOT NULL,
  target_time TEXT NOT NULL DEFAULT '',
  timezone_name TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  reminder_at TEXT NOT NULL DEFAULT '',
  recurrence TEXT NOT NULL DEFAULT 'none',
  reminder_completed INTEGER NOT NULL DEFAULT 0,
  pinned INTEGER NOT NULL DEFAULT 0,
  allow_ai_context INTEGER NOT NULL DEFAULT 0,
  linked_entity_type TEXT NOT NULL DEFAULT '',
  linked_entity_id TEXT NOT NULL DEFAULT '',
  linked_entity_label TEXT NOT NULL DEFAULT '',
  converted_action_id TEXT NOT NULL DEFAULT '',
  converted_memory_id TEXT NOT NULL DEFAULT '',
  client_request_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
);
"""


def _coerce_out(row: Dict[str, Any]) -> Dict[str, Any]:
    out = {}
    for k, v in row.items():
        if k in _JSON_COLS and isinstance(v, str):
            try:
                out[k] = json.loads(v)
            except Exception:
                out[k] = v
        elif k in _BOOL_COLS and v is not None:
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
        known_cols = [r[1] for r in cur.execute(f"PRAGMA table_info({self.table})").fetchall()]
        if not known_cols:
            return SimpleNamespace(data=[])

        def _prep_val(k: str, v: Any) -> Any:
            if k in _JSON_COLS and not isinstance(v, str):
                return json.dumps(v)
            if k in _BOOL_COLS and isinstance(v, bool):
                return 1 if v else 0
            return v

        if self._op in ("insert", "upsert"):
            row = {k: _prep_val(k, v) for k, v in (self._payload or {}).items() if k in known_cols}
            cols = ", ".join(row.keys())
            phs = ", ".join(["?"] * len(row))
            verb = "INSERT OR REPLACE" if self._op == "upsert" else "INSERT"
            cur.execute(f"{verb} INTO {self.table} ({cols}) VALUES ({phs})", list(row.values()))
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(self._payload)])

        where_sql = ""
        where_vals: list[Any] = []
        if self._filters:
            where_sql = " WHERE " + " AND ".join(f"{c} = ?" for c, _ in self._filters)
            where_vals = [v for _, v in self._filters]

        if self._op == "update":
            row = {k: _prep_val(k, v) for k, v in (self._payload or {}).items() if k in known_cols}
            sets = ", ".join(f"{k} = ?" for k in row.keys())
            cur.execute(f"UPDATE {self.table} SET {sets}{where_sql}", list(row.values()) + where_vals)
            conn.commit()
            rows = cur.execute(f"SELECT * FROM {self.table}{where_sql}", where_vals).fetchall()
            return SimpleNamespace(data=[_coerce_out(dict(r)) for r in rows])

        if self._op == "delete":
            rows = cur.execute(f"SELECT * FROM {self.table}{where_sql}", where_vals).fetchall()
            cur.execute(f"DELETE FROM {self.table}{where_sql}", where_vals)
            conn.commit()
            return SimpleNamespace(data=[_coerce_out(dict(r)) for r in rows])

        # select
        sql = f"SELECT * FROM {self.table}{where_sql}"
        if self._order_col and self._order_col in known_cols:
            sql += f" ORDER BY {self._order_col} {'DESC' if self._order_desc else 'ASC'}"
        if self._limit_n is not None:
            sql += f" LIMIT {int(self._limit_n)}"
        rows = cur.execute(sql, where_vals).fetchall()
        return SimpleNamespace(data=[_coerce_out(dict(r)) for r in rows])


class SQLiteSupabaseDB:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.fail_writes = False
        self.fail_reads = False
        conn = self._conn()
        conn.executescript(_SCHEMA_SQL)
        conn.commit()
        conn.close()

    def _conn(self) -> sqlite3.Connection:
        c = sqlite3.connect(self.db_path, check_same_thread=False)
        c.row_factory = sqlite3.Row
        return c

    def table(self, table_name: str) -> SQLiteTableQuery:
        return SQLiteTableQuery(self, table_name)
