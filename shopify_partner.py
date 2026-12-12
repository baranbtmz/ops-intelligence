"""Read Shopify App Pricing's current subscription without trusting redirects."""
import re
from typing import Mapping

import requests


class PartnerSubscriptionError(Exception):
    """The subscription could not be verified; retain the existing entitlement."""


QUERY = """query CurrentSubscription($appId: ID!, $shopId: ID!) {
  activeSubscription(appId: $appId, shopId: $shopId) {
    currentBillingCycle { endTime }
    cancelAtEndOfCycle
    trialEndsAt
    items { handle }
    pendingUpdate { items { handle } }
  }
}"""


def fetch_current_subscription(partner_id: str, token: str, app_id: str, shop_id: str, *, post=requests.post):
    if not re.fullmatch(r"[0-9]+", str(partner_id)) or not token:
        raise PartnerSubscriptionError("Partner API configuration is incomplete")
    if not re.fullmatch(r"gid://shopify/App/[0-9]+", app_id or ""):
        raise PartnerSubscriptionError("Invalid app identifier")
    if not re.fullmatch(r"gid://shopify/Shop/[0-9]+", shop_id or ""):
        raise PartnerSubscriptionError("Invalid shop identifier")
    try:
        response = post(
            f"https://partners.shopify.com/{partner_id}/api/2026-10/graphql.json",
            headers={"X-Shopify-Access-Token": token, "Content-Type": "application/json"},
            json={"query": QUERY, "variables": {"appId": app_id, "shopId": shop_id}},
            timeout=10,
        )
        response.raise_for_status()
        data = response.json()
    except (requests.RequestException, ValueError) as exc:
        raise PartnerSubscriptionError("Partner API request failed") from exc
    if not isinstance(data, dict) or data.get("errors") or not isinstance(data.get("data"), dict):
        raise PartnerSubscriptionError("Partner API response is invalid")
    if "activeSubscription" not in data["data"]:
        raise PartnerSubscriptionError("Partner API response is incomplete")
    result = data["data"]["activeSubscription"]
    if result is not None and (not isinstance(result, dict) or not isinstance(result.get("items"), list)):
        raise PartnerSubscriptionError("Partner subscription is invalid")
    return result


def confirmed_plan(subscription, handle_to_plan: Mapping[str, str]):
    """Map only explicit current item handles; pending changes never grant access."""
    if subscription is None:
        return "free"
    items = subscription.get("items") if isinstance(subscription, dict) else None
    if not isinstance(items, list) or not items:
        raise PartnerSubscriptionError("No current subscription items")
    plans = {handle_to_plan.get(item.get("handle")) for item in items if isinstance(item, dict)}
    plans.discard(None)
    if len(plans) != 1 or not plans.issubset({"starter", "growth", "scale", "pro"}):
        raise PartnerSubscriptionError("Subscription plan mapping is ambiguous")
    return plans.pop()
