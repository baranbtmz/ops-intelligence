"""What OPS deletes when Shopify sends shop/redact, 48 hours after a merchant uninstalls.

Shopify's terms ask for everything stored for that store: business, financial and product data. Two kinds of account:
- The account Shopify created for this store alone. Nobody can sign in to it without the store, so all of it goes.
- An account a person opened with their own address, or one that still has another Shopify store. The store's own rows go;
  what the owner wrote (journal, goals, ledger, corrected memory) and their other channels stay.
Payment refunds (refund_requests) are kept as payment records. Every step can be repeated: the account row changes last,
so a delivery that failed half way finds the account again when Shopify retries.
"""
from typing import Any, Dict, List

import ops_hq_v2

# Tables whose rows belong to one account through user_email.
ACCOUNT_TABLES = (
    "ad_campaigns_expenses", "ad_channel_connections", "analyses", "automation_rules", "daily_digest_settings", "feedback_submissions",
    "ledger_entries", "marketplace_connections", "meta_connections", "model_predictions", "ops_actions", "ops_business_memory",
    "ops_circle_comments", "ops_circle_entries", "ops_circle_follows", "ops_circle_notifications", "ops_circle_posts", "ops_circle_profiles",
    "ops_circle_reactions", "ops_conversations", "ops_growth_timeline", "ops_journal_notes", "ops_memory_history", "ops_momentum_goals",
    "ops_notification_prefs", "ops_reward_ledger", "ops_usage_ledger", "ops_user_state", "profit_sku_configs", "store_benchmarks",
    "tax_profiles", "workspace_ai_memory",
)
OTHER_OWNER_COLUMNS = (("community_answers", "author_email"), ("community_questions", "author_email"), ("community_templates", "author_email"),
                       ("referrals", "referrer_email"), ("referrals", "referred_email"))
# Tables that name the store itself, whichever account the row is in.
STORE_COLUMNS = (("analyses", "shop_name"), ("profit_sku_configs", "shop_domain"), ("model_predictions", "shop_domain"))
STORE_BRIEFS = ("act-brief-reauth", "act-brief-profit", "act-brief-stock", "act-brief-order-time")


def generated_email(shop: str) -> str:
    return f"shopify-{shop}@ops.local"


def _delete(db: Any, table: str, **where: Any) -> None:
    try:
        query = db.table(table).delete()
        for column, value in where.items():
            query = query.eq(column, value)
        query.execute()
    except Exception as exc:
        if not ops_hq_v2._table_missing(exc):  # a table this database never had holds nothing to delete
            raise


def _is_store(entry: Any, shop: str) -> bool:
    return isinstance(entry, dict) and entry.get("platform") == "shopify" and entry.get("domain") == shop


def _forget_store_findings(db: Any, email: str) -> None:
    """The store was the account's only Shopify source: what OPS worked out from its figures goes too."""
    for row in db.table("ops_business_memory").select("id,tags").eq("user_email", email).execute().data or []:
        tags = row.get("tags") or []
        if "auto_learned" in tags and "source:live_store" in tags:
            _delete(db, "ops_memory_history", user_email=email, memory_id=row["id"])
            _delete(db, "ops_business_memory", user_email=email, id=row["id"])
    for brief in STORE_BRIEFS:
        _delete(db, "ops_actions", user_email=email, id=ops_hq_v2._tenant_id(email, brief))
    _delete(db, "ops_conversations", user_email=email)
    _delete(db, "store_benchmarks", user_email=email)


def accounts_with(db: Any, shop: str) -> List[Dict[str, Any]]:
    rows = db.table("users").select("email,stores").execute().data or []
    return [r for r in rows if r.get("email") == generated_email(shop) or any(_is_store(s, shop) for s in r.get("stores") or [])]


def redact_store(db: Any, shop: str) -> int:
    """Delete everything kept for this store. Returns how many accounts changed."""
    accounts = accounts_with(db, shop)
    for table, column in STORE_COLUMNS:
        _delete(db, table, **{column: shop})
    db.table("daily_digest_settings").update({"shop_domain": ""}).eq("shop_domain", shop).execute()
    for account in accounts:
        email = account["email"]
        left = [s for s in account.get("stores") or [] if not _is_store(s, shop)]
        other_shop = any(isinstance(s, dict) and s.get("platform") == "shopify" and s.get("status") == "connected" for s in left)
        if email == generated_email(shop) and not other_shop:
            for table in ACCOUNT_TABLES:
                _delete(db, table, user_email=email)
            for table, column in OTHER_OWNER_COLUMNS:
                _delete(db, table, **{column: email})
            _delete(db, "users", email=email)
            continue
        if not other_shop:
            _forget_store_findings(db, email)
        db.table("users").update({"stores": left}).eq("email", email).execute()
    return len(accounts)
