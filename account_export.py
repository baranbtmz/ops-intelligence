"""Everything OPS keeps for one account, as one file for its owner. Open on every plan: it is the owner's own data.

It holds rows, never keys: access tokens, passwords, hashes and webhook addresses are left out, and so is any e-mail address
that is not the owner's. What OPS reads from Shopify and does not store (orders, products, buyers) cannot be in it, and it says so.
A table that cannot be read stops the export: half a file must not look like a whole one."""
from __future__ import annotations

from datetime import datetime, timezone
import json
import re
from typing import Any, Dict, List

import ops_hq_v2
from shop_redaction import ACCOUNT_TABLES

PAGE = 1000
MAX_ROWS = 20000  # of one table; past it the file names the table as cut short
TABLES = (*ACCOUNT_TABLES, "refund_requests")
ACCOUNT_FIELDS = ("email", "name", "plan", "created_at", "analyses_this_month", "bonus_analyses", "bonus_used_this_month", "usage_period", "last_analysis", "referral_code", "is_active")
STORE_FIELDS = ("platform", "domain", "name", "currency", "connected_at", "installed_at", "scope")
_NO_ID = ("ops_circle_entries", "ops_circle_follows", "ops_circle_profiles", "ops_circle_reactions", "ops_notification_prefs")
_SECRET_FIELD = re.compile(r"token|secret|password|passwd|credential|api_?key|private_?key|webhook|hash|cookie|session|authorization", re.I)
_OTHER_PEOPLE = {"peer_voters", "counterpart", "reviewed_by"}
_SECRET_VALUE = re.compile(r"\b(?:shp(?:at|ca|pa|ss|rt|ua)_|sk[-_]|xox[abprs]-|whsec_|EAA|ya29\.|AIza|gh[pousr]_|eyJ[\w-]+\.)[\w.-]{8,}")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
NOT_STORED = ("orders", "order_lines", "products", "stock", "buyers", "payments")


def _clean(value: Any, owner: str) -> Any:
    if isinstance(value, dict):
        return {k: _clean(v, owner) for k, v in value.items() if not _SECRET_FIELD.search(str(k)) and k not in _OTHER_PEOPLE}
    if isinstance(value, list):
        return [_clean(v, owner) for v in value]
    if isinstance(value, str):
        if value[:1] in "[{":  # some columns hold JSON as text
            try:
                return _clean(json.loads(value), owner)
            except ValueError:
                pass
        return _EMAIL.sub(lambda m: m[0] if m[0].lower() == owner else "[e-mail]", _SECRET_VALUE.sub("[removed]", value))
    return value


def _rows(db: Any, table: str, email: str) -> List[Dict[str, Any]]:
    rows: List[Dict[str, Any]] = []
    order = "state_key" if table == "ops_user_state" else ("updated_at" if table == "ops_notification_prefs" else "created_at") if table in _NO_ID else "id"
    try:
        while len(rows) < MAX_ROWS:
            part = db.table(table).select("*").eq("user_email", email).order(order).range(len(rows), len(rows) + PAGE - 1).execute().data or []
            rows += part
            if len(part) < PAGE:
                break
    except Exception as exc:
        if not ops_hq_v2._table_missing(exc):  # a table this database never had holds nothing
            raise ops_hq_v2.DurablePersistenceError(f"Export stopped at {table}: {type(exc).__name__}") from exc
    return rows


def build(db: Any, email: str) -> Dict[str, Any]:
    account = (db.table("users").select("*").eq("email", email).limit(1).execute().data or [{}])[0]
    stores = account.get("stores") or []
    records, cut = {}, []
    for table in TABLES:
        rows = _rows(db, table, email)
        if len(rows) >= MAX_ROWS:
            cut.append(table)
        if rows:
            records[table] = [_clean(r, email) for r in rows if r.get("user_email", email) == email]
    return {
        "format": "ops-account-export-1", "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "account": _clean({k: account.get(k) for k in ACCOUNT_FIELDS if k in account}, email),
        "stores": [_clean({k: s.get(k) for k in STORE_FIELDS if k in s}, email) for s in stores if isinstance(s, dict)],
        "scope": {"rows": {t: len(r) for t, r in records.items()}, "cut_short": cut, "read_live_not_stored": list(NOT_STORED),
                  "left_out": ["access keys and passwords", "e-mail addresses of other people", "deleted records"]},
        "records": records,
    }
