"""Ad spend per day, so profit can be stated for a day, a month or a comparison period.

The campaign table keeps one total per campaign for a whole period. Here each connected channel also keeps its
account total for every day, with the dates that are really covered. A period outside them stays unknown."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone, tzinfo
import json
import os
import threading
import time
from typing import Any, Callable, Dict, List, Optional
from zoneinfo import ZoneInfo

import requests as req_lib

import fx_rates
import ops_hq_v2

# Ad platforms switch old versions off: Google v18 answers 404, Meta retires Marketing API versions after about a year.
GOOGLE_ADS_VERSION = os.environ.get("GOOGLE_ADS_API_VERSION", "").strip() or "v26"
META_VERSION = os.environ.get("META_API_VERSION", "").strip() or "v25.0"
CHANNELS = ("meta", "google", "tiktok")
HISTORY_DAYS = 365
REFRESH_DAYS = 35  # platforms still correct recent days, so they are read again
RETRY_SECONDS = 6 * 3600

Days = Dict[str, Dict[str, float]]
_last_try: Dict[tuple, float] = {}
_try_lock = threading.Lock()


def zone(name: Any) -> tzinfo:
    try:
        return ZoneInfo(str(name))
    except Exception:
        return timezone.utc


def _today(time_zone: Any = "UTC") -> date:
    return datetime.now(zone(time_zone)).date()


def _num(value: Any) -> float:
    try:
        return float(value or 0)
    except (TypeError, ValueError):
        return 0.0


def _add(days: Days, day: Any, spend: Any, revenue: Any) -> None:
    row = days.setdefault(str(day)[:10], {"spend": 0.0, "revenue": 0.0})
    row["spend"] = round(row["spend"] + _num(spend), 2)
    row["revenue"] = round(row["revenue"] + _num(revenue), 2)


def _json(resp: Any, name: str) -> Any:
    if resp.status_code != 200:
        raise RuntimeError(f"{name} daily report answered {resp.status_code}")
    return resp.json()


def _list(value: Any, name: str) -> List[Any]:
    """An empty list is a day without spend. A missing one is an answer that was not understood."""
    if not isinstance(value, list):
        raise RuntimeError(f"{name} daily report came without its rows")
    return value


def account_meta(account: str, token: str) -> Dict[str, str]:
    act = account if account.startswith("act_") else f"act_{account}"
    a = _json(req_lib.get(f"https://graph.facebook.com/{META_VERSION}/{act}", params={"access_token": token, "fields": "currency,timezone_name"}, timeout=15), "Meta")
    return {"currency": a.get("currency"), "time_zone": a.get("timezone_name")}


def account_google(account: str, token: str, developer_token: str) -> Dict[str, str]:
    for r in _google_rows(account, token, developer_token, "SELECT customer.currency_code, customer.time_zone FROM customer LIMIT 1"):
        c = r.get("customer") or {}
        return {"currency": c.get("currencyCode"), "time_zone": c.get("timeZone")}
    return {}


def account_tiktok(account: str, token: str) -> Dict[str, str]:
    body = _json(req_lib.get(
        "https://business-api.tiktok.com/open_api/v1.3/advertiser/info/", headers={"Access-Token": token},
        params={"advertiser_ids": json.dumps([account]), "fields": '["currency","timezone"]'}, timeout=15,
    ), "TikTok")
    a = next(iter((body.get("data") or {}).get("list") or []), {})
    return {"currency": a.get("currency"), "time_zone": a.get("timezone")}


def fetch_meta(account: str, token: str, since: date, until: date, purchase_value: Callable[[Any], float]) -> Days:
    act = account if account.startswith("act_") else f"act_{account}"
    url: Optional[str] = f"https://graph.facebook.com/{META_VERSION}/{act}/insights"
    params: Optional[Dict[str, Any]] = {
        "access_token": token, "level": "account", "fields": "spend,action_values", "time_increment": 1, "limit": 500,
        "time_range": json.dumps({"since": since.isoformat(), "until": until.isoformat()}),
    }
    days: Days = {}
    while url:
        body = _json(req_lib.get(url, params=params, timeout=30), "Meta")
        for r in _list(body.get("data"), "Meta"):
            _add(days, r.get("date_start"), r.get("spend"), purchase_value(r.get("action_values")))
        url, params = (body.get("paging") or {}).get("next"), None  # the next link already holds every parameter
    return days


def _google_rows(account: str, token: str, developer_token: str, query: str) -> List[Dict[str, Any]]:
    cid = "".join(ch for ch in account if ch.isdigit())
    body = _list(_json(req_lib.post(
        f"https://googleads.googleapis.com/{GOOGLE_ADS_VERSION}/customers/{cid}/googleAds:searchStream",
        headers={"Authorization": f"Bearer {token}", "developer-token": developer_token}, json={"query": query}, timeout=30,
    ), "Google Ads"), "Google Ads")
    if any(not isinstance(chunk, dict) or "error" in chunk for chunk in body):
        raise RuntimeError("Google Ads stopped in the middle of the report")
    return [r for chunk in body for r in chunk.get("results") or []]


def fetch_google(account: str, token: str, developer_token: str, since: date, until: date) -> Days:
    query = (
        "SELECT segments.date, metrics.cost_micros, metrics.conversions_value FROM customer "
        f"WHERE segments.date BETWEEN '{since.isoformat()}' AND '{until.isoformat()}'"
    )
    days: Days = {}
    for r in _google_rows(account, token, developer_token, query):
        m = r.get("metrics") or {}
        _add(days, (r.get("segments") or {}).get("date"), _num(m.get("costMicros")) / 1_000_000, m.get("conversionsValue"))
    return days


def fetch_tiktok(account: str, token: str, since: date, until: date) -> Days:
    days: Days = {}
    start, page = since, 1
    while start <= until:  # daily reports are limited to 30 days per request
        end = min(until, start + timedelta(days=29))
        body = _json(req_lib.get(
            "https://business-api.tiktok.com/open_api/v1.3/report/integrated/get/",
            headers={"Access-Token": token},
            params={
                "advertiser_id": account, "report_type": "BASIC", "data_level": "AUCTION_ADVERTISER",
                "dimensions": '["advertiser_id","stat_time_day"]', "metrics": '["spend","complete_payment","value_per_complete_payment"]',
                "start_date": start.isoformat(), "end_date": end.isoformat(), "page_size": 50, "page": page,
            },
            timeout=30,
        ), "TikTok")
        if int(body.get("code", -1)) != 0:
            raise RuntimeError(f"TikTok daily report: {body.get('message') or 'unknown error'}")
        data = body.get("data") or {}
        for r in _list(data.get("list"), "TikTok"):
            m = r.get("metrics") or {}
            _add(days, (r.get("dimensions") or {}).get("stat_time_day"), m.get("spend"), _num(m.get("complete_payment")) * _num(m.get("value_per_complete_payment")))
        if page < int(_num((data.get("page_info") or {}).get("total_page"))):
            page += 1
        else:
            start, page = end + timedelta(days=1), 1
    return days


def load(db: Any, email: str) -> Dict[str, Dict[str, Any]]:
    """Stored days per channel. An unreadable store means unknown, never zero spend."""
    out = {}
    for ch in CHANNELS:
        try:
            state = ops_hq_v2.state_get(db, email, f"ad_daily:{ch}")
        except Exception:
            continue
        if isinstance(state, dict) and state.get("since") and state.get("until") and state.get("currency"):
            out[ch] = state
    return out


def sync(db: Any, email: str, channel: str, account: str, fetch: Callable[[date, date], Days], info: Callable[[], Dict[str, str]]) -> bool:
    """Read the days this account still lacks. False when the platform refused; other days stay as they were."""
    key = f"ad_daily:{channel}"
    try:
        old = ops_hq_v2.state_get(db, email, key)
        if old and old.get("account") != account:
            old = {}
            ops_hq_v2.state_put(db, email, key, {})  # another account's spend must not stay under this one
        about = info()
        currency, time_zone = fx_rates.code(about.get("currency")), str(about.get("time_zone") or "")
        if not currency or not time_zone:
            raise RuntimeError("the account did not say its currency and time zone")
        today = _today(time_zone)  # the platform closes its days in the account's own time zone
        first = today - timedelta(days=HISTORY_DAYS)
        since = first
        if old.get("until"):
            since = max(first, min(date.fromisoformat(old["until"]), today - timedelta(days=REFRESH_DAYS)))
        fresh = fetch(since, today)
        kept = {d: v for d, v in (old.get("days") or {}).items() if first.isoformat() <= d < since.isoformat()}
        ops_hq_v2.state_put(db, email, key, {
            "account": account, "currency": currency, "time_zone": time_zone, "since": max(old.get("since") or first.isoformat(), first.isoformat()),
            "until": (today - timedelta(days=1)).isoformat(),  # today is still running
            "days": {**kept, **fresh},
        })
        return True
    except Exception as exc:
        print(f"[ad_daily] {channel} daily spend not updated: {type(exc).__name__}")
        return False


def due(email: str, channel: str, state: Optional[Dict[str, Any]]) -> bool:
    """True once per retry window while yesterday is still missing."""
    if state and state["until"] >= (_today(state.get("time_zone")) - timedelta(days=1)).isoformat():
        return False
    with _try_lock:
        now = time.time()
        if now - _last_try.get((email, channel), 0) < RETRY_SECONDS:
            return False
        _last_try[(email, channel)] = now
    return True


def covers(state: Optional[Dict[str, Any]], start: date, end: date, yesterday: date) -> bool:
    if not state:
        return False
    return state["since"] <= start.isoformat() and state["until"] >= min(end, yesterday).isoformat()


def rows(daily: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        {"channel": ch, "source": "ad_daily", "period_date": d, "spend": v.get("spend"), "revenue": v.get("revenue"), "currency": state["currency"]}
        for ch, state in daily.items() for d, v in (state.get("days") or {}).items()
    ]
