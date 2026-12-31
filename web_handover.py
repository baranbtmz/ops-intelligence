"""Opening OPS in a browser tab of its own from inside Shopify, without a second sign-in.

The page inside Shopify asks for a one-time code with Shopify's signed session. The new tab hands the code back over HTTPS and gets a
session for the account that holds the store at that moment. The code:
- works once and for two minutes, and only for the store it was made for;
- is stored as a keyed hash, and travels in the part of the address that browsers send to no server;
- opens nothing by itself: the store must still be connected to the same account when it is used."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import re
import secrets
import time
from typing import Any, Dict
from urllib.parse import urlencode

import ops_hq_v2

PREFIX = "web_handover:"
SECONDS = 120
_CHOICES = {"lang": ("tr", "en", "de"), "currency": ("TRY", "USD", "EUR"), "theme": ("light", "dark")}


def _key(code: str, shop: str, secret: str) -> str:
    return PREFIX + hmac.new(secret.encode(), f"web-handover:{shop}:{code}".encode(), hashlib.sha256).hexdigest()


def new_code(db: Any, email: str, shop: str, secret: str) -> str:
    code = secrets.token_urlsafe(32)
    ops_hq_v2.state_put(db, email, _key(code, shop, secret), {"shop": shop, "until": time.time() + SECONDS})
    old = (datetime.now(timezone.utc) - timedelta(minutes=10)).isoformat()
    db.table("ops_user_state").delete().eq("user_email", email).like("state_key", PREFIX + "%").lt("updated_at", old).execute()
    return code


def use(db: Any, code: str, shop: str, secret: str) -> str:
    """The account the code was made for, or "". Deleting and reading are one step, so of two tabs only one gets in."""
    rows = db.table("ops_user_state").delete().eq("state_key", _key(str(code or ""), shop, secret)).execute().data or []
    value = (rows[0].get("value_json") or {}) if len(rows) == 1 else {}
    if value.get("shop") != shop or float(value.get("until") or 0) <= time.time():
        return ""
    return str(rows[0].get("user_email") or "")


def address(site: str, code: str, shop: str, wishes: Dict[str, str]) -> str:
    """Always our own site: nothing the caller sends can change where the code goes."""
    part = {"handover": code, "shop": shop}
    section = str(wishes.get("section") or "")
    if re.fullmatch(r"[a-z][a-z0-9-]{0,30}", section):
        part["section"] = section
    part.update({k: wishes[k] for k, allowed in _CHOICES.items() if wishes.get(k) in allowed})
    return f"{site.rstrip('/')}/app.html#{urlencode(part)}"
