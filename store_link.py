"""Linking a Shopify store to an existing OPS workspace, and taking it out again.

A store opened from the Shopify App Store gets an account of its own. An e-mail address never joins two accounts: anybody can write one
into a store's settings. Joining needs both sides at the same time:
- the workspace: a one-time code, made while signed in to it, valid for ten minutes, stored only as a keyed hash;
- the store: Shopify's own signed session for that store, a live answer from Shopify, and the code typed in there.
Nothing is ever merged: the store moves to the workspace, its own account stays empty and gets the store back when it is taken out."""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import hmac
import secrets
import time
from typing import Any, Dict, List, Optional

import ops_hq_v2
from shop_redaction import generated_email

ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # without 0, O, 1, I and L
STATE_KEY = "store_link"
MINUTES = 10


def _digest(code: str, secret: str) -> str:
    plain = "".join(c for c in str(code or "").upper() if c.isalnum())
    return hmac.new(secret.encode(), f"store-link:{plain}".encode(), hashlib.sha256).hexdigest()


def new_code(db: Any, email: str, secret: str) -> Dict[str, Any]:
    """A new code replaces the one before it."""
    code = "".join(secrets.choice(ALPHABET) for _ in range(10))
    until = time.time() + MINUTES * 60
    ops_hq_v2.state_put(db, email, STATE_KEY, {"hash": _digest(code, secret), "until": until})
    return {"code": f"{code[:5]}-{code[5:]}", "minutes": MINUTES, "expires_at": datetime.fromtimestamp(until, timezone.utc).isoformat()}


def workspace_for(db: Any, code: str, secret: str) -> str:
    """The workspace that made this code, or "" when it is wrong, used or older than ten minutes."""
    wanted, found = _digest(code, secret), ""
    for row in db.table("ops_user_state").select("user_email,value_json").eq("state_key", STATE_KEY).execute().data or []:
        value = row.get("value_json") or {}
        if hmac.compare_digest(str(value.get("hash") or ""), wanted) and float(value.get("until") or 0) > time.time():
            found = str(row.get("user_email") or "")
    return found


def use_up(db: Any, email: str) -> None:
    ops_hq_v2.state_put(db, email, STATE_KEY, {})


def is_shop(entry: Any, shop: str) -> bool:
    return isinstance(entry, dict) and entry.get("platform") == "shopify" and entry.get("domain") == shop


def is_open(entry: Any, shop: str = "") -> bool:
    return isinstance(entry, dict) and entry.get("platform") == "shopify" and entry.get("status") == "connected" and (not shop or entry.get("domain") == shop)


def holders(db: Any, shop: str) -> List[str]:
    """Accounts this store is connected to. There should never be more than one."""
    rows = db.table("users").select("email,stores").execute().data or []
    return [r["email"] for r in rows if any(is_open(s, shop) for s in r.get("stores") or [])]


def account(db: Any, email: str) -> Dict[str, Any]:
    rows = db.table("users").select("email,plan,stores").eq("email", email).limit(1).execute().data or []
    if not rows:
        raise LookupError("account")
    return {**rows[0], "stores": rows[0].get("stores") if isinstance(rows[0].get("stores"), list) else []}


def _copy_costs(db: Any, shop: str, source: str, target: str) -> None:
    """Product costs the merchant entered for this store. A cost already there for the same store and code is kept."""
    fields = ("sku_key", "product_title", "unit_cost", "currency", "updated_at")
    table = lambda: db.table("profit_sku_configs")  # noqa: E731
    have = {r.get("sku_key") for r in table().select("sku_key").eq("user_email", target).eq("shop_domain", shop).execute().data or []}
    for row in table().select("*").eq("user_email", source).execute().data or []:
        key = str(row.get("sku_key") or "")
        if key.startswith("__") or key in have or str(row.get("shop_domain") or "") not in ("", shop):
            continue
        table().insert({**{f: row[f] for f in fields if row.get(f) is not None}, "user_email": target, "shop_domain": shop}).execute()
        have.add(key)


def move(db: Any, shop: str, source: str, target: str, plan_of: Any, linked: bool) -> Dict[str, Any]:
    """Take the store, with its Shopify tokens and its subscription state, from one account to another.

    The caller holds the token lock. `plan_of(stores)` names the best plan an active Shopify subscription pays for, or ""."""
    a, b = account(db, source), account(db, target)
    record = next((s for s in a["stores"] if is_open(s, shop)), None)
    if record is None:
        raise LookupError("store")
    _copy_costs(db, shop, source, target)
    now = datetime.now(timezone.utc).isoformat()
    record = {**{k: v for k, v in record.items() if k != "linked_at"}, "updated_at": now, **({"linked_at": now} if linked else {})}
    arrives = [s for s in b["stores"] if not is_shop(s, shop)] + [record]
    leaves = [s for s in a["stores"] if not is_shop(s, shop)]
    # Without a paid Shopify plan among its stores the workspace keeps the plan it has; a plan that came with the leaving store leaves too.
    plan_there = plan_of(arrives) or b.get("plan") or "free"
    plan_here = plan_of(leaves) or ("free" if plan_of([record]) else a.get("plan") or "free")
    db.table("users").update({"stores": arrives, "plan": plan_there}).eq("email", target).execute()
    try:
        db.table("users").update({"stores": leaves, "plan": plan_here}).eq("email", source).execute()
    except Exception:
        # Never in two accounts: put the first one back as it was.
        db.table("users").update({"stores": b["stores"], "plan": b.get("plan") or "free"}).eq("email", target).execute()
        raise
    return {"plan": plan_there, "stores": sum(1 for s in arrives if is_open(s))}


def drop_costs(db: Any, shop: str, email: str) -> None:
    """After the store has taken its costs home, nothing of it stays in the workspace's price list."""
    db.table("profit_sku_configs").delete().eq("user_email", email).eq("shop_domain", shop).execute()


def own_account(email: str, shop: str) -> bool:
    return str(email or "").lower() == generated_email(shop)


def second_payments(stores: Optional[List[Any]]) -> List[str]:
    """Stores whose own Shopify subscription is active although one is enough for the workspace."""
    return [s["domain"] for s in stores or [] if is_open(s) and s.get("billing_status") == "active" and s.get("billing_plan") not in (None, "", "free")]
