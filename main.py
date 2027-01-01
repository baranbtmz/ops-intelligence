"""
OPS Intelligence — FastAPI Backend
Railway'de çalışır, Netlify frontend'ine API sağlar.

Kurulum:
pip install fastapi uvicorn python-jose passlib bcrypt supabase openai pandas numpy faker python-dateutil stripe

Çalıştır:
uvicorn main:app --reload
"""

from fastapi import FastAPI, HTTPException, Depends, status, Request, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse, FileResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field
import requests as req_lib
from typing import Optional, Any, Callable, Dict, List
import os
import jwt
import bcrypt
import json
import requests
import httpx
import hmac
import hashlib
import base64
import secrets
import re
import io
import logging
import time
import threading
from functools import lru_cache
from postgrest.exceptions import APIError as DatabaseAPIError
import pandas as pd
import numpy as np
from urllib.parse import parse_qs, urlencode, quote
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone, date
from html import escape as html_escape
from zoneinfo import ZoneInfo

logger = logging.getLogger("ops-intelligence")
# Without its own level and handler Python drops INFO lines, and the customer data access log is made of them.
logger.setLevel(logging.INFO)
if not logger.handlers:
    logger.addHandler(logging.StreamHandler())

# ── Analiz modülleri
import sys
sys.path.insert(0, os.path.dirname(__file__))
from data_layer import ShopifyConfig, WooCommerceConfig, MetricsEngine, run_pipeline, run_shopify_live_pipeline, run_woocommerce_pipeline
from ai_engine import AIConfig, AIAnalysisEngine, report_currency, run_extended_analysis
import ai_client
from ai_client import create_json_response
from starlette.concurrency import run_in_threadpool
from starlette.middleware.gzip import GZipMiddleware
from meta_ads import MetaConfig, run_meta_analysis
from pdf_report import generate_pdf_report
import asyncio
import ops_automation_helpers as oah
import account_export
import ops_hq_v2
import read_pool
import ops_circle
import ops_credit
import plans
import shopify_home
import ops_hq_founder
import ops_hq_records
import ops_demo
import supply_plan
import plan_rights
import analysis_steps
import store_link
import web_handover
import store_view
import shop_redaction
import tax_model
from tax_model import compute_tax_summary as _compute_tax_summary, upcoming_tax_dates as _upcoming_tax_dates
import workspace_rules
import analytics_ie_engine


def _effective_db(email: str):
    """The caller's database: the isolated demo workspace for @ops-demo.local, the real one otherwise.

    Process memory is only a stand-in where no database is configured (local runs, unit tests). Falling back
    to it in a deployed service would answer "saved" and lose the merchant's data at the next restart."""
    if ops_demo.is_demo_email(email):
        return ops_demo.db_for(email)
    try:
        return get_supabase()
    except Exception as exc:
        if _database_expected():
            raise ops_hq_v2.DurablePersistenceError(f"Database client unavailable: {exc}") from exc
        return None


def _database_expected() -> bool:
    return any(os.environ.get(k) for k in ("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_KEY", "RAILWAY_ENVIRONMENT", "RAILWAY_ENVIRONMENT_NAME"))
import ad_daily
import fx_rates
import order_report
from commerce_model import fmt_num
from profit_digest import (
    DEFAULT_PROFIT_CONFIG,
    _yesterday_line,
    build_daily_digest_html,
    build_daily_digest_text,
    data_note,
    _iso_day,
    compute_live_profit_and_cohorts,
    fetch_google_ads_insights,
    fetch_tiktok_ads_insights,
    send_slack_message,
    send_telegram_message,
)
from marketplace_connectors import SUPPORTED_MARKETPLACES, run_marketplace_pipeline

def load_local_env_file(filename: str = ".env.local"):
    """Load local development env values without requiring an extra dependency."""
    path = os.path.join(os.path.dirname(__file__), filename)
    if not os.path.exists(path):
        return
    try:
        with open(path, "r", encoding="utf-8") as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip().strip('"').strip("'")
                if key and key not in os.environ:
                    os.environ[key] = value
    except Exception:
        pass

load_local_env_file()

app = FastAPI(title="OPS Intelligence API", version="1.0.0")
app.mount("/assets", StaticFiles(directory=os.path.join(os.path.dirname(__file__), "assets")), name="assets")

# ── Mail gönderme (Resend)
async def send_email(to: str, subject: str, html: str):
    resend_key = os.environ.get("RESEND_API_KEY", "")
    if not resend_key:
        print("⚠️ RESEND_API_KEY eksik")
        return False
    try:
        import httpx
        async with httpx.AsyncClient() as client:
            r = await client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {resend_key}", "Content-Type": "application/json"},
                json={"from": "OPS Intelligence <onboarding@resend.dev>", "to": [to], "subject": subject, "html": html},
                timeout=10
            )
            return r.status_code == 200
    except Exception as e:
        print(f"Mail hatası: {e}")
        return False

async def send_analysis_email(user_email: str, user_name: str, analysis_data: dict, pdf_bytes: bytes = None):
    score = analysis_data.get("analysis", {}).get("overall_health_score", 0)
    shop = analysis_data.get("shop_name", "Your store")
    findings = analysis_data.get("analysis", {}).get("findings", [])[:3]
    quick_wins = analysis_data.get("analysis", {}).get("quick_wins", [])[:3]
    sc = "#1a7a4a" if score >= 75 else "#d4ac0d" if score >= 50 else "#c0392b"

    findings_html = "".join([f"""
        <div style="padding:12px 16px;background:#f8f7f4;border-left:3px solid {'#c0392b' if f.get('severity')=='critical' else '#d4ac0d' if f.get('severity')=='warning' else '#c9963a'};border-radius:4px;margin-bottom:8px">
            <div style="font-size:12px;font-weight:600;color:{'#c0392b' if f.get('severity')=='critical' else '#d4ac0d' if f.get('severity')=='warning' else '#c9963a'};margin-bottom:4px">{f.get('severity','').upper()}</div>
            <div style="font-size:14px;font-weight:500;color:#0d0c0a">{f.get('title','')}</div>
            <div style="font-size:13px;color:#8a8070;margin-top:4px">{html_escape(str(f.get('root_cause') or f.get('description') or ''))} {html_escape(str(f.get('recommendation') or ''))}</div>
        </div>""" for f in findings])

    wins_html = "".join([f"""
        <div style="display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #e0d8cc">
            <div style="font-size:18px;font-weight:400;color:#c9963a;min-width:28px;font-family:Georgia,serif">{str(i+1).zfill(2)}</div>
            <div style="font-size:13px;color:#2c2a25;line-height:1.6">{qw}</div>
        </div>""" for i, qw in enumerate(quick_wins)])

    html = f"""
    <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff">
        <div style="background:#0d0c0a;padding:28px 32px;text-align:center">
            <div style="font-size:24px;font-weight:600;color:#ffffff;letter-spacing:-0.02em">OPS<span style="color:#c9963a">.</span></div>
            <div style="font-size:12px;color:rgba(255,255,255,0.4);margin-top:4px;letter-spacing:0.1em;text-transform:uppercase">Analysis Ready</div>
        </div>

        <div style="padding:32px">
            <p style="font-size:15px;color:#2c2a25;margin-bottom:24px">Hi {user_name.split()[0]},</p>
            <p style="font-size:14px;color:#8a8070;margin-bottom:24px">Your latest operations review for <strong>{shop}</strong> is ready.</p>

            <div style="background:#f8f7f4;border:1px solid #e0d8cc;border-radius:12px;padding:20px;text-align:center;margin-bottom:24px">
                <div style="font-size:56px;font-weight:400;color:{sc};font-family:Georgia,serif;line-height:1">{score}</div>
                <div style="font-size:11px;color:#8a8070;text-transform:uppercase;letter-spacing:0.12em;margin-top:6px">Store Health Score / 100</div>
            </div>

            <h3 style="font-size:16px;color:#0d0c0a;margin-bottom:12px;font-family:Georgia,serif">Top Findings</h3>
            {findings_html}

            <h3 style="font-size:16px;color:#0d0c0a;margin:20px 0 12px;font-family:Georgia,serif">What To Do This Week</h3>
            {wins_html}

            <div style="margin-top:28px;text-align:center">
                <a href="https://opsintelligence.org/app.html" style="display:inline-block;padding:12px 28px;background:#0d0c0a;color:#ffffff;text-decoration:none;border-radius:100px;font-size:14px;font-weight:500">Open dashboard →</a>
            </div>
        </div>

        <div style="padding:20px 32px;border-top:1px solid #e0d8cc;text-align:center">
            <p style="font-size:11px;color:#8a8070">OPS Intelligence · E-commerce Operations Intelligence</p>
        </div>
    </div>"""

    return await send_email(user_email, f"📊 {shop} Analysis Report — Health Score: {score}/100", html)

# ── Startup: DejaVu fontlarını indir (Türkçe PDF desteği)
@app.on_event("startup")
async def download_fonts():
    validate_jwt_secret()
    import urllib.request
    preferred_dir = os.environ.get("OPS_FONT_DIR", "/app/fonts")
    fallback_dir = os.path.join(os.path.dirname(__file__), "fonts")
    try:
        os.makedirs(preferred_dir, exist_ok=True)
        font_dir = preferred_dir
    except OSError:
        font_dir = fallback_dir
        os.makedirs(font_dir, exist_ok=True)
    fonts = {
        "DejaVuSans.ttf": "https://github.com/dejavu-fonts/dejavu-fonts/releases/download/version_2_37/dejavu-fonts-ttf-2.37.tar.bz2",
    }
    # Direkt TTF indirme
    ttf_urls = {
        "DejaVuSans.ttf":        "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans.ttf",
        "DejaVuSans-Bold.ttf":   "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans-Bold.ttf",
        "DejaVuSans-Oblique.ttf":"https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSans-Oblique.ttf",
        "DejaVuSansMono.ttf":    "https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/DejaVuSansMono.ttf",
    }
    for fname, url in ttf_urls.items():
        fpath = os.path.join(font_dir, fname)
        if not os.path.exists(fpath):
            try:
                urllib.request.urlretrieve(url, fpath)
                print(f"✅ Font indirildi: {fname}")
            except Exception as e:
                print(f"⚠️ Font indirilemedi: {fname} — {e}")

class DemoIsolationMiddleware:
    """Tie every request made with a demo token to that token's workspace, before any route code runs."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        email = _demo_email_from_scope(scope) if scope["type"] == "http" else ""
        if not email:
            return await self.app(scope, receive, send)
        if ops_demo.is_blocked(scope["method"], scope["path"]):
            return await JSONResponse(status_code=403, content={
                "detail": ops_hq_v2._lang_pick(
                    _request_lang(scope),
                    "Bu işlem gerçek bir hesap veya dış servis gerektirir, bu yüzden örnek mağazada kapalıdır.",
                    "This needs a real account or an outside service, so it is switched off in the sample store.",
                    "Dafür ist ein echtes Konto oder ein externer Dienst nötig; im Beispiel-Shop ist es deaktiviert.",
                ),
                "code": "demo_restricted",
            })(scope, receive, send)
        ctx = ops_demo.current_demo_email.set(email)
        try:
            if scope["method"] == "OPTIONS":
                return await self.app(scope, receive, send)
            named = bool(parse_qs((scope.get("query_string") or b"").decode("latin-1")).get("lang")) or scope["path"] == "/demo/session"
            lang = await run_in_threadpool(ops_demo.reader_language, email, _request_lang(scope) if named else "")
            await self.app(scope, receive, _sample_words_in(lang, send) if lang != "tr" else send)
        finally:
            ops_demo.current_demo_email.reset(ctx)
            if scope["method"] != "OPTIONS":
                await run_in_threadpool(ops_demo.flush, email)


def _sample_words_in(lang: str, send):
    """Hold a JSON answer until it is complete, then send it with the sample store's words in `lang`. Files pass untouched."""
    start, chunks = None, []

    async def out(message):
        nonlocal start
        if message["type"] == "http.response.start":
            if dict(message.get("headers") or []).get(b"content-type", b"").startswith(b"application/json"):
                start = message
                return
        elif message["type"] == "http.response.body" and start is not None:
            chunks.append(message.get("body", b""))
            if message.get("more_body"):
                return
            body = ops_demo.in_reader_language(b"".join(chunks).decode("utf-8"), lang).encode("utf-8")
            head, start = start, None
            await send({**head, "headers": [(k, v) for k, v in head["headers"] if k != b"content-length"] + [(b"content-length", str(len(body)).encode())]})
            message = {"type": "http.response.body", "body": body}
        await send(message)

    return out


def _request_lang(scope) -> str:
    query = parse_qs((scope.get("query_string") or b"").decode("latin-1")).get("lang", [""])[0]
    header = next((v for k, v in scope.get("headers") or [] if k == b"accept-language"), b"").decode("latin-1")
    code = (query or header)[:2].lower()
    return code if code in ("tr", "en", "de") else "tr"


def _account_from_scope(scope) -> str:
    raw = next((v for k, v in scope.get("headers") or [] if k == b"authorization"), b"").decode("latin-1")
    if not raw.lower().startswith("bearer "):
        return ""
    try:
        sub = jwt.decode(raw[7:].strip(), validate_jwt_secret(), algorithms=[JWT_ALGORITHM]).get("sub")
    except Exception:
        return ""  # the route's own check answers with 401
    return str(sub or "").lower().strip()


def _demo_email_from_scope(scope) -> str:
    sub = _account_from_scope(scope)
    return sub if ops_demo.is_demo_email(sub) else ""


class PlanGuardMiddleware:
    """Refuses what the account's package does not open, before any route code runs. The list is in plan_rights.py."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        feature = plan_rights.feature_of(scope["method"], scope["path"]) if scope["type"] == "http" else None
        if feature:
            email = _account_from_scope(scope)
            if email and not (await run_in_threadpool(_rights, email)).has(feature):
                return await JSONResponse(status_code=403, content=plan_rights.refusal(feature, _request_lang(scope)))(scope, receive, send)
        await self.app(scope, receive, send)


class PlanRequired(Exception):
    def __init__(self, feature: str, lang: str = "tr"):
        self.body = plan_rights.refusal(feature, lang)


@app.exception_handler(PlanRequired)
async def plan_required_handler(request: Request, exc: PlanRequired):
    return JSONResponse(status_code=403, content=exc.body)


def _rights(email: str) -> plan_rights.Rights:
    email = str(email or "").lower().strip()
    if ops_demo.is_demo_email(email):
        return plan_rights.OPEN
    try:
        db = get_supabase()
    except Exception:
        return plan_rights.Rights("free", known=False)
    return plan_rights.of(db, email)


def _begin_plan_rules() -> None:
    """Accounts that pay today keep today's access. Tried again until it has worked once."""
    for _ in range(30):
        try:
            kept = plan_rights.begin(_real_supabase())
            if kept:
                logger.info("PLAN_RULES_BEGUN paying_accounts=%d", kept)
            return
        except Exception as exc:
            logger.warning("Plan rules start not stored: %s", type(exc).__name__)
            time.sleep(20)


@app.on_event("startup")
async def _start_plan_rules():
    if not os.environ.get("PYTEST_CURRENT_TEST"):
        threading.Thread(target=_begin_plan_rules, daemon=True).start()


app.add_middleware(PlanGuardMiddleware)  # inside the demo's own workspace
app.add_middleware(DemoIsolationMiddleware)

app.add_middleware(GZipMiddleware, minimum_size=1000, compresslevel=5)

# ── CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── JWT Ayarları
JWT_SECRET = os.environ.get("JWT_SECRET", "")

def validate_jwt_secret():
    """Reject missing, short, or known default signing keys before serving traffic."""
    if not JWT_SECRET or JWT_SECRET == "ops-intelligence-secret-2025" or len(JWT_SECRET.encode("utf-8")) < 32:
        raise RuntimeError("JWT_SECRET must be a unique, secret value of at least 32 bytes")
    return JWT_SECRET
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = 24 * 7  # 7 gün
LINKED_SESSION_HOURS = 12

# ── Supabase
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://zyygkcknlcnoabwqbfij.supabase.co")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")

# ── Shopify OAuth
SHOPIFY_API_KEY = os.environ.get("SHOPIFY_API_KEY", "")
SHOPIFY_API_SECRET = os.environ.get("SHOPIFY_API_SECRET", "")
SHOPIFY_REQUIRED_SCOPES = [
    "read_orders",
    "read_products",
    "read_inventory",
    "read_fulfillments",
    "read_locations",
    "read_customers",
]
SHOPIFY_ENV_SCOPES = [s.strip() for s in os.environ.get("SHOPIFY_SCOPES", "").split(",") if s.strip()]
SHOPIFY_SCOPES = ",".join(dict.fromkeys(SHOPIFY_ENV_SCOPES + SHOPIFY_REQUIRED_SCOPES))
# Oldest version the queries are checked against. An older value left in the environment must not hold the app on a retired version.
SHOPIFY_API_VERSION = max(os.environ.get("SHOPIFY_API_VERSION", "").strip(), "2026-10")
SHOPIFY_BILLING_TEST = os.environ.get("SHOPIFY_BILLING_TEST", "true").lower() != "false"
SHOPIFY_BILLING_ENABLED = os.environ.get("SHOPIFY_BILLING_ENABLED", "false").lower() in ("1", "true", "yes")
SHOPIFY_BILLING_MODE = os.environ.get("SHOPIFY_BILLING_MODE", "shopify_app_pricing").strip().lower()
SHOPIFY_APP_HANDLE = os.environ.get("SHOPIFY_APP_HANDLE", "ops-intelligence-aurellia").strip()
SHOPIFY_APP_PRICING_HANDLE = os.environ.get("SHOPIFY_APP_PRICING_HANDLE", SHOPIFY_APP_HANDLE).strip()
BACKEND_PUBLIC_URL = os.environ.get("BACKEND_PUBLIC_URL", "https://ops-intelligence-production.up.railway.app").rstrip("/")
FRONTEND_PUBLIC_URL = os.environ.get("FRONTEND_PUBLIC_URL", "https://opsintelligence.org").rstrip("/")
SHOPIFY_APP_LISTING_URL = os.environ.get("SHOPIFY_APP_LISTING_URL", "").strip()  # set once the App Store listing is public
SHOPIFY_STATE_EXPIRE_MINUTES = 10
SHOPIFY_TOKEN_LOCK = threading.RLock()
APP_RELEASE_VERSION = (
    os.environ.get("OPS_APP_VERSION")
    or os.environ.get("RAILWAY_GIT_COMMIT_SHA", "")[:7]
    or "2026.12"
)


def get_admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAILS", "").split(",") if e.strip()}

security = HTTPBearer()


# ─────────────────────────────────────────────
# MODELLER
# ─────────────────────────────────────────────

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    referral_code: Optional[str] = ""

class LoginRequest(BaseModel):
    email: str
    password: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class AnalysisRequest(BaseModel):
    use_mock: bool = False
    platform: str = "shopify"
    shopify_domain: Optional[str] = None
    shopify_token: Optional[str] = None
    connected_shop: Optional[str] = None
    fast_ai: bool = False
    meta_token: Optional[str] = None
    meta_account: Optional[str] = None
    use_mock_meta: bool = False
    language: str = "tr"
    request_id: Optional[str] = None  # one per click; the same id is never counted twice

class PDFReportRequest(BaseModel):
    result: Dict[str, Any]
    shop_name: Optional[str] = None
    meta: Optional[Dict[str, Any]] = None

class ShopifyConnectStartRequest(BaseModel):
    shop: str
    lang: str = "tr"

class ShopifyEmbeddedAnalyzeRequest(BaseModel):
    shop: str
    app_token: str
    lang: str = "en"
    request_id: Optional[str] = None  # names this click when the page asks which step it has reached


class ShopifyBillingRequest(BaseModel):
    shop: str
    plan: str
    app_token: str

class AIAskRequest(BaseModel):
    question: str
    context: Dict[str, Any] = {}
    mode: str = "founder"
    language: str = "en"


def make_analysis_context(report: dict, shop_name: str, data_source: str, model: str) -> dict:
    counts = report.get("record_counts") or {}
    mode = report.get("source_mode") or ("demo" if data_source == "demo" else "live")
    return {
        "shop_name": shop_name,
        "data_source": data_source,
        "analysis_mode": mode,
        "model": model,
        "currency": report_currency(report),
        "record_counts": {
            "orders": int(counts.get("orders") or 0),
            "products": int(counts.get("products") or 0),
        },
    }


# ─────────────────────────────────────────────
# VERİTABANI (Supabase)
# ─────────────────────────────────────────────

class AccountTransport(httpx.HTTPTransport):
    """Recover one interrupted read; never replay a possibly committed write."""
    def handle_request(self, request):
        try:
            return super().handle_request(request)
        except (httpx.RemoteProtocolError, httpx.ReadError):
            if request.method not in {"GET", "HEAD"}:
                raise
            return super().handle_request(request)


@app.exception_handler(httpx.TransportError)
async def upstream_transport_error(request: Request, exc: httpx.TransportError):
    logger.error("Upstream connection failed path=%s type=%s", request.url.path, type(exc).__name__)
    return JSONResponse(status_code=503, content={
        "detail": "The service connection was interrupted. Please try again shortly.",
        "code": "service_connection_interrupted",
    }, headers={"Retry-After": "5"})


def get_supabase():
    """The database of whoever is asking: a demo token only ever gets its own sample workspace."""
    demo_email = ops_demo.current_demo_email.get()
    return ops_demo.db_for(demo_email) if demo_email else _real_supabase()


@lru_cache(maxsize=1)
def _real_supabase():
    from supabase import create_client
    from supabase.client import ClientOptions
    key = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or SUPABASE_KEY
    if not SUPABASE_URL or not key:
        raise HTTPException(status_code=503, detail="Account service is temporarily unavailable. Please try again shortly.")
    return create_client(SUPABASE_URL.strip(), key.strip(), options=ClientOptions(
        postgrest_client_timeout=15, auto_refresh_token=False, persist_session=False,
        # Avoid retaining sockets across the database gateway's idle disconnects.
        httpx_client=httpx.Client(timeout=15, transport=AccountTransport(
            http2=False, limits=httpx.Limits(max_connections=30, max_keepalive_connections=0),
        )),
    ))


def _record_ai_usage(feature: str, response: Any) -> None:
    row = ops_hq_founder.usage_row(feature, response, datetime.now(timezone.utc))
    if row:
        _usage_writer.submit(_store_ai_usage, row)


def _store_ai_usage(row: dict) -> None:
    try:
        _real_supabase().table("ai_usage_events").insert(row).execute()
    except Exception as exc:
        logger.info("AI usage not stored: %s", type(exc).__name__)


# One background thread: the customer's answer never waits for the cost record.
_usage_writer = ThreadPoolExecutor(max_workers=1, thread_name_prefix="ai-usage")
ai_client.on_usage = _record_ai_usage


@app.exception_handler(ops_demo.DemoLimitError)
async def demo_limit_handler(request: Request, exc: ops_demo.DemoLimitError):
    return JSONResponse(status_code=429, content={"detail": "Örnek çalışma alanı doldu. Devam etmek için demoyu sıfırlayın.", "code": "demo_full"})


def _load_demo_tables(email: str) -> Optional[Dict[str, Any]]:
    try:
        doc = ops_hq_v2.state_get(_real_supabase(), email, ops_demo.STATE_KEY)
    except Exception as exc:
        logger.warning("Demo workspace could not be loaded: %s", type(exc).__name__)
        return None
    return doc.get("tables") if isinstance(doc, dict) else None


def _save_demo_tables(email: str, tables: Dict[str, Any]) -> bool:
    try:
        return ops_hq_v2.state_put(_real_supabase(), email, ops_demo.STATE_KEY, {"tables": tables})
    except Exception as exc:
        logger.warning("Demo workspace could not be stored: %s", type(exc).__name__)
        return False


def _purge_expired_demos() -> None:
    """Drop stored demo workspaces nobody has touched for EXPIRE_DAYS. Only demo snapshots match the key."""
    db = _real_supabase()
    if db is None:
        return
    cutoff = (datetime.utcnow() - timedelta(days=ops_demo.EXPIRE_DAYS)).isoformat()
    try:
        db.table("ops_user_state").delete().eq("state_key", ops_demo.STATE_KEY).lt("updated_at", cutoff).execute()
    except Exception as exc:
        logger.warning("Expired demo cleanup skipped: %s", type(exc).__name__)


ops_demo.store_load, ops_demo.store_save = _load_demo_tables, _save_demo_tables


@app.exception_handler(ops_circle.CircleInput)
async def circle_input_handler(request: Request, exc: ops_circle.CircleInput):
    return JSONResponse(status_code=exc.status, content={"detail": exc.text(request.query_params.get("lang") or "tr")})


@app.exception_handler(ops_hq_v2.DurablePersistenceError)
async def durable_persistence_error_handler(request: Request, exc: ops_hq_v2.DurablePersistenceError):
    if isinstance(exc.__cause__, ops_demo.DemoLimitError):
        return await demo_limit_handler(request, exc.__cause__)
    logger.error("Durable persistence failed path=%s error=%s", request.url.path, exc)
    return JSONResponse(status_code=503, content={"detail": "Kayıt servisine şu anda ulaşılamıyor. Değişikliğiniz kaydedilmedi; lütfen tekrar deneyin.", "code": "persistence_unavailable"})


@app.exception_handler(DatabaseAPIError)
async def database_error_handler(request: Request, exc: DatabaseAPIError):
    # Never return database diagnostics, credentials, or query data to browsers.
    logger.error("Database request failed path=%s code=%s", request.url.path, getattr(exc, "code", "unknown"))
    return JSONResponse(status_code=503, content={
        "detail": "Account service is temporarily unavailable. Please try again shortly.",
        "code": "account_service_unavailable",
    }, headers={"Retry-After": "30"})

def validate_strong_password(password: str) -> None:
    if len(password or "") < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters and include at least one letter and one number.")
    if len(password.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="Password must be at most 72 UTF-8 bytes.")
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters and include at least one letter and one number.")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), hashed.encode())
    except (ValueError, TypeError, AttributeError):
        return False

def make_json_safe(value):
    """Convert pandas/numpy analysis output into strict JSON-safe primitives."""
    try:
        import math
        import numpy as np
        import pandas as pd
    except Exception:
        math = None
        np = None
        pd = None

    if pd is not None:
        if isinstance(value, pd.DataFrame):
            return make_json_safe(value.to_dict("records"))
        if isinstance(value, pd.Series):
            return make_json_safe(value.tolist())
        if value is pd.NaT:
            return None

    if np is not None:
        if isinstance(value, np.generic):
            return make_json_safe(value.item())
        if isinstance(value, np.ndarray):
            return make_json_safe(value.tolist())

    if isinstance(value, dict):
        return {str(k): make_json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [make_json_safe(item) for item in value]
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, float):
        if math is not None and not math.isfinite(value):
            return None
        return value
    return value

def create_token(email: str, plan: str, hours: int = JWT_EXPIRE_HOURS, web_shop: str = "") -> str:
    """`web_shop`: the session was opened from that store's Shopify admin and ends when the store leaves the account."""
    payload = {
        "sub": email,
        "plan": plan,
        "exp": datetime.utcnow() + timedelta(hours=LINKED_SESSION_HOURS if web_shop else hours),
        **({"web_shop": web_shop} if web_shop else {}),
    }
    return jwt.encode(payload, validate_jwt_secret(), algorithm=JWT_ALGORITHM)


_WEB_SHOP_OPEN: Dict[tuple, float] = {}  # (account, store) -> when it was last seen connected


def _web_shop_still_open(payload: dict) -> dict:
    """A session opened from Shopify is worth nothing once that store is uninstalled or moved. Asked at most once a minute per store."""
    shop = payload.get("web_shop")
    if not shop:
        return payload
    email, now = str(payload["sub"]).lower().strip(), time.time()
    if now - _WEB_SHOP_OPEN.get((email, shop), 0) > 60:
        rows = get_supabase().table("users").select("stores").eq("email", email).limit(1).execute().data or []
        if not any(store_link.is_open(s, shop) for s in (rows[0].get("stores") if rows else None) or []):
            _WEB_SHOP_OPEN.pop((email, shop), None)
            raise HTTPException(status_code=401, detail="Session expired.")
        if len(_WEB_SHOP_OPEN) > 5000:
            _WEB_SHOP_OPEN.clear()
        _WEB_SHOP_OPEN[(email, shop)] = now
    return payload


def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, validate_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("purpose") == "team_access" or payload.get("team_role"):
            raise HTTPException(status_code=403, detail="Salt-okunur muhasebeci / ekip erişimi yalnızca görüntüleme yapabilir.")
        if not payload.get("sub") or payload.get("purpose") or "nonce" in payload:
            raise HTTPException(status_code=401, detail="Invalid account session.")
        return _web_shop_still_open(payload)
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token.")


VALID_TEAM_MODULES = ("overview", "profit", "ads", "tax", "customers", "connections", "reports")
TEAM_ROLE_DEFAULTS = {
    "accountant": {"access_mode": "read_only", "perms": ["tax", "reports", "profit"]},
    "ops": {"access_mode": "editor", "perms": ["overview", "profit", "connections"]},
    "marketing": {"access_mode": "editor", "perms": ["overview", "ads", "customers"]},
    "viewer": {"access_mode": "read_only", "perms": ["overview", "profit", "reports"]},
    "custom": {"access_mode": "read_only", "perms": ["overview"]},
}


def _parse_team_meta(raw_val: Any) -> Dict[str, Any]:
    s = str(raw_val or "").strip()
    if s.startswith("{"):
        try:
            obj = json.loads(s)
            if isinstance(obj, dict):
                role = str(obj.get("role") or "custom").lower()
                mode = "editor" if str(obj.get("mode") or "") == "editor" else "read_only"
                perms = [str(p).lower() for p in (obj.get("perms") or []) if str(p).lower() in VALID_TEAM_MODULES]
                return {"role": role, "access_mode": mode, "perms": perms or ["overview"]}
        except Exception:
            pass
    role = s.lower() if s.lower() in TEAM_ROLE_DEFAULTS else "accountant"
    d = TEAM_ROLE_DEFAULTS[role]
    return {"role": role, "access_mode": d["access_mode"], "perms": list(d["perms"])}


def create_team_access_token(
    owner_email: str,
    member_email: str,
    role: str,
    invite_code: str,
    access_mode: str = "read_only",
    perms: Optional[List[str]] = None,
) -> str:
    clean_perms = [p for p in (perms or []) if p in VALID_TEAM_MODULES] or list(TEAM_ROLE_DEFAULTS.get(role, TEAM_ROLE_DEFAULTS["custom"])["perms"])
    payload = {
        "sub": owner_email.lower().strip(),
        "purpose": "team_access",
        "team_role": role,
        "access_mode": "editor" if access_mode == "editor" else "read_only",
        "permissions": clean_perms,
        "member_email": member_email.lower().strip(),
        "invite_code": invite_code,
        "exp": datetime.utcnow() + timedelta(days=30),
    }
    return jwt.encode(payload, validate_jwt_secret(), algorithm=JWT_ALGORITHM)


def verify_read_or_owner_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(credentials.credentials, validate_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token.")

    if "nonce" in payload:
        raise HTTPException(status_code=401, detail="Invalid account session.")

    if payload.get("purpose") == "team_access":
        owner = str(payload.get("sub") or "").lower().strip()
        member = str(payload.get("member_email") or "").lower().strip()
        code = str(payload.get("invite_code") or "").strip()
        if not owner or not member or not code:
            raise HTTPException(status_code=401, detail="Invalid team session.")
        try:
            db = get_supabase()
            rows = (
                db.table("profit_sku_configs")
                .select("currency,shop_domain")
                .eq("user_email", owner)
                .eq("sku_key", f"__TEAM__{member}")
                .limit(1)
                .execute()
                .data
                or []
            )
        except Exception:
            rows = []
        if not rows or str(rows[0].get("currency") or "").strip() != code:
            raise HTTPException(status_code=403, detail="Bu ekip erişim daveti iptal edilmiş veya geçersiz.")
        meta = _parse_team_meta(rows[0].get("shop_domain"))
        payload["team_role"] = meta["role"]
        payload["access_mode"] = meta["access_mode"]
        payload["permissions"] = meta["perms"]
        return payload

    if not payload.get("sub") or payload.get("purpose"):
        raise HTTPException(status_code=401, detail="Invalid account session.")
    return _web_shop_still_open(payload)


def verify_module_access(module_name: str, write: bool = False):
    def _dep(payload: dict = Depends(verify_read_or_owner_token)) -> dict:
        if payload.get("purpose") == "team_access":
            perms = [str(p).lower() for p in (payload.get("permissions") or [])]
            mode = str(payload.get("access_mode") or "read_only")
            if module_name not in perms:
                raise HTTPException(status_code=403, detail=f"Bu çalışan hesabının '{module_name}' modülüne erişim izni yok.")
            if write and mode != "editor":
                raise HTTPException(status_code=403, detail="Salt-okunur çalışan / muhasebeci hesabı değişiklik yapamaz.")
        return payload
    return _dep


def password_fingerprint(password_hash: str) -> str:
    return hashlib.sha256((password_hash or "").encode("utf-8")).hexdigest()[:12]


def create_password_reset_token(email: str, password_hash: str) -> str:
    payload = {
        "sub": email,
        "purpose": "password_reset",
        "pwd_fp": password_fingerprint(password_hash),
        "exp": datetime.utcnow() + timedelta(minutes=20),
    }
    return jwt.encode(payload, validate_jwt_secret(), algorithm=JWT_ALGORITHM)


def verify_password_reset_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, validate_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=400, detail="Password reset link expired. Please request a new one.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=400, detail="Invalid password reset link.")
    if payload.get("purpose") != "password_reset" or not payload.get("sub") or not payload.get("pwd_fp"):
        raise HTTPException(status_code=400, detail="Invalid password reset link.")
    return payload


def strip_shopify_url(value: str) -> str:
    return (
        (value or "")
        .strip()
        .lower()
        .replace("https://", "")
        .replace("http://", "")
        .replace("/admin", "")
        .split("/")[0]
    )


def verify_shopify_session_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    if not SHOPIFY_API_KEY or not SHOPIFY_API_SECRET:
        raise HTTPException(status_code=500, detail="Shopify app credentials are missing.")
    try:
        payload = jwt.decode(
            credentials.credentials,
            SHOPIFY_API_SECRET,
            algorithms=["HS256"],
            audience=SHOPIFY_API_KEY,
            leeway=10,
            options={"require": ["exp", "nbf", "aud", "iss", "dest"]},
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Shopify session token expired. Retry the request.")
    except jwt.ImmatureSignatureError:
        raise HTTPException(status_code=401, detail="Shopify session token is not active yet.")
    except jwt.InvalidAudienceError:
        raise HTTPException(status_code=401, detail="Shopify session token audience is invalid.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid Shopify session token.")

    dest_shop = normalize_shop_domain(strip_shopify_url(payload.get("dest", "")))
    iss_shop = normalize_shop_domain(strip_shopify_url(payload.get("iss", "")))
    if dest_shop != iss_shop:
        raise HTTPException(status_code=401, detail="Shopify session token shop mismatch.")

    payload["shop"] = dest_shop
    return payload


def normalize_shop_domain(shop: str) -> str:
    shop = (shop or "").strip().lower()
    admin_match = re.fullmatch(r"(?:https?://)?admin\.shopify\.com/store/([a-z0-9][a-z0-9-]*)(?:/[^?#]*)?(?:[?#].*)?", shop)
    if admin_match:
        return f"{admin_match.group(1)}.myshopify.com"
    shop = shop.replace("https://", "").replace("http://", "").split("/")[0]
    if shop and "." not in shop:
        shop = f"{shop}.myshopify.com"
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*\.myshopify\.com", shop or ""):
        raise HTTPException(status_code=400, detail="Enter a valid Shopify store domain.")
    return shop


def create_shopify_state(email: str, shop: str, mode: str = "user") -> str:
    payload = {
        "sub": email,
        "shop": shop,
        "mode": mode,
        "nonce": secrets.token_urlsafe(16),
        "exp": datetime.utcnow() + timedelta(minutes=SHOPIFY_STATE_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, validate_jwt_secret(), algorithm=JWT_ALGORITHM)


def verify_shopify_state(state: str, shop: str) -> dict:
    try:
        payload = jwt.decode(state, validate_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=400, detail="Shopify connection session expired. Try again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=400, detail="Invalid Shopify connection session.")
    if payload.get("shop") != shop:
        raise HTTPException(status_code=400, detail="Shopify store verification failed.")
    return payload


def normalize_store_url(store_url: str) -> str:
    value = (store_url or "").strip()
    if not value:
        raise HTTPException(status_code=400, detail="Enter your WooCommerce store URL.")
    if not re.match(r"^https?://", value, flags=re.IGNORECASE):
        value = f"https://{value}"
    value = value.rstrip("/")
    if not re.fullmatch(r"https?://[^/]+\S*", value, flags=re.IGNORECASE):
        raise HTTPException(status_code=400, detail="Enter a valid WooCommerce store URL.")
    return value


def verify_shopify_hmac(query_params: dict) -> bool:
    if not SHOPIFY_API_SECRET:
        return False
    provided_hmac = query_params.get("hmac", "")
    if not provided_hmac:
        return False
    params = []
    for key in sorted(query_params.keys()):
        if key in ("hmac", "signature"):
            continue
        params.append(f"{key}={query_params[key]}")
    message = "&".join(params)
    digest = hmac.new(SHOPIFY_API_SECRET.encode(), message.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, provided_hmac)


def verify_shopify_webhook(raw_body: bytes, hmac_header: str) -> bool:
    if not SHOPIFY_API_SECRET or not hmac_header:
        return False
    digest = hmac.new(SHOPIFY_API_SECRET.encode(), raw_body, hashlib.sha256).digest()
    computed = base64.b64encode(digest).decode()
    return hmac.compare_digest(computed, hmac_header)


def build_shopify_install_url(shop: str) -> str:
    shop_domain = normalize_shop_domain(shop)
    state = create_shopify_state(f"shopify:{shop_domain}", shop_domain, mode="embedded")
    redirect_uri = f"{BACKEND_PUBLIC_URL}/shopify/callback"
    params = {
        "client_id": SHOPIFY_API_KEY,
        "scope": SHOPIFY_SCOPES,
        "redirect_uri": redirect_uri,
        "state": state,
    }
    return f"https://{shop_domain}/admin/oauth/authorize?{urlencode(params, doseq=True)}"


def build_shopify_app_launch_url(shop: str, app_token: str, section: str = "", embedded: bool = True) -> str:
    params = {"shop": normalize_shop_domain(shop), "app_token": app_token}
    if section:
        params["section"] = section
    if embedded:
        params["embedded"] = "1"
    return f"{BACKEND_PUBLIC_URL}/shopify/app/launch?{urlencode(params)}"


def shopify_store_handle(shop: str) -> str:
    return normalize_shop_domain(shop).split(".myshopify.com")[0]


def build_shopify_app_pricing_url(shop: str) -> str:
    if not SHOPIFY_APP_PRICING_HANDLE:
        raise HTTPException(status_code=500, detail="SHOPIFY_APP_PRICING_HANDLE is missing.")
    return (
        f"https://admin.shopify.com/store/{quote(shopify_store_handle(shop))}"
        f"/charges/{quote(SHOPIFY_APP_PRICING_HANDLE)}/pricing_plans"
    )


PAID_PLANS = ("starter", "growth", "scale")


def plan_from_shopify_handle(value: str) -> str:
    normalized = (value or "").strip().lower()
    if "scale" in normalized:
        return "scale"
    if "growth" in normalized or "pro" in normalized:
        return "growth"
    if "starter" in normalized:
        return "starter"
    return ""


def shopify_billing_fallback_response(shop: str, app_token: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=409,
        content={
            "success": False,
            "detail": message,
        },
    )
def connected_shopify_stores(stores: list) -> list[dict]:
    if not isinstance(stores, list):
        return []
    return [
        store
        for store in stores
        if isinstance(store, dict)
        and store.get("platform") == "shopify"
        and store.get("status") == "connected"
    ]


def _shopify_billing_active(store: dict) -> bool:
    return store.get("billing_provider") == "shopify" and store.get("billing_status") == "active" and store.get("billing_plan") in PAID_PLANS


def active_shopify_billing_store(stores: list) -> Optional[dict]:
    """The store whose subscription covers the workspace: with several, the highest plan counts."""
    paid = [s for s in connected_shopify_stores(stores) if _shopify_billing_active(s)]
    return max(paid, key=lambda s: PLANS[s["billing_plan"]]["price"]) if paid else None


def _paid_shopify_plan(stores: list) -> str:
    return str((active_shopify_billing_store(stores) or {}).get("billing_plan") or "")


def normalize_plan_key(plan: str) -> str:
    p = (plan or "").strip().lower()
    if p == "pro":
        return "growth"
    return p if p in PLANS else "free"


def _billing_state_fast(email: str, user_row: dict) -> dict:
    try:
        return get_user_billing_state(email, user_row=user_row)
    except TypeError:
        return get_user_billing_state(email)


def get_user_billing_state(email: str, user_row: Optional[dict] = None) -> dict:
    db = get_supabase()
    if user_row is not None:
        user = user_row
    else:
        result = db.table("users").select("email,plan,stores").eq("email", email).execute()
        user = result.data[0] if result.data else {}
    stores = user.get("stores") or []
    if not isinstance(stores, list):
        stores = []

    shopify_stores = connected_shopify_stores(stores)
    active_shopify = active_shopify_billing_store(stores)
    plan = normalize_plan_key(user.get("plan", "free") if user else "free")
    if active_shopify:
        shopify_plan = normalize_plan_key(active_shopify.get("billing_plan", "free"))
        if shopify_plan != plan:
            db.table("users").update({"plan": shopify_plan}).eq("email", email).execute()
            plan = shopify_plan
    provider = "shopify" if active_shopify else ("stripe" if plan in PAID_PLANS else "none")
    billing_shop = active_shopify or (shopify_stores[0] if shopify_stores else None)

    pricing_url = ""
    if billing_shop:
        try:
            pricing_url = build_shopify_app_pricing_url(billing_shop.get("domain", ""))
        except Exception:
            pricing_url = ""

    return {
        "email": email,
        "plan": plan,
        "billing_provider": provider,
        "has_shopify_store": bool(shopify_stores),
        "shopify_billing_active": bool(active_shopify),
        "shopify_shop": (billing_shop or {}).get("domain", ""),
        "shopify_pricing_url": pricing_url,
        "source_of_truth": provider,
        "is_locked_to_shopify": bool(shopify_stores),
        "can_use_stripe_checkout": not bool(shopify_stores),
        "manage_url": pricing_url if billing_shop else "",
        "message": (
            "Plan is managed through Shopify Billing for this connected store."
            if active_shopify
            else (
                "This account has a connected Shopify store. Upgrade or change plans through Shopify to avoid duplicate billing."
                if shopify_stores
                else "Plan is managed through OPS web billing."
            )
        ),
    }


def exchange_shopify_id_token(shop: str, id_token: str) -> dict:
    if not SHOPIFY_API_KEY or not SHOPIFY_API_SECRET:
        raise HTTPException(status_code=500, detail="Shopify app credentials are missing.")
    claims = verify_shopify_session_token(HTTPAuthorizationCredentials(scheme="Bearer", credentials=id_token))
    if claims["shop"] != shop:
        raise HTTPException(status_code=401, detail="Shopify session token shop mismatch.")
    response = requests.post(
        f"https://{shop}/admin/oauth/access_token",
        data={
            "client_id": SHOPIFY_API_KEY,
            "client_secret": SHOPIFY_API_SECRET,
            "grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
            "subject_token": id_token,
            "subject_token_type": "urn:ietf:params:oauth:token-type:id_token",
            "requested_token_type": "urn:shopify:params:oauth:token-type:offline-access-token",
            "expiring": "1",
        },
        headers={"Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"},
        timeout=30,
    )
    response.raise_for_status()
    token_data = response.json()
    access_token = token_data.get("access_token")
    if not access_token:
        raise HTTPException(status_code=502, detail="Shopify token exchange did not return an access token.")
    return ensure_shopify_user(shop, access_token, token_data.get("scope", SHOPIFY_SCOPES), token_data)


def render_shopify_session_bootstrap(shop: str, locale: str = "") -> HTMLResponse:
    """Public shell: never disclose account data or mint a login from a shop name."""
    response = HTMLResponse(shopify_home.render_bootstrap(shop, SHOPIFY_API_KEY, locale))
    response.headers["Content-Security-Policy"] = f"frame-ancestors https://{shop} https://admin.shopify.com;"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.post("/shopify/app/bootstrap")
async def shopify_bootstrap(req: ShopifyConnectStartRequest, credentials: HTTPAuthorizationCredentials = Depends(security)):
    shop = normalize_shop_domain(req.shop)
    account = await run_in_threadpool(exchange_shopify_id_token, shop, credentials.credentials)
    session = create_shopify_embedded_token(account["email"], shop)
    return {"url": "/shopify/app?" + urlencode({"shop": shop, "session": session})}


def render_shopify_install_required(shop: str) -> HTMLResponse:
    install_url = build_shopify_install_url(shop)
    response = HTMLResponse(f"""
<!doctype html>
<html>
<head>
  <meta name="shopify-api-key" content="{SHOPIFY_API_KEY}">
  <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Connect OPS to Shopify</title>
  <style>
    body{{margin:0;background:radial-gradient(circle at 82% 4%,rgba(214,155,45,.14),transparent 32%),linear-gradient(180deg,#fffdf9,#f7f2e9);color:#11120d;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}}
    .wrap{{min-height:100vh;display:grid;place-items:center;padding:30px}}
    .card{{width:min(760px,100%);background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,250,243,.94));border:1px solid #e4d9c8;border-radius:30px;padding:38px;box-shadow:0 30px 88px rgba(24,22,15,.11);position:relative;overflow:hidden}}
    .card::after{{content:"";position:absolute;right:-80px;bottom:-110px;width:250px;height:250px;border-radius:50%;background:radial-gradient(circle,rgba(214,155,45,.18),transparent 68%)}}
    .k{{font-size:11px;font-weight:900;letter-spacing:.16em;text-transform:uppercase;color:#d69b2d;margin-bottom:14px;position:relative;z-index:1}}
    h1{{font-size:clamp(38px,5vw,60px);line-height:1;letter-spacing:-.06em;margin:0 0 16px;position:relative;z-index:1}}
    p{{color:#827969;line-height:1.7;font-size:15px;max-width:62ch;position:relative;z-index:1}}
    .chips{{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0;position:relative;z-index:1}}
    .chip{{border:1px solid #e4d9c8;background:#fff;border-radius:999px;padding:9px 11px;font-size:12px;font-weight:850;color:#827969}}
    a{{display:inline-flex;border-radius:15px;background:#11120d;color:#fff;padding:14px 18px;font-weight:850;text-decoration:none;margin-top:8px;box-shadow:0 18px 40px rgba(24,22,15,.16);position:relative;z-index:1}}
  </style>
</head>
<body>
  <div class="wrap">
    <section class="card">
      <div class="k">Secure Shopify install</div>
      <h1>Connect OPS to this store.</h1>
      <p>OPS needs read-only Shopify permission for {shop}. The Shopify approval screen will open now; after approval, OPS can sync orders, products, inventory, fulfillment, and location signals.</p>
      <div class="chips"><span class="chip">Read-only scopes</span><span class="chip">Live data labeled</span><span class="chip">Founder brief ready</span></div>
      <a href="{install_url}" target="_top">Open Shopify permission screen</a>
    </section>
  </div>
  <script>
    const url = {json.dumps(install_url)};
    if (window.top) window.top.location.href = url;
    else window.location.href = url;
  </script>
</body>
</html>
""")
    response.headers["Content-Security-Policy"] = f"frame-ancestors https://{shop} https://admin.shopify.com;"
    return response


def render_shopify_missing_shop() -> HTMLResponse:
    response = HTMLResponse(f"""
<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>OPS Intelligence for Shopify</title>
  <style>
    body{{margin:0;background:radial-gradient(circle at 82% 4%,rgba(214,155,45,.14),transparent 32%),linear-gradient(180deg,#fffdf9,#f7f2e9);color:#11120d;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased}}
    .wrap{{min-height:100vh;display:grid;place-items:center;padding:30px}}
    .card{{width:min(780px,100%);background:linear-gradient(180deg,rgba(255,255,255,.96),rgba(255,250,243,.94));border:1px solid #e4d9c8;border-radius:30px;padding:38px;box-shadow:0 30px 88px rgba(24,22,15,.11);position:relative;overflow:hidden}}
    .card::after{{content:"";position:absolute;right:-80px;bottom:-110px;width:250px;height:250px;border-radius:50%;background:radial-gradient(circle,rgba(214,155,45,.18),transparent 68%)}}
    .k{{font-size:11px;font-weight:900;letter-spacing:.16em;text-transform:uppercase;color:#d69b2d;margin-bottom:14px;position:relative;z-index:1}}
    h1{{font-size:clamp(38px,5vw,60px);line-height:1;letter-spacing:-.06em;margin:0 0 16px;position:relative;z-index:1}}
    p{{color:#827969;line-height:1.7;font-size:15px;max-width:62ch;position:relative;z-index:1}}
    a{{display:inline-flex;border-radius:15px;background:#11120d;color:#fff;padding:14px 18px;font-weight:850;text-decoration:none;margin-top:8px;box-shadow:0 18px 40px rgba(24,22,15,.16);position:relative;z-index:1}}
    code{{background:#fff;border:1px solid #e4d9c8;border-radius:10px;padding:3px 7px;color:#27251d}}
  </style>
</head>
<body>
  <div class="wrap">
    <section class="card">
      <div class="k">Shopify app URL ready</div>
      <h1>Open OPS from a Shopify store.</h1>
      <p>This endpoint is healthy, but Shopify did not provide a store context. Install or open OPS from Shopify Admin so the app can identify your store and sync live orders, products, inventory, fulfillment, and locations.</p>
      <a href="https://admin.shopify.com" target="_top">Open Shopify Admin</a>
    </section>
  </div>
</body>
</html>
""")
    response.headers["Content-Security-Policy"] = "frame-ancestors https://admin.shopify.com;"
    return response


def create_shopify_embedded_token(email: str, shop: str) -> str:
    payload = {
        "sub": email,
        "shop": shop,
        "purpose": "shopify_embedded",
        "exp": datetime.utcnow() + timedelta(minutes=30),
    }
    return jwt.encode(payload, validate_jwt_secret(), algorithm=JWT_ALGORITHM)


def verify_shopify_embedded_token(token: str, shop: str) -> dict:
    try:
        payload = jwt.decode(token, validate_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Shopify app session expired. Reopen OPS in Shopify.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid Shopify app session.")
    if payload.get("purpose") != "shopify_embedded" or payload.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Invalid Shopify app session.")
    return payload


def fetch_shop_profile(shop: str, access_token: str) -> dict:
    query = """
    query FetchShopProfile {
      shop {
        id
        name
        myshopifyDomain
        primaryDomain {
          url
        }
        currencyCode
      }
    }
    """
    response = requests.post(
        f"https://{shop}/admin/api/{SHOPIFY_API_VERSION}/graphql.json",
        headers={"X-Shopify-Access-Token": access_token, "Content-Type": "application/json"},
        json={"query": query},
        timeout=20,
    )
    response.raise_for_status()
    payload = response.json()
    if payload.get("errors"):
        return {}
    return ((payload.get("data") or {}).get("shop")) or {}


def find_shopify_store_by_domain(shop: str) -> Optional[dict]:
    db = get_supabase()
    result = db.table("users").select("email,name,plan,analyses_this_month,usage_period,last_analysis,stores").execute()
    for user in result.data or []:
        stores = user.get("stores") or []
        if not isinstance(stores, list):
            continue
        for store in stores:
            if (
                isinstance(store, dict)
                and store.get("platform") == "shopify"
                and store.get("status") == "connected"
                and store.get("domain") == shop
                and store.get("access_token")
            ):
                return {"user": user, "store": store}
    return None


def _open_store_account(db, email: str, name: str) -> None:
    if db.table("users").select("email").eq("email", email).execute().data:
        return
    db.table("users").insert({
        "email": email,
        "name": name,
        "password_hash": hash_password(secrets.token_urlsafe(24)),
        "plan": "free",
        "stores": [],
        "analyses_this_month": 0,
        "is_active": True,
    }).execute()


def ensure_shopify_user(shop: str, access_token: str, scope: str, token_data: Optional[dict] = None) -> dict:
    db = get_supabase()
    try:
        profile = fetch_shop_profile(shop, access_token)
    except requests.exceptions.RequestException:
        profile = {}

    connected = find_shopify_store_by_domain(shop)
    # A merchant-editable shop email is not proof of ownership of an OPS account.
    email = connected["user"]["email"] if connected else f"shopify-{shop}@ops.local"
    name = profile.get("name") or profile.get("shop_owner") or shop
    _open_store_account(db, email, name)

    safe_store = save_shopify_store(email, shop, access_token, scope, token_data)
    try:
        sync_shopify_active_subscription(email, shop, access_token)
    except Exception as exc:
        logger.warning("Shopify subscription sync on auth unavailable for %s: %s", shop, type(exc).__name__)
    return {"email": email, "name": name, "store": safe_store}


def _prune_expired_shopify_cache(ttl_seconds: float = 45.0) -> int:
    cache = globals().get("_LIVE_SHOPIFY_PROFIT_CACHE")
    if not isinstance(cache, dict) or not cache:
        return 0
    now_ts = time.time()
    removed = 0
    for key in list(cache.keys()):
        try:
            ts, _ = cache[key]
            if now_ts - float(ts) >= ttl_seconds:
                cache.pop(key, None)
                removed += 1
        except Exception:
            cache.pop(key, None)
            removed += 1
    return removed


def _sweep_customer_caches() -> int:
    """Drop store downloads that hold customer records, whether or not anybody asks for data again.

    A second below the 45 s promise, because the sweep itself runs once a second."""
    removed = _prune_expired_shopify_cache(44.0)
    now_ts = time.time()
    for key, entry in list(_LIVE_MARKETPLACE_CACHE.items()):
        if now_ts - entry[0] >= 299:
            _LIVE_MARKETPLACE_CACHE.pop(key, None)
            removed += 1
    return removed


def _customer_cache_sweeper(stop: threading.Event, every: float = 1.0) -> None:
    while not stop.wait(every):
        try:
            _sweep_customer_caches()
        except Exception as exc:
            logger.warning("Customer cache sweep failed: %s", type(exc).__name__)


@app.on_event("startup")
def _start_customer_cache_sweeper() -> None:
    # A thread of its own: a busy event loop must not delay the deletion.
    if not any(t.name == "customer-cache-sweeper" and t.is_alive() for t in threading.enumerate()):
        threading.Thread(target=_customer_cache_sweeper, args=(threading.Event(),), name="customer-cache-sweeper", daemon=True).start()


def _audit_pii_access(actor_email: str, shop_domain: str, action: str, record_count: int = 0) -> None:
    actor_hash = hashlib.sha256((actor_email or "").lower().strip().encode("utf-8")).hexdigest()[:12]
    logger.info(
        "AUDIT_DATA_ACCESS action=%s actor_ref=%s shop=%s records=%d",
        action,
        actor_hash,
        (shop_domain or "-").strip().lower(),
        int(record_count or 0),
    )


def _invalidate_shopify_cache(shop_domain: str = "", email: str = "") -> int:
    cache = globals().get("_LIVE_SHOPIFY_PROFIT_CACHE")
    if not isinstance(cache, dict) or not cache:
        return 0
    shop_norm = (shop_domain or "").strip().lower()
    email_norm = (email or "").strip().lower()
    removed = 0
    for key in list(cache.keys()):
        k_email, _, k_shop = key.partition("::")
        if shop_norm and email_norm:
            hit = (k_shop.lower() == shop_norm and k_email.lower() == email_norm)
        elif shop_norm:
            hit = (k_shop.lower() == shop_norm)
        elif email_norm:
            hit = (k_email.lower() == email_norm)
        else:
            hit = True
        if hit:
            cache.pop(key, None)
            removed += 1
    return removed


STORE_ELSEWHERE = "store_in_other_account"


def _store_elsewhere_text(lang: str, shop: str) -> str:
    return _in_language(
        lang,
        f"{shop} başka bir OPS hesabına bağlı. Bir mağaza tek hesapta durur. Buraya taşımak için Ayarlar > Mağaza Bağlantıları bölümünden kod oluştur ve mağazanın Shopify yönetimindeki OPS sayfasına yaz.",
        f"{shop} is connected to another OPS account. A store belongs to one account. To bring it here, create a code in Settings > Store Connections and enter it on the OPS page in that store's Shopify admin.",
        f"{shop} ist mit einem anderen OPS-Konto verbunden. Ein Shop gehört zu einem Konto. Erstellen Sie unter Einstellungen > Shop-Verbindungen einen Code und geben Sie ihn auf der OPS-Seite im Shopify-Admin dieses Shops ein.",
    )


def _refuse_second_account(db, email: str, shop: str, lang: str = "tr") -> None:
    if any(other != email for other in store_link.holders(db, shop)):
        raise HTTPException(status_code=409, detail=_store_elsewhere_text(lang, shop), headers={"X-OPS-Reason": STORE_ELSEWHERE})


def save_shopify_store(email: str, shop: str, access_token: str, scope: str, token_data: Optional[dict] = None) -> dict:
    db = get_supabase()
    user_result = db.table("users").select("plan,stores").eq("email", email).execute()
    if not user_result.data:
        raise HTTPException(status_code=404, detail="User not found.")

    user = user_result.data[0]
    stores = user.get("stores") or []
    if not isinstance(stores, list):
        stores = []
    if not store_already_connected(stores, "shopify", shop):
        _refuse_second_account(db, email, shop)
    ensure_store_slot_available(stores, user.get("plan", "free"), "shopify", shop, db=db, email=email)

    now = datetime.utcnow().isoformat()
    store_record = {
        "platform": "shopify",
        "domain": shop,
        "access_token": access_token,
        "scope": scope,
        "connected_at": now,
        "updated_at": now,
        "status": "connected",
    }
    if token_data:
        if token_data.get("refresh_token"):
            store_record["refresh_token"] = token_data["refresh_token"]
        for lifetime, expiry in (("expires_in", "token_expires_at"), ("refresh_token_expires_in", "refresh_token_expires_at")):
            if token_data.get(lifetime) is not None:
                store_record[expiry] = time.time() + float(token_data[lifetime])

    replaced = False
    for idx, store in enumerate(stores):
        if store.get("platform") == "shopify" and store.get("domain") == shop:
            store_record["connected_at"] = store.get("connected_at", now)
            if store.get("status") == "connected" and store.get("linked_at"):
                store_record["linked_at"] = store["linked_at"]
            if store.get("status") == "connected" and store.get("billing_status") == "active":
                for key in ("billing_provider", "billing_plan", "billing_status", "billing_pending_plan", "billing_updated_at"):
                    if store.get(key):
                        store_record[key] = store.get(key)
            stores[idx] = store_record
            replaced = True
            break
    if not replaced:
        stores.append(store_record)

    db.table("users").update({"stores": stores}).eq("email", email).execute()
    _invalidate_shopify_cache(shop_domain=shop, email=email)
    return public_store(store_record)


def refresh_shopify_store(email: str, store: dict) -> dict:
    """Cycle legacy tokens once; refresh expiring tokens before use."""
    # Callers pass the row they have just read. A token that is good for two more minutes needs no second read,
    # and no wait for the lock that another store's renewal may be holding.
    if store.get("access_token") and store.get("token_expires_at", 0) > time.time() + 120:
        return store
    with SHOPIFY_TOKEN_LOCK:
        rows = get_supabase().table("users").select("stores").eq("email", email).execute().data
        current = next((s for u in rows or [] for s in u.get("stores") or []
                        if s.get("platform") == "shopify" and s.get("domain") == store["domain"]), store)
        if current.get("token_expires_at", 0) > time.time() + 120:
            return current
        data = {"client_id": SHOPIFY_API_KEY, "client_secret": SHOPIFY_API_SECRET}
        if current.get("refresh_token"):
            data.update({"grant_type": "refresh_token", "refresh_token": current["refresh_token"]})
        else:
            data.update({"grant_type": "urn:ietf:params:oauth:grant-type:token-exchange",
                "subject_token": current["access_token"],
                "subject_token_type": "urn:shopify:params:oauth:token-type:offline-access-token",
                "requested_token_type": "urn:shopify:params:oauth:token-type:offline-access-token", "expiring": "1"})
        try:
            response = requests.post(f"https://{store['domain']}/admin/oauth/access_token", data=data, timeout=20)
            if response.status_code in (400, 401, 403):
                # If a legacy non-expiring offline token cannot be exchanged, verify if it still works directly on GraphQL.
                if not current.get("refresh_token") and not current.get("token_expires_at") and current.get("access_token"):
                    probe = requests.post(
                        f"https://{store['domain']}/admin/api/{SHOPIFY_API_VERSION}/graphql.json",
                        headers={"X-Shopify-Access-Token": current["access_token"], "Content-Type": "application/json"},
                        json={"query": "{ shop { id } }"},
                        timeout=15,
                    )
                    if probe.status_code == 200 and not (probe.json() or {}).get("errors"):
                        return current
                raise HTTPException(status_code=409, detail="Shopify authorization expired. Reconnect this store from Connections.")
            response.raise_for_status()
            tokens = response.json()
            if not tokens.get("access_token") or not tokens.get("refresh_token"):
                raise HTTPException(status_code=502, detail="Shopify did not return a renewable token. Reconnect the store.")
            save_shopify_store(email, store["domain"], tokens["access_token"], tokens.get("scope", current.get("scope", "")), tokens)
            return {**current, "access_token": tokens["access_token"], "refresh_token": tokens["refresh_token"],
                    "token_expires_at": time.time() + float(tokens.get("expires_in", 3600))}
        except requests.RequestException:
            raise HTTPException(status_code=502, detail="Shopify connection is temporarily unavailable. Please retry.")


def mark_shopify_billing(email: str, shop: str, plan: str, status: str = "active") -> None:
    if plan not in PAID_PLANS:
        raise HTTPException(status_code=400, detail="Invalid Shopify billing plan.")

    shop_domain = normalize_shop_domain(shop)
    db = get_supabase()
    result = db.table("users").select("stores").eq("email", email).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found.")

    stores = result.data[0].get("stores") or []
    if not isinstance(stores, list):
        stores = []

    now = datetime.utcnow().isoformat()
    for store in stores:
        if (
            isinstance(store, dict)
            and store.get("platform") == "shopify"
            and store.get("domain") == shop_domain
        ):
            store["billing_provider"] = "shopify"
            store["billing_plan"] = plan
            store["billing_status"] = status
            store["billing_updated_at"] = now
            store.pop("billing_pending_plan", None)
            break

    db.table("users").update({"plan": _paid_shopify_plan(stores) or plan, "stores": stores}).eq("email", email).execute()


def clear_shopify_billing(email: str, shop: str, status: str = "cancelled") -> None:
    shop_domain = normalize_shop_domain(shop)
    db = get_supabase()
    result = db.table("users").select("stores").eq("email", email).execute()
    if not result.data:
        return

    stores = result.data[0].get("stores") or []
    if not isinstance(stores, list):
        stores = []

    now = datetime.utcnow().isoformat()
    changed, paid_here = False, False
    for store in stores:
        if (
            isinstance(store, dict)
            and store.get("platform") == "shopify"
            and store.get("domain") == shop_domain
        ):
            paid_here = paid_here or _shopify_billing_active(store)
            store["billing_provider"] = "shopify"
            store["billing_status"] = status
            store["billing_updated_at"] = now
            store.pop("billing_pending_plan", None)
            changed = True

    if changed:
        next_plan = _paid_shopify_plan(stores)
        # A store that never paid through Shopify takes no plan away from a workspace that got it elsewhere.
        keeps = not next_plan and not paid_here and not email.endswith("@ops.local")
        db.table("users").update({"stores": stores, **({} if keeps else {"plan": next_plan or "free"})}).eq("email", email).execute()


def mark_shopify_billing_intent(email: str, shop: str, plan: str) -> None:
    if plan not in PAID_PLANS:
        raise HTTPException(status_code=400, detail="Invalid Shopify billing plan.")

    shop_domain = normalize_shop_domain(shop)
    db = get_supabase()
    result = db.table("users").select("stores").eq("email", email).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found.")

    stores = result.data[0].get("stores") or []
    if not isinstance(stores, list):
        stores = []

    now = datetime.utcnow().isoformat()
    for store in stores:
        if (
            isinstance(store, dict)
            and store.get("platform") == "shopify"
            and store.get("domain") == shop_domain
        ):
            store["billing_provider"] = "shopify"
            store["billing_pending_plan"] = plan
            store["billing_status"] = store.get("billing_status") or "pending"
            store["billing_updated_at"] = now
            break

    db.table("users").update({"stores": stores}).eq("email", email).execute()


def _plan_from_shopify_subscription(sub: dict) -> str:
    if not isinstance(sub, dict):
        return ""
    line_items = sub.get("lineItems") or []
    for item in line_items:
        if not isinstance(item, dict):
            continue
        details = ((item.get("plan") or {}).get("pricingDetails")) or {}
        if isinstance(details, dict):
            handle_plan = plan_from_shopify_handle(details.get("planHandle") or "")
            if handle_plan in PAID_PLANS:
                return handle_plan
    name_plan = plan_from_shopify_handle(sub.get("name") or "")
    if name_plan in PAID_PLANS:
        return name_plan
    for item in line_items:
        if not isinstance(item, dict):
            continue
        details = ((item.get("plan") or {}).get("pricingDetails")) or {}
        price = (details.get("price") or {}) if isinstance(details, dict) else {}
        try:
            amount = float(price.get("amount") or 0)
        except (TypeError, ValueError):
            amount = 0.0
        if amount > 0:
            if amount <= 25:
                return "starter"
            if amount <= 65:
                return "growth"
            return "scale"
    return ""


def _warn_if_price_differs(sub: dict, plan: str) -> None:
    """Shopify App Pricing is set in Shopify's own dashboard. A price other than the published one is worth knowing about."""
    for item in sub.get("lineItems") or []:
        details = ((item.get("plan") or {}).get("pricingDetails")) or {}
        price = details.get("price") or {}
        try:
            amount = float(price.get("amount"))
        except (TypeError, ValueError):
            continue
        if details.get("interval") == "EVERY_30_DAYS" and price.get("currencyCode") == "USD" and amount != PLANS[plan]["price"]:
            logger.warning("Shopify App Pricing charges %.2f USD for %s, the package catalogue says %s", amount, plan, PLANS[plan]["price"])


def sync_shopify_active_subscription(email: str, shop: str, access_token: str) -> str:
    """Verify current Shopify subscription state via Admin GraphQL without trusting return URLs."""
    if not access_token:
        return ""
    query = """
    query CurrentAppSubscriptions {
      currentAppInstallation {
        activeSubscriptions {
          id
          name
          status
          test
          currentPeriodEnd
          lineItems {
            id
            plan {
              pricingDetails {
                __typename
                ... on AppRecurringPricing {
                  interval
                  planHandle
                  price {
                    amount
                    currencyCode
                  }
                }
              }
            }
          }
        }
      }
    }
    """
    response = requests.post(
        f"https://{shop}/admin/api/{SHOPIFY_API_VERSION}/graphql.json",
        headers={"X-Shopify-Access-Token": access_token, "Content-Type": "application/json"},
        json={"query": query},
        timeout=15,
    )
    response.raise_for_status()
    body = response.json()
    if body.get("errors"):
        return ""
    subs = (((body.get("data") or {}).get("currentAppInstallation") or {}).get("activeSubscriptions")) or []
    for sub in subs:
        if not isinstance(sub, dict):
            continue
        if str(sub.get("status") or "").strip().upper() == "ACTIVE":
            plan = _plan_from_shopify_subscription(sub)
            if plan in PAID_PLANS:
                _warn_if_price_differs(sub, plan)
                mark_shopify_billing(email, shop, plan, "active")
                return plan
    clear_shopify_billing(email, shop, "inactive")
    return "free"


_SHOPIFY_BILLING_SYNC_CACHE: Dict[str, float] = {}
SHOPIFY_BILLING_SYNC_TTL_SECONDS = 45.0


def sync_user_shopify_billing(email: str, user_row: Optional[dict] = None, force: bool = False) -> Optional[dict]:
    """Refresh active Shopify subscription state from Admin GraphQL when connected."""
    db = get_supabase()
    row = user_row
    if ops_demo.is_demo_email(email):
        return row  # a sample store has no Shopify subscription to look up
    if row is None:
        res = db.table("users").select("email,name,plan,analyses_this_month,usage_period,bonus_used_this_month,last_analysis,stores,bonus_analyses,referral_code,referred_by").eq("email", email).execute()
        row = res.data[0] if res.data else None
    if not row:
        return row
    stores = row.get("stores") or []
    shopify_stores = connected_shopify_stores(stores)
    if not shopify_stores:
        return row
    cache_key = (email or "").lower().strip()
    now = time.time()
    if not force and cache_key:
        with SHOPIFY_TOKEN_LOCK:
            last_sync = _SHOPIFY_BILLING_SYNC_CACHE.get(cache_key, 0.0)
            if now - last_sync < SHOPIFY_BILLING_SYNC_TTL_SECONDS:
                return row
    synced_any = False
    try:
        for store in shopify_stores:
            tok = store.get("access_token") or ""
            if not tok:
                continue
            try:
                refreshed = refresh_shopify_store(email, store)
                tok = (refreshed or {}).get("access_token") or tok
            except Exception:
                pass
            try:
                sync_shopify_active_subscription(email, store["domain"], tok)
                synced_any = True
            except Exception as exc:
                logger.warning("Shopify subscription sync skipped for %s: %s", store.get("domain"), type(exc).__name__)
    finally:
        if cache_key:
            with SHOPIFY_TOKEN_LOCK:
                _SHOPIFY_BILLING_SYNC_CACHE[cache_key] = time.time()
    if synced_any:
        try:
            fresh = db.table("users").select("email,name,plan,analyses_this_month,usage_period,bonus_used_this_month,last_analysis,stores,bonus_analyses,referral_code,referred_by").eq("email", email).execute()
            if fresh.data:
                return fresh.data[0]
        except Exception:
            try:
                fresh = db.table("users").select("email,name,plan,analyses_this_month,stores").eq("email", email).execute()
                if fresh.data:
                    return fresh.data[0]
            except Exception:
                pass
    return row


def connected_store_count(stores: list, platform: str = "shopify") -> int:
    if not isinstance(stores, list):
        return 0
    return sum(
        1
        for store in stores
        if isinstance(store, dict)
        and store.get("platform") == platform
        and store.get("status") == "connected"
    )


def store_already_connected(stores: list, platform: str, domain: str) -> bool:
    if not isinstance(stores, list):
        return False
    return any(
        isinstance(store, dict)
        and store.get("platform") == platform
        and store.get("domain") == domain
        and store.get("status") == "connected"
        for store in stores
    )


def connected_marketplace_count(db, email: str) -> int:
    try:
        rows = (
            db.table("marketplace_connections")
            .select("id,channel")
            .eq("user_email", (email or "").lower().strip())
            .execute()
            .data
            or []
        )
        return sum(1 for r in rows if isinstance(r, dict) and r.get("channel"))
    except Exception:
        return 0


def ensure_store_slot_available(stores: list, plan_key: str, platform: str, domain: str, db=None, email: str = "") -> None:
    if store_already_connected(stores, platform, domain):
        return
    plan = PLANS.get(plan_key or "free", PLANS["free"])
    max_stores = int(plan.get("max_stores", 1))
    used = connected_store_count(stores, platform)
    if db is not None and email:
        used += connected_marketplace_count(db, email)
    if used >= max_stores:
        raise HTTPException(
            status_code=402,
            detail=(
                f"Kanal / mağaza limiti doldu ({used}/{max_stores} · {plan.get('name', plan_key)} plan). "
                "İstediğiniz mağaza veya pazaryerini özgürce seçebilirsiniz; daha fazla kanal eklemek için paketinizi yükseltin."
            ),
        )


def disconnect_shopify_store(shop: str) -> None:
    _invalidate_shopify_cache(shop_domain=shop)
    for key in [k for k in list(_WEB_SHOP_OPEN) if k[1] == shop]:
        _WEB_SHOP_OPEN.pop(key, None)  # sessions opened from this store end now
    db = get_supabase()
    result = db.table("users").select("email,stores").execute()
    for user in result.data or []:
        stores = user.get("stores") or []
        if not isinstance(stores, list):
            continue
        changed, paid_here = False, False
        for store in stores:
            if isinstance(store, dict) and store.get("platform") == "shopify" and store.get("domain") == shop:
                paid_here = paid_here or _shopify_billing_active(store)
                store["status"] = "uninstalled"
                store["billing_status"] = "cancelled"
                store.pop("billing_pending_plan", None)
                for key in ("access_token", "refresh_token", "token_expires_at", "refresh_token_expires_at"):
                    store.pop(key, None)
                store["updated_at"] = datetime.utcnow().isoformat()
                changed = True
        if changed:
            next_plan = _paid_shopify_plan(stores)
            keeps = not next_plan and not paid_here and not str(user["email"]).endswith("@ops.local")
            db.table("users").update({"stores": stores, **({} if keeps else {"plan": next_plan or "free"})}).eq("email", user["email"]).execute()


def shopify_app_installed_again(email: str, store: dict) -> bool:
    """True when the merchant came back before shop/redact arrived: a live access token proves it, a status does not."""
    if store.get("status") != "connected" or not store.get("access_token"):
        return False
    try:
        token = refresh_shopify_store(email, store)["access_token"]
        response = requests.post(
            f"https://{store['domain']}/admin/api/{SHOPIFY_API_VERSION}/graphql.json",
            headers={"X-Shopify-Access-Token": token, "Content-Type": "application/json"},
            json={"query": "{ shop { id } }"},
            timeout=10,
        )
    except HTTPException as exc:
        if exc.status_code == 409:  # Shopify no longer accepts the store's tokens
            return False
        raise
    except requests.RequestException:
        raise HTTPException(status_code=503, detail="Shopify could not be asked. Please retry.")
    if response.status_code == 200:
        return True
    # A blocked network, a limit or an outage says nothing about the install. Shopify sends the request again after an error.
    if response.status_code in (403, 429) or response.status_code >= 500:
        raise HTTPException(status_code=503, detail="Shopify could not be asked. Please retry.")
    return False


def redact_shopify_store_data(shop: str) -> int:
    db = get_supabase()
    for account in shop_redaction.accounts_with(db, shop):
        for store in account.get("stores") or []:
            if isinstance(store, dict) and store.get("domain") == shop and store.get("platform") == "shopify":
                if shopify_app_installed_again(account["email"], store):
                    logger.info("shop/redact skipped: the app is installed again")
                    return 0
    return shop_redaction.redact_store(db, shop)


def parse_shopify_webhook_json(raw_body: bytes) -> dict:
    try:
        payload = json.loads(raw_body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        payload = {}
    return payload if isinstance(payload, dict) else {}


def shop_domain_from_privacy_payload(payload: dict, request: Request) -> str:
    shop = (
        payload.get("shop_domain")
        or payload.get("shop")
        or request.headers.get("X-Shopify-Shop-Domain", "")
    )
    return normalize_shop_domain(shop)


def get_connected_shop(email: str, requested_shop: Optional[str] = None) -> Optional[dict]:
    db = get_supabase()
    result = db.table("users").select("stores").eq("email", email).execute()
    if not result.data:
        return None
    stores = result.data[0].get("stores") or []
    if not isinstance(stores, list):
        return None
    requested = normalize_shop_domain(requested_shop) if requested_shop else None
    for store in stores:
        if store.get("platform") != "shopify" or store.get("status") != "connected":
            continue
        if requested and store.get("domain") != requested:
            continue
        if store.get("access_token"):
            return refresh_shopify_store(email, store)
    return None


def set_user_plan(email: str, plan: str) -> None:
    if plan not in PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan.")
    db = get_supabase()
    db.table("users").update({"plan": plan}).eq("email", email).execute()


def _utc(stamp: Any) -> str:
    """Stored times are UTC, older ones without saying so. A browser reads such a time as local time."""
    text = str(stamp or "")
    return text + "Z" if "T" in text and not re.search(r"(Z|[+-]\d\d:?\d\d)$", text) else text


def public_store(store: dict) -> dict:
    scope_str = str(store.get("scope") or "")
    scopes = {s.strip() for s in scope_str.split(",") if s.strip()}
    status = str(store.get("status") or "connected")
    has_cust_scope = "read_customers" in scopes
    has_ord_scope = "read_orders" in scopes
    has_prod_scope = "read_products" in scopes
    cust_auth_ok = bool(store.get("customers_auth_ok", has_cust_scope))
    needs_reauth = (status != "connected") or (not has_cust_scope) or (not cust_auth_ok)
    if status != "connected":
        health_pct = 0
    else:
        checks = [has_ord_scope, has_prod_scope, has_cust_scope and cust_auth_ok]
        health_pct = int(round((sum(1 for x in checks if x) / len(checks)) * 100))
    return {
        "platform": store.get("platform", "shopify"),
        "domain": store.get("domain", ""),
        "scope": scope_str,
        "connected_at": _utc(store.get("connected_at")),
        "updated_at": _utc(store.get("updated_at")),
        "last_synced_at": _utc(store.get("last_synced_at")),  # never the time the connection was saved: that is not a read
        "status": status,
        "needs_reauth": needs_reauth,
        "has_customer_scope": has_cust_scope,
        "has_orders_scope": has_ord_scope,
        "has_products_scope": has_prod_scope,
        "customers_auth_ok": cust_auth_ok,
        "connection_health_pct": health_pct,
        "billing_provider": store.get("billing_provider", ""),
        "billing_plan": store.get("billing_plan", ""),
        "billing_status": store.get("billing_status", ""),
        "linked_at": store.get("linked_at", ""),
    }


def build_daily_revenue_points(report: dict) -> list[dict]:
    series = ((report.get("revenue") or {}).get("daily_revenue_series"))
    if series is None:
        return []
    points = []
    try:
        for day, amount in series.items():
            label = day.isoformat() if hasattr(day, "isoformat") else str(day)
            points.append({
                "date": label,
                "revenue": round(float(amount or 0), 2),
            })
    except Exception:
        return []
    return points


def build_metrics_payload(report: dict) -> dict:
    ft = report.get("fulfillment_time", {}) or {}
    rev = report.get("revenue", {}) or {}
    inv = report.get("inventory", {}) or {}
    inventory_details = inv.get("details")
    inventory_products = inventory_details.to_dict("records") if hasattr(inventory_details, "to_dict") else []
    for product in inventory_products:
        product["current_stock"] = product.get("inventory", 0)
    return {
        "fulfillment": {
            "mean": ft.get("mean", 0),
            "median": ft.get("median", 0),
            "p95": ft.get("p95", 0),
            "over72h": ft.get("orders_over_72h", 0),
            "status": ft.get("status", "Unknown"),
            "total": ft.get("total_fulfilled", 0),
        },
        "revenue": {
            "total": rev.get("total_revenue", 0),
            "orders": rev.get("total_orders", 0),
            "aov": rev.get("aov", 0),
            "cancel_rate": rev.get("cancellation_rate", 0),
            "refund_rate": rev.get("refund_rate", 0),
        },
        "inventory": {
            "avg_turnover": inv.get("avg_turnover", 0),
            "critical_count": len(inv["critical_items"]) if inv.get("critical_items") is not None else 0,
            "products": inventory_products,
        },
    }


def find_upload_column(df: pd.DataFrame, candidates: list[str]) -> Optional[str]:
    normalized = {
        re.sub(r"[^a-z0-9]+", "", str(col).lower()): col
        for col in df.columns
    }
    for candidate in candidates:
        key = re.sub(r"[^a-z0-9]+", "", candidate.lower())
        if key in normalized:
            return normalized[key]
    for key, col in normalized.items():
        if any(re.sub(r"[^a-z0-9]+", "", c.lower()) in key for c in candidates):
            return col
    return None


def read_upload_dataframe(filename: str, content: bytes) -> pd.DataFrame:
    if filename.lower().endswith(".csv"):
        return pd.read_csv(io.BytesIO(content))
    return pd.read_excel(io.BytesIO(content))


def build_report_from_upload(df: pd.DataFrame, platform: str, filename: str) -> dict:
    if df.empty:
        raise HTTPException(status_code=400, detail="The uploaded file has no rows.")

    df = df.copy()
    df.columns = [str(c).strip() for c in df.columns]

    id_col = find_upload_column(df, ["order_id", "order id", "order", "name", "order number", "amazon order id", "etsy order id"])
    date_col = find_upload_column(df, ["created_at", "created at", "date", "order date", "purchase date", "paid at"])
    fulfilled_col = find_upload_column(df, ["fulfilled_at", "fulfilled at", "shipped at", "shipment date", "dispatch date"])
    status_col = find_upload_column(df, ["fulfillment_status", "fulfillment status", "status", "order status"])
    total_col = find_upload_column(df, ["total_price", "total price", "total", "order total", "amount", "revenue", "sales", "gross sales"])
    qty_col = find_upload_column(df, ["item_count", "item count", "quantity", "qty", "items"])
    email_col = find_upload_column(df, ["customer_email", "customer email", "email", "buyer email"])
    product_col = find_upload_column(df, ["product_title", "product title", "product", "item name", "title", "sku title"])
    sku_col = find_upload_column(df, ["sku", "seller sku", "merchant sku"])
    inventory_col = find_upload_column(df, ["inventory", "stock", "current stock", "quantity available"])
    price_col = find_upload_column(df, ["price", "item price", "unit price"])
    category_col = find_upload_column(df, ["category", "product type", "type"])

    if not total_col:
        raise HTTPException(status_code=400, detail="Could not find a revenue/total column in the uploaded file.")

    order_ids = df[id_col].astype(str) if id_col else pd.Series([f"upload-{i+1}" for i in range(len(df))])
    created = pd.to_datetime(df[date_col], utc=True, errors="coerce") if date_col else pd.Series(pd.Timestamp.utcnow(), index=df.index)
    created = created.fillna(pd.Timestamp.utcnow())
    fulfilled = pd.to_datetime(df[fulfilled_col], utc=True, errors="coerce") if fulfilled_col else created + pd.to_timedelta(36, unit="h")

    status_raw = df[status_col].astype(str).str.lower() if status_col else pd.Series("fulfilled", index=df.index)
    fulfillment_status = np.where(
        status_raw.str.contains("cancel", na=False),
        "cancelled",
        np.where(status_raw.str.contains("refund|return", na=False), "refunded", "fulfilled"),
    )

    totals = pd.to_numeric(
        df[total_col].astype(str).str.replace(r"[^0-9,.-]", "", regex=True).str.replace(",", ".", regex=False),
        errors="coerce",
    ).fillna(0)
    qty = pd.to_numeric(df[qty_col], errors="coerce").fillna(1).clip(lower=1).astype(int) if qty_col else pd.Series(1, index=df.index)
    product_titles = df[product_col].fillna("Uploaded product").astype(str) if product_col else pd.Series("Uploaded product", index=df.index)
    skus = df[sku_col].fillna("").astype(str) if sku_col else pd.Series("", index=df.index)
    emails = df[email_col].fillna("").astype(str) if email_col else pd.Series("", index=df.index)

    line_items = []
    for idx in df.index:
        line_items.append([{
            "title": product_titles.loc[idx],
            "sku": skus.loc[idx],
            "quantity": int(qty.loc[idx] or 1),
        }])

    orders_df = pd.DataFrame({
        "order_id": order_ids,
        "created_at": created,
        "fulfilled_at": fulfilled,
        "fulfillment_status": fulfillment_status,
        "total_price": totals,
        "item_count": qty,
        "customer_email": emails,
        "product_title": product_titles,
        "line_items": line_items,
    })

    grouped = pd.DataFrame({
        "title": product_titles,
        "sku": skus,
        "price": pd.to_numeric(df[price_col], errors="coerce") if price_col else totals / qty.replace(0, 1),
        "inventory": pd.to_numeric(df[inventory_col], errors="coerce") if inventory_col else pd.Series(50, index=df.index),
        "category": df[category_col].fillna("Uploaded").astype(str) if category_col else pd.Series(platform.title(), index=df.index),
    }).groupby(["title", "sku"], dropna=False).agg({
        "price": "mean",
        "inventory": "max",
        "category": "first",
    }).reset_index()

    if grouped.empty:
        grouped = pd.DataFrame([{"title": "Uploaded product", "sku": "", "price": float(totals.mean() or 0), "inventory": 50, "category": platform.title()}])

    products_df = grouped.reset_index().rename(columns={"index": "product_id"})
    products_df["product_id"] = products_df["product_id"] + 1
    products_df["variant_id"] = products_df["product_id"]
    products_df["price"] = pd.to_numeric(products_df["price"], errors="coerce").fillna(0)
    products_df["cost"] = (pd.to_numeric(products_df["price"], errors="coerce").fillna(0) * 0.55).round(2)
    products_df["inventory"] = pd.to_numeric(products_df["inventory"], errors="coerce").fillna(0).astype(int)
    products_df["created_at"] = pd.Timestamp.utcnow()
    products_df["margin_pct"] = np.where(products_df["price"] > 0, ((products_df["price"] - products_df["cost"]) / products_df["price"] * 100).round(1), 0)

    engine = MetricsEngine(orders_df, products_df)
    report = engine.full_report()
    report["orders_df"] = orders_df
    report["products_df"] = products_df
    report["source_platform"] = platform
    report["source_mode"] = "upload"
    report["upload_filename"] = filename
    report["record_counts"] = {"orders": int(len(orders_df)), "products": int(len(products_df))}
    return report


# ─────────────────────────────────────────────
# PLAN TANIMLARI
# ─────────────────────────────────────────────

PLANS = plans.PLANS  # prices, limits and package texts live in plans.js


def reconcile_sandbox_growth(shop: str, connected: dict) -> bool:
    """Verify Growth on the owner's development store; never touch other accounts."""
    if os.environ.get("SHOPIFY_PARTNER_SANDBOX_ENABLED", "").lower() != "true":
        return False
    test_shop = "ops-intelligence.myshopify.com"
    test_email = f"shopify-{test_shop}@ops.local"
    if shop != test_shop or connected.get("user", {}).get("email") != test_email:
        return False
    stores = connected["user"].get("stores") or []
    if len(stores) != 1 or stores[0].get("domain") != test_shop:
        return False
    from shopify_partner import fetch_current_subscription, confirmed_plan
    subscription = fetch_current_subscription(
        os.environ.get("SHOPIFY_PARTNER_ID", ""),
        os.environ.get("SHOPIFY_PARTNER_ACCESS_TOKEN", ""),
        os.environ.get("SHOPIFY_PARTNER_APP_ID", ""),
        "gid://shopify/Shop/83279642866",
    )
    plan = confirmed_plan(subscription, {"growth": "growth"})
    store = dict(stores[0])
    if plan == "free":
        # Only undo the test entitlement created by this sandbox check.
        if connected["user"].get("plan") != "growth" or store.get("billing_plan") != "growth" or store.get("billing_provider") != "shopify":
            return False
        store["billing_status"] = "inactive"
        get_supabase().table("users").update({"plan": "free", "stores": [store]}).eq("email", test_email).execute()
        return True
    if plan != "growth":
        return False
    if connected["user"].get("plan") == "growth" and store.get("billing_plan") == "growth" and store.get("billing_status") == "active":
        return True
    store.update({"billing_provider": "shopify", "billing_plan": "growth", "billing_status": "active"})
    store.pop("billing_pending_plan", None)
    get_supabase().table("users").update({"plan": "growth", "stores": [store]}).eq("email", test_email).execute()
    return True


def analysis_limit_for_plan(plan: dict) -> int:
    return max(1, int(plan.get("analyses") or 0))


def referral_code_for_email(email: str) -> str:
    clean = (email or "").lower().strip()
    return "OPS-" + hashlib.sha256(clean.encode("utf-8")).hexdigest()[:6].upper()


def grant_bonus_analyses(email: str, delta: int, reason: str, key: str, note: str = "") -> dict:
    """Credits outside the community budget: invitations, gifts and corrections by the OPS team. Once per key.
    Raises when nothing was stored, so that the caller does not confirm a credit that does not exist."""
    return ops_credit.grant(get_supabase(), email, int(delta), reason, key, note=note, limited=False)


def _reserve_analysis(db: Any, email: str, plan_key: str, plan: dict, kind: str, request_id: Optional[str] = "") -> dict:
    """Take the analysis right before any work or AI cost. The caller finishes it with done=True or done=False."""
    right = ops_credit.reserve_analysis(db, email, analysis_limit_for_plan(plan), kind, str(request_id or "")[:80])
    if right["status"] == "no_account":
        raise HTTPException(status_code=404, detail="User not found.")
    if right["status"] == "denied":
        raise HTTPException(status_code=429, detail=f"Monthly analysis limit reached ({right['used']}/{right['limit']}). Current plan: {plan_key}.")
    if right["status"] != "reserved":
        raise HTTPException(status_code=409, detail="This analysis was already started. It was not counted twice.")
    return right


RIGHTS_COLUMNS = "plan,analyses_this_month,usage_period,bonus_used_this_month,last_analysis,bonus_analyses"


def analysis_rights(user: dict) -> dict:
    """This month's analyses of one account: what the plan gives, what is used and what can still start."""
    plan_key = user.get("plan") if user.get("plan") in PLANS else "free"
    month, bonus = ops_credit.month_usage(user), int(user.get("bonus_analyses") or 0)
    plan_limit = analysis_limit_for_plan(PLANS[plan_key])
    plan_used = max(0, month["used"] - month["bonus_used"])
    plan_left = max(0, plan_limit - plan_used)
    return {"plan": plan_key, "plan_name": PLANS[plan_key]["name"], "plan_limit": plan_limit, "plan_used": plan_used, "plan_left": plan_left,
            "bonus_left": bonus, "bonus_used": month["bonus_used"], "used": month["used"], "left": plan_left + bonus}


def _paid_ai_open(email: str) -> bool:
    """Paid AI helpers cost no analysis, but they pause once every analysis of the month is used.
    An account that cannot be read stays under the hourly ceiling of _guard_ai_usage."""
    try:
        rows = get_supabase().table("users").select(RIGHTS_COLUMNS).eq("email", (email or "").lower().strip()).limit(1).execute().data
        return not rows or analysis_rights(rows[0])["left"] > 0
    except Exception as exc:
        logger.warning("Analysis rights could not be read: %s", type(exc).__name__)
        return True


def _in_language(lang: str, tr: str, en: str, de: str) -> str:
    code = (lang or "tr").lower()[:2]
    return {"en": en, "de": de}.get(code, tr)


def _ai_paused_text(lang: str) -> str:
    return _in_language(
        lang,
        "Bu ayki analiz hakların bitti. Yapay zekâ yardımcıları ayın 1'inde yeniden açılır; rakamların, verilerin ve raporların açık kalır.",
        "Your analyses for this month are used up. The AI helpers open again on the 1st; your figures, data and reports stay open.",
        "Ihre Analysen für diesen Monat sind aufgebraucht. Die KI-Helfer öffnen am 1. wieder; Zahlen, Daten und Berichte bleiben offen.",
    )


async def _timed(stage: str, work: Callable, *args: Any) -> Any:
    """Run slow work beside the event loop and log how long it took: the stage and the seconds, nothing about the store."""
    analysis_steps.reached(stage)
    started = time.monotonic()
    try:
        return await run_in_threadpool(work, *args)
    finally:
        logger.info("ANALYSIS_TIMING stage=%s seconds=%.2f", stage, time.monotonic() - started)


async def _analyse_with_ai(report: dict, plan: dict, language: str, email: str, *, paid: bool = True) -> tuple[dict, bool]:
    """The one way an analysis is written. Answers with the result and with whether the paid AI was due but did not deliver:
    then OPS's own rules wrote the analysis and the caller gives the right back."""
    key = os.environ.get("OPENAI_API_KEY", "")
    if paid and key and plan.get("ai"):
        # Failed attempts give the right back, so they need a ceiling of their own.
        if await run_in_threadpool(ops_hq_v2.take_usage_slots, _limits_db(), [(f"analysis:{email}", 60)]):
            result = await _timed("ai", AIAnalysisEngine(AIConfig(api_key=key, use_mock_ai=False, language=language)).analyze, report)
            if result.get("success") and "analysis" in result:
                return result, False
        return await run_in_threadpool(AIAnalysisEngine(AIConfig(use_mock_ai=True, language=language)).analyze, report), True
    return await run_in_threadpool(AIAnalysisEngine(AIConfig(use_mock_ai=True, language=language)).analyze, report), False


async def _with_analysis_right(db: Any, email: str, plan_key: str, plan: dict, kind: str, request_id: Optional[str], language: str, work: Callable) -> dict:
    """Take the right, do the work, and give the right back when the work or the AI in it fails."""
    right = _reserve_analysis(db, email, plan_key, plan, kind, request_id)
    try:
        with analysis_steps.run(email, request_id):
            result = await work()
    except Exception:
        ops_credit.finish_analysis(db, email, right["id"], done=False)
        raise
    ai_failed = bool(result.pop("ai_failed", False))
    ops_credit.finish_analysis(db, email, right["id"], done=not ai_failed)
    result["counted"] = not ai_failed
    if ai_failed:
        result["warning"] = _ai_failed_text(language)
    return result


def _ai_failed_text(lang: str) -> str:
    return _in_language(
        lang,
        "Yapay zekâ yanıt vermedi. Bu sonucu OPS kendi kurallarıyla hesapladı, analiz hakkın iade edildi.",
        "The AI did not answer. OPS calculated this result with its own rules and gave your analysis back.",
        "Die KI hat nicht geantwortet. OPS hat dieses Ergebnis mit eigenen Regeln berechnet und Ihre Analyse zurückgegeben.",
    )


async def send_subscription_welcome_email(to_email: str, name: str, plan_key: str, ref_code: str = "") -> bool:
    clean_email = (to_email or "").lower().strip()
    if not clean_email or "@" not in clean_email or clean_email.endswith("@ops.local"):
        return False
    code = ref_code or referral_code_for_email(clean_email)
    plan_title = (plan_key or "Starter").strip().capitalize()
    first_name = (name or "Değerli Kurucumuz").strip().split()[0]
    share_url = f"{FRONTEND_PUBLIC_URL}/app.html?auth=register&ref={quote(code)}"
    def _n(key: str, field: str) -> int:
        return PLANS[key][field]
    perks = {
        "starter": [f"{_n('starter', 'max_stores')} mağaza veya pazaryeri (Shopify, Trendyol, Amazon, Etsy, Hepsiburada vb.)", "Günlük AI yönetici özeti", f"Aylık {_n('starter', 'analyses')} canlı mağaza analizi"],
        "growth": [f"{_n('growth', 'max_stores')} mağaza / pazaryeri bir arada · Aylık {_n('growth', 'analyses')} canlı analiz", "Kanal Kârlılık Arbitrajı, Komisyon & İndirim Başabaş Simülatörü", "AI Müşteri Segmentasyonu & HTML Kampanya Taslakları", "30 Günlük Tahmin & AI Yönetici Rapor Özeti"],
        "scale": [f"{_n('scale', 'max_stores')} mağaza/ülke bağlantısı · Yüksek hacim ({_n('scale', 'analyses')} analiz/ay)", "Muhasebeci / Ekip Salt-Okunur Erişim Daveti", "AI Reklam Bütçesi, Kanal & ROAS Koçu", "İade & Kargo Zararı Radarı + Öncelikli Destek"],
    }.get((plan_key or "").lower(), ["Canlı çalışma alanı ve AI araçları", "PDF & Excel raporları"])
    perks_html = "".join(f"<li style='margin:6px 0;color:#2c2a25'>{p}</li>" for p in perks)
    html = f"""<!doctype html>
<html>
<body style="margin:0;padding:28px 16px;background:#fbfaf7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#171510">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e4ddd2;border-radius:18px;overflow:hidden;box-shadow:0 18px 45px rgba(68,53,27,.08)">
    <div style="padding:24px 28px 18px;border-bottom:1px solid #f0ebe1;background:#fff">
      <img src="https://opsintelligence.org/ops-logo-dark.png" alt="OPS Intelligence" width="112" style="display:block;height:auto;border:0">
    </div>
    <div style="padding:28px">
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#9a702a;font-weight:700;margin-bottom:8px">OPS INTELLIGENCE · HOŞ GELDİNİZ</div>
      <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;color:#171510">Aramıza hoş geldiniz, {first_name}!</h1>
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#5c5447">
        <strong>{plan_title}</strong> aboneliğiniz başarıyla etkinleştirildi. Çalışma alanınızdaki tüm yapay zekâ ve operasyon araçları artık kullanımınıza açık.
      </p>
      <div style="background:#faf7f0;border:1px solid #e7dcc5;border-radius:12px;padding:16px 18px;margin-bottom:20px">
        <strong style="display:block;font-size:13px;color:#171510;margin-bottom:8px">{plan_title} Planınızda Açılan Özellikler:</strong>
        <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.55">{perks_html}</ul>
      </div>
      <div style="background:#171611;color:#fff;border-radius:12px;padding:18px;margin-bottom:22px">
        <div style="font-size:11px;letter-spacing:1.3px;text-transform:uppercase;color:#e8b84b;font-weight:700;margin-bottom:6px">ARKADAŞINI DAVET ET · ÖDÜL KAZAN</div>
        <p style="margin:0 0 10px;font-size:13.5px;line-height:1.55;color:#dfd7c8">
          Kişisel davet kodunuzla (<strong style="color:#fff">{code}</strong>) katılan her arkadaşınız ilk ayında <strong>%20 indirim</strong> kazanır, siz de hesabınıza <strong>+15 ek mağaza analizi</strong> alırsınız.
        </p>
        <div style="font-size:12px;color:#d6c295;word-break:break-all">{share_url}</div>
      </div>
      <a href="{FRONTEND_PUBLIC_URL}/app.html" style="display:inline-block;padding:13px 24px;border-radius:10px;background:#e8b84b;color:#171510;font-weight:700;font-size:14px;text-decoration:none">Çalışma Alanını Aç →</a>
    </div>
    <div style="padding:16px 28px;background:#f8f6f1;border-top:1px solid #eee8dd;font-size:12px;color:#8a8071">
      Sorularınız için <a href="mailto:info@opsintelligence.org" style="color:#8a6121">info@opsintelligence.org</a> adresinden bize ulaşabilirsiniz.
    </div>
  </div>
</body>
</html>"""
    return await send_email(clean_email, f"OPS Intelligence {plan_title} Planınıza Hoş Geldiniz!", html)


# ─────────────────────────────────────────────
# AUTH ENDPOINTLERİ
# ─────────────────────────────────────────────

@app.post("/auth/register")
def register(req: RegisterRequest):
    validate_strong_password(req.password)
    db = get_supabase()
    email = req.email.lower().strip()

    # Mevcut kullanıcı kontrolü
    existing = db.table("users").select("email").eq("email", email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="This email is already registered.")

    own_ref_code = referral_code_for_email(email)
    incoming_ref = (req.referral_code or "").strip().upper()
    referred_by_email = ""
    if incoming_ref:
        try:
            ref_lookup = db.table("users").select("email,referral_code").eq("referral_code", incoming_ref).execute()
            if ref_lookup.data and (ref_lookup.data[0].get("email") or "").lower().strip() != email:
                referred_by_email = (ref_lookup.data[0].get("email") or "").lower().strip()
        except Exception:
            referred_by_email = ""

    # Kullanıcı oluştur
    user = {
        "email": email,
        "name": req.name,
        "password_hash": hash_password(req.password),
        "plan": "free",
        "stores": [],
        "analyses_this_month": 0,
        "is_active": True,
    }
    try:
        db.table("users").insert({**user, "referral_code": own_ref_code, "referred_by": referred_by_email}).execute()
    except Exception:
        db.table("users").insert(user).execute()

    if referred_by_email:
        try:
            db.table("referrals").insert({
                "referrer_email": referred_by_email,
                "referral_code": incoming_ref,
                "referred_email": email,
                "reward_granted": False,
                "bonus_analyses": 15,
                "discount_percent": 20,
            }).execute()
        except Exception:
            pass

    token = create_token(email, "free")
    return {
        "success": True,
        "token": token,
        "user": {
            "email": email,
            "name": req.name,
            "plan": "free",
            "referral_code": own_ref_code,
            "referred_by": referred_by_email,
            "is_admin": email in get_admin_emails(),
        },
    }


@app.post("/auth/login")
def login(req: LoginRequest):
    db = get_supabase()
    email = req.email.lower().strip()

    result = db.table("users").select("email,name,plan,password_hash,is_active,analyses_this_month,usage_period,last_analysis,stores").eq("email", email).execute()
    if not result.data:
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    user = result.data[0]
    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")

    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="This account is disabled.")

    billing_state = _billing_state_fast(email, user)
    effective_plan = billing_state.get("plan", user["plan"])
    token = create_token(email, effective_plan)
    return {
        "success": True,
        "token": token,
        "user": {
            "email": user["email"],
            "name": user["name"],
            "plan": effective_plan,
            "analyses_this_month": ops_credit.month_usage(user)["used"],
            "billing": billing_state,
            "is_admin": email in get_admin_emails(),
        },
    }


@app.post("/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    email = (req.email or "").lower().strip()
    generic_message = "If an account exists for that email, a password reset link has been sent."
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    db = get_supabase()
    result = db.table("users").select("email,name,password_hash,is_active").eq("email", email).execute()
    if result.data:
        user = result.data[0]
        if user.get("is_active", True) and user.get("password_hash"):
            reset_token = create_password_reset_token(email, user["password_hash"])
            reset_url = f"{FRONTEND_PUBLIC_URL}/app.html?auth=reset&reset_token={quote(reset_token)}"
            first_name = (user.get("name") or "there").split()[0]
            html = (
                f"<div style=\"font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px\">"
                f"<h2 style=\"margin:0 0 12px\">Reset your OPS Intelligence password</h2>"
                f"<p>Hi {first_name},</p>"
                f"<p>Click the button below to choose a new password. This link expires in 20 minutes.</p>"
                f"<p style=\"margin:24px 0\"><a href=\"{reset_url}\" style=\"display:inline-block;padding:12px 22px;background:#11120d;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:bold\">Reset Password</a></p>"
                f"<p style=\"font-size:12px;color:#666\">If you did not request this, you can safely ignore this email.</p>"
                f"</div>"
            )
            await send_email(email, "Reset your OPS Intelligence password", html)

    return {"success": True, "message": generic_message}


@app.post("/auth/reset-password")
def reset_password(req: ResetPasswordRequest):
    validate_strong_password(req.new_password)

    payload = verify_password_reset_token(req.token)
    email = payload["sub"]
    db = get_supabase()
    result = db.table("users").select("email,password_hash,is_active").eq("email", email).execute()
    if not result.data:
        raise HTTPException(status_code=400, detail="Invalid password reset link.")
    user = result.data[0]
    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="This account is disabled.")
    if password_fingerprint(user.get("password_hash", "")) != payload.get("pwd_fp"):
        raise HTTPException(status_code=400, detail="This password reset link has already been used.")

    db.table("users").update({"password_hash": hash_password(req.new_password)}).eq("email", email).execute()
    return {"success": True, "message": "Your password has been updated. You can now sign in."}


@app.get("/auth/me")
def me(payload: dict = Depends(verify_read_or_owner_token)):
    email = payload["sub"].lower().strip()
    if ops_demo.is_demo_email(email):
        demo_user = ops_demo.db_for(email).table("users").select("*").eq("email", email).execute().data[0]
        return {
            "user": {
                "email": email,
                "name": demo_user["name"],
                "plan": "demo",
                "stores": [public_store(s) for s in demo_user["stores"]],
                "is_admin": False,
                "is_demo": True,
                "bonus_analyses": int(demo_user.get("bonus_analyses") or 0),
                "referral_code": "DEMO",
            },
            "plan": {**PLANS.get("scale", PLANS["free"]), "name": "Live Demo"},
            "analysis_limit": 9999,
            "billing": {"plan": "demo", "active": True, "is_demo": True},
            "team_access": {
                "is_team_member": False,
                "role": "demo_explorer",
                "access_mode": "editor",
                "permissions": VALID_TEAM_MODULES,
                "member_email": "",
                "owner_email": email,
            },
        }
    db = get_supabase()
    try:
        result = db.table("users").select("email,name,plan,analyses_this_month,usage_period,bonus_used_this_month,last_analysis,stores,bonus_analyses,referral_code,referred_by").eq(
            "email", payload["sub"]
        ).execute()
    except Exception:
        result = db.table("users").select("email,name,plan,analyses_this_month,stores").eq(
            "email", payload["sub"]
        ).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="User not found.")

    is_team = payload.get("purpose") == "team_access"
    user = result.data[0]
    user = sync_user_shopify_billing(payload["sub"], user) or user
    billing_state = _billing_state_fast(payload["sub"], user)
    quota_plan = PLANS["pro"] if user.get("plan") == "pro" else None  # an old package keeps its own number of analyses
    user["plan"] = billing_state.get("plan", user.get("plan", "free"))
    user["stores"] = [
        public_store(store)
        for store in (user.get("stores") or [])
        if isinstance(store, dict)
    ]
    user["is_admin"] = (not is_team) and (payload["sub"].lower().strip() in get_admin_emails())
    if not user.get("referral_code"):
        user["referral_code"] = referral_code_for_email(payload["sub"])
    bonus = int(user.get("bonus_analyses") or 0)
    user["bonus_analyses"] = bonus
    usage = ops_credit.month_usage(user)
    user["analyses_this_month"] = usage["used"]
    plan = PLANS.get(user["plan"], PLANS["free"])
    return {
        "user": user,
        "plan": plan,
        "analysis_limit": analysis_limit_for_plan(quota_plan or plan) + usage["bonus_used"] + bonus,
        "billing": billing_state,
        "team_access": {
            "is_team_member": is_team,
            "role": str(payload.get("team_role") or "owner"),
            "access_mode": str(payload.get("access_mode") or ("read_only" if is_team else "editor")),
            "permissions": list(payload.get("permissions") or (["overview"] if is_team else VALID_TEAM_MODULES)),
            "member_email": str(payload.get("member_email") or ""),
            "owner_email": payload["sub"].lower().strip(),
        },
    }


@app.get("/auth/analysis-rights")
def my_analysis_rights(payload: dict = Depends(verify_read_or_owner_token)):
    """What is left this month, what an analysis costs, and where rights and extra credits came from and went. Reading costs nothing."""
    email = payload["sub"].lower().strip()
    if ops_demo.is_demo_email(email):
        return {"is_demo": True, "costs": plans.COSTS}
    db = get_supabase()
    rows = db.table("users").select(RIGHTS_COLUMNS).eq("email", email).limit(1).execute().data
    if not rows:
        raise HTTPException(status_code=404, detail="User not found.")
    try:
        used = db.table("ops_usage_ledger").select("kind,source,status,created_at").eq("user_email", email).order("created_at", desc=True).limit(40).execute().data or []
        earned = db.table("ops_reward_ledger").select("amount,reason,status,created_at").eq("user_email", email).order("created_at", desc=True).limit(40).execute().data or []
        history = sorted([{"type": "use", **{k: r.get(k) for k in ("kind", "source", "status", "created_at")}} for r in used]
                         + [{"type": "bonus", **{k: r.get(k) for k in ("amount", "reason", "status", "created_at")}} for r in earned], key=lambda r: str(r["created_at"]), reverse=True)[:40]
    except Exception as exc:
        logger.warning("Analysis history could not be read: %s", type(exc).__name__)
        history = None  # not read, which is not the same as empty
    now = datetime.now(timezone.utc)
    renews = datetime(now.year + now.month // 12, now.month % 12 + 1, 1, tzinfo=timezone.utc)
    return {**analysis_rights(rows[0]), "costs": plans.COSTS, "renews_on": renews.date().isoformat(), "history": history}


class WorkspacePrefsReq(BaseModel):
    prefs: Dict[str, Any]


@app.get("/cobuild/preferences")
def get_workspace_preferences(payload: dict = Depends(verify_read_or_owner_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    rows = db.table("profit_sku_configs").select("shop_domain,updated_at").eq("user_email", email).eq("sku_key", "__PREFS__").limit(1).execute().data or []
    if not rows:
        return {"prefs": None, "updated_at": ""}
    try:
        prefs = json.loads(str(rows[0].get("shop_domain") or "{}"))
        if not isinstance(prefs, dict):
            prefs = {}
    except Exception:
        prefs = {}
    return {"prefs": prefs, "updated_at": rows[0].get("updated_at") or ""}


@app.post("/cobuild/preferences")
def save_workspace_preferences(req: WorkspacePrefsReq, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    clean = req.prefs if isinstance(req.prefs, dict) else {}
    serialized = json.dumps(clean, ensure_ascii=False)
    if len(serialized) > 8192:
        raise HTTPException(status_code=400, detail="Tercih verisi çok büyük.")
    now_iso = datetime.utcnow().isoformat() + "Z"
    db = get_supabase()
    row_data = {
        "user_email": email,
        "shop_domain": serialized,
        "sku_key": "__PREFS__",
        "product_title": "Workspace Preferences",
        "unit_cost": 0.0,
        "currency": "TRY",
        "updated_at": now_iso,
    }
    ex = db.table("profit_sku_configs").select("id").eq("user_email", email).eq("sku_key", "__PREFS__").limit(1).execute().data or []
    if ex:
        db.table("profit_sku_configs").update(row_data).eq("user_email", email).eq("sku_key", "__PREFS__").execute()
    else:
        db.table("profit_sku_configs").insert(row_data).execute()
    return {"success": True, "prefs": clean, "updated_at": now_iso}


# ─────────────────────────────────────────────
# SHOPIFY APP INSTALL / OAUTH
# ─────────────────────────────────────────────

@app.get("/screencast", response_class=HTMLResponse)
def app_review_screencast():
    return FileResponse(os.path.join(os.path.dirname(__file__), "screencast.html"))


@app.get("/shopify/install")
def shopify_install(shop: str = ""):
    if not shop:
        # The public site never asks for a store address: Shopify's own listing knows the store. Until it is published, open an account.
        return RedirectResponse(SHOPIFY_APP_LISTING_URL or f"{FRONTEND_PUBLIC_URL}/app.html?auth=register")
    if not SHOPIFY_API_KEY or not SHOPIFY_API_SECRET:
        raise HTTPException(status_code=500, detail="Shopify OAuth environment variables are missing.")

    shop_domain = normalize_shop_domain(shop)
    install_url = build_shopify_install_url(shop_domain)
    return RedirectResponse(install_url)


@app.get("/shopify/app", response_class=HTMLResponse)
async def shopify_app_home(request: Request):
    params = dict(request.query_params)
    raw_shop = params.get("shop", "")
    if not raw_shop:
        return render_shopify_missing_shop()
    try:
        shop = normalize_shop_domain(raw_shop)
    except HTTPException:
        return render_shopify_missing_shop()
    session = params.get("session", "")
    if not session:
        return render_shopify_session_bootstrap(shop, params.get("locale", ""))
    try:
        session_claims = verify_shopify_embedded_token(session, shop)
    except HTTPException:
        return render_shopify_session_bootstrap(shop, params.get("locale", ""))

    try:
        connected = find_shopify_store_by_domain(shop)
    except Exception as e:
        logger.warning("Shopify app store lookup failed for %s: %s", shop, e)
        connected = None
    if not connected:
        return render_shopify_session_bootstrap(shop, params.get("locale", ""))
    if connected["user"]["email"] != session_claims.get("sub"):
        raise HTTPException(status_code=403, detail="Store does not belong to this session.")

    try:
        if connected["store"].get("access_token"):
            tok = connected["store"]["access_token"]
            try:
                refreshed = await run_in_threadpool(refresh_shopify_store, connected["user"]["email"], connected["store"])
                tok = (refreshed or {}).get("access_token") or tok
            except Exception:
                pass
            await run_in_threadpool(
                sync_shopify_active_subscription,
                connected["user"]["email"],
                shop,
                tok,
            )
            connected = find_shopify_store_by_domain(shop) or connected
        if await run_in_threadpool(reconcile_sandbox_growth, shop, connected):
            connected = find_shopify_store_by_domain(shop) or connected
    except Exception as exc:
        logger.warning("Sandbox subscription check unavailable: %s", type(exc).__name__)

    user = connected["user"]
    store = connected["store"]
    plan_key = normalize_plan_key(user.get("plan", "free"))
    billing = ""
    if str(params.get("billing_return") or "") == "1":
        billing = "declined" if plan_key == "free" else "approved"
    plan = PLANS.get(plan_key, PLANS["free"])
    app_token = create_shopify_embedded_token(user["email"], shop)
    last_score, last_check_at = None, ""
    try:
        checks = (
            get_supabase().table("analyses")
            .select("health_score,created_at")
            .eq("user_email", user["email"].lower().strip())
            .eq("shop_name", shop)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        ).data
        if checks and checks[0].get("health_score") is not None:
            last_score, last_check_at = int(checks[0]["health_score"]), str(checks[0].get("created_at") or "")
    except Exception as exc:
        logger.warning("Last Shopify check unavailable: %s", type(exc).__name__)

    month = ops_credit.month_usage(user)
    response = HTMLResponse(shopify_home.render_home(
        shop=shop,
        api_key=SHOPIFY_API_KEY,
        app_token=app_token,
        install_url=build_shopify_install_url(shop),
        launch_url=build_shopify_app_launch_url(shop, app_token),
        lang=shopify_home.pick_lang(params.get("locale", "")),
        plan_key=plan_key,
        used=month["used"] - month["bonus_used"],  # the plan's own share; bonus analyses are counted apart
        limit=analysis_limit_for_plan(PLANS["pro"] if user.get("plan") == "pro" else plan),
        scope=store.get("scope") or "",
        billing=billing,
        last_score=last_score,
        last_check_at=last_check_at,
        link=await run_in_threadpool(_store_link_state, user, store, shop),
    ))
    response.headers["Content-Security-Policy"] = f"frame-ancestors https://{shop} https://admin.shopify.com;"
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@app.get("/shopify/app/launch")
def shopify_app_launch(shop: str, app_token: str, section: str = "", embedded: str = "1", lang: str = ""):
    shop_domain = normalize_shop_domain(shop)
    payload = verify_shopify_embedded_token(app_token, shop_domain)
    if set(store_link.holders(get_supabase(), shop_domain)) - {payload["sub"]}:
        # Linked to another workspace, or taken out of this one, since the page was opened: start again from Shopify's own session.
        return RedirectResponse(f"{BACKEND_PUBLIC_URL}/shopify/app?" + urlencode({"shop": shop_domain, "locale": lang}))
    # The home page has just asked Shopify for this store's plan; asking again on every click only makes the module open later.
    sync_user_shopify_billing(payload["sub"], None)
    db = get_supabase()
    user_result = db.table("users").select("plan,stores").eq("email", payload["sub"]).execute()
    plan_key = normalize_plan_key(user_result.data[0].get("plan", "free") if user_result.data else "free")
    # Bound to this store: what was opened from its admin ends when OPS is uninstalled there or the store leaves the account.
    ops_token = create_token(payload["sub"], plan_key, web_shop=shop_domain)
    launch_params = {
        "shopify_connected": "1",
        "shop": shop_domain,
        "token": ops_token,
    }
    if embedded == "1":
        launch_params["embedded"] = "1"
    if section:
        launch_params["section"] = section
    if lang in ("tr", "en", "de"):
        launch_params["lang"] = lang
    return RedirectResponse(
        f"{FRONTEND_PUBLIC_URL}/app.html#{urlencode(launch_params)}"
    )


@app.post("/shopify/app/session")
def shopify_embedded_session(
    req: ShopifyConnectStartRequest,
    shopify_session: dict = Depends(verify_shopify_session_token),
):
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    return {
        "success": True,
        "shop": shop,
        "session_user_id": str(shopify_session.get("sub", "")),
    }


class WebCodeRequest(BaseModel):
    shop: str
    section: str = ""
    lang: str = ""
    currency: str = ""
    theme: str = ""


class HandoverRequest(BaseModel):
    code: str = Field(max_length=100)
    shop: str = Field(max_length=200)


@app.post("/shopify/app/web-code")
def create_web_handover(req: WebCodeRequest, shopify_session: dict = Depends(verify_shopify_session_token)):
    """The address that opens this store's OPS workspace in a browser tab. Costs no analysis and creates no account."""
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    db = get_supabase()
    owners = store_link.holders(db, shop)
    if len(owners) != 1:
        raise HTTPException(status_code=409, detail="This store is not connected to one OPS account. Reopen OPS in Shopify.")
    if not ops_hq_v2.take_usage_slots(_limits_db(), [(f"web-code:{shop}", 60)]):
        raise HTTPException(status_code=429, detail="Too many attempts. Please wait a few minutes.", headers={"Retry-After": "600"})
    code = web_handover.new_code(db, owners[0].lower().strip(), shop, validate_jwt_secret())
    return {"url": web_handover.address(FRONTEND_PUBLIC_URL, code, shop, req.model_dump()), "seconds": web_handover.SECONDS}


@app.post("/auth/handover")
def use_web_handover(req: HandoverRequest):
    """Exchanges the one-time code for a session. Every refusal reads the same, so it tells a stranger nothing."""
    refused = HTTPException(status_code=401, detail="This link has expired or was already used. Open OPS from Shopify again.")
    try:
        shop = normalize_shop_domain(req.shop)
    except HTTPException:
        raise refused
    db = get_supabase()
    email = web_handover.use(db, req.code, shop, validate_jwt_secret())
    if not email or [o.lower().strip() for o in store_link.holders(db, shop)] != [email]:
        raise refused
    rows = db.table("users").select("email,name,plan,is_active,stores").eq("email", email).limit(1).execute().data or []
    if not rows or rows[0].get("is_active") is False:
        raise refused
    billing = _billing_state_fast(email, rows[0])
    plan = billing.get("plan", rows[0].get("plan") or "free")
    back = f"https://admin.shopify.com/store/{quote(shopify_store_handle(shop))}" + (f"/apps/{quote(SHOPIFY_API_KEY)}" if SHOPIFY_API_KEY else "")
    return JSONResponse({
        "token": create_token(email, plan, web_shop=shop), "shopify_url": back,
        "user": {"email": rows[0]["email"], "name": rows[0].get("name"), "plan": plan, "billing": make_json_safe(billing), "is_admin": email in get_admin_emails()},
    }, headers={"Cache-Control": "no-store"})


@app.get("/shopify/app/static/{name}")
def shopify_app_static(name: str):
    if name not in shopify_home.ASSETS:
        raise HTTPException(status_code=404, detail="Not found.")
    # The address carries the file's own hash, so a new release is a new address.
    return FileResponse(shopify_home.asset_path(name), media_type=shopify_home.ASSETS[name], headers={"Cache-Control": "public, max-age=31536000, immutable"})


@app.post("/shopify/app/overview")
def shopify_embedded_overview(
    req: ShopifyEmbeddedAnalyzeRequest,
    shopify_session: dict = Depends(verify_shopify_session_token),
):
    """Figures for the OPS home inside Shopify. No analysis is counted, no AI is called and nothing is learned from one store's figures."""
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    email = verify_shopify_embedded_token(req.app_token, shop)["sub"].lower().strip()
    lang = shopify_home.pick_lang(req.lang)
    with ops_hq_v2.read_ahead(_effective_db(email), email, ops_hq_v2.BUNDLE_TABLES):
        full = _build_exp2_bundle(email, lang, shop=shop)
    ads, facts = full.pop("ads_summary") or {}, full.pop("store_facts")
    my_ops = (full.get("preferences") or {}).get("my_ops") or {}
    return {
        "success": True,
        "bundle": {
            **{k: full.get(k) for k in ("connected", "currency", "kpis", "monthly_series", "business_mind", "sync_error", "rights", "top_product", "refunds", "missing_costs")},
            "business_name": my_ops.get("name") or "",
            "business_logo": ops_hq_v2.get_logo(_effective_db(email), email)["data"] if my_ops.get("logo") else "",
            "facts": facts,
            "steps": [
                {"title": i.get("action_title") or i.get("title"), "why": i.get("impact_text") or i.get("why_it_matters") or i.get("next_action"), "page": i.get("target_page") or "journal"}
                for i in (full.get("daily_brief") or {}).get("items") or []
            ][:3],
        },
        "ads": {"summary": ads.get("summary"), "channels": ads.get("channels")},
    }


@app.post("/shopify/app/analyze/step")
async def shopify_embedded_analysis_step(req: ShopifyEmbeddedAnalyzeRequest, shopify_session: dict = Depends(verify_shopify_session_token)):
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    return analysis_steps.of(verify_shopify_embedded_token(req.app_token, shop)["sub"], req.request_id or "")


@app.post("/shopify/app/analyze")
async def shopify_embedded_analyze(
    req: ShopifyEmbeddedAnalyzeRequest,
    shopify_session: dict = Depends(verify_shopify_session_token),
):
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    payload = verify_shopify_embedded_token(req.app_token, shop)
    connected = get_connected_shop(payload["sub"], shop)
    if not connected:
        raise HTTPException(status_code=404, detail="Connected Shopify store not found.")
    db = get_supabase()
    user_result = db.table("users").select("plan").eq("email", payload["sub"]).execute()
    plan_key = user_result.data[0].get("plan", "free") if user_result.data else "free"
    plan = PLANS.get(plan_key, PLANS["free"])
    limit = analysis_limit_for_plan(plan)
    # The quick check inside Shopify never spends one-time credits. Past the plan quota it stays open, uncounted and without paid AI.
    right = ops_credit.reserve_analysis(db, payload["sub"], limit, "shopify_check", allow_bonus=False)
    usage_warning = ""
    if right["status"] != "reserved" and not (await run_in_threadpool(_rights, payload["sub"])).kept:
        # The earlier result stays on the page; a new one needs a new analysis. Nothing was read, counted or charged.
        raise HTTPException(status_code=429, detail=_in_language(
            shopify_home.pick_lang(req.lang),
            f"Paketinin bu ayki {limit} analiz hakkı kullanıldı. Önceki sonucun ve mağaza özetin burada durmaya devam eder; yeni analiz için ay başını bekleyebilir veya paketini yükseltebilirsin.",
            f"Your plan's analyses for this month are used ({limit} of {limit}). Your last result and your store summary stay here; a new analysis is possible next month or with a larger plan.",
            f"Die Analysen Ihres Tarifs für diesen Monat sind genutzt ({limit} von {limit}). Ihr letztes Ergebnis und die Shop-Übersicht bleiben hier; eine neue Analyse gibt es nächsten Monat oder mit einem größeren Tarif.",
        ))
    if right["status"] != "reserved":
        usage_warning = _in_language(
            shopify_home.pick_lang(req.lang),
            f"Paketinin bu ayki {limit} analiz hakkı kullanıldı. Bu kontrolü OPS yapay zekâ olmadan, kendi kurallarıyla yaptı ve saymadı.",
            f"Your plan's analyses for this month are used ({limit} of {limit}). OPS ran this check with its own rules, without AI, and did not count it.",
            f"Die Analysen Ihres Tarifs für diesen Monat sind genutzt ({limit} von {limit}). OPS hat diesen Check ohne KI mit eigenen Regeln erstellt und nicht gezählt.",
        )
    try:
        with analysis_steps.run(payload["sub"], req.request_id):
            result = await _shopify_embedded_work(db, payload, shop, connected, plan, plan_key, usage_warning, shopify_home.pick_lang(req.lang))
    except Exception:
        ops_credit.finish_analysis(db, payload["sub"], right["id"], done=False)
        raise
    ai_failed = bool(result.pop("ai_failed", False))
    if right["status"] == "reserved":
        ops_credit.finish_analysis(db, payload["sub"], right["id"], done=not ai_failed)
    else:
        db.table("users").update({"last_analysis": datetime.now(timezone.utc).isoformat()}).eq("email", payload["sub"]).execute()
    if ai_failed:
        result["warning"] = f"{result.get('warning', '')}\n{_ai_failed_text(shopify_home.pick_lang(req.lang))}".strip()
    return {**result, "counted": right["status"] == "reserved" and not ai_failed}


async def _shopify_embedded_work(db: Any, payload: dict, shop: str, connected: dict, plan: dict, plan_key: str, usage_warning: str, lang: str = "en") -> dict:
    try:
        report = await _timed("shop_read", run_shopify_live_pipeline, ShopifyConfig(
            shop_domain=shop,
            access_token=connected["access_token"],
            api_version=SHOPIFY_API_VERSION,
            use_mock=False,
            mock_order_count=200,
        ))
        _audit_pii_access(payload["sub"], shop, "embedded_check_customers_sync", len(report.get("raw_customers") or []))
        _invalidate_shopify_cache(shop_domain=shop, email=payload["sub"])
    except requests.exceptions.HTTPError as e:
        status_code = e.response.status_code if e.response is not None else 502
        if status_code in (401, 403):
            raise HTTPException(
                status_code=status_code,
                detail="Shopify rejected the stored access token. Reinstall OPS permissions from this Shopify admin, then run the check again.",
            )
        raise HTTPException(status_code=502, detail=f"Shopify API returned HTTP {status_code}.")
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail="Shopify API timed out. Please retry.")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Shopify connection error: {str(e)}")
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    ai_result, ai_failed = await _analyse_with_ai(report, plan, lang, payload["sub"], paid=not usage_warning)

    extended = await _timed("extra", run_extended_analysis, report)
    metrics_payload = build_metrics_payload(report)
    try:
        rev_m = metrics_payload.get("revenue") or {}
        total_rev = float(rev_m.get("total") or 0)
        refund_r = float(rev_m.get("refund_rate") or 0)
        repeat_r = 0.0
        orders_df = report.get("orders_df")
        if orders_df is not None and len(orders_df) > 0:
            for col in ("customer_id", "email", "customer_email"):
                if col in orders_df.columns:
                    vc = orders_df[col].dropna().value_counts()
                    if len(vc) > 0:
                        repeat_r = round(float((vc >= 2).sum()) / float(len(vc)) * 100.0, 1)
                    break
        band = "100k_plus" if total_rev >= 100000 else ("25k_100k" if total_rev >= 25000 else ("5k_25k" if total_rev >= 5000 else "0_5k"))
        db.table("analyses").insert({
            "user_email": payload["sub"].lower().strip(),
            "shop_name": shop,
            "health_score": int((ai_result.get("analysis") or {}).get("overall_health_score") or 0),
            "total_revenue": total_rev,
            "findings": {"verified_metrics": {"revenue_band": band, "refund_rate": round(refund_r, 1), "repeat_rate": repeat_r}},
        }).execute()
    except Exception:
        pass
    payload = {
        "success": True,
        **make_analysis_context(
            report,
            shop,
            "shopify",
            ai_result.get("model", "ops-rules-real-data"),
        ),
        "analysis": ai_result.get("analysis", {}),
        "generated_at": ai_result.get("generated_at", datetime.now().isoformat()),
        "user_plan": plan_key,
        "extended": extended,
        "metrics": metrics_payload,
        "series": {
            "daily_revenue": build_daily_revenue_points(report),
        },
    }
    sync_warnings = ((report.get("sync_status") or {}).get("warnings") or [])
    if sync_warnings:
        payload["sync_status"] = report.get("sync_status")
        payload["warning"] = " ".join(w.get("message", "") for w in sync_warnings if isinstance(w, dict)).strip()
    payload["ai_failed"] = ai_failed
    if usage_warning:
        payload["warning"] = f"{payload.get('warning', '')}\n{usage_warning}".strip()
    return make_json_safe(payload)


class StoreLinkRequest(BaseModel):
    shop: str
    app_token: str
    code: str = ""
    confirm: bool = False
    lang: str = "en"


class StoreDetachRequest(BaseModel):
    shop: str
    lang: str = "tr"


def _link_refusal(db, shop: str, source: str, target: str, lang: str) -> str:
    """Why this store cannot join that workspace, or "" when it can."""
    here, there = store_link.account(db, source), store_link.account(db, target)
    say = lambda tr, en, de: _in_language(lang, tr, en, de)  # noqa: E731
    if source == target:
        return say("Bu mağaza zaten o çalışma alanında.", "This store is already in that workspace.", "Dieser Shop gehört bereits zu diesem Arbeitsbereich.")
    if not store_link.own_account(source, shop):
        return say("Bu mağaza zaten bir çalışma alanına bağlı. Önce oradan ayır.", "This store is already linked to a workspace. Take it out of there first.", "Dieser Shop ist bereits verknüpft. Lösen Sie ihn dort zuerst.")
    if any(store_link.is_open(s) and s.get("domain") != shop for s in here["stores"]) or connected_marketplace_count(db, source):
        return say("Bu mağazanın kendi çalışma alanında başka mağazalar var. Kodu burada oluştur ve diğer mağazanda kullan.", "This store's own workspace holds other stores. Create the code here and use it in the other store.", "Der Arbeitsbereich dieses Shops enthält weitere Shops. Erstellen Sie den Code hier und nutzen Sie ihn im anderen Shop.")
    stripe_key = os.environ.get("STRIPE_SECRET_KEY", "")
    if stripe_key and normalize_plan_key(there.get("plan")) in PAID_PLANS and not _paid_shopify_plan(there["stores"]):
        import stripe
        stripe.api_key = stripe_key
        if has_active_stripe_subscription(stripe, target):
            return say("Bu çalışma alanının aboneliği OPS web sitesinden ödeniyor. Shopify mağazalarının paketi Shopify üzerinden alınmalı, bu yüzden mağaza şimdilik bağlanamıyor.", "This workspace is paid for on the OPS website. Shopify stores must get their plan through Shopify, so the store cannot be linked for now.", "Dieser Arbeitsbereich wird über die OPS-Website bezahlt. Shopify-Shops müssen ihren Tarif über Shopify buchen, daher ist die Verknüpfung derzeit nicht möglich.")
    room, used = _link_room(db, shop, here, there)
    if used >= room:
        return say(f"Çalışma alanının mağaza hakkı dolu ({used}/{room}). Önce paketi yükselt veya bir mağazayı ayır.", f"The workspace has no room for another store ({used} of {room}). Upgrade its plan or take a store out first.", f"Im Arbeitsbereich ist kein Platz für einen weiteren Shop ({used} von {room}). Erweitern Sie den Tarif oder lösen Sie zuerst einen Shop.")
    return ""


def _link_room(db, shop: str, here: dict, there: dict) -> tuple[int, int]:
    """How many stores the workspace may hold once this one has joined with its own plan, and how many it holds now."""
    joined = there["stores"] + [s for s in here["stores"] if store_link.is_open(s, shop)]
    plan = PLANS[normalize_plan_key(_paid_shopify_plan(joined) or there.get("plan"))]
    return int(plan["max_stores"]), connected_store_count(there["stores"]) + connected_marketplace_count(db, there["email"])


def _embedded_store(shop_value: str, app_token: str, shopify_session: dict) -> tuple[str, str]:
    """(store, account) once Shopify's signed session and OPS's own page token name the same store, and the account still holds it."""
    shop = normalize_shop_domain(shop_value)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    email = verify_shopify_embedded_token(app_token, shop)["sub"]
    connected = find_shopify_store_by_domain(shop)
    if not connected or connected["user"]["email"] != email:
        raise HTTPException(status_code=409, detail="This page is out of date. Reopen OPS in Shopify.")
    return shop, email


def _store_link_state(user: dict, store: dict, shop: str) -> Optional[dict]:
    """How this store stands to its workspace, for the page inside Shopify. None hides the section; the rest of the page still works."""
    email = str(user.get("email") or "").lower().strip()
    try:
        others = [s["domain"] for s in connected_shopify_stores(user.get("stores") or []) if s.get("domain") != shop]
        name = (ops_hq_v2.get_my_ops(get_supabase(), email) or {}).get("name") or user.get("name") or "OPS"
        alone = store_link.own_account(email, shop) and not others and not connected_marketplace_count(get_supabase(), email)
    except Exception as exc:
        logger.warning("Workspace link state unavailable: %s", type(exc).__name__)
        return None
    return {"state": "linked" if store.get("linked_at") else "alone" if alone else "holds", "name": name, "stores": others}


def _store_moved(shop: str, *emails: str) -> None:
    _invalidate_shopify_cache(shop_domain=shop)
    with SHOPIFY_TOKEN_LOCK:
        for email in emails:
            _SHOPIFY_BILLING_SYNC_CACHE.pop(email.lower().strip(), None)


@app.post("/workspace/store-link-code")
def create_store_link_code(payload: dict = Depends(verify_token)):
    """A one-time code that lets another Shopify store join this workspace. Only its keyed hash is stored."""
    email = payload["sub"].lower().strip()
    if ops_demo.is_demo_email(email):
        raise HTTPException(status_code=403, detail="Demo çalışma alanına mağaza bağlanamaz.")
    if not ops_hq_v2.take_usage_slots(_limits_db(), [(f"link-code:{email}", 20)]):
        raise HTTPException(status_code=429, detail="Çok fazla kod oluşturuldu. Lütfen biraz sonra tekrar deneyin.", headers={"Retry-After": "600"})
    return {"success": True, **store_link.new_code(get_supabase(), email, validate_jwt_secret())}


@app.post("/shopify/app/link")
def link_store_to_workspace(req: StoreLinkRequest, shopify_session: dict = Depends(verify_shopify_session_token)):
    """First answers which workspace the code opens; moves the store only when the merchant confirms that."""
    lang = shopify_home.pick_lang(req.lang)
    shop, source = _embedded_store(req.shop, req.app_token, shopify_session)
    db = get_supabase()
    if not ops_hq_v2.take_usage_slots(_limits_db(), [(f"link-try:{shop}", 12)]):
        raise HTTPException(status_code=429, detail=_in_language(lang, "Çok fazla deneme yapıldı. Bir saat sonra yeniden dene.", "Too many attempts. Please try again in an hour.", "Zu viele Versuche. Bitte in einer Stunde erneut versuchen."))
    wrong = _in_language(lang, "Kod geçersiz veya süresi doldu. Çalışma alanından yeni bir kod al.", "The code is wrong or has expired. Get a new one from your workspace.", "Der Code ist falsch oder abgelaufen. Erstellen Sie einen neuen im Arbeitsbereich.")
    target = store_link.workspace_for(db, req.code, validate_jwt_secret())
    if not target:
        raise HTTPException(status_code=400, detail=wrong)
    refusal = _link_refusal(db, shop, source, target, lang)
    if refusal:
        raise HTTPException(status_code=409, detail=refusal)
    there = db.table("users").select("name,email,plan,stores").eq("email", target).limit(1).execute().data[0]
    if not req.confirm:
        my_ops = ops_hq_v2.get_my_ops(db, target) or {}
        room, used = _link_room(db, shop, store_link.account(db, source), {**there, "stores": there.get("stores") or []})
        return {"success": True, "linked": False, "workspace": my_ops.get("name") or there.get("name") or "OPS", "stores": [s["domain"] for s in connected_shopify_stores(there.get("stores") or [])], "used": used, "room": room}

    # Shopify itself must still accept this store's authorisation, whatever our own records say.
    try:
        store = get_connected_shop(source, shop)
        profile = fetch_shop_profile(shop, store["access_token"]) if store else {}
    except requests.exceptions.RequestException:
        profile = {}
    if str(profile.get("myshopifyDomain") or "").lower() != shop:
        raise HTTPException(status_code=409, detail=_in_language(lang, "Shopify bu mağazanın iznini doğrulamadı. İzinleri yenileyip yeniden dene.", "Shopify did not confirm this store's permission. Renew the permission and try again.", "Shopify hat die Berechtigung dieses Shops nicht bestätigt. Erneuern Sie sie und versuchen Sie es erneut."))
    with SHOPIFY_TOKEN_LOCK:
        if store_link.workspace_for(db, req.code, validate_jwt_secret()) != target:
            raise HTTPException(status_code=400, detail=wrong)
        refusal = _link_refusal(db, shop, source, target, lang)
        if refusal:
            raise HTTPException(status_code=409, detail=refusal)
        store_link.use_up(db, target)
        done = store_link.move(db, shop, source, target, _paid_shopify_plan, linked=True)
    _store_moved(shop, source, target)
    logger.info("STORE_LINKED shop=%s stores=%d", shop, done["stores"])
    return {"success": True, "linked": True, **done}


def _detach_store(db, shop: str, workspace: str, lang: str) -> dict:
    home = store_link.generated_email(shop)
    if workspace == home:
        raise HTTPException(status_code=409, detail=_in_language(lang, "Bu, mağazanın kendi çalışma alanı. Buradan ayrılamaz.", "This is the store's own workspace. It cannot be taken out of it.", "Dies ist der eigene Arbeitsbereich des Shops."))
    with SHOPIFY_TOKEN_LOCK:
        rows = db.table("users").select("stores").eq("email", workspace).limit(1).execute().data or []
        if not any(store_link.is_open(s, shop) and s.get("linked_at") for s in (rows[0].get("stores") if rows else None) or []):
            raise HTTPException(status_code=404, detail=_in_language(lang, "Bu çalışma alanına kodla bağlanmış böyle bir mağaza yok.", "No store like this was linked to the workspace with a code.", "Kein solcher Shop wurde per Code verknüpft."))
        _open_store_account(db, home, shop)
        store_link.move(db, shop, workspace, home, _paid_shopify_plan, linked=False)
    store_link.drop_costs(db, shop, workspace)
    _store_moved(shop, workspace, home)
    logger.info("STORE_UNLINKED shop=%s", shop)
    return {"success": True}


@app.post("/shopify/app/unlink")
def unlink_store_from_shopify(req: StoreLinkRequest, shopify_session: dict = Depends(verify_shopify_session_token)):
    shop, workspace = _embedded_store(req.shop, req.app_token, shopify_session)
    return _detach_store(get_supabase(), shop, workspace, shopify_home.pick_lang(req.lang))


@app.post("/workspace/stores/detach")
def unlink_store_from_workspace(req: StoreDetachRequest, payload: dict = Depends(verify_token)):
    return _detach_store(get_supabase(), normalize_shop_domain(req.shop), payload["sub"].lower().strip(), req.lang)


@app.post("/shopify/app/billing")
async def shopify_embedded_billing(
    req: ShopifyBillingRequest,
    shopify_session: dict = Depends(verify_shopify_session_token),
):
    shop = normalize_shop_domain(req.shop)
    if shopify_session.get("shop") != shop:
        raise HTTPException(status_code=401, detail="Shopify session token does not match this store.")
    payload = verify_shopify_embedded_token(req.app_token, shop)
    connected = get_connected_shop(payload["sub"], shop)
    if not connected:
        raise HTTPException(status_code=404, detail="Connected Shopify store not found.")

    if req.plan not in PAID_PLANS:
        raise HTTPException(status_code=400, detail="Select Starter, Growth, or Scale in Shopify.")

    if SHOPIFY_BILLING_MODE in ("shopify_app_pricing", "app_pricing", "managed_pricing"):
        try:
            pricing_url = build_shopify_app_pricing_url(shop)
        except HTTPException as e:
            return shopify_billing_fallback_response(shop, req.app_token, str(e.detail))
        # Shopify-hosted pricing owns plan selection; a click is not proof of purchase.
        return {
            "success": True,
            "confirmation_url": pricing_url,
            "billing_mode": "shopify_app_pricing",
            "plan": req.plan,
        }

    if SHOPIFY_BILLING_MODE not in ("shopify_app_pricing", "app_pricing", "managed_pricing"):
        return shopify_billing_fallback_response(
            shop,
            req.app_token,
            "Shopify App Pricing is unavailable. Please try again later or contact support.",
        )

    plan_cfg = PLANS[req.plan]
    amount = float(plan_cfg["price"])
    name = f"OPS {plan_cfg['name']}"
    return_url = f"{BACKEND_PUBLIC_URL}/shopify/billing/return?shop={quote(shop)}&plan={quote(req.plan)}"
    mutation = """
    mutation AppSubscriptionCreate($name: String!, $returnUrl: URL!, $test: Boolean!, $lineItems: [AppSubscriptionLineItemInput!]!) {
      appSubscriptionCreate(name: $name, returnUrl: $returnUrl, test: $test, lineItems: $lineItems) {
        confirmationUrl
        userErrors { field message }
      }
    }
    """
    variables = {
        "name": name,
        "returnUrl": return_url,
        "test": SHOPIFY_BILLING_TEST,
        "lineItems": [{
            "plan": {
                "appRecurringPricingDetails": {
                    "price": {"amount": amount, "currencyCode": "USD"},
                    "interval": "EVERY_30_DAYS",
                }
            }
        }],
    }
    try:
        response = requests.post(
            f"https://{shop}/admin/api/{SHOPIFY_API_VERSION}/graphql.json",
            headers={"X-Shopify-Access-Token": connected["access_token"], "Content-Type": "application/json"},
            json={"query": mutation, "variables": variables},
            timeout=30,
        )
        response.raise_for_status()
    except requests.exceptions.HTTPError as e:
        status_code = e.response.status_code if e.response is not None else 502
        raise HTTPException(status_code=502, detail=f"Shopify Billing API returned HTTP {status_code}.")
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail="Shopify Billing timed out. Please retry.")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=502, detail=f"Shopify Billing connection error: {str(e)}")

    payload = response.json()
    create_result = payload.get("data", {}).get("appSubscriptionCreate", {})
    errors = create_result.get("userErrors") or payload.get("errors") or []
    if errors:
        first_error = errors[0].get("message") if isinstance(errors[0], dict) else str(errors[0])
        if first_error and ("owned by a Shop" in first_error or "Shopify partners area" in first_error):
            return shopify_billing_fallback_response(
                shop,
                req.app_token,
                "Shopify Billing is unavailable. Please try again later or contact support.",
            )
        raise HTTPException(status_code=400, detail=first_error or "Shopify Billing could not be started.")

    confirmation_url = create_result.get("confirmationUrl")
    if not confirmation_url:
        raise HTTPException(status_code=502, detail="Shopify did not return a billing confirmation URL.")

    return {"success": True, "confirmation_url": confirmation_url, "test": SHOPIFY_BILLING_TEST, "billing_mode": "billing_api"}


@app.get("/shopify/billing/return")
async def shopify_billing_return(request: Request, shop: str = "", plan: str = "", plan_handle: str = ""):
    params = dict(request.query_params)
    shop_value = shop or params.get("shop_domain") or params.get("shop") or ""
    if not shop_value:
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html#shopify_error=missing_shop")

    shop_domain = normalize_shop_domain(shop_value)
    # A return URL and its query parameters do not prove payment or subscription
    # status. Entitlements change only after server-to-server verification or a
    # signed Shopify webhook, never from URL query parameters.
    connected = find_shopify_store_by_domain(shop_domain)
    if connected and connected.get("store", {}).get("access_token"):
        try:
            synced_plan = await run_in_threadpool(
                sync_shopify_active_subscription,
                connected["user"]["email"],
                shop_domain,
                connected["store"]["access_token"],
            )
            # This address is public: only a plan that has really changed is worth an e-mail, not every visit.
            if synced_plan in PAID_PLANS and synced_plan != normalize_plan_key(connected["user"].get("plan", "free")):
                await send_subscription_welcome_email(
                    connected["user"]["email"],
                    connected["user"].get("name", ""),
                    synced_plan,
                    connected["user"].get("referral_code", ""),
                )
        except Exception as exc:
            logger.warning("Shopify subscription sync on return failed: %s", type(exc).__name__)
    return RedirectResponse(f"{BACKEND_PUBLIC_URL}/shopify/app?shop={quote(shop_domain)}&billing_return=1")


@app.post("/shopify/connect/start")
def start_shopify_connect(req: ShopifyConnectStartRequest, payload: dict = Depends(verify_token)):
    if ops_demo.is_demo_email(payload.get("sub")):
        raise HTTPException(status_code=403, detail="Demo çalışma alanında canlı Shopify mağazası bağlanamaz.")
    if not SHOPIFY_API_KEY or not SHOPIFY_API_SECRET:
        raise HTTPException(
            status_code=500,
            detail="Shopify OAuth configuration is missing. Set SHOPIFY_API_KEY and SHOPIFY_API_SECRET in Railway.",
        )

    shop = normalize_shop_domain(req.shop)
    db = get_supabase()
    user_result = db.table("users").select("plan,stores").eq("email", payload["sub"]).execute()
    if not user_result.data:
        raise HTTPException(status_code=404, detail="User not found.")
    stores = user_result.data[0].get("stores") or []
    if not isinstance(stores, list):
        stores = []
    if not store_already_connected(stores, "shopify", shop):
        # Shopify requirement 2.3.1: a store is installed from Shopify, never from an address typed here. This only renews a permission.
        _refuse_second_account(db, payload["sub"], shop, req.lang)
        raise HTTPException(status_code=409, detail=_in_language(
            req.lang,
            "Yeni bir mağaza Shopify üzerinden eklenir: OPS’u mağazanın Shopify yönetiminde aç, sonra Ayarlar > Mağaza Bağlantıları bölümündeki kodu oraya yaz.",
            "A new store is added from Shopify: open OPS in that store's Shopify admin, then enter the code from Settings > Store Connections there.",
            "Ein neuer Shop wird über Shopify hinzugefügt: Öffnen Sie OPS im Shopify-Admin des Shops und geben Sie dort den Code aus Einstellungen > Shop-Verbindungen ein.",
        ), headers={"X-OPS-Reason": "install_from_shopify"})

    state = create_shopify_state(payload["sub"], shop)
    redirect_uri = f"{BACKEND_PUBLIC_URL}/shopify/callback"
    params = {
        "client_id": SHOPIFY_API_KEY,
        "scope": SHOPIFY_SCOPES,
        "redirect_uri": redirect_uri,
        "state": state,
    }
    install_url = f"https://{shop}/admin/oauth/authorize?{urlencode(params, doseq=True)}"
    return {"success": True, "install_url": install_url, "shop": shop, "scopes": SHOPIFY_SCOPES}


@app.get("/shopify/callback")
def shopify_callback(request: Request):
    params = dict(request.query_params)
    shop = normalize_shop_domain(params.get("shop", ""))
    state = params.get("state", "")
    code = params.get("code", "")

    if not code:
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error=missing_code")
    if not verify_shopify_hmac(params):
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error=bad_hmac")

    try:
        state_payload = verify_shopify_state(state, shop)
    except HTTPException:
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error=bad_state")

    if state_payload.get("mode") != "embedded" and any(other != state_payload["sub"] for other in store_link.holders(get_supabase(), shop)):
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error={STORE_ELSEWHERE}")  # before a new token is asked for

    try:
        token_response = requests.post(
            f"https://{shop}/admin/oauth/access_token",
            data={
                "client_id": SHOPIFY_API_KEY,
                "client_secret": SHOPIFY_API_SECRET,
                "code": code,
                "expiring": "1",
            },
            headers={"Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded"},
            timeout=30,
        )
        token_response.raise_for_status()
        token_data = token_response.json()
    except requests.exceptions.RequestException as e:
        print(f"Shopify token exchange failed for {shop}: {e}")
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error=token_exchange_failed")

    access_token = token_data.get("access_token")
    if not access_token:
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error=no_access_token")

    if state_payload.get("mode") == "embedded":
        try:
            account = ensure_shopify_user(
                shop,
                access_token,
                token_data.get("scope", SHOPIFY_SCOPES),
                token_data,
            )
        except HTTPException as e:
            return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error={quote(str(e.detail))}")
        if SHOPIFY_API_KEY:
            return RedirectResponse(
                f"https://admin.shopify.com/store/{quote(shopify_store_handle(shop))}/apps/{quote(SHOPIFY_API_KEY)}"
            )
        session = create_shopify_embedded_token(account["email"], shop)
        return RedirectResponse(f"{BACKEND_PUBLIC_URL}/shopify/app?" + urlencode({"shop": shop, "session": session}))

    user_email = state_payload["sub"]
    try:
        save_shopify_store(
            user_email,
            shop,
            access_token,
            token_data.get("scope", SHOPIFY_SCOPES),
            token_data,
        )
    except HTTPException as e:
        return RedirectResponse(f"{FRONTEND_PUBLIC_URL}/app.html?shopify_error={quote(str(e.detail))}")

    try:
        sync_shopify_active_subscription(user_email, shop, access_token)
    except Exception as exc:
        logger.warning("Shopify subscription sync on callback skipped for %s: %s", shop, type(exc).__name__)

    db = get_supabase()
    user_result = db.table("users").select("plan").eq("email", user_email).execute()
    billing_state = get_user_billing_state(user_email)
    plan_key = billing_state.get("plan", user_result.data[0].get("plan", "free") if user_result.data else "free")
    ops_token = create_token(user_email, plan_key)
    return RedirectResponse(
        f"{FRONTEND_PUBLIC_URL}/app.html#shopify_connected=1&shop={quote(shop)}&token={quote(ops_token)}"
    )


@app.get("/shopify/status")
def shopify_status(payload: dict = Depends(verify_token)):
    db = get_supabase()
    result = db.table("users").select("plan,stores").eq("email", payload["sub"]).execute()
    user_row = result.data[0] if result.data else {}
    user_row = sync_user_shopify_billing(payload["sub"], user_row) or user_row
    stores = user_row.get("stores", []) if user_row else []
    if not isinstance(stores, list):
        stores = []
    billing_state = _billing_state_fast(payload["sub"], user_row)
    plan_key = billing_state.get("plan", user_row.get("plan", payload.get("plan", "free")) if user_row else payload.get("plan", "free"))
    plan = PLANS.get(plan_key, PLANS["free"])
    shopify_stores = [
        public_store(store)
        for store in stores
        if isinstance(store, dict) and store.get("platform") == "shopify"
    ]
    shopify_count = connected_store_count(stores, "shopify")
    mp_count = connected_marketplace_count(db, payload["sub"])
    connected_count = shopify_count + mp_count
    max_stores = int(plan.get("max_stores", 1))
    return {
        "success": True,
        "stores": shopify_stores,
        "plan": plan_key,
        "max_stores": max_stores,
        "shopify_count": shopify_count,
        "marketplace_count": mp_count,
        "connected_count": connected_count,
        "can_add_store": connected_count < max_stores,
        "listing_url": SHOPIFY_APP_LISTING_URL,
        "billing": billing_state,
    }


@app.post("/shopify/webhooks/app-uninstalled")
async def shopify_app_uninstalled(request: Request):
    raw_body = await request.body()
    if not verify_shopify_webhook(raw_body, request.headers.get("X-Shopify-Hmac-Sha256", "")):
        raise HTTPException(status_code=401, detail="Invalid Shopify webhook signature.")
    shop = normalize_shop_domain(request.headers.get("X-Shopify-Shop-Domain", ""))
    disconnect_shopify_store(shop)
    return {"success": True}


@app.post("/shopify/webhooks/app-subscriptions-update")
async def shopify_app_subscription_update(request: Request):
    raw_body = await request.body()
    if not verify_shopify_webhook(raw_body, request.headers.get("X-Shopify-Hmac-Sha256", "")):
        raise HTTPException(status_code=401, detail="Invalid Shopify webhook signature.")

    shop = normalize_shop_domain(request.headers.get("X-Shopify-Shop-Domain", ""))
    payload = parse_shopify_webhook_json(raw_body)
    subscription = payload.get("app_subscription") if isinstance(payload.get("app_subscription"), dict) else payload
    connected = find_shopify_store_by_domain(shop)
    if not connected:
        return {"success": True, "ignored": "shop_not_connected"}

    store = connected["store"]
    status_value = str(subscription.get("status") or "").strip().lower()
    plan = plan_from_shopify_handle(
        subscription.get("name")
        or subscription.get("plan_handle")
        or store.get("billing_pending_plan", "")
    )
    if status_value in ("active", "accepted") and plan in PAID_PLANS:
        mark_shopify_billing(connected["user"]["email"], shop, plan, "active")
    else:
        synced = ""
        try:
            tok = store.get("access_token", "")
            try:
                refreshed = await run_in_threadpool(refresh_shopify_store, connected["user"]["email"], store)
                tok = (refreshed or {}).get("access_token") or tok
            except Exception:
                pass
            if tok:
                synced = await run_in_threadpool(
                    sync_shopify_active_subscription,
                    connected["user"]["email"],
                    shop,
                    tok,
                )
        except Exception as exc:
            logger.warning("Webhook GraphQL verify skipped for %s: %s", shop, type(exc).__name__)
        if not synced and status_value in ("cancelled", "canceled", "declined", "expired", "frozen", "inactive"):
            clear_shopify_billing(connected["user"]["email"], shop, status_value or "cancelled")

    return {"success": True}


@app.post("/shopify/webhooks/privacy")
async def shopify_privacy_webhook(request: Request):
    raw_body = await request.body()
    if not verify_shopify_webhook(raw_body, request.headers.get("X-Shopify-Hmac-Sha256", "")):
        raise HTTPException(status_code=401, detail="Invalid Shopify webhook signature.")
    payload = parse_shopify_webhook_json(raw_body)
    topic = (request.headers.get("X-Shopify-Topic") or "").strip().lower()

    if topic == "customers/data_request":
        _audit_pii_access("shopify-webhook", shop_domain_from_privacy_payload(payload, request), "webhook_customers_data_request", 0)
        # Nothing about a buyer is stored, so there is nothing to hand to the merchant. Shopify wants no data in the answer.
        return {"success": True}

    if topic == "customers/redact":
        shop = shop_domain_from_privacy_payload(payload, request)
        _invalidate_shopify_cache(shop_domain=shop)
        _audit_pii_access("shopify-webhook", shop, "webhook_customers_redact", 0)
        return {"success": True}

    if topic == "shop/redact":
        shop = shop_domain_from_privacy_payload(payload, request)
        _invalidate_shopify_cache(shop_domain=shop)
        changed_users = await run_in_threadpool(redact_shopify_store_data, shop)
        _audit_pii_access("shopify-webhook", shop, "webhook_shop_redact", changed_users)
        return {"success": True, "shop": shop, "redacted_users": changed_users}

    return {"success": True, "topic": topic or "unknown"}


@app.post("/shopify/webhooks/data-sync")
async def shopify_data_sync_webhook(request: Request):
    """Invalidate live Shopify sync cache immediately on order/refund/product/inventory webhook events (2.1.4)."""
    raw_body = await request.body()
    if not verify_shopify_webhook(raw_body, request.headers.get("X-Shopify-Hmac-Sha256", "")):
        raise HTTPException(status_code=401, detail="Invalid Shopify webhook signature.")
    shop = normalize_shop_domain(request.headers.get("X-Shopify-Shop-Domain", ""))
    topic = (request.headers.get("X-Shopify-Topic") or "").strip().lower()
    cleared = _invalidate_shopify_cache(shop_domain=shop)
    return {"success": True, "shop": shop, "topic": topic or "sync", "cache_cleared": cleared}


# ─────────────────────────────────────────────
# ANALİZ ENDPOINTİ
# ─────────────────────────────────────────────

@app.get("/analysis/step")
async def analysis_step(request_id: str, payload: dict = Depends(verify_token)):
    """The step the caller's own running analysis has reached. Reads nothing from the store and costs nothing."""
    return analysis_steps.of(payload["sub"], request_id)


@app.post("/analysis/run")
async def run_analysis(req: AnalysisRequest, payload: dict = Depends(verify_token)):
    db = get_supabase()
    email = payload["sub"]

    user_data = db.table("users").select("plan,stores").eq("email", email).execute()
    if not user_data.data:
        raise HTTPException(status_code=404, detail="User not found.")

    # JWT plan bilgisi eski kalabilir; kullanım ve limit için her zaman DB'deki güncel planı esas al.
    plan_key = user_data.data[0].get("plan") or payload.get("plan", "free")
    plan = PLANS.get(plan_key, PLANS["free"])

    platform = (req.platform or "shopify").lower()
    connected_store = None
    if platform == "shopify" and not req.use_mock:
        connected_store = get_connected_shop(email, req.connected_shop or req.shopify_domain)
        if not connected_store:
            raise HTTPException(
                status_code=400,
                detail="No connected Shopify store was found for this account. Install OPS through Shopify first.",
            )

    shop_domain = (connected_store or {}).get("domain") or req.shopify_domain or ""
    shop_token = (connected_store or {}).get("access_token") if platform == "shopify" else (req.shopify_token or "")
    if platform == "shopify" and not req.use_mock:
        if not shop_domain:
            raise HTTPException(status_code=400, detail="A Shopify store domain is required for live analysis.")
        shop_domain = normalize_shop_domain(shop_domain)
        if not shop_token:
            raise HTTPException(status_code=400, detail="A Shopify access token is required for live analysis.")
    elif platform == "woocommerce":
        if not req.use_mock:
            if not shop_domain:
                raise HTTPException(status_code=400, detail="A WooCommerce store URL is required for live analysis.")
            if "::" not in (shop_token or ""):
                raise HTTPException(status_code=400, detail="WooCommerce Consumer Key and Secret are required.")
            shop_domain = normalize_store_url(shop_domain)

    if req.use_mock:
        sample = await _run_analysis_work(db, email, req, plan_key, plan, platform, shop_domain, shop_token)
        sample.pop("ai_failed", None)
        return sample
    return await _with_analysis_right(db, email, plan_key, plan, "analysis", req.request_id, req.language,
                                      lambda: _run_analysis_work(db, email, req, plan_key, plan, platform, shop_domain, shop_token))


_MAILS: set = set()  # a task nobody holds can be dropped before it ran


async def _mail_analysis(db: Any, email: str, result_data: dict) -> None:
    try:
        rows = (await run_in_threadpool(lambda: db.table("users").select("name").eq("email", email).execute())).data
        await send_analysis_email(email, rows[0]["name"] if rows else email, result_data)
    except Exception as exc:
        logger.warning("Analysis e-mail not sent: %s", type(exc).__name__)


async def _run_analysis_work(db: Any, email: str, req: AnalysisRequest, plan_key: str, plan: dict, platform: str, shop_domain: str, shop_token: str) -> dict:
    # Veri çek
    try:
        if platform == "woocommerce":
            consumer_key, consumer_secret = shop_token.split("::", 1)
            report = await _timed("shop_read", run_woocommerce_pipeline, WooCommerceConfig(
                store_url=shop_domain,
                consumer_key=consumer_key,
                consumer_secret=consumer_secret,
                use_mock=req.use_mock,
            ))
        else:
            shopify_config = ShopifyConfig(
                shop_domain=shop_domain,
                access_token=shop_token,
                api_version=SHOPIFY_API_VERSION,
                use_mock=req.use_mock,
                mock_order_count=200,
            )
            report = await _timed("shop_read", run_pipeline if req.use_mock else run_shopify_live_pipeline, shopify_config)
            if not req.use_mock:
                _audit_pii_access(email, shop_domain, "live_analysis_customers_sync", len(report.get("raw_customers") or []))
    except requests.exceptions.HTTPError as e:
        status_code = e.response.status_code if e.response is not None else 502
        if platform == "woocommerce":
            if status_code in (401, 403):
                raise HTTPException(
                    status_code=status_code,
                    detail="WooCommerce credentials were rejected. Verify the Consumer Key and Consumer Secret.",
                )
            raise HTTPException(status_code=502, detail=f"WooCommerce API returned HTTP {status_code}.")
        if status_code in (401, 403):
            raise HTTPException(
                status_code=status_code,
                detail=(
                    "Shopify credentials were rejected. Confirm the token is valid and the "
                    "read_orders, read_products, read_inventory scopes are granted."
                ),
            )
        raise HTTPException(status_code=502, detail=f"Shopify API returned HTTP {status_code}.")
    except requests.exceptions.Timeout:
        if platform == "woocommerce":
            raise HTTPException(status_code=504, detail="WooCommerce API timed out. Try again shortly.")
        raise HTTPException(status_code=504, detail="Shopify API timed out. Try again shortly.")
    except requests.exceptions.RequestException as e:
        if platform == "woocommerce":
            raise HTTPException(status_code=502, detail=f"WooCommerce connection error: {str(e)}")
        raise HTTPException(status_code=502, detail=f"Shopify connection error: {str(e)}")
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis could not be started: {str(e)}")

    # AI analiz
    # Sample data costs no right, so it never reaches the paid AI.
    ai_result, ai_failed = await _analyse_with_ai(report, plan, req.language, email, paid=not req.fast_ai and not req.use_mock)

    # Meta Ads (Pro plan)
    meta_data = None
    should_run_meta = plan["meta"] and (
        (req.meta_token and req.meta_account) or (req.use_mock and req.use_mock_meta)
    )
    if should_run_meta:
        meta_cfg = MetaConfig(
            access_token=req.meta_token or "",
            ad_account_id=req.meta_account or "",
            use_mock=req.use_mock_meta,
        )
        products_df = report.get("products_df")
        meta_result = run_meta_analysis(meta_cfg, products_df)
        meta_data = {
            "roas_analysis": meta_result["roas_analysis"],
            "cross_alarms": meta_result["cross_alarms"],
            "campaign_summary": meta_result["campaign_summary"].to_dict("records"),
        }

    extended = await _timed("extra", run_extended_analysis, report)

    # Analiz sonucu
    result_data = make_json_safe({
        "analysis": ai_result.get("analysis", {}),
        **make_analysis_context(
            report,
            shop_domain or "Demo Store",
            "demo" if req.use_mock else platform,
            ai_result.get("model", "ops-rules-real-data"),
        ),
        "extended": extended,
        "metrics": build_metrics_payload(report),
        "series": {
            "daily_revenue": build_daily_revenue_points(report),
        },
    })

    mail = asyncio.create_task(_mail_analysis(db, email, result_data))  # the result does not wait for the e-mail
    _MAILS.add(mail)
    mail.add_done_callback(_MAILS.discard)

    return make_json_safe({
        "success": True,
        **make_analysis_context(
            report,
            shop_domain or "Demo Store",
            "demo" if req.use_mock else platform,
            ai_result.get("model", "ops-rules-real-data"),
        ),
        "analysis": ai_result.get("analysis", {}),
        "generated_at": ai_result.get("generated_at", datetime.now().isoformat()),
        "metrics": build_metrics_payload(report),
        "meta": meta_data,
        "extended": extended,
        "series": {
            "daily_revenue": build_daily_revenue_points(report),
        },
        "sync_status": report.get("sync_status", {}),
        "user_plan": plan_key,
        "ai_failed": ai_failed,
    })


@app.post("/report/pdf")
def create_pdf_report(req: PDFReportRequest, payload: dict = Depends(verify_token)):
    result = make_json_safe(req.result or {})
    shop_name = (req.shop_name or result.get("shop_name") or "OPS Store").strip()
    meta_result = req.meta if req.meta is not None else result.get("meta")

    if not result.get("analysis"):
        raise HTTPException(status_code=400, detail="Run an analysis before downloading a PDF report.")

    try:
        pdf_bytes = generate_pdf_report(result, meta_result, shop_name)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF report could not be generated: {str(e)}")

    safe_shop = re.sub(r"[^A-Za-z0-9._-]+", "_", shop_name).strip("_") or "OPS_Report"
    filename = f"OPS_Report_{safe_shop}_{datetime.utcnow().strftime('%Y-%m-%d')}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


# ─────────────────────────────────────────────
# ASK OPS — AI OPERATOR ENDPOINT
# ─────────────────────────────────────────────

def compact_ai_context(ctx: dict) -> dict:
    """Keep the model context focused on operating signals instead of raw store dumps."""
    ctx = ctx or {}
    analysis = ctx.get("analysis") or {}
    metrics = ctx.get("metrics") or {}
    extended = ctx.get("extended") or {}
    meta = ctx.get("meta") or {}
    return make_json_safe({
        "shop_name": ctx.get("shop_name"),
        "data_source": ctx.get("data_source"),
        "currency": ctx.get("currency"),
        "record_counts": ctx.get("record_counts"),
        "analysis": {
            "overall_health_score": analysis.get("overall_health_score"),
            "executive_summary": analysis.get("executive_summary"),
            "findings": (analysis.get("findings") or [])[:6],
            "quick_wins": (analysis.get("quick_wins") or [])[:8],
            "swot": analysis.get("swot") or {},
        },
        "metrics": {
            "revenue": metrics.get("revenue") or {},
            "fulfillment": metrics.get("fulfillment") or {},
            "inventory": {
                **(metrics.get("inventory") or {}),
                "products": ((metrics.get("inventory") or {}).get("products") or [])[:12],
            },
        },
        "extended": {
            # The page sends this context; one saved before 2026-12-30 can still list customers' e-mail addresses.
            "churn": {k: v for k, v in (extended.get("churn") or {}).items() if k != "top_at_risk"},
            "price_elasticity": extended.get("price_elasticity") or {},
            "forecast": {
                **(extended.get("forecast") or {}),
                "forecast_30_days": ((extended.get("forecast") or {}).get("forecast_30_days") or [])[:10],
            },
            "benchmark": extended.get("benchmark") or {},
        },
        "meta": {
            "cross_alarms": (meta.get("cross_alarms") or [])[:6],
            "campaign_summary": (meta.get("campaign_summary") or [])[:8],
        } if isinstance(meta, dict) else {},
    })


def fallback_ops_answer(question: str, ctx: dict, mode: str, language: str = "en") -> dict:
    metrics = (ctx or {}).get("metrics") or {}
    analysis = (ctx or {}).get("analysis") or {}
    revenue = metrics.get("revenue") or {}
    fulfillment = metrics.get("fulfillment") or {}
    inventory = metrics.get("inventory") or {}
    products = inventory.get("products") or []
    findings = analysis.get("findings") or []
    quick_wins = analysis.get("quick_wins") or []
    cancel_rate = float(revenue.get("cancel_rate") or revenue.get("cancellation_rate") or 0)
    refund_rate = float(revenue.get("refund_rate") or 0)
    ft_mean = float(fulfillment.get("mean") or 0)
    critical_products = [
        p for p in products
        if float(p.get("current_stock") or p.get("inventory") or 0) <= 10
    ]
    currency = str(ctx.get("currency") or "").strip().upper() if ctx else ""
    basket = f"{float(revenue.get('aov') or 0):,.2f} {currency}".strip()
    q = (question or "").lower()
    lang = "tr" if (language or "").lower().startswith("tr") else "en"
    if lang == "tr":
        if "iade" in q or "refund" in q or "return" in q:
            answer = (
                f"OPS iade baskısını %{refund_rate:.1f} seviyesinde görüyor. "
                f"Ortalama gönderim süresi {ft_mean:.1f} saat. İadelerin nedenini görmek için en çok iade edilen ürünlere ve iade notlarına bak."
            )
        elif "stok" in q or "stock" in q or "sku" in q or "envanter" in q:
            names = ", ".join((p.get("title") or p.get("name") or "SKU") for p in critical_products[:3]) or "kritik SKU yok"
            answer = (
                f"OPS {len(critical_products)} üründe stok riski buldu. "
                f"Önce {names} ürünlerine bak. Kampanyalar trafik göndermeye devam ederse kaçan talep ve boşa giden reklam harcaması oluşabilir."
            )
        elif "aov" in q or "bundle" in q or "sepet" in q:
            answer = (
                f"Ortalama sepet {basket}. "
                "OPS bunu yüksek marjlı ana ürünleri yavaş dönen stoklarla bundle yaparak ve düşük elastikiyetli SKU'larda küçük fiyat artışı test ederek korurdu."
            )
        else:
            top = findings[0] if findings else {}
            action = quick_wins[0] if quick_wins else "En yüksek riskli bulguya bir sorumlu ata ve sonraki veri senkronundan sonra tekrar kontrol et."
            answer = (
                f"OPS şununla başlardı: {top.get('title', 'en yüksek riskli operasyon sinyali')}. "
                f"Neden önemli: {top.get('description') or top.get('root_cause') or 'mağaza aktivitesini gereksiz marj kaybına çevirebilir.'} "
                f"Sonraki aksiyon: {action}"
            )
    elif "refund" in q or "return" in q:
        answer = (
            f"OPS sees refund pressure at {refund_rate:.1f}%. "
            f"Average shipping time is {ft_mean:.1f}h. To see why, look at the most refunded products and the refund notes."
        )
    elif "stock" in q or "sku" in q or "inventory" in q:
        names = ", ".join((p.get("title") or p.get("name") or "SKU") for p in critical_products[:3]) or "no critical SKU"
        answer = (
            f"OPS found {len(critical_products)} products at stock risk. "
            f"Start with {names}. The consequence is missed demand and wasted acquisition spend if campaigns keep driving traffic."
        )
    elif "aov" in q or "bundle" in q:
        answer = (
            f"The average order is {basket}. "
            "OPS would protect this by bundling high-margin hero products with slower-moving inventory, then testing a small price lift on low-elasticity SKUs."
        )
    else:
        top = findings[0] if findings else {}
        action = quick_wins[0] if quick_wins else "Assign an owner to the highest-risk finding and review again after the next data sync."
        answer = (
            f"OPS would start with: {top.get('title', 'the highest-risk operating signal')}. "
            f"Why it matters: {top.get('description') or top.get('root_cause') or 'it can turn store activity into avoidable margin loss.'} "
            f"Next action: {action}"
        )
    counts = (ctx or {}).get("record_counts") or {}
    return {
        "success": True,
        "mode": mode,
        "model": "ops-rule-fallback",
        "answer": answer,
        "confidence": ("Yüksek" if counts.get("orders", 0) >= 100 else "Orta") if lang == "tr" else ("High" if counts.get("orders", 0) >= 100 else "Medium"),
        "based_on": {
            "orders": counts.get("orders", 0),
            "products": counts.get("products", 0),
        },
        "suggested_actions": quick_wins[:3],
    }


@app.post("/ai/ask")
async def ask_ops(req: AIAskRequest, request: Request, payload: dict = Depends(verify_token)):
    question = (req.question or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question is required.")

    context = compact_ai_context(req.context)
    language = "tr" if (req.language or "").lower().startswith("tr") else "en"
    openai_key = os.environ.get("OPENAI_API_KEY", "")
    if not openai_key or not await run_in_threadpool(_paid_ai_open, payload["sub"]):
        return fallback_ops_answer(question, context, req.mode, language)
    await run_in_threadpool(_guard_ai_usage, request, payload["sub"])

    system = (
        "You are OPS, an AI operations analyst for Shopify founders. "
        "Answer like an opinionated AI COO, not a generic dashboard assistant. "
        "Use the provided context only. Focus on profit leaks, operational risk, cause, consequence, next action, and confidence. "
        "Be concise, evidence-based, and practical. Do not invent exact data not present in context. "
        f"Answer in {'Turkish' if language == 'tr' else 'English'}. "
        "Return valid JSON only."
    )
    user_prompt = {
        "question": question,
        "mode": req.mode,
        "language": language,
        "context": context,
        "response_contract": {
            "answer": "3-6 sentence answer with cause, consequence, and next action",
            "confidence": "Low, Medium, or High; use Turkish equivalents when language is tr",
            "based_on": "short evidence summary",
            "suggested_actions": "array of up to 3 action strings",
        },
    }
    try:
        parsed, response = await run_in_threadpool(
            create_json_response,
            model=os.environ.get("OPENAI_ASK_MODEL", "gpt-6-astra"),
            system=system, user=ai_client.without_emails(json.dumps(user_prompt, ensure_ascii=False)),
            max_output_tokens=4000, feature="ask_ops",
        )
        if not isinstance(parsed.get("answer"), str) or not parsed["answer"].strip():
            raise ValueError("AI answer is empty")
        return make_json_safe({
            "success": True,
            "mode": req.mode,
            "model": response.model,
            "answer": parsed.get("answer") or "",
            "confidence": parsed.get("confidence") or "Medium",
            "based_on": parsed.get("based_on") or context.get("record_counts") or {},
            "suggested_actions": parsed.get("suggested_actions") or [],
        })
    except Exception as exc:
        logger.warning("Ask OPS OpenAI fallback: %s", exc.__class__.__name__)
        return fallback_ops_answer(question, context, req.mode, language)


# ─────────────────────────────────────────────
# CSV / EXCEL UPLOAD ENDPOINTİ
# ─────────────────────────────────────────────

@app.post("/analysis/upload")
async def upload_analysis(
    file: UploadFile = File(...),
    platform: str = Form("generic"),
    language: str = Form("en"),
    request_id: str = Form(""),
    payload: dict = Depends(verify_token),
):
    filename = file.filename or "upload"
    allowed_ext = (".csv", ".xlsx", ".xls")
    if not filename.lower().endswith(allowed_ext):
        raise HTTPException(status_code=400, detail="Upload a CSV or Excel file.")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    db = get_supabase()
    user_result = db.table("users").select("plan").eq("email", payload["sub"]).execute()
    if not user_result.data:
        raise HTTPException(status_code=404, detail="User not found.")
    plan_key = user_result.data[0].get("plan", payload.get("plan", "free"))
    plan = PLANS.get(plan_key, PLANS["free"])
    return await _with_analysis_right(db, payload["sub"], plan_key, plan, "upload", request_id, language,
                                      lambda: _upload_analysis_work(db, payload, plan_key, plan, filename, content, platform, language))


async def _upload_analysis_work(db: Any, payload: dict, plan_key: str, plan: dict, filename: str, content: bytes, platform: str, language: str) -> dict:
    try:
        df = read_upload_dataframe(filename, content)
        report = build_report_from_upload(df, platform.lower().strip() or "generic", filename)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse upload: {str(e)}")

    ai_result, ai_failed = await _analyse_with_ai(report, plan, language, payload["sub"])

    extended = await _timed("extra", run_extended_analysis, report)
    result_data = make_json_safe({
        "analysis": ai_result.get("analysis", {}),
        **make_analysis_context(
            report,
            f"{platform.title()} Upload",
            platform.lower().strip() or "upload",
            ai_result.get("model", "ops-rules-upload-data"),
        ),
        "extended": extended,
        "metrics": build_metrics_payload(report),
        "series": {
            "daily_revenue": build_daily_revenue_points(report),
        },
    })
    result_data["user_plan"] = plan_key
    result_data["upload_filename"] = filename
    result_data["ai_failed"] = ai_failed
    return result_data


# ─────────────────────────────────────────────
# PDF ENDPOINTİ
# ─────────────────────────────────────────────

@app.post("/analysis/pdf")
async def get_pdf(req: AnalysisRequest, payload: dict = Depends(verify_token)):
    from fastapi.responses import Response
    db = get_supabase()
    user_result = db.table("users").select("plan").eq("email", payload["sub"]).execute()
    plan_key = user_result.data[0].get("plan", payload.get("plan", "free")) if user_result.data else payload.get("plan", "free")
    plan = PLANS.get(plan_key, PLANS["free"])

    if not plan["pdf"]:
        raise HTTPException(status_code=403, detail="PDF export requires Starter, Growth, or Scale.")

    # Analiz çalıştır
    analysis_response = await run_analysis(req, payload)

    # PDF oluştur (mock result formatına çevir)
    mock_result = {
        "success": True,
        "analysis": analysis_response["analysis"],
        "metrics": {
            "fulfillment_time": {**analysis_response["metrics"]["fulfillment"], "total_fulfilled": analysis_response["metrics"]["fulfillment"]["total"]},
            "revenue": analysis_response["metrics"]["revenue"],
            "inventory": analysis_response["metrics"]["inventory"],
        },
        "generated_at": analysis_response["generated_at"],
    }

    shop_label = analysis_response.get("shop_name") or (
        "Demo Store" if req.use_mock else
        (req.shopify_domain or req.connected_shop or ("WooCommerce Store" if (req.platform or "").lower() == "woocommerce" else "Connected Store"))
    )
    pdf_bytes = generate_pdf_report(mock_result, None, shop_label)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=ops_report.pdf"},
    )


# ─────────────────────────────────────────────
# STRIPE ÖDEMELERİ
# ─────────────────────────────────────────────

class CheckoutRequest(BaseModel):
    plan: str
    success_url: str
    cancel_url: str


def stripe_price_ids() -> dict:
    return {
        "starter": os.environ.get("STRIPE_PRICE_STARTER", ""),
        "growth": os.environ.get("STRIPE_PRICE_GROWTH", ""),
        "scale": os.environ.get("STRIPE_PRICE_SCALE", ""),
    }


def stripe_plan_from_subscription(subscription: dict) -> str:
    items = ((subscription or {}).get("items") or {}).get("data") or []
    plan_by_price = {price_id: plan for plan, price_id in stripe_price_ids().items() if price_id}
    for item in items:
        price_id = ((item.get("price") or {}).get("id") or "")
        if price_id in plan_by_price:
            return plan_by_price[price_id]
    return ""


def stripe_customer_email(stripe_module, customer_id: str) -> str:
    if not customer_id:
        return ""
    try:
        customer = stripe_module.Customer.retrieve(customer_id)
        return (customer.get("email") or "").lower().strip()
    except Exception as exc:
        print(f"Stripe customer email lookup warning: {exc.__class__.__name__}")
        return ""


def has_active_stripe_subscription(stripe_module, email: str) -> bool:
    try:
        customers = stripe_module.Customer.list(email=email, limit=1)
        if not customers.data:
            return False
        for status_name in ("active", "trialing"):
            subscriptions = stripe_module.Subscription.list(
                customer=customers.data[0].id,
                status=status_name,
                limit=1,
            )
            if subscriptions.data:
                return True
    except Exception as exc:
        print(f"Stripe duplicate subscription check warning: {exc.__class__.__name__}")
        raise HTTPException(status_code=503, detail="Subscription status is temporarily unavailable. Please retry.")
    return False


@app.get("/billing/status")
def billing_status(payload: dict = Depends(verify_token)):
    state = get_user_billing_state(payload["sub"])
    return {"success": True, **state}


@app.post("/payments/create-checkout")
def create_checkout(req: CheckoutRequest, payload: dict = Depends(verify_token)):
    billing = get_user_billing_state(payload["sub"])
    if billing.get("has_shopify_store"):
        raise HTTPException(
            status_code=409,
            detail="This account is connected to Shopify. Manage the plan through Shopify to avoid duplicate billing.",
            headers={"X-OPS-Billing-Provider": "shopify"},
        )

    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    if not stripe.api_key:
        raise HTTPException(status_code=500, detail="Stripe is not configured.")

    if has_active_stripe_subscription(stripe, payload["sub"]):
        raise HTTPException(
            status_code=409,
            detail="This account already has an active OPS web subscription. Manage or cancel the current subscription before starting a new checkout.",
        )

    price_id = stripe_price_ids().get(req.plan)
    if not price_id:
        raise HTTPException(status_code=400, detail="Invalid plan.")

    try:
        session_kwargs: Dict[str, Any] = {
            "line_items": [{"price": price_id, "quantity": 1}],
            "mode": "subscription",
            "success_url": req.success_url,
            "cancel_url": req.cancel_url,
            "customer_email": payload["sub"],
            "metadata": {"user_email": payload["sub"], "plan": req.plan},
            "subscription_data": {"metadata": {"user_email": payload["sub"], "plan": req.plan}},
        }
        try:
            db = get_supabase()
            ref_res = db.table("referrals").select("id,referrer_email,discount_percent,reward_granted").eq("referred_email", payload["sub"]).eq("reward_granted", False).execute()
            if ref_res.data:
                pct = int(ref_res.data[0].get("discount_percent") or 20)
                coupon = stripe.Coupon.create(percent_off=pct, duration="once", name=f"OPS Davet İndirimi (%{pct})")
                coupon_id = getattr(coupon, "id", None) or (coupon.get("id") if isinstance(coupon, dict) else None)
                if coupon_id:
                    session_kwargs["discounts"] = [{"coupon": coupon_id}]
        except Exception:
            pass
        if "discounts" not in session_kwargs:
            session_kwargs["allow_promotion_codes"] = True
        session = stripe.checkout.Session.create(**session_kwargs)
        return {"success": True, "checkout_url": session.url}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/payments/webhook")
async def stripe_webhook(request: Request):
    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    webhook_secret = os.environ.get("STRIPE_WEBHOOK_SECRET", "")

    if not webhook_secret:
        raise HTTPException(status_code=503, detail="Stripe webhook verification is not configured.")

    body = await request.body()
    sig = request.headers.get("stripe-signature", "")

    try:
        event = stripe.Webhook.construct_event(body, sig, webhook_secret)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid Stripe webhook signature.")

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        email = session.get("customer_email") or session.get("metadata", {}).get("user_email")
        plan = session.get("metadata", {}).get("plan", "starter")
        if email:
            billing = get_user_billing_state(email)
            if billing.get("shopify_billing_active"):
                print(f"Stripe checkout ignored for Shopify-billed user: {email}")
                return {"status": "ok", "ignored": "shopify_billing_active"}
            db = get_supabase()
            db.table("users").update({"plan": plan}).eq("email", email).execute()
            print(f"✅ Plan updated: {email} -> {plan}")
            try:
                ref_rows = db.table("referrals").select("id,referrer_email,bonus_analyses,reward_granted").eq("referred_email", email.lower().strip()).eq("reward_granted", False).execute()
                if ref_rows.data:
                    ref_row = ref_rows.data[0]
                    # Credit first, mark second: Stripe repeats an event that failed, and the key keeps it to one credit.
                    grant_bonus_analyses(ref_row.get("referrer_email", ""), int(ref_row.get("bonus_analyses") or 15), "referral", f"referral:{ref_row['id']}")
                    db.table("referrals").update({"reward_granted": True}).eq("id", ref_row["id"]).execute()
            except Exception as exc:
                logger.error("Referral credit not stored, Stripe will repeat the event: %s", type(exc).__name__)
                raise HTTPException(status_code=503, detail="Referral credit could not be stored. Please repeat this event.")
            try:
                u_res = db.table("users").select("name,referral_code").eq("email", email).execute()
                u_row = u_res.data[0] if u_res.data else {}
                await send_subscription_welcome_email(email, u_row.get("name", ""), plan, u_row.get("referral_code", ""))
            except Exception:
                pass

    if event["type"] in ("customer.subscription.updated", "customer.subscription.deleted"):
        subscription = event["data"]["object"]
        email = (
            (subscription.get("metadata") or {}).get("user_email")
            or stripe_customer_email(stripe, subscription.get("customer", ""))
        )
        if email:
            billing = get_user_billing_state(email)
            if billing.get("shopify_billing_active"):
                print(f"Stripe subscription event ignored for Shopify-billed user: {email}")
                return {"status": "ok", "ignored": "shopify_billing_active"}
            status_value = str(subscription.get("status") or "").lower()
            next_plan = stripe_plan_from_subscription(subscription)
            if event["type"] == "customer.subscription.deleted" or status_value in ("canceled", "cancelled", "incomplete_expired", "unpaid"):
                next_plan = "free"
            elif status_value not in ("active", "trialing"):
                next_plan = "free"
            if next_plan in PLANS:
                db = get_supabase()
                db.table("users").update({"plan": next_plan}).eq("email", email).execute()
                print(f"✅ Stripe subscription synced: {email} -> {next_plan}")

    if event["type"] == "charge.refunded":
        charge = event["data"]["object"]
        if charge.get("refunded"):
            email = (
                (charge.get("billing_details") or {}).get("email")
                or charge.get("receipt_email")
                or stripe_customer_email(stripe, charge.get("customer", ""))
            )
            if email:
                billing = get_user_billing_state(email)
                if not billing.get("shopify_billing_active") and not has_active_stripe_subscription(stripe, email):
                    db = get_supabase()
                    db.table("users").update({"plan": "free"}).eq("email", email).execute()

    return {"status": "ok"}


class PlanChangeRequest(BaseModel):
    plan: str


class RefundRequest(BaseModel):
    reason: Optional[str] = ""


@app.post("/payments/change-plan")
async def change_subscription_plan(req: PlanChangeRequest, payload: dict = Depends(verify_token)):
    target_plan = (req.plan or "").strip().lower()
    if target_plan not in PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan.")

    email = payload["sub"]
    billing = get_user_billing_state(email)
    if billing.get("shopify_billing_active") or billing.get("is_locked_to_shopify"):
        return JSONResponse(
            status_code=409,
            content={
                "success": False,
                "billing_provider": "shopify",
                "shopify_pricing_url": billing.get("shopify_pricing_url", ""),
                "detail": "Bu hesabın plan değişiklikleri Shopify üzerinden yönetilir.",
            },
        )

    if target_plan == "free":
        return await cancel_subscription_for_user(payload)

    current_plan = normalize_plan_key(billing.get("plan") or "free")
    if target_plan == current_plan:
        return {"success": True, "plan": current_plan, "scheduled_downgrade": False, "message": "Zaten bu pakettesiniz."}

    current_price = PLANS.get(current_plan, {}).get("price", 0)
    target_price = PLANS.get(target_plan, {}).get("price", 0)
    is_downgrade = current_price > 0 and target_price < current_price

    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    if not stripe.api_key:
        raise HTTPException(status_code=503, detail="Ödeme altyapısı şu anda kullanılamıyor.")

    price_id = stripe_price_ids().get(target_plan)
    if not price_id:
        raise HTTPException(status_code=400, detail="Seçilen plan için ücret tanımı bulunamadı.")

    try:
        customers = stripe.Customer.list(email=email, limit=1)
        if not customers.data:
            raise HTTPException(status_code=404, detail="Aktif abonelik bulunamadı. Önce yeni bir plan başlatın.")
        subs = []
        for st in ("active", "trialing"):
            page = stripe.Subscription.list(customer=customers.data[0].id, status=st, limit=10)
            subs.extend(page.data)
        if not subs:
            raise HTTPException(status_code=404, detail="Aktif abonelik bulunamadı. Önce yeni bir plan başlatın.")
        sub = subs[0]
        items_obj = getattr(sub, "items", None) or (sub.get("items") if isinstance(sub, dict) else None)
        items_data = getattr(items_obj, "data", None) or (items_obj.get("data") if isinstance(items_obj, dict) else [])
        if not items_data:
            raise HTTPException(status_code=400, detail="Abonelik kalemi güncellenemedi.")
        first_item = items_data[0]
        item_id = getattr(first_item, "id", None) or first_item["id"]
        sub_id = getattr(sub, "id", None) or sub["id"]
        sub_schedule = getattr(sub, "schedule", None) or (sub.get("schedule") if isinstance(sub, dict) else None)

        if is_downgrade:
            now_ts = int(time.time())
            period_start = getattr(sub, "current_period_start", None) or (sub.get("current_period_start") if isinstance(sub, dict) else None) or now_ts
            period_end = getattr(sub, "current_period_end", None) or (sub.get("current_period_end") if isinstance(sub, dict) else None) or (now_ts + 30 * 86400)
            item_price_obj = getattr(first_item, "price", None) or (first_item.get("price") if isinstance(first_item, dict) else None)
            current_price_id = (
                getattr(item_price_obj, "id", None)
                or (item_price_obj.get("id") if isinstance(item_price_obj, dict) else None)
                or stripe_price_ids().get(current_plan)
            )
            sched_id = sub_schedule if isinstance(sub_schedule, str) else (getattr(sub_schedule, "id", None) or (sub_schedule.get("id") if isinstance(sub_schedule, dict) else None))
            if not sched_id:
                created_sched = stripe.SubscriptionSchedule.create(from_subscription=sub_id)
                sched_id = getattr(created_sched, "id", None) or created_sched["id"]
            stripe.SubscriptionSchedule.modify(
                sched_id,
                end_behavior="release",
                phases=[
                    {
                        "items": [{"price": current_price_id, "quantity": 1}],
                        "start_date": int(period_start),
                        "end_date": int(period_end),
                    },
                    {
                        "items": [{"price": price_id, "quantity": 1}],
                        "metadata": {"user_email": email, "plan": target_plan},
                    },
                ],
            )
            effective_at = datetime.utcfromtimestamp(int(period_end)).isoformat() + "Z"
            return {
                "success": True,
                "plan": current_plan,
                "scheduled_plan": target_plan,
                "scheduled_downgrade": True,
                "effective_at": effective_at,
                "message": (
                    f"Mevcut {PLANS[current_plan]['name']} paketiniz dönem sonuna kadar aktif kalacaktır. "
                    f"Sonraki fatura döneminde otomatik olarak {PLANS[target_plan]['name']} (${target_price}/ay) planına geçilecektir."
                ),
            }

        if sub_schedule:
            sched_id = sub_schedule if isinstance(sub_schedule, str) else (getattr(sub_schedule, "id", None) or (sub_schedule.get("id") if isinstance(sub_schedule, dict) else None))
            if sched_id:
                try:
                    stripe.SubscriptionSchedule.release(sched_id)
                except Exception:
                    pass

        stripe.Subscription.modify(
            sub_id,
            items=[{"id": item_id, "price": price_id}],
            cancel_at_period_end=False,
            proration_behavior="create_prorations",
            metadata={"user_email": email, "plan": target_plan},
        )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Plan değişikliği Stripe üzerinde tamamlanamadı. Lütfen tekrar deneyin.")

    db = get_supabase()
    db.table("users").update({"plan": target_plan}).eq("email", email).execute()
    new_token = create_token(email, target_plan, web_shop=payload.get("web_shop") or "")
    return {
        "success": True,
        "plan": target_plan,
        "scheduled_downgrade": False,
        "token": new_token,
        "message": f"Planınız {PLANS[target_plan]['name']} paketine güncellendi.",
    }


@app.post("/payments/portal")
def create_billing_portal(payload: dict = Depends(verify_token)):
    email = payload["sub"]
    billing = get_user_billing_state(email)
    if billing.get("shopify_billing_active") or billing.get("is_locked_to_shopify"):
        return JSONResponse(
            status_code=409,
            content={
                "success": False,
                "billing_provider": "shopify",
                "shopify_pricing_url": billing.get("shopify_pricing_url", ""),
                "detail": "Shopify abonelikleri Shopify üzerinden yönetilir.",
            },
        )

    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    if not stripe.api_key:
        raise HTTPException(status_code=503, detail="Fatura portalı şu anda kullanılamıyor.")

    try:
        customers = stripe.Customer.list(email=email, limit=1)
        if not customers.data:
            raise HTTPException(status_code=404, detail="Bu e-posta için Stripe müşteri kaydı bulunamadı.")
        portal = stripe.billing_portal.Session.create(
            customer=customers.data[0].id,
            return_url=f"{FRONTEND_PUBLIC_URL}/app.html",
        )
        return {"success": True, "url": portal.url}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Fatura portalı açılamadı.")


@app.post("/payments/refund")
async def request_or_process_refund(req: RefundRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"]
    reason = (req.reason or "").strip()[:500]
    billing = get_user_billing_state(email)
    if billing.get("shopify_billing_active"):
        return {
            "success": False,
            "billing_provider": "shopify",
            "shopify_pricing_url": billing.get("shopify_pricing_url", ""),
            "message": "Shopify üzerinden başlatılan aboneliklerin iptal ve iadeleri Shopify yönetim panelinden yapılır.",
        }

    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    eligible_charge_id = ""
    refund_amount = 0.0
    refund_currency = "USD"
    eligible_14_day = False

    if stripe.api_key:
        try:
            customers = stripe.Customer.list(email=email, limit=1)
            if customers.data:
                cust_id = customers.data[0].id
                charges = stripe.Charge.list(customer=cust_id, limit=5)
                recent_charge = next(
                    (
                        c for c in (getattr(charges, "data", []) or [])
                        if getattr(c, "paid", False)
                        and not getattr(c, "refunded", False)
                        and getattr(c, "amount", 0) > 0
                        and (time.time() - int(getattr(c, "created", 0) or 0)) <= 14 * 86400
                    ),
                    None,
                )
                if recent_charge:
                    eligible_14_day = True
                    eligible_charge_id = str(getattr(recent_charge, "id", "") or "")
                    refund_amount = round(float(getattr(recent_charge, "amount", 0)) / 100.0, 2)
                    refund_currency = str(getattr(recent_charge, "currency", "usd") or "usd").upper()
        except Exception as exc:
            logger.warning("Stripe refund eligibility lookup skipped for %s: %s", email, type(exc).__name__)

    request_id = None
    try:
        db = get_supabase()
        ins = db.table("refund_requests").insert({
            "user_email": email,
            "charge_id": eligible_charge_id,
            "amount": refund_amount,
            "currency": refund_currency,
            "reason": reason,
            "status": "pending",
        }).execute()
        if ins.data:
            request_id = ins.data[0].get("id")
    except Exception:
        pass

    admin_targets = sorted(get_admin_emails())
    summary_text = (
        f"OPS Intelligence İade Talebi (Yönetici Onayı Bekliyor)\n"
        f"Hesap: {email}\n"
        f"14 Gün Uygunluğu: {'Evet' if eligible_14_day else 'Manuel inceleme gerekli'}\n"
        f"Tutar: {refund_amount} {refund_currency}\n"
        f"Neden: {reason or '-'}\n\n"
        f"Onaylamak için Yönetici Panelini açın: {FRONTEND_PUBLIC_URL}/admin.html"
    )
    for target in admin_targets[:3]:
        try:
            await send_email(target, f"OPS İade Onayı Bekliyor — {email}", f"<pre>{summary_text}</pre>")
        except Exception:
            pass

    return {
        "success": True,
        "refunded": False,
        "queued": True,
        "pending_approval": True,
        "eligible_14_day": eligible_14_day,
        "request_id": request_id,
        "amount": refund_amount,
        "currency": refund_currency,
        "message": "İade talebiniz alındı ve yönetici onayına gönderildi. Onayladığınızda Stripe iadesi ve abonelik iptali gerçekleştirilecektir.",
    }

async def cancel_subscription_for_user(payload: dict) -> dict:
    email = payload["sub"]
    billing = get_user_billing_state(email)
    if billing.get("shopify_billing_active"):
        return {
            "success": False,
            "plan": billing.get("plan", "free"),
            "billing_provider": "shopify",
            "shopify_pricing_url": billing.get("shopify_pricing_url", ""),
            "message": "This subscription is managed in Shopify. Open Shopify billing to change or cancel the plan.",
        }

    import stripe
    stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
    if not stripe.api_key:
        raise HTTPException(status_code=503, detail="Subscription service is unavailable.")
    try:
        customers = stripe.Customer.list(email=email, limit=1)
        if not customers.data:
            raise HTTPException(status_code=404, detail="No active subscription was found.")
        subscriptions = []
        for subscription_status in ("active", "trialing"):
            page = stripe.Subscription.list(customer=customers.data[0].id, status=subscription_status, limit=100)
            if getattr(page, "has_more", False):
                raise HTTPException(status_code=503, detail="Too many subscriptions to cancel automatically.")
            subscriptions.extend(page.data)
        if not subscriptions:
            raise HTTPException(status_code=404, detail="No active subscription was found.")
        for subscription in subscriptions:
            stripe.Subscription.modify(subscription.id, cancel_at_period_end=True)
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=503, detail="Cancellation could not be confirmed. Please retry.")

    # The subscription remains active until Stripe confirms the end of the
    # paid period. The verified webhook updates access when it actually ends.
    current_plan = billing.get("plan", "free")
    return {
        # Legacy dashboards assume every success is an immediate downgrade.
        # Keep them in their existing session while displaying the message.
        "success": False,
        "plan": current_plan,
        "cancel_at_period_end": True,
        "message": "Cancellation is scheduled for the end of the current billing period.",
    }

@app.post("/payments/cancel")
async def cancel_payment(payload: dict = Depends(verify_token)):
    return await cancel_subscription_for_user(payload)

@app.post("/payments/cancel-subscription")
async def cancel_subscription(payload: dict = Depends(verify_token)):
    return await cancel_subscription_for_user(payload)

@app.put("/user/plan")
def update_plan(plan: str, payload: dict = Depends(verify_token)):
    if plan not in PLANS:
        raise HTTPException(status_code=400, detail="Invalid plan.")
    if plan != "free":
        raise HTTPException(
            status_code=402,
            detail="Paid plans must be activated through Shopify Billing or OPS checkout.",
        )
    billing = get_user_billing_state(payload["sub"])
    if billing.get("shopify_billing_active") and plan != billing.get("plan"):
        raise HTTPException(
            status_code=409,
            detail="This plan is managed through Shopify. Change or cancel it from Shopify billing.",
        )

    db = get_supabase()
    db.table("users").update({"plan": plan}).eq("email", payload["sub"]).execute()

    new_token = create_token(payload["sub"], plan, web_shop=payload.get("web_shop") or "")
    return {"success": True, "token": new_token, "plan": plan}


class PublicChatMessage(BaseModel):
    role: str
    content: str


class PublicChatRequest(BaseModel):
    messages: List[PublicChatMessage]
    language: Optional[str] = "tr"


_FX_CACHE: Dict[str, Any] = {"data": None, "fetched_at": 0.0}
_FX_TTL_SECONDS = 3600


@app.get("/api/fx")
async def get_public_fx_rates():
    now = time.time()
    cached = _FX_CACHE.get("data")
    if cached and (now - _FX_CACHE.get("fetched_at", 0.0)) < _FX_TTL_SECONDS:
        return cached

    urls = (
        "https://api.frankfurter.app/latest?from=EUR&to=USD,TRY",
        "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,TRY",
    )
    async with httpx.AsyncClient(timeout=8.0) as client:
        for url in urls:
            try:
                res = await client.get(url)
                if res.status_code != 200:
                    continue
                payload = res.json()
                rates = payload.get("rates") or {}
                usd = float(rates.get("USD") or 0)
                try_rate = float(rates.get("TRY") or 0)
                day = payload.get("date")
                if usd > 0 and try_rate > 0 and day:
                    normalized = {"base": "EUR", "date": day, "rates": {"USD": usd, "TRY": try_rate}}
                    _FX_CACHE["data"] = normalized
                    _FX_CACHE["fetched_at"] = now
                    return normalized
            except Exception:
                continue

    if cached:
        return cached
    raise HTTPException(status_code=503, detail="Exchange rates are temporarily unavailable.")


def _member_email(request: Request) -> str:
    """Who is signed in, or "" for a visitor. The chat answers both."""
    scheme, _, token = (request.headers.get("authorization") or "").strip().partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return ""
    try:
        return str(jwt.decode(token.strip(), JWT_SECRET, algorithms=[JWT_ALGORITHM]).get("sub") or "").lower().strip()
    except jwt.PyJWTError:
        return ""


@app.post("/api/chat")
async def public_assistant_chat(req: PublicChatRequest, request: Request):
    api_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Assistant is not configured.")

    lang_code = (req.language or "tr").lower()
    lang_map = {
        "tr": "Türkçe yanıt ver.",
        "en": "Respond in English.",
        "de": "Antworte auf Deutsch.",
    }
    lang_instruction = lang_map.get(lang_code, lang_map["tr"])
    system_prompt = (
        "You are OPS Assistant for OPS Intelligence, an ecommerce operations & profitability platform. "
        "Keep answers concise, honest, and helpful (2-4 sentences). "
        f"Paid plans, monthly in USD: {plans.price_line()}. "
        "Shopify stores subscribe and pay only through Shopify App Pricing inside Shopify Admin; workspaces with only other marketplaces pay through Stripe. "
        "Never fabricate live store numbers or claim unverified store access. "
        + lang_instruction
    )

    cleaned: List[Dict[str, str]] = []
    for item in (req.messages or [])[-8:]:
        role = "assistant" if item.role == "assistant" else "user"
        text = (item.content or "").strip()[:1200]
        if text:
            cleaned.append({"role": role, "content": ai_client.without_emails(text)})
    if not cleaned:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")
    member = _member_email(request)
    if member and not await run_in_threadpool(_paid_ai_open, member):
        raise HTTPException(status_code=429, detail=_ai_paused_text(lang_code))
    await run_in_threadpool(_guard_ai_usage, request, member)

    def _call_openai() -> str:
        from openai import OpenAI
        client = OpenAI(api_key=api_key, timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "30")), max_retries=1)
        model = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini")
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system_prompt}, *cleaned],
            max_tokens=320,
            temperature=0.5,
        )
        ai_client.report_usage("assistant", resp)
        return (resp.choices[0].message.content or "").strip()

    try:
        answer = await run_in_threadpool(_call_openai)
        if not answer:
            raise HTTPException(status_code=502, detail="Empty assistant response.")
        return {"answer": answer}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Unable to reach assistant right now.")


class WorkspaceAIRequest(BaseModel):
    mode: str
    payload: Optional[Dict[str, Any]] = None
    language: Optional[str] = "tr"


def _limits_db():
    """Ceilings are shared by every server process, also while a visitor is inside a demo workspace."""
    try:
        return _real_supabase()
    except Exception:
        return None


def _guard_ai_usage(request: Request, user_email: str) -> None:
    """Every call costs money, and these endpoints also answer visitors without an account."""
    caller = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[0].strip()
    # The address header can be forged, so visitors also share one ceiling.
    limits = [(f"u:{user_email}", 120)] if user_email else [(f"ip:{caller}", 30), ("visitors", 600)]
    if not ops_hq_v2.take_usage_slots(_limits_db(), limits):
        raise HTTPException(status_code=429, detail="Kısa sürede çok fazla yapay zekâ isteği gönderildi. Lütfen biraz sonra tekrar deneyin.", headers={"Retry-After": "600"})


def _without_customers(mode: str, data: Dict[str, Any]) -> Dict[str, Any]:
    """What the AI provider may see. A buyer's name or e-mail address stays in OPS."""
    if mode == "customer_outreach":
        return {k: data[k] for k in ("orders", "spent", "status") if k in data}
    rest = {k: v for k, v in data.items() if k != "customers"}
    if isinstance(data.get("customers"), list):
        rest["customer_count"] = len(data["customers"])
    return rest


def _with_customer_name(result: Dict[str, Any], name: Any) -> Dict[str, Any]:
    """Put the name into the finished text here. A label that is an e-mail address or a number is not a name."""
    label = re.sub(r"\s*\(#\d+\)$", "", str(name or "").strip())
    if "@" in label or "#" in label:
        label = ""
    return {k: re.sub(r"( *)\{\{\s*name\s*\}\}", lambda m: m.group(1) + label if label else "", v) if isinstance(v, str) else v for k, v in result.items()}


@app.post("/api/ai/workspace")
async def workspace_ai_action(req: WorkspaceAIRequest, request: Request):
    api_key = (os.getenv("OPENAI_API_KEY") or "").strip()

    mode = (req.mode or "").strip().lower()
    lang_code = (req.language or "tr").lower()
    lang_map = {"tr": "Türkçe", "en": "English", "de": "Deutsch"}
    lang_name = lang_map.get(lang_code, "Türkçe")
    data = make_json_safe(req.payload or {})

    memory_notes: List[str] = []
    u_email = ""
    auth_hdr = (request.headers.get("authorization") or "").strip()
    if auth_hdr.lower().startswith("bearer "):
        tok_raw = auth_hdr[7:].strip()
        try:
            decoded_u = _web_shop_still_open(jwt.decode(tok_raw, JWT_SECRET, algorithms=[JWT_ALGORITHM]))
            u_email = (decoded_u.get("sub") or "").lower().strip()
            if u_email:
                db = get_supabase()
                mem_res = db.table("workspace_ai_memory").select("context_key,user_correction").eq("user_email", u_email).order("created_at", desc=True).limit(5).execute()
                for mr in (mem_res.data or []):
                    corr = (mr.get("user_correction") or "").strip()
                    if corr:
                        memory_notes.append(f"- [{mr.get('context_key') or 'general'}] {corr}")
        except Exception:
            pass

    prompts = {
        "parse_entry": (
            f"Extract a single financial entry from the user's text in {lang_name}. "
            "Return JSON ONLY with keys: description (short string), type ('income' or 'expense'), "
            "amount (positive number), currency ('TRY', 'USD', or 'EUR'). If unclear, default currency to TRY."
        ),
        "finance_audit": (
            f"Analyze these ecommerce income & expense records and respond in {lang_name}. "
            "Be practical, concrete, and concise. Return JSON ONLY: "
            "{headline: str, score: int (0-100), risks: [str, str], savings: [str, str], action: str}."
        ),
        "customer_outreach": (
            f"Write a warm, persuasive customer retention message & strategy in {lang_name}. "
            "Return JSON ONLY: {segment: str, churn_risk: str, next_action: str, message: str}."
        ),
        "forecast": (
            f"Produce a concise 30-day revenue/profit projection & 3 concrete growth levers in {lang_name} "
            "based on the workspace figures. Never invent fake live store connections. Return JSON ONLY: "
            "{headline: str, projected_note: str, levers: [str, str, str]}."
        ),
        "overview_brief": (
            f"Write a sharp founder daily executive brief in {lang_name} from these numbers. "
            "Return JSON ONLY: {title: str, summary: str, priority: str}."
        ),
        "action_plan": (
            f"Create a prioritized 7-day ecommerce founder execution plan in {lang_name} based on the workspace numbers. "
            "Return JSON ONLY: {focus_theme: str, metric_target: str, tasks: [{title: str, impact: str, effort: str}]} (3 concrete tasks)."
        ),
        "pricing_optimizer": (
            f"Act as a unit-economics and ecommerce pricing strategist responding in {lang_name}. "
            "Use the provided unit price, COGS, shipping/ad cost, or overall workspace margin. "
            "Return JSON ONLY: {headline: str, unit_margin_pct: str, break_even_roas: str, recommended_price: str, bundle_idea: str, tips: [str, str]}."
        ),
        "cashflow_guard": (
            f"Assess cash flow safety, expense pressure, break-even threshold, and safe monthly ad budget in {lang_name}. "
            "Return JSON ONLY: {headline: str, health_label: str, break_even_note: str, safe_ad_spend: str, reserve_actions: [str, str, str]}."
        ),
        "cohort_campaign": (
            f"Design a targeted retention campaign (email + short SMS/WhatsApp) for the requested ecommerce customer segment in {lang_name}. "
            "Return JSON ONLY: {segment_name: str, offer_hook: str, subject: str, sms_copy: str, email_copy: str}."
        ),
        "ad_roas_coach": (
            f"Recommend paid media & retention budget allocation, break-even ROAS targets, and creative test angles in {lang_name}. "
            "Return JSON ONLY: {headline: str, target_roas: str, split: [{channel: str, share: str, goal: str}], creative_angles: [str, str]}."
        ),
        "risk_radar": (
            f"Scan the ecommerce figures for hidden margin erosion, dependency, or operational risks and mitigation steps in {lang_name}. "
            "Return JSON ONLY: {risk_level: str, headline: str, signals: [str, str, str], protections: [str, str, str]}."
        ),
        "report_narrative": (
            f"Write a clean executive narrative summary ready for a founder/partner PDF report in {lang_name}. "
            "Return JSON ONLY: {headline: str, executive_summary: str, highlights: [str, str, str]}."
        ),
    }
    system_prompt = prompts.get(mode)
    if not system_prompt:
        raise HTTPException(status_code=400, detail="Unsupported AI workspace mode.")
    if u_email and not (await run_in_threadpool(_rights, u_email)).has(plan_rights.AI_MODES[mode]):
        raise PlanRequired(plan_rights.AI_MODES[mode], lang_code)

    figures: Dict[str, Any] = {}
    if u_email and mode not in ("parse_entry", "pricing_optimizer", "customer_outreach", "cohort_campaign"):
        try:
            figures = workspace_rules.store_figures(await run_in_threadpool(_compute_user_live_profit_sync, get_supabase(), u_email))
        except Exception as exc:
            logger.warning("Workspace AI store figures unavailable: %s", type(exc).__name__)

    def _computed(unavailable: str, status: int) -> Dict[str, Any]:
        result = workspace_rules.answer(mode, figures, data, lang_code)
        if not result:
            raise HTTPException(status_code=status, detail=unavailable)
        return {"success": True, "mode": mode, "source": "computed", "result": result}

    # The demo never reaches a paid service; its answers come from the sample store's own figures.
    if not api_key or ops_demo.is_demo_email(u_email):
        return _computed("Yapay zekâ servisi şu anda kullanılamıyor.", 503)
    if u_email and not await run_in_threadpool(_paid_ai_open, u_email):
        return {**_computed(_ai_paused_text(lang_code), 429), "ai_paused": True}
    await run_in_threadpool(_guard_ai_usage, request, u_email)

    if figures:
        data = {"verified_store_figures": figures, **{k: v for k, v in data.items() if k not in ("revenue", "expenses", "profit", "margin")}}
        system_prompt += " Base every number on verified_store_figures; never state a figure that is not in it or derived from it."
    if memory_notes:
        system_prompt = system_prompt + "\n\nApply this store owner's saved custom preferences/corrections:\n" + ai_client.without_emails("\n".join(memory_notes[:5]))

    outgoing = _without_customers(mode, data)
    if mode == "customer_outreach":
        system_prompt += " The customer's name is withheld: write {{name}} where it belongs."

    def _run_ai() -> dict:
        from openai import OpenAI
        client = OpenAI(api_key=api_key, timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "30")), max_retries=1)
        model = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini")
        resp = client.chat.completions.create(
            model=model,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": ai_client.without_emails(json.dumps(outgoing, ensure_ascii=False))[:4000]},
            ],
            max_tokens=650,
            temperature=0.35,
        )
        ai_client.report_usage("workspace", resp)
        raw = (resp.choices[0].message.content or "{}").strip()
        return json.loads(raw)

    try:
        parsed = await run_in_threadpool(_run_ai)
        if not isinstance(parsed, dict):
            raise ValueError("AI response must be a JSON object")
        if mode == "customer_outreach":
            parsed = _with_customer_name(parsed, data.get("name"))
        return {"success": True, "mode": mode, "result": parsed}
    except Exception as exc:
        logger.warning("Workspace AI fallback: %s", type(exc).__name__)
        return _computed("Yapay zekâ yanıtı oluşturulamadı, lütfen tekrar deneyin.", 502)


def require_admin(payload: dict = Depends(verify_token)) -> dict:
    admin_emails = get_admin_emails()
    email = (payload.get("sub") or "").lower().strip()
    if not admin_emails or email not in admin_emails:
        raise HTTPException(status_code=403, detail="Admin access required.")
    return payload


def _parse_iso_dt(value: Any) -> Optional[datetime]:
    if not value or not isinstance(value, str):
        return None
    try:
        cleaned = value.strip()
        if cleaned.endswith("Z"):
            cleaned = cleaned[:-1] + "+00:00"
        return datetime.fromisoformat(cleaned)
    except Exception:
        return None


def _iso_from_unix(ts: Any) -> str:
    if not ts:
        return ""
    try:
        return datetime.utcfromtimestamp(int(ts)).strftime("%Y-%m-%dT%H:%M:%SZ")
    except Exception:
        return ""


def _stripe_monthly_usd(price: Any, quantity: Any) -> Optional[float]:
    """What the subscription is billed per month before discounts; None when it is not a plain USD price."""
    amount = getattr(price, "unit_amount", None)
    recurring = getattr(price, "recurring", None)
    months = {"month": 1, "year": 12}.get(getattr(recurring, "interval", ""))
    if amount is None or not months or str(getattr(price, "currency", "")).lower() != "usd":
        return None
    return round(amount / 100 * int(quantity or 1) / (months * int(getattr(recurring, "interval_count", 1) or 1)), 2)


def _fetch_stripe_subscriptions_by_email() -> Optional[dict[str, dict]]:
    """Best subscription per customer e-mail. None means "could not look", which is not the same as "no subscriptions"."""
    api_key = os.environ.get("STRIPE_SECRET_KEY", "").strip()
    if not api_key:
        return None
    try:
        import stripe as stripe_sdk
        stripe_sdk.api_key = api_key
        subs = stripe_sdk.Subscription.list(limit=100, status="all", expand=["data.customer"])
        by_email: dict[str, dict] = {}
        for sub in subs.auto_paging_iter():
            cust = getattr(sub, "customer", None)
            email = (getattr(cust, "email", None) or "").lower().strip() if cust and not isinstance(cust, str) else ""
            if not email:
                continue
            status = getattr(sub, "status", "") or ""
            created = getattr(sub, "created", None)
            existing = by_email.get(email)
            # Prefer active/trialing subscription, then latest created
            priority = {"active": 3, "trialing": 2, "past_due": 1}.get(status, 0)
            prev_priority = {"active": 3, "trialing": 2, "past_due": 1}.get((existing or {}).get("status", ""), -1)
            if priority > prev_priority or (priority == prev_priority and (created or 0) > ((existing or {}).get("created_ts") or 0)):
                items_data = getattr(getattr(sub, "items", None), "data", []) or []
                price = getattr(items_data[0], "price", None) if items_data else None
                # Newer Stripe API versions keep the period on the item instead of the subscription.
                period_end = getattr(sub, "current_period_end", None) or (getattr(items_data[0], "current_period_end", None) if items_data else None)
                by_email[email] = {
                    "subscription_id": getattr(sub, "id", ""),
                    "status": status,
                    "plan": stripe_plan_from_subscription(sub.to_dict()),
                    "created_ts": created,
                    "created_at": _iso_from_unix(created),
                    "current_period_end": _iso_from_unix(period_end),
                    "canceled_at": _iso_from_unix(getattr(sub, "canceled_at", None)) if status == "canceled" else "",
                    "monthly_usd": _stripe_monthly_usd(price, getattr(items_data[0], "quantity", 1) if items_data else 1),
                    "cancel_at_period_end": bool(getattr(sub, "cancel_at_period_end", False)),
                }
        return by_email
    except Exception as exc:
        logger.warning("Admin Stripe lookup skipped: %s", type(exc).__name__)
        return None


@app.get("/admin/customers")
async def admin_list_customers(admin_payload: dict = Depends(require_admin)):
    # Database calls here are blocking: on the event loop they made every other visitor wait while the panel loaded.
    return await run_in_threadpool(_admin_customers_sync, admin_payload)


def _admin_customers_sync(admin_payload: dict) -> dict:
    db = get_supabase()
    with ThreadPoolExecutor(max_workers=2) as pool:  # Stripe is the slowest answer: everything else is read while it is on its way
        stripe_future = pool.submit(_fetch_stripe_subscriptions_by_email)
        reads_future = pool.submit(ops_hq_founder.load_reads, db, datetime.now(timezone.utc))
        return _build_admin_customers(db, admin_payload, stripe_future, reads_future)


def _build_admin_customers(db: Any, admin_payload: dict, stripe_future: Any, reads_future: Any) -> dict:
    res = db.table("users").select(
        "id,email,name,plan,created_at,stores,analyses_this_month,usage_period,last_analysis,is_active,bonus_analyses,referral_code,referred_by"
    ).execute()
    rows = res.data or []
    admin_emails = get_admin_emails()
    now = datetime.utcnow()

    mp_rows: List[Dict[str, Any]] = []
    mp_by_email: Dict[str, List[Dict[str, Any]]] = {}
    mp_channel_counts: Dict[str, int] = {}
    try:
        mp_res = db.table("marketplace_connections").select(
            "id,user_email,channel,store_label,store_identifier,region,currency,status,last_orders_count,last_products_count,last_error,last_synced_at,created_at"
        ).order("created_at", desc=True).limit(500).execute()
        mp_rows = mp_res.data or []
        for mr in mp_rows:
            ue = (mr.get("user_email") or "").lower().strip()
            ch = (mr.get("channel") or "").lower().strip()
            mp_channel_counts[ch] = mp_channel_counts.get(ch, 0) + 1
            mp_by_email.setdefault(ue, []).append(mr)
    except Exception:
        mp_rows = []

    active_digests = 0
    try:
        dg_res = db.table("daily_digest_settings").select("user_email,enabled").eq("enabled", True).execute()
        active_digests = len(dg_res.data or [])
    except Exception:
        active_digests = 0

    refund_requests: List[Dict[str, Any]] = []
    feedback_list: List[Dict[str, Any]] = []
    try:
        r_res = db.table("refund_requests").select("*").order("created_at", desc=True).limit(100).execute()
        refund_requests = r_res.data or []
    except Exception:
        refund_requests = []
    try:
        f_res = db.table("feedback_submissions").select("*").order("created_at", desc=True).limit(100).execute()
        feedback_list = f_res.data or []
    except Exception:
        feedback_list = []

    stripe_lookup = stripe_future.result()
    stripe_map = stripe_lookup or {}

    customers = []
    paid_count = 0
    stripe_paid = 0
    shopify_paid = 0
    connected_shops = 0
    total_analyses = 0

    for row in rows:
        email = (row.get("email") or "").lower().strip()
        raw_stores = row.get("stores") if isinstance(row.get("stores"), list) else []
        safe_stores = []
        for s in raw_stores:
            if not isinstance(s, dict):
                continue
            item = public_store(s)
            item["billing_plan"] = s.get("billing_plan", "")
            item["billing_status"] = s.get("billing_status", "")
            item["billing_provider"] = s.get("billing_provider", "")
            item["billing_updated_at"] = s.get("billing_updated_at", "")
            item["connected_at"] = _utc(s.get("connected_at"))
            item["api_version"] = s.get("api_version") or SHOPIFY_API_VERSION
            safe_stores.append(item)

        connected = [s for s in safe_stores if s.get("platform") == "shopify" and s.get("status") == "connected"]
        connected_shops += len(connected)
        user_mps = mp_by_email.get(email, [])
        active_shopify = next(
            (s for s in connected if s.get("billing_provider") == "shopify" and s.get("billing_status") == "active" and s.get("billing_plan") in PAID_PLANS),
            None,
        )
        stripe_sub = stripe_map.get(email)

        effective_plan = normalize_plan_key(row.get("plan", "free"))
        billing_channel = "free"
        billing_status = "free"
        purchased_at = ""
        current_period_end = ""
        cancel_at_period_end = False

        if active_shopify:
            effective_plan = normalize_plan_key(active_shopify.get("billing_plan", effective_plan))
            billing_channel = "shopify"
            billing_status = active_shopify.get("billing_status", "active")
            purchased_at = active_shopify.get("billing_updated_at") or active_shopify.get("connected_at") or ""
        elif stripe_sub and stripe_sub.get("status") in ("active", "trialing", "past_due"):
            if stripe_sub.get("plan") in PAID_PLANS:
                effective_plan = stripe_sub["plan"]
            billing_channel = "stripe"
            cancel_at_period_end = stripe_sub.get("cancel_at_period_end", False)
            billing_status = "canceling" if cancel_at_period_end else stripe_sub.get("status", "active")
            purchased_at = stripe_sub.get("created_at", "")
            current_period_end = stripe_sub.get("current_period_end", "")
        elif effective_plan in PAID_PLANS:
            billing_channel = "stripe"
            billing_status = "active"
        elif stripe_sub:
            billing_channel = "stripe"
            billing_status = stripe_sub.get("status", "canceled")
            purchased_at = stripe_sub.get("created_at", "")

        if effective_plan in PAID_PLANS:
            paid_count += 1
            if billing_channel == "shopify":
                shopify_paid += 1
            else:
                stripe_paid += 1

        created_dt = _parse_iso_dt(row.get("created_at"))
        created_naive = created_dt.replace(tzinfo=None) if created_dt else None
        tenure_days = max(0, (now - created_naive).days) if created_naive else None

        purchased_dt = _parse_iso_dt(purchased_at)
        purchased_naive = purchased_dt.replace(tzinfo=None) if purchased_dt else None
        subscription_age_days = max(0, (now - purchased_naive).days) if purchased_naive else None

        analyses_count = ops_credit.month_usage(row)["used"]
        total_analyses += analyses_count

        if connected:
            api_ver = connected[0].get("api_version") or SHOPIFY_API_VERSION
            version_label = f"Shopify Uygulaması ({api_ver}) · {APP_RELEASE_VERSION}"
        elif user_mps:
            chs = ", ".join(sorted({(m.get("channel") or "").title() for m in user_mps if m.get("channel")}))
            version_label = f"Pazaryeri ({chs}) · {APP_RELEASE_VERSION}"
        else:
            version_label = f"Web Paneli · {APP_RELEASE_VERSION}"

        customers.append({
            "id": row.get("id"),
            "name": row.get("name") or "",
            "email": row.get("email") or "",
            "is_active": bool(row.get("is_active", True)),
            "plan": effective_plan,
            "billing_channel": billing_channel,
            "billing_status": billing_status,
            "purchased_at": purchased_at,
            "subscription_age_days": subscription_age_days,
            "current_period_end": current_period_end,
            "cancel_at_period_end": cancel_at_period_end,
            "canceled_at": (stripe_sub or {}).get("canceled_at") or "",
            "payment_evidence": bool(active_shopify or (stripe_sub and stripe_sub.get("status") in ("active", "trialing", "past_due"))),
            "subscription_monthly_usd": stripe_sub.get("monthly_usd") if stripe_sub and not active_shopify else None,
            "created_at": row.get("created_at") or "",
            "tenure_days": tenure_days,
            "analyses_this_month": analyses_count,
            "bonus_analyses": int(row.get("bonus_analyses") or 0),
            "referral_code": row.get("referral_code") or "",
            "referred_by": row.get("referred_by") or "",
            "last_analysis": row.get("last_analysis") or "",
            "version_label": version_label,
            "shopify_api_version": (connected[0].get("api_version") if connected else ""),
            "stores": safe_stores,
            "marketplaces": user_mps,
            "account_segment": ops_hq_founder.account_kind(row, admin_emails),
        })

    customers.sort(key=lambda c: c.get("created_at") or "", reverse=True)
    plan_breakdown = {"free": 0, "starter": 0, "growth": 0, "scale": 0}
    canceling_count = 0
    tenure_values = []
    for c in customers:
        p = c.get("plan") or "free"
        plan_breakdown[p if p in plan_breakdown else "free"] += 1
        if c.get("cancel_at_period_end") or c.get("billing_status") in ("canceling", "past_due", "canceled"):
            canceling_count += 1
        if isinstance(c.get("tenure_days"), (int, float)):
            tenure_values.append(c["tenure_days"])
        c["plan_price_usd"] = int(PLANS.get(p, {}).get("price", 0))
    avg_tenure = round(sum(tenure_values) / len(tenure_values), 1) if tenure_values else 0

    system_health = {
        "openai_configured": bool((os.environ.get("OPENAI_API_KEY") or "").strip()),
        "stripe_configured": bool((os.environ.get("STRIPE_SECRET_KEY") or "").strip()),
        "resend_configured": bool((os.environ.get("RESEND_API_KEY") or "").strip()),
        "shopify_oauth_configured": bool(SHOPIFY_API_KEY and SHOPIFY_API_SECRET),
        "meta_oauth_configured": bool((os.environ.get("META_APP_ID") or "").strip()),
        "google_ads_configured": bool((os.environ.get("GOOGLE_ADS_CLIENT_ID") or "").strip()),
        "tiktok_ads_configured": bool((os.environ.get("TIKTOK_APP_ID") or "").strip()),
        "active_digests": active_digests,
    }

    canceled_last_30d = ops_hq_founder.count_canceled(customers, datetime.now(timezone.utc)) if stripe_lookup is not None else None
    founder_pulse = ops_hq_founder.build_founder_pulse(customers, db=db, payments_readable=stripe_lookup is not None, canceled_last_30d=canceled_last_30d, reads=reads_future.result())

    return {
        "admin": admin_payload["sub"],
        "summary": {
            "total_customers": len(customers),
            "paid_customers": paid_count,
            "stripe_paid": stripe_paid,
            "shopify_paid": shopify_paid,
            "connected_shops": connected_shops,
            "connected_marketplaces": len(mp_rows),
            "marketplace_breakdown": mp_channel_counts,
            "total_analyses_this_month": total_analyses,
            "mrr_usd": founder_pulse["revenue"]["mrr_usd"],
            "arr_usd": founder_pulse["revenue"]["arr_usd"],
            "canceling_count": canceling_count,
            "avg_tenure_days": avg_tenure,
            "plan_breakdown": plan_breakdown,
            "pending_refunds": len([r for r in refund_requests if r.get("status") == "pending"]),
            "current_app_version": APP_RELEASE_VERSION,
            "shopify_api_version": SHOPIFY_API_VERSION,
        },
        "system": system_health,
        "founder_pulse": founder_pulse,
        "customers": customers,
        "marketplaces": mp_rows,
        "refund_requests": refund_requests,
        "feedback_submissions": feedback_list,
    }


class AdminRefundDecisionRequest(BaseModel):
    request_id: Optional[int] = None
    email: str
    action: str = "approve"
    note: Optional[str] = ""


@app.post("/admin/customers/refund-approve")
async def admin_decide_refund(req: AdminRefundDecisionRequest, admin_payload: dict = Depends(require_admin)):
    target_email = (req.email or "").lower().strip()
    action = (req.action or "approve").lower().strip()
    if not target_email or action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Valid customer email and action (approve/reject) are required.")

    db = get_supabase()
    refunded = False
    refund_amount = 0.0
    refund_currency = "USD"

    if action == "approve":
        import stripe
        stripe.api_key = os.environ.get("STRIPE_SECRET_KEY", "")
        if stripe.api_key:
            try:
                customers = stripe.Customer.list(email=target_email, limit=1)
                if customers.data:
                    cust_id = customers.data[0].id
                    charges = stripe.Charge.list(customer=cust_id, limit=5)
                    target_charge = next(
                        (
                            c for c in (getattr(charges, "data", []) or [])
                            if getattr(c, "paid", False) and not getattr(c, "refunded", False) and getattr(c, "amount", 0) > 0
                        ),
                        None,
                    )
                    if target_charge:
                        stripe.Refund.create(charge=target_charge.id, reason="requested_by_customer")
                        refunded = True
                        refund_amount = round(float(getattr(target_charge, "amount", 0)) / 100.0, 2)
                        refund_currency = str(getattr(target_charge, "currency", "usd") or "usd").upper()
                    for st in ("active", "trialing"):
                        subs = stripe.Subscription.list(customer=cust_id, status=st, limit=20)
                        for sub in (getattr(subs, "data", []) or []):
                            stripe.Subscription.cancel(sub.id)
            except Exception as exc:
                raise HTTPException(status_code=502, detail=f"Stripe iadesi işlenemedi: {type(exc).__name__}")
        db.table("users").update({"plan": "free"}).eq("email", target_email).execute()

    new_status = "approved" if action == "approve" else "rejected"
    try:
        upd = {"status": new_status, "reviewed_by": admin_payload["sub"], "reviewed_at": datetime.utcnow().isoformat() + "Z"}
        if req.request_id is not None:
            db.table("refund_requests").update(upd).eq("id", req.request_id).execute()
        else:
            db.table("refund_requests").update(upd).eq("user_email", target_email).eq("status", "pending").execute()
    except Exception:
        pass

    try:
        if action == "approve":
            await send_email(
                target_email,
                "OPS Intelligence İade Talebiniz Onaylandı",
                (f"<p>İade talebiniz onaylandı. {refund_amount} {refund_currency} tutarındaki iadeniz Stripe üzerinden işleme alınmıştır ve hesabınız Standart sürüme güncellenmiştir.</p>"
                 if refunded else "<p>İade talebiniz onaylandı ve hesabınız Standart sürüme güncellenmiştir. Ödemenizin iadesi için ekibimiz ayrıca ilgilenecektir.</p>"),
            )
        else:
            await send_email(
                target_email,
                "OPS Intelligence İade Talebiniz Hakkında",
                f"<p>İade talebiniz incelendi: {req.note or 'Mevcut abonelik koşulları nedeniyle onaylanamadı.'}</p>",
            )
    except Exception:
        pass

    return {
        "success": True,
        "status": new_status,
        "refunded": refunded,
        "amount": refund_amount,
        "currency": refund_currency,
        "email": target_email,
    }


@app.get("/referrals/me")
def get_my_referrals(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    code = referral_code_for_email(email)
    bonus = 0
    referred_by = ""
    try:
        u_res = db.table("users").select("referral_code,bonus_analyses,referred_by").eq("email", email).execute()
        if u_res.data:
            row = u_res.data[0]
            if row.get("referral_code"):
                code = row["referral_code"]
            else:
                db.table("users").update({"referral_code": code}).eq("email", email).execute()
            bonus = int(row.get("bonus_analyses") or 0)
            referred_by = row.get("referred_by") or ""
    except Exception:
        pass

    refs = []
    try:
        r_res = db.table("referrals").select("referred_email,reward_granted,bonus_analyses,created_at").eq("referrer_email", email).order("created_at", desc=True).execute()
        refs = r_res.data or []
    except Exception:
        refs = []

    return {
        "referral_code": code,
        "share_url": f"{FRONTEND_PUBLIC_URL}/app.html?auth=register&ref={quote(code)}",
        "total_referrals": len(refs),
        "rewarded_referrals": len([r for r in refs if r.get("reward_granted")]),
        "bonus_analyses": bonus,
        "referred_by": referred_by,
        "discount_percent": 20,
        "bonus_per_referral": 15,
    }


class ClaimReferralRequest(BaseModel):
    code: str


@app.post("/referrals/claim")
def claim_referral_code(req: ClaimReferralRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    incoming = (req.code or "").strip().upper()
    if not incoming:
        raise HTTPException(status_code=400, detail="Davet kodu gereklidir.")
    db = get_supabase()
    try:
        ref_res = db.table("users").select("email,referral_code").eq("referral_code", incoming).execute()
        if not ref_res.data:
            raise HTTPException(status_code=404, detail="Geçerli bir davet kodu bulunamadı.")
        referrer_email = (ref_res.data[0].get("email") or "").lower().strip()
        if referrer_email == email:
            raise HTTPException(status_code=400, detail="Kendi davet kodunuzu kullanamazsınız.")
        existing = db.table("referrals").select("id").eq("referred_email", email).execute()
        if existing.data:
            return {"success": True, "already_claimed": True, "message": "Hesabınızda zaten tanımlı bir davet indirimi bulunuyor (%20 ilk ay indirimi)."}
        db.table("referrals").insert({
            "referrer_email": referrer_email,
            "referral_code": incoming,
            "referred_email": email,
            "reward_granted": False,
            "bonus_analyses": 15,
            "discount_percent": 20,
        }).execute()
        db.table("users").update({"referred_by": referrer_email}).eq("email", email).execute()
        return {"success": True, "discount_percent": 20, "message": "%20 ilk ay davet indirimi hesabınıza tanımlandı! İlk ödemede otomatik uygulanacaktır."}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=500, detail="Davet kodu şu anda uygulanamadı.")


class FeedbackSubmitRequest(BaseModel):
    kind: str = "feedback"
    category: str = "feature"
    task_id: Optional[str] = ""
    rating: Optional[int] = None
    title: Optional[str] = ""
    message: Optional[str] = ""
    client_submission_key: Optional[str] = ""


class MissionClaimRequest(BaseModel):
    task_id: str


class MissionAppealRequest(BaseModel):
    task_id: str
    reason: str


class CircleBlockRequest(BaseModel):
    author_handle: str
    block: bool = True


TASK_REWARDS = ops_circle.TASK_REWARDS


@app.get("/feedback/summary")
def feedback_summary(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    completed_tasks: List[str] = []
    votes: Dict[str, int] = {}
    my_votes: List[str] = []
    bonus = 0
    try:
        u_res = db.table("users").select("bonus_analyses").eq("email", email).execute()
        if u_res.data:
            bonus = int((u_res.data[0] or {}).get("bonus_analyses") or 0)
    except Exception:
        pass
    try:
        f_res = db.table("feedback_submissions").select("user_email,kind,task_id").execute()
        for row in (f_res.data or []):
            k = row.get("kind")
            tid = row.get("task_id") or ""
            if k == "task" and tid and row.get("user_email") == email:
                completed_tasks.append(tid)
            elif k == "vote" and tid:
                votes[tid] = votes.get(tid, 0) + 1
                if row.get("user_email") == email:
                    my_votes.append(tid)
    except Exception:
        pass
    return {"completed_tasks": sorted(set(completed_tasks)), "votes": votes, "my_votes": sorted(set(my_votes)), "bonus_analyses": bonus}


@app.post("/feedback")
async def submit_feedback(req: FeedbackSubmitRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    kind = (req.kind or "feedback").strip().lower()
    task_id = (req.task_id or "").strip()[:80]
    title = (req.title or "").strip()[:160]
    message = (req.message or "").strip()[:1500]
    if kind not in ("feedback", "task", "vote"):
        raise HTTPException(status_code=400, detail="Unsupported feedback kind.")
    if kind in ("feedback", "task") and len(message) < 5:
        raise HTTPException(status_code=400, detail="Lütfen en az 5 karakterlik bir açıklama yazın.")
    if ops_hq_v2.contains_pii_or_secret(title) or ops_hq_v2.contains_pii_or_secret(message):
        raise HTTPException(status_code=400, detail="Görev veya geri bildirim metninde e-posta, telefon veya gizli anahtar paylaşılamaz.")

    db = get_supabase()
    mission: Dict[str, Any] = {}
    if kind == "task":
        if task_id not in TASK_REWARDS:
            raise HTTPException(status_code=400, detail="Desteklenmeyen görev kimliği.")
        mission = ops_circle.submit_mission(db, email, task_id, title, message, req.category or "mission", req.rating)
    user_name = ""
    current_bonus = 0
    try:
        if db is not None:
            u_res = db.table("users").select("name,bonus_analyses").eq("email", email).execute()
            if u_res.data:
                user_name = u_res.data[0].get("name") or ""
                current_bonus = int(u_res.data[0].get("bonus_analyses") or 0)
    except Exception:
        pass

    bonus_awarded = int(mission.get("granted") or 0)
    try:
        if kind == "vote" and task_id and db is not None:
            dup_v = db.table("feedback_submissions").select("id").eq("user_email", email).eq("kind", "vote").eq("task_id", task_id).execute()
            if dup_v.data:
                return {"success": True, "already_voted": True, "bonus_awarded": 0}
        if db is not None and kind != "task":
            ops_circle._insert(db, "feedback_submissions", {
                "user_email": email,
                "user_name": user_name,
                "kind": kind,
                "category": (req.category or "feature")[:40],
                "task_id": task_id,
                "rating": req.rating,
                "title": title,
                "message": message,
                "bonus_awarded": 0,
            })
    except Exception as exc:
        raise ops_hq_v2.DurablePersistenceError(f"Durable write failed for feedback_submissions: {exc}") from exc
    if kind == "task":
        ops_hq_v2.record_circle_telemetry("mission_submitted", email, task_id=task_id, credits=bonus_awarded)
    if kind in ("feedback", "task") and not ops_demo.is_demo_email(email):
        for target in sorted(get_admin_emails())[:2]:
            try:
                await send_email(
                    target,
                    f"OPS Yeni Katkı / Geri Bildirim ({kind}) — {email}",
                    f"<p><b>Gönderen:</b> {email}<br><b>Tür:</b> {kind} ({task_id or req.category})<br><b>Başlık:</b> {title}<br><b>Mesaj:</b> {message}<br><b>Ödül:</b> +{bonus_awarded} analiz</p>",
                )
            except Exception:
                pass
    return {
        "success": True, "bonus_awarded": bonus_awarded, "bonus_analyses": mission.get("balance", current_bonus),
        "already_claimed": bool(mission.get("already_claimed")), "reward_status": mission.get("status", ""),
    }


@app.post("/cobuild/missions/claim")
def claim_circle_mission(req: MissionClaimRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    tid = (req.task_id or "").strip()[:80]
    if tid not in TASK_REWARDS:
        raise HTTPException(status_code=400, detail="Desteklenmeyen görev kimliği.")
    db = _effective_db(email)
    claims = ops_hq_v2.state_get(db, email, "mission_claims")
    stored = db.table("feedback_submissions").select("id").eq("user_email", email).eq("kind", "task").eq("task_id", tid).limit(1).execute().data if db is not None else []
    if stored or (claims.get(tid) or {}).get("rewarded"):
        return {"success": True, "status": "approved", "task_id": tid}
    claims[tid] = {"status": "claimed", "rewarded": False, "credits": 0, "at": datetime.utcnow().isoformat() + "Z"}
    ops_hq_v2.state_put(db, email, "mission_claims", claims)
    ops_hq_v2.record_circle_telemetry("mission_claimed", email, task_id=tid)
    return {"success": True, "status": "claimed", "task_id": tid}


@app.post("/cobuild/missions/appeal")
def appeal_circle_mission(req: MissionAppealRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    tid = (req.task_id or "").strip()[:80]
    ops_circle.appeal_mission(_effective_db(email), email, tid, req.reason)
    ops_hq_v2.record_circle_telemetry("mission_appealed", email, task_id=tid)
    return {"success": True, "status": "appealed", "task_id": tid}


@app.post("/cobuild/block")
def block_circle_author(req: CircleBlockRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    blocked = ops_hq_v2.toggle_author_block(_effective_db(email), email, req.author_handle, block=req.block)
    return {"success": True, "blocked_authors": blocked}


class AdminManageCustomerRequest(BaseModel):
    email: str
    plan: Optional[str] = None
    is_active: Optional[bool] = None
    reset_analyses: Optional[bool] = False
    bonus_delta: Optional[int] = None
    name: Optional[str] = None
    request_id: Optional[str] = None  # one per click, so a repeated request changes the credits once


class AdminNotifyRequest(BaseModel):
    email: Optional[str] = ""
    segment: Optional[str] = "single"
    subject: str
    message: str


class AdminFeedbackAwardRequest(BaseModel):
    feedback_id: int
    email: str
    bonus_amount: int = 5


@app.post("/admin/customers/manage")
def admin_manage_customer(req: AdminManageCustomerRequest, admin_payload: dict = Depends(require_admin)):
    target_email = (req.email or "").lower().strip()
    if not target_email:
        raise HTTPException(status_code=400, detail="Customer email is required.")

    db = get_supabase()
    res = db.table("users").select("email").eq("email", target_email).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Customer not found.")

    updates: Dict[str, Any] = {}
    if req.plan is not None:
        normalized = normalize_plan_key(req.plan)
        if normalized not in ("free", "starter", "growth", "scale"):
            raise HTTPException(status_code=400, detail="Unsupported plan.")
        updates["plan"] = normalized
    if req.is_active is not None:
        updates["is_active"] = bool(req.is_active)
    if req.reset_analyses:
        updates["analyses_this_month"] = 0
        updates["bonus_used_this_month"] = 0
    if req.name is not None and req.name.strip():
        updates["name"] = req.name.strip()[:100]

    if not updates and not req.bonus_delta:
        raise HTTPException(status_code=400, detail="No updates provided.")

    if updates:
        db.table("users").update(updates).eq("email", target_email).execute()
    if req.bonus_delta:
        # Through the ledger, so a double click counts once and the correction can be reversed.
        adjusted = grant_bonus_analyses(target_email, int(req.bonus_delta), "adjust", f"adjust:{target_email}:{(req.request_id or secrets.token_hex(12))[:80]}", note=f"by {admin_payload['sub']}")
        updates["bonus_analyses"] = adjusted["balance"]
    return {"success": True, "email": target_email, "updates": updates, "updated_by": admin_payload["sub"]}


@app.post("/admin/customers/notify")
async def admin_notify_customers(req: AdminNotifyRequest, admin_payload: dict = Depends(require_admin)):
    subj = (req.subject or "").strip()[:160]
    msg = (req.message or "").strip()[:4000]
    if len(subj) < 2 or len(msg) < 5:
        raise HTTPException(status_code=400, detail="Geçerli bir konu ve mesaj girin.")

    seg = (req.segment or "single").strip().lower()
    db = get_supabase()
    recipients: List[str] = []
    if seg == "single":
        target = (req.email or "").lower().strip()
        if not target or "@" not in target:
            raise HTTPException(status_code=400, detail="Geçerli bir müşteri e-posta adresi girin.")
        recipients = [target]
    else:
        rows = db.table("users").select("email,name,plan,is_active,created_at,last_analysis").execute().data or []
        now, admin_emails = datetime.now(timezone.utc), get_admin_emails()
        for r in rows:
            if not r.get("is_active", True):
                continue
            em = (r.get("email") or "").lower().strip()
            pl = normalize_plan_key(r.get("plan", "free"))
            if not em or "@" not in em:
                continue
            if seg == "all":
                recipients.append(em)
            elif seg == "inactive" and ops_hq_founder.account_kind(r, admin_emails) == "real" and ops_hq_founder.went_quiet(r, now):
                recipients.append(em)
            elif seg == "paid" and pl in PAID_PLANS:
                recipients.append(em)
            elif seg in ("free", "starter", "growth", "scale") and pl == seg:
                recipients.append(em)

    if not recipients:
        raise HTTPException(status_code=404, detail="Seçilen hedef grupta alıcı bulunamadı.")

    import html as _html
    safe_subj = _html.escape(subj)
    safe_html_body = "".join(f"<p style='margin:0 0 10px;line-height:1.6'>{_html.escape(line)}</p>" for line in msg.splitlines() if line.strip())
    html_mail = (
        f"<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e6dfd2;border-radius:14px'>"
        f"<div style='font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#9a702a;font-weight:700;margin-bottom:8px'>OPS Intelligence</div>"
        f"<h2 style='margin:0 0 14px;color:#171510'>{safe_subj}</h2>"
        f"<div style='color:#2f2b22;font-size:14px'>{safe_html_body}</div>"
        f"<hr style='border:0;border-top:1px solid #eee7da;margin:20px 0'>"
        f"<p style='font-size:12px;color:#8a8071;margin:0'><a href='{FRONTEND_PUBLIC_URL}/app.html' style='color:#9a702a;font-weight:700'>OPS Kontrol Panelini Aç →</a></p>"
        f"</div>"
    )
    sent = 0
    for em in recipients[:100]:
        try:
            ok = await send_email(em, subj, html_mail)
            if ok:
                sent += 1
        except Exception:
            pass
    return {"success": True, "targeted": len(recipients[:100]), "sent": sent, "requested_by": admin_payload["sub"]}


@app.post("/admin/feedback/award")
def admin_award_feedback(req: AdminFeedbackAwardRequest, admin_payload: dict = Depends(require_admin)):
    target_email = (req.email or "").lower().strip()
    amt = max(1, min(100, int(req.bonus_amount or 5)))
    if not target_email:
        raise HTTPException(status_code=400, detail="Müşteri e-postası zorunludur.")
    db = get_supabase()
    known = db.table("feedback_submissions").select("id,user_email").eq("id", req.feedback_id).limit(1).execute().data
    if not known or str(known[0].get("user_email") or "").lower().strip() != target_email:
        raise HTTPException(status_code=404, detail="Bu geri bildirim bu hesaba ait değil.")
    paid = grant_bonus_analyses(target_email, amt, "award", f"award:{req.feedback_id}", note=f"by {admin_payload['sub']}")
    if paid["status"] == "no_account":
        raise HTTPException(status_code=404, detail="Bu e-posta ile bir hesap yok.")
    if paid["status"] == "repeat":
        raise HTTPException(status_code=409, detail="Bu geri bildirim için ek hak zaten verildi.")
    db.table("feedback_submissions").update({"bonus_awarded": amt}).eq("id", req.feedback_id).execute()
    return {"success": True, "email": target_email, "bonus_awarded": amt, "total_bonus": paid["balance"], "by": admin_payload["sub"]}


@app.post("/admin/digests/trigger")
async def admin_trigger_digests(admin_payload: dict = Depends(require_admin)):
    db = get_supabase()
    try:
        rows = db.table("daily_digest_settings").select("*").eq("enabled", True).execute().data or []
    except Exception:
        rows = []
    sent = 0
    for row in rows:
        res = await _send_digest_for_email(db, str(row.get("user_email") or ""), recipient_override=str(row.get("recipient_email") or ""), settings_row=row)
        if res.get("email_sent") or res.get("telegram_sent") or res.get("slack_sent"):
            sent += 1
    return {"success": True, "enabled_users": len(rows), "sent": sent, "triggered_by": admin_payload["sub"]}


class AdminAIBriefRequest(BaseModel):
    summary: Dict[str, Any]


@app.post("/admin/ai-brief")
async def admin_ai_brief(req: AdminAIBriefRequest, admin_payload: dict = Depends(require_admin)):
    api_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Yapay zekâ servisi şu anda kullanılamıyor.")

    safe_summary = make_json_safe(req.summary or {})
    prompt = (
        "You are an executive SaaS & Shopify app growth advisor writing in Turkish for the OPS Intelligence founder. "
        "Analyze these aggregate platform KPIs and return JSON ONLY: "
        "{headline: str, mrr_note: str, opportunities: [str, str, str], churn_watch: [str, str]}. "
        "Use only the figures given. A null figure is not measured yet: say so, never estimate it. Plain Turkish, no jargon."
    )

    def _run() -> dict:
        from openai import OpenAI
        client = OpenAI(api_key=api_key, timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "30")), max_retries=1)
        resp = client.chat.completions.create(
            model=os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini"),
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": prompt},
                {"role": "user", "content": json.dumps(safe_summary, ensure_ascii=False)[:3000]},
            ],
            max_tokens=450,
            temperature=0.35,
        )
        ai_client.report_usage("founder_brief", resp)
        return json.loads((resp.choices[0].message.content or "{}").strip())

    try:
        result = await run_in_threadpool(_run)
        return {"success": True, "result": result, "requested_by": admin_payload["sub"]}
    except Exception:
        raise HTTPException(status_code=502, detail="AI kurucu brifingi şu anda oluşturulamadı.")


# ─────────────────────────────────────────────
# MECHANICAL TURK SELF-SERVICE & CO-BUILD MOTORU (5 MEKANİZMA)
# ─────────────────────────────────────────────

class PeerReviewRequest(BaseModel):
    submission_id: int
    decision: str


@app.get("/cobuild/peer-queue")
def get_peer_review_queue(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return {"items": make_json_safe(ops_circle.peer_queue(_effective_db(email), email))}


@app.post("/cobuild/peer-review")
def submit_peer_review(req: PeerReviewRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    result = ops_circle.review_mission(_effective_db(email), email, req.submission_id, (req.decision or "").strip().lower())
    ops_hq_v2.record_circle_telemetry("peer_approved" if result["peer_status"] == "approved" else "peer_reviewed", email, task_id=f"submission:{req.submission_id}", credits=result["reviewer_bonus"] + result["author_bonus_granted"])
    return {"success": True, **result}


def _community_name(db: Any, email: str) -> str:
    """What other members read as the author. Never the account name or a part of the e-mail address."""
    return str(ops_circle.get_circle_profile(db, email)["display_name"])


def _community_names(db: Any, emails: List[Any]) -> Dict[str, str]:
    clean = sorted({str(e or "").lower().strip() for e in emails if e})
    return {e: _community_name(db, e) for e in clean}


class CommunityTemplateRequest(BaseModel):
    kind: str = "layout"
    title: str
    description: Optional[str] = ""
    payload_json: Dict[str, Any] = {}


@app.get("/cobuild/templates")
def list_community_templates(payload: dict = Depends(verify_token)):
    db = get_supabase()
    rows: List[Dict[str, Any]] = []
    blocked = set(ops_hq_v2.get_blocked_authors(db, payload["sub"]))
    try:
        res = db.table("community_templates").select("*").order("clones_count", desc=True).order("created_at", desc=True).limit(30).execute()
        names = _community_names(db, [r.get("author_email") for r in res.data or []])
        for r in (res.data or []):
            author = (r.get("author_email") or "").lower().strip()
            if ops_circle._default_circle_handle(author).lower() in blocked:
                continue
            rows.append({
                "id": r.get("id"),
                "author_name": names.get(author) or "OPS Üyesi",
                "is_mine": (r.get("author_email") or "").lower().strip() == payload["sub"].lower().strip(),
                "kind": r.get("kind") or "layout",
                "title": r.get("title") or "",
                "description": r.get("description") or "",
                "payload_json": r.get("payload_json") or {},
                "clones_count": int(r.get("clones_count") or 0),
                "created_at": r.get("created_at"),
            })
    except Exception:
        pass
    return {"templates": rows}


@app.post("/cobuild/templates")
def publish_community_template(req: CommunityTemplateRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    kind = (req.kind or "layout").strip().lower()
    if kind not in ("layout", "prompt", "rule"):
        raise HTTPException(status_code=400, detail="Unsupported template kind.")
    title = (req.title or "").strip()[:120]
    if len(title) < 3:
        raise HTTPException(status_code=400, detail="Şablon başlığı en az 3 karakter olmalıdır.")
    _validate_community_text(title, req.description or "")

    db = get_supabase()
    author_name = _community_name(db, email)

    ins = db.table("community_templates").insert({
        "author_email": email,
        "author_name": author_name,
        "kind": kind,
        "title": title,
        "description": (req.description or "").strip()[:400],
        "payload_json": make_json_safe(req.payload_json or {}),
        "clones_count": 0,
    }).execute()
    created = {k: v for k, v in (ins.data[0] if ins.data else {}).items() if k != "author_email"}
    return {"success": True, "template": created}


@app.post("/cobuild/templates/{template_id}/clone")
def clone_community_template(template_id: int, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    res = db.table("community_templates").select("*").eq("id", template_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Template not found.")
    tpl = res.data[0]
    author = (tpl.get("author_email") or "").lower().strip()
    count, author_rewarded = int(tpl.get("clones_count") or 0), False
    new_count = count
    if author and author != email:
        # One reward and one count per member: copying the same template again used to pay its author every time.
        reward = ops_circle.grant_reward(db, author, 10, "clone", f"clone:{template_id}:{email}", counterpart=email)
        author_rewarded = reward["status"] in ("applied", "queued")
        new_count = count + (1 if author_rewarded else 0)
        if author_rewarded:
            db.table("community_templates").update({"clones_count": new_count}).eq("id", template_id).execute()
    return {
        "success": True,
        "clones_count": new_count,
        "author_rewarded": author_rewarded,
        "kind": tpl.get("kind") or "layout",
        "title": tpl.get("title") or "",
        "payload_json": tpl.get("payload_json") or {},
    }


class WorkspaceMemoryRequest(BaseModel):
    context_key: str = "general"
    feedback_type: str = "edited"
    original_summary: Optional[str] = ""
    user_correction: str


@app.get("/cobuild/ai-memory")
def get_ai_memory(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        res = db.table("workspace_ai_memory").select("*").eq("user_email", email).order("created_at", desc=True).limit(20).execute()
        return {"memories": res.data or []}
    except Exception:
        return {"memories": []}


@app.post("/cobuild/ai-memory")
def save_ai_memory(req: WorkspaceMemoryRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    correction = (req.user_correction or "").strip()[:500]
    if len(correction) < 4:
        raise HTTPException(status_code=400, detail="Lütfen AI için kısa bir tercih veya düzeltme kuralı yazın.")
    fb_type = (req.feedback_type or "edited").strip().lower()
    if fb_type not in ("helpful", "edited"):
        fb_type = "edited"

    db = get_supabase()
    ins = db.table("workspace_ai_memory").insert({
        "user_email": email,
        "context_key": (req.context_key or "general").strip()[:60],
        "feedback_type": fb_type,
        "original_summary": (req.original_summary or "").strip()[:300],
        "user_correction": correction,
    }).execute()
    # The same rule text never pays twice, and only the first three new rules of a day pay.
    reward = ops_circle.grant_reward(db, email, 1, "memory", f"memory:{email}:{ops_circle._norm(correction)}", per_day=ops_circle.MAX_PAID_MEMORIES_PER_DAY)
    new_bonus = reward["balance"]
    return {"success": True, "bonus_awarded": int(reward.get("granted") or 0), "memory": ins.data[0] if ins.data else {}, "bonus_analyses": new_bonus}


@app.delete("/cobuild/ai-memory/{memory_id}")
def delete_ai_memory(memory_id: int, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    db.table("workspace_ai_memory").delete().eq("id", memory_id).eq("user_email", email).execute()
    return {"success": True}


class AutomationRuleRequest(BaseModel):
    name: str
    metric: str
    operator: str
    threshold: float
    action_type: str = "email_alert"


class AutomationEvaluateRequest(BaseModel):
    """Only used for an account without a connected store. A figure that is not given is unknown, never zero."""
    profit_margin: Optional[float] = None
    expenses_ratio: Optional[float] = None
    customer_count: Optional[float] = None
    orders_count: Optional[float] = None
    low_stock: Optional[float] = None


def _rule_metrics(live: Dict[str, Any]) -> Dict[str, Optional[float]]:
    pnl, ltv = live.get("pnl") or {}, live.get("ltv_summary") or {}
    margin = pnl.get("net_margin_pct") if pnl.get("net_profit") is not None and (pnl.get("net_sales") or 0) > 0 else None
    return {
        "profit_margin": margin, "expenses_ratio": None if margin is None else round(100.0 - margin, 1), "orders_count": pnl.get("orders"),
        "customer_count": ltv.get("total_unique_customers") if ltv.get("data_available") else None, "low_stock": live.get("critical_stock_skus"),
    }


def _compare_metric(val: float, op: str, threshold: float) -> bool:
    if op == "<":
        return val < threshold
    if op == "<=":
        return val <= threshold
    if op == ">":
        return val > threshold
    if op == ">=":
        return val >= threshold
    return False


@app.get("/cobuild/automations")
def list_automations(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        res = db.table("automation_rules").select("*").eq("user_email", email).order("created_at", desc=True).limit(30).execute()
        return {"rules": res.data or []}
    except Exception:
        return {"rules": []}


@app.post("/cobuild/automations")
def create_automation_rule(req: AutomationRuleRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    metric = (req.metric or "").strip().lower()
    op = (req.operator or "").strip()
    action_type = (req.action_type or "email_alert").strip().lower()
    if metric not in ("profit_margin", "expenses_ratio", "customer_count", "orders_count", "low_stock"):
        raise HTTPException(status_code=400, detail="Unsupported metric.")
    if op not in ("<", "<=", ">", ">="):
        raise HTTPException(status_code=400, detail="Unsupported operator.")
    if action_type not in ("email_alert", "ai_price_audit", "vip_campaign_draft"):
        raise HTTPException(status_code=400, detail="Unsupported automation action.")
    name = (req.name or "").strip()[:120]
    if len(name) < 3:
        raise HTTPException(status_code=400, detail="Kural adı en az 3 karakter olmalıdır.")

    db = get_supabase()
    ins = db.table("automation_rules").insert({
        "user_email": email,
        "name": name,
        "metric": metric,
        "operator": op,
        "threshold": float(req.threshold),
        "action_type": action_type,
        "is_active": True,
        "last_result": "",
    }).execute()
    return {"success": True, "rule": ins.data[0] if ins.data else {}}


@app.post("/cobuild/automations/{rule_id}/toggle")
def toggle_automation_rule(rule_id: int, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    res = db.table("automation_rules").select("id,is_active").eq("id", rule_id).eq("user_email", email).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Rule not found.")
    next_state = not bool(res.data[0].get("is_active"))
    db.table("automation_rules").update({"is_active": next_state}).eq("id", rule_id).eq("user_email", email).execute()
    return {"success": True, "is_active": next_state}


@app.delete("/cobuild/automations/{rule_id}")
def delete_automation_rule(rule_id: int, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    db.table("automation_rules").delete().eq("id", rule_id).eq("user_email", email).execute()
    return {"success": True}


@app.post("/cobuild/automations/evaluate")
async def evaluate_automations(req: AutomationEvaluateRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    res = db.table("automation_rules").select("*").eq("user_email", email).eq("is_active", True).execute()
    rules = res.data or []
    live = await run_in_threadpool(_compute_user_live_profit_sync, db, email) or {}
    metrics = _rule_metrics(live) if live.get("connected") else req.model_dump()
    triggered: List[Dict[str, Any]] = []
    unknown: List[Dict[str, Any]] = []
    now_iso = datetime.utcnow().isoformat() + "Z"
    for rule in rules:
        m, op, th = rule.get("metric"), rule.get("operator"), float(rule.get("threshold") or 0)
        val = metrics.get(m)
        if val is None:
            unknown.append({"id": rule["id"], "name": rule.get("name"), "metric": m})
            continue
        if not _compare_metric(float(val), op, th):
            continue
        act = rule.get("action_type") or "email_alert"
        sent = None
        if act == "email_alert":
            title = html_escape(str(rule.get("name") or ""))
            sent = bool(await send_email(email, f"OPS uyarısı: {rule.get('name')}", f"<p><b>{title}</b> kuralın gerçekleşti. Şu anki değer: {val}. Sınırın: {html_escape(str(op))} {th}.</p>"))
            note = "Uyarı e-postası gönderildi." if sent else "Kural gerçekleşti ama e-posta gönderilemedi."
        elif act == "ai_price_audit":
            note = "Kural gerçekleşti. Fiyatlarını Analizler, Ürünler ekranında gözden geçir."
        else:
            note = "Kural gerçekleşti. Müşteri kampanyanı Analizler, Müşteriler ekranında hazırlayabilirsin."
        note += f" (Değer: {val})"
        db.table("automation_rules").update({"last_triggered_at": now_iso, "last_result": note}).eq("id", rule["id"]).eq("user_email", email).execute()
        triggered.append({"id": rule["id"], "name": rule.get("name"), "metric": m, "value": val, "action_type": act, "email_sent": sent, "result": note})
    return {"success": True, "evaluated": len(rules) - len(unknown), "unknown": unknown, "triggered": triggered}


class QAQuestionRequest(BaseModel):
    title: str
    body: str


class QAAnswerRequest(BaseModel):
    body: str


@app.get("/cobuild/qa")
def list_community_qa(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    questions: List[Dict[str, Any]] = []
    blocked = set(ops_hq_v2.get_blocked_authors(db, email))
    try:
        q_res = db.table("community_questions").select("*").order("created_at", desc=True).limit(25).execute()
        a_res = db.table("community_answers").select("*").order("created_at", desc=False).limit(100).execute()
        names = _community_names(db, [r.get("author_email") for r in (q_res.data or []) + (a_res.data or [])])
        hidden = {e for e in names if ops_circle._default_circle_handle(e).lower() in blocked}
        by_q: Dict[int, List[Dict[str, Any]]] = {}
        for ans in (a_res.data or []):
            a_mail = (ans.get("author_email") or "").lower().strip()
            if a_mail in hidden:
                continue
            qid = int(ans.get("question_id") or 0)
            by_q.setdefault(qid, []).append({
                "id": ans.get("id"),
                "author_name": names.get(a_mail) or "OPS Üyesi",
                "author_handle": ops_circle._default_circle_handle(a_mail),
                "is_mine": a_mail == email,
                "body": ans.get("body") or "",
                "is_accepted": bool(ans.get("is_accepted")),
                "created_at": ans.get("created_at"),
            })
        for q in (q_res.data or []):
            q_mail = (q.get("author_email") or "").lower().strip()
            if q_mail in hidden:
                continue
            qid = int(q.get("id") or 0)
            questions.append({
                "id": qid,
                "author_name": names.get(q_mail) or "OPS Üyesi",
                "author_handle": ops_circle._default_circle_handle(q_mail),
                "is_mine": q_mail == email,
                "title": q.get("title") or "",
                "body": q.get("body") or "",
                "bounty_analyses": int(q.get("bounty_analyses") or 5),
                "status": q.get("status") or "open",
                "accepted_answer_id": q.get("accepted_answer_id"),
                "answers": by_q.get(qid, []),
                "created_at": q.get("created_at"),
            })
    except Exception:
        pass
    return {"questions": questions}


@app.post("/cobuild/qa/questions")
def post_qa_question(req: QAQuestionRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    title = (req.title or "").strip()[:160]
    body = (req.body or "").strip()[:1500]
    if len(title) < 5 or len(body) < 10:
        raise HTTPException(status_code=400, detail="Lütfen soru başlığı ve en az 10 karakterlik açıklama girin.")
    _validate_community_text(title, body)
    db = get_supabase()
    author_name = _community_name(db, email)
    ins = db.table("community_questions").insert({
        "author_email": email,
        "author_name": author_name,
        "title": title,
        "body": body,
        "bounty_analyses": 5,
        "status": "open",
    }).execute()
    return {"success": True, "question": {k: v for k, v in (ins.data[0] if ins.data else {}).items() if k != "author_email"}}


@app.post("/cobuild/qa/questions/{question_id}/answers")
def post_qa_answer(question_id: int, req: QAAnswerRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    body = (req.body or "").strip()[:1500]
    if len(body) < 10:
        raise HTTPException(status_code=400, detail="Yanıtınız en az 10 karakter olmalıdır.")
    _validate_community_text(body)
    db = get_supabase()
    q_res = db.table("community_questions").select("id").eq("id", question_id).limit(1).execute()
    if not q_res.data:
        raise HTTPException(status_code=404, detail="Question not found.")
    author_name = _community_name(db, email)
    ins = db.table("community_answers").insert({
        "question_id": question_id,
        "author_email": email,
        "author_name": author_name,
        "body": body,
        "is_accepted": False,
    }).execute()
    ops_hq_v2.record_circle_telemetry("qa_answered", email, task_id=f"q:{question_id}")
    return {"success": True, "answer": {k: v for k, v in (ins.data[0] if ins.data else {}).items() if k != "author_email"}}


@app.post("/cobuild/qa/answers/{answer_id}/accept")
def accept_qa_answer(answer_id: int, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    a_res = db.table("community_answers").select("*").eq("id", answer_id).limit(1).execute()
    if not a_res.data:
        raise HTTPException(status_code=404, detail="Answer not found.")
    ans = a_res.data[0]
    qid = int(ans.get("question_id") or 0)
    q_res = db.table("community_questions").select("*").eq("id", qid).limit(1).execute()
    if not q_res.data:
        raise HTTPException(status_code=404, detail="Question not found.")
    q = q_res.data[0]
    if (q.get("author_email") or "").lower().strip() != email:
        raise HTTPException(status_code=403, detail="Yalnızca soruyu soran kullanıcı çözümü onaylayabilir.")
    ans_author = (ans.get("author_email") or "").lower().strip()
    bounty = int(q.get("bounty_analyses") or 5)
    bounty_granted = 0
    solved = q.get("status") == "solved"
    if solved and q.get("accepted_answer_id") != answer_id:
        raise HTTPException(status_code=409, detail="Bu soru için çözüm zaten onaylandı.")
    if not solved:
        # Only the request that closes the question goes on; a second one at the same moment changes nothing.
        closed = db.table("community_questions").update({"status": "solved", "accepted_answer_id": answer_id}).eq("id", qid).eq("status", q.get("status") or "open").execute().data
        if not closed:
            raise HTTPException(status_code=409, detail="Bu soru için çözüm zaten onaylandı.")
        db.table("community_answers").update({"is_accepted": True}).eq("id", answer_id).execute()
    if ans_author and ans_author != email:
        # Also when the first request closed the question and could not pay. The key keeps it to one payment.
        bounty_granted = ops_circle.grant_reward(db, ans_author, min(bounty, ops_circle.ANSWER_REWARD), "answer", f"qa:{qid}", counterpart=email)["granted"]
    if solved:
        raise HTTPException(status_code=409, detail="Bu soru için çözüm zaten onaylandı.")
    ops_hq_v2.record_circle_telemetry("qa_accepted", ans_author or email, task_id=f"q:{qid}", credits=bounty_granted)
    return {"success": True, "status": "solved", "bounty_granted": bounty_granted}


# ─────────────────────────────────────────────
# ANONİM ŞİRKET KIYASLAMA, REFERANS ARALIKLARI & AÇIK RIZA MOTORU
# ─────────────────────────────────────────────

MIN_PEER_GROUP = 5

INDUSTRY_BENCHMARKS: Dict[str, Dict[str, Dict[str, float]]] = {
    "general": {
        "profit_margin":  {"avg": 22.0, "top25": 34.0, "range_low": 14.0, "range_high": 38.0},
        "repeat_rate":    {"avg": 24.0, "top25": 38.0, "range_low": 15.0, "range_high": 42.0},
        "refund_rate":    {"avg": 6.5,  "top25": 3.0,  "range_low": 2.0,  "range_high": 11.0},
        "ad_spend_ratio": {"avg": 22.0, "top25": 14.0, "range_low": 12.0, "range_high": 32.0},
    },
    "fashion": {
        "profit_margin":  {"avg": 24.0, "top25": 36.0, "range_low": 15.0, "range_high": 40.0},
        "repeat_rate":    {"avg": 27.0, "top25": 42.0, "range_low": 18.0, "range_high": 46.0},
        "refund_rate":    {"avg": 11.0, "top25": 5.5,  "range_low": 4.0,  "range_high": 18.0},
        "ad_spend_ratio": {"avg": 24.0, "top25": 16.0, "range_low": 14.0, "range_high": 35.0},
    },
    "beauty": {
        "profit_margin":  {"avg": 30.0, "top25": 44.0, "range_low": 20.0, "range_high": 48.0},
        "repeat_rate":    {"avg": 34.0, "top25": 50.0, "range_low": 22.0, "range_high": 55.0},
        "refund_rate":    {"avg": 3.5,  "top25": 1.5,  "range_low": 1.0,  "range_high": 6.5},
        "ad_spend_ratio": {"avg": 26.0, "top25": 17.0, "range_low": 15.0, "range_high": 36.0},
    },
    "home": {
        "profit_margin":  {"avg": 21.0, "top25": 32.0, "range_low": 13.0, "range_high": 36.0},
        "repeat_rate":    {"avg": 20.0, "top25": 32.0, "range_low": 12.0, "range_high": 36.0},
        "refund_rate":    {"avg": 5.0,  "top25": 2.2,  "range_low": 1.5,  "range_high": 8.5},
        "ad_spend_ratio": {"avg": 20.0, "top25": 13.0, "range_low": 11.0, "range_high": 30.0},
    },
    "electronics": {
        "profit_margin":  {"avg": 16.0, "top25": 26.0, "range_low": 10.0, "range_high": 30.0},
        "repeat_rate":    {"avg": 18.0, "top25": 29.0, "range_low": 10.0, "range_high": 32.0},
        "refund_rate":    {"avg": 6.0,  "top25": 2.8,  "range_low": 2.0,  "range_high": 10.0},
        "ad_spend_ratio": {"avg": 18.0, "top25": 11.0, "range_low": 9.0,  "range_high": 27.0},
    },
    "food": {
        "profit_margin":  {"avg": 23.0, "top25": 35.0, "range_low": 14.0, "range_high": 39.0},
        "repeat_rate":    {"avg": 38.0, "top25": 54.0, "range_low": 25.0, "range_high": 58.0},
        "refund_rate":    {"avg": 2.5,  "top25": 1.0,  "range_low": 0.5,  "range_high": 5.0},
        "ad_spend_ratio": {"avg": 21.0, "top25": 14.0, "range_low": 12.0, "range_high": 30.0},
    },
    "sports": {
        "profit_margin":  {"avg": 23.0, "top25": 35.0, "range_low": 15.0, "range_high": 38.0},
        "repeat_rate":    {"avg": 25.0, "top25": 39.0, "range_low": 16.0, "range_high": 43.0},
        "refund_rate":    {"avg": 6.0,  "top25": 2.5,  "range_low": 2.0,  "range_high": 10.0},
        "ad_spend_ratio": {"avg": 22.0, "top25": 14.0, "range_low": 12.0, "range_high": 31.0},
    },
}


def _validate_community_text(*parts: str) -> None:
    joined = " ".join(p for p in parts if p).lower()
    if any(tok in joined for tok in ("http://", "https://", "wa.me/", "t.me/", "@gmail.com", "@hotmail.com")):
        raise HTTPException(status_code=400, detail="Topluluk güvenliği için dış link veya kişisel iletişim adresi paylaşmayın.")


def _clamp_pct(val: float) -> float:
    return round(max(0.0, min(100.0, float(val or 0.0))), 2)


def _league_for_score(score: int) -> str:
    if score >= 82:
        return "diamond"
    if score >= 65:
        return "gold"
    if score >= 45:
        return "silver"
    return "starter"


def compute_benchmark_score(industry: str, profit_margin: float, repeat_rate: float, refund_rate: float, ad_spend_ratio: float) -> int:
    ref = INDUSTRY_BENCHMARKS.get(industry, INDUSTRY_BENCHMARKS["general"])
    pm_ratio = min(1.4, profit_margin / max(1.0, ref["profit_margin"]["avg"]))
    rep_ratio = min(1.4, repeat_rate / max(1.0, ref["repeat_rate"]["avg"]))
    ref_inv = min(1.4, max(0.3, ref["refund_rate"]["avg"] / max(0.8, refund_rate)))
    ad_inv = min(1.4, max(0.3, ref["ad_spend_ratio"]["avg"] / max(2.0, ad_spend_ratio)))
    weighted = (pm_ratio * 0.35) + (rep_ratio * 0.25) + (ref_inv * 0.20) + (ad_inv * 0.20)
    return int(max(10, min(99, round(weighted * 56))))


class BenchmarkConsentRequest(BaseModel):
    consent_accepted: bool
    industry: str = "general"
    revenue_band: str = "5k_25k"
    profit_margin: float
    repeat_rate: float
    refund_rate: float
    ad_spend_ratio: float


class CommunityReportRequest(BaseModel):
    target_type: str
    target_id: int
    reason: str = ""


def _get_verified_store_metrics(db, email: str) -> Dict[str, Any]:
    try:
        res = db.table("analyses").select("shop_name,total_revenue,findings").eq("user_email", email).order("created_at", desc=True).limit(1).execute()
        if res.data:
            findings = res.data[0].get("findings") or {}
            if isinstance(findings, dict) and isinstance(findings.get("verified_metrics"), dict):
                return dict(findings["verified_metrics"])
    except Exception:
        pass
    return {}


def _validate_benchmark_inputs(pm: float, rep: float, ref_r: float, ad_r: float, is_verified: bool) -> None:
    if pm < 0 or pm > 75:
        raise ops_circle.CircleInput("Net Kâr Marjı %0 ile %75 arasında olmalıdır.", "Net profit margin must be between 0% and 75%.", "Die Nettomarge muss zwischen 0 % und 75 % liegen.")
    if rep < 0 or rep > 85:
        raise ops_circle.CircleInput("Tekrar Sipariş Oranı %0 ile %85 arasında olmalıdır.", "The repeat order rate must be between 0% and 85%.", "Die Wiederkaufrate muss zwischen 0 % und 85 % liegen.")
    if ref_r < 0 or ref_r > 60:
        raise ops_circle.CircleInput("İade Oranı %0 ile %60 arasında olmalıdır.", "The return rate must be between 0% and 60%.", "Die Retourenquote muss zwischen 0 % und 60 % liegen.")
    if ad_r < 0 or ad_r > 80:
        raise ops_circle.CircleInput("Reklam / Gelir Oranı %0 ile %80 arasında olmalıdır.", "Ads as a share of revenue must be between 0% and 80%.", "Der Werbeanteil am Umsatz muss zwischen 0 % und 80 % liegen.")
    if pm + ad_r > 98:
        raise ops_circle.CircleInput("Net Kâr Marjı + Reklam Oranı toplamı %98'i aşamaz; ürün ve operasyon maliyetleri de hesaba katılmalıdır.", "Margin and ad share cannot add up to more than 98%: products and operations cost something too.", "Marge und Werbeanteil dürfen zusammen nicht über 98 % liegen: Ware und Betrieb kosten ebenfalls.")
    if not is_verified and pm >= 65 and ref_r <= 0.5 and rep >= 70:
        raise ops_circle.CircleInput("Gerçek dışı mükemmel kombinasyon algılandı. Lütfen gerçek oranlarınızı girin veya canlı Shopify analizini çalıştırın.", "These figures look too perfect. Please enter your real ones or run the live Shopify analysis.", "Diese Werte wirken zu perfekt. Bitte gib deine echten Werte ein oder starte die Shopify-Analyse.")


def _peer_group(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """The members an average may be built from: whole groups of MIN_PEER_GROUP, the longest consenting first.

    If the average moved with every single member who joins, two readings would give away that member's figures."""
    ordered = sorted(rows, key=lambda r: (str(r.get("consent_given_at") or ""), str(r.get("id") or "")))
    return ordered[:len(ordered) // MIN_PEER_GROUP * MIN_PEER_GROUP]


def _weighted_trimmed_avg(rows: List[Dict[str, Any]], key: str) -> Optional[float]:
    pairs = sorted(
        (float(r[key]), 2.0 if r.get("verification_tier") == "shopify_verified" else 1.0)
        for r in rows if r.get(key) is not None
    )
    if len(pairs) < MIN_PEER_GROUP:
        return None  # a missing figure is not zero, and fewer figures could be recognised
    if len(pairs) >= MIN_PEER_GROUP + 2:  # never fewer than MIN_PEER_GROUP left after dropping both ends
        pairs = pairs[1:-1]
    total_w = sum(w for _, w in pairs) or 1.0
    return round(sum(v * w for v, w in pairs) / total_w, 1)


def _build_benchmark_response(db, email: str, industry: Optional[str] = None, revenue_band: Optional[str] = None, fallback_industry: str = "general") -> Dict[str, Any]:
    my_row: Optional[Dict[str, Any]] = None
    all_consented: List[Dict[str, Any]] = []
    try:
        res = db.table("store_benchmarks").select("*").eq("consent_given", True).execute()
        all_consented = res.data or []
        for r in all_consented:
            if (r.get("user_email") or "").lower().strip() == email:
                my_row = r
                break
    except Exception as exc:
        # An outage must not read as "you never joined": the member could not withdraw what is still stored.
        raise ops_hq_v2.DurablePersistenceError(f"Benchmark read failed: {type(exc).__name__}") from exc

    verified = _get_verified_store_metrics(db, email)
    locked_fields = [k for k in ("revenue_band", "refund_rate", "repeat_rate") if k in verified]

    active_industry = (industry or (my_row or {}).get("industry") or fallback_industry).strip().lower()
    if active_industry not in INDUSTRY_BENCHMARKS:
        active_industry = "general"
    active_band = (verified.get("revenue_band") or revenue_band or (my_row or {}).get("revenue_band") or "5k_25k").strip().lower()
    if active_band not in ("0_5k", "5k_25k", "25k_100k", "100k_plus"):
        active_band = "5k_25k"

    ref = INDUSTRY_BENCHMARKS[active_industry]
    # Only other members: with the own figures inside, changing them would show what the others entered.
    others = [r for r in all_consented if r is not my_row]
    segment_peers = _peer_group([r for r in others if (r.get("industry") or "general").lower() == active_industry])
    peer_pool = segment_peers or _peer_group(others)
    has_live_peers = len(peer_pool) >= MIN_PEER_GROUP
    comparison_source = "hybrid" if has_live_peers else "industry_reference"

    peer_avgs: Dict[str, Optional[float]] = {k: None for k in ("profit_margin", "repeat_rate", "refund_rate", "ad_spend_ratio")}
    if has_live_peers:
        for k in peer_avgs:
            peer_avgs[k] = _weighted_trimmed_avg(peer_pool, k)

    mine = {
        "profit_margin": float((my_row or {}).get("profit_margin") or 0.0),
        "repeat_rate": float((my_row or {}).get("repeat_rate") or 0.0),
        "refund_rate": float((my_row or {}).get("refund_rate") or 0.0),
        "ad_spend_ratio": float((my_row or {}).get("ad_spend_ratio") or 0.0),
    }

    my_score = int((my_row or {}).get("benchmark_score") or 0)
    percentile_rank: Optional[int] = None
    if my_row and has_live_peers:
        ahead = sum(1 for r in peer_pool if int(r.get("benchmark_score") or 50) > my_score)
        percentile_rank = max(1, min(99, round((ahead + 1) / (len(peer_pool) + 1) * 100)))

    higher_better = {"profit_margin": True, "repeat_rate": True, "refund_rate": False, "ad_spend_ratio": False}
    metric_cards: List[Dict[str, Any]] = []
    weakest_metric = "profit_margin"
    weakest_gap = 999.0
    for key in ("profit_margin", "repeat_rate", "refund_rate", "ad_spend_ratio"):
        r_info = ref[key]
        p_avg = peer_avgs[key]
        baseline = p_avg if p_avg is not None else r_info["avg"]
        val = mine[key] if my_row else baseline
        hb = higher_better[key]
        if hb:
            status = "top" if val >= r_info["top25"] else ("good" if val >= baseline else "below")
            rel = val - baseline
        else:
            status = "top" if val <= r_info["top25"] else ("good" if val <= baseline else "below")
            rel = baseline - val
        if my_row and rel < weakest_gap:
            weakest_gap = rel
            weakest_metric = key
        metric_cards.append({
            "key": key,
            "mine": round(mine[key], 1) if my_row else None,
            "ref_avg": r_info["avg"],
            "ref_top25": r_info["top25"],
            "range_low": r_info["range_low"],
            "range_high": r_info["range_high"],
            "peer_avg": p_avg,
            "status": status if my_row else "reference",
            "higher_is_better": hb,
        })

    league_counts = {"diamond": 0, "gold": 0, "silver": 0, "starter": 0}
    for r in peer_pool:
        lg = _league_for_score(int(r.get("benchmark_score") or 50))
        league_counts[lg] += 1

    matched_qa: List[Dict[str, Any]] = []
    matched_templates: List[Dict[str, Any]] = []
    kw_map = {
        "profit_margin": ("kâr", "marj", "margin", "profit", "roas", "fiyat"),
        "repeat_rate": ("sadık", "tekrar", "vip", "müşteri", "retention", "repeat"),
        "refund_rate": ("iade", "refund", "kargo", "return"),
        "ad_spend_ratio": ("reklam", "roas", "meta", "ads", "bütçe"),
    }
    kws = kw_map.get(weakest_metric, ())
    try:
        q_res = db.table("community_questions").select("id,title,status,bounty_analyses,author_name").order("created_at", desc=True).limit(15).execute()
        q_all = q_res.data or []
        q_pref = [q for q in q_all if any(k in (q.get("title") or "").lower() for k in kws)]
        matched_qa = (q_pref or q_all)[:3]
    except Exception:
        pass
    try:
        t_res = db.table("community_templates").select("id,title,kind,description,clones_count,author_name").order("clones_count", desc=True).limit(15).execute()
        t_all = t_res.data or []
        t_pref = [tp for tp in t_all if any(k in ((tp.get("title") or "") + " " + (tp.get("description") or "")).lower() for k in kws)]
        matched_templates = (t_pref or t_all)[:3]
    except Exception:
        pass

    return {
        "opted_in": bool(my_row),
        "consent_version": (my_row or {}).get("consent_version") or "v1.0",
        "consent_given_at": (my_row or {}).get("consent_given_at"),
        "verification_tier": (my_row or {}).get("verification_tier") or ("shopify_verified" if locked_fields else "self_reported"),
        "locked_fields": locked_fields,
        "verified_metrics": verified,
        "industry": active_industry,
        "revenue_band": active_band,
        "score": my_score if my_row else None,
        "league": _league_for_score(my_score) if my_row else None,
        "comparison": {
            "source": comparison_source,
            "peer_count": len(peer_pool) if has_live_peers else None,
            "segment_peer_count": len(segment_peers) or None,  # the size of a small sector is not told
            "total_consented": len(all_consented),
            "min_peer_threshold": MIN_PEER_GROUP,
            "percentile_rank": percentile_rank,
            "weakest_metric": weakest_metric,
            "metric_cards": metric_cards,
        },
        "league_counts": league_counts if has_live_peers else None,
        "matched_qa": matched_qa,
        "matched_templates": matched_templates,
    }


@app.get("/cobuild/benchmark")
def get_store_benchmark(industry: Optional[str] = None, revenue_band: Optional[str] = None, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    return _build_benchmark_response(db, email, industry=industry, revenue_band=revenue_band)


@app.post("/cobuild/benchmark/consent")
def opt_in_store_benchmark(req: BenchmarkConsentRequest, payload: dict = Depends(verify_token)):
    if not req.consent_accepted:
        raise ops_circle.CircleInput("Anonim sektör kıyaslamasına katılmak için Açık Rıza onay kutusunu işaretlemelisiniz.", "To join the anonymous comparison, please tick the consent box.", "Bitte setze das Häkchen für die Einwilligung, um am anonymen Vergleich teilzunehmen.")
    email = payload["sub"].lower().strip()
    industry = (req.industry or "general").strip().lower()
    if industry not in INDUSTRY_BENCHMARKS:
        industry = "general"
    band = (req.revenue_band or "5k_25k").strip().lower()
    if band not in ("0_5k", "5k_25k", "25k_100k", "100k_plus"):
        band = "5k_25k"

    db = get_supabase()
    verified = _get_verified_store_metrics(db, email)
    is_verified = bool(verified)
    if "revenue_band" in verified:
        band = verified["revenue_band"]

    pm = _clamp_pct(req.profit_margin)
    rep = _clamp_pct(verified["repeat_rate"] if "repeat_rate" in verified else req.repeat_rate)
    ref_r = _clamp_pct(verified["refund_rate"] if "refund_rate" in verified else req.refund_rate)
    ad_r = _clamp_pct(req.ad_spend_ratio)
    _validate_benchmark_inputs(pm, rep, ref_r, ad_r, is_verified)

    score = compute_benchmark_score(industry, pm, rep, ref_r, ad_r)
    now_iso = datetime.utcnow().isoformat() + "Z"
    tier = "shopify_verified" if is_verified else "self_reported"

    existing = db.table("store_benchmarks").select("id").eq("user_email", email).limit(1).execute()
    row_data = {
        "user_email": email,
        "consent_given": True,
        "consent_version": "v1.0",
        "consent_given_at": now_iso,
        "verification_tier": tier,
        "industry": industry,
        "revenue_band": band,
        "profit_margin": pm,
        "repeat_rate": rep,
        "refund_rate": ref_r,
        "ad_spend_ratio": ad_r,
        "benchmark_score": score,
        "updated_at": now_iso,
    }
    if existing.data:
        db.table("store_benchmarks").update(row_data).eq("user_email", email).execute()
    else:
        db.table("store_benchmarks").insert(row_data).execute()

    bonus_awarded = 0
    dup_opt = db.table("feedback_submissions").select("id").eq("user_email", email).eq("task_id", "benchmark_optin").execute()
    if not dup_opt.data:
        # Credit first, record second: a repeat after a failure finds the key and pays nothing more.
        bonus_awarded = grant_bonus_analyses(email, 5, "benchmark", f"benchmark:{email}")["granted"]
        ops_circle._insert(db, "feedback_submissions", {
            "user_email": email,
            "user_name": "",
            "kind": "task",
            "category": "benchmark",
            "task_id": "benchmark_optin",
            "title": "Anonim Benchmark Açık Rıza",
            "message": f"v1.0 açık rıza ile sektör kıyaslamasına katıldı ({industry})",
            "bonus_awarded": 5,
            "peer_status": "approved",
            "peer_reward_granted": True,
        })

    result = _build_benchmark_response(db, email, industry=industry, revenue_band=band)
    result["success"] = True
    result["bonus_awarded"] = bonus_awarded
    return result


@app.post("/cobuild/benchmark/withdraw")
def withdraw_store_benchmark(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    db.table("store_benchmarks").delete().eq("user_email", email).execute()
    result = _build_benchmark_response(db, email)
    result["success"] = True
    result["withdrawn"] = True
    return result


@app.post("/cobuild/report")
def report_community_item(req: CommunityReportRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    target_type = (req.target_type or "").strip().lower()
    if target_type not in ("question", "answer", "template"):
        raise HTTPException(status_code=400, detail="Unsupported report target.")
    return _store_moderation_report(email, target_type, req.target_id, req.reason)


def _store_moderation_report(email: str, target_type: str, target_id: Any, reason: str) -> dict:
    """Say "sent" only when the report is stored: a lost report used to be confirmed to the member."""
    ref = f"report:{target_type}:{target_id}"
    db = _effective_db(email)
    if db is not None:
        try:
            known = db.table("feedback_submissions").select("id").eq("user_email", email).eq("task_id", ref).limit(1).execute().data
            if not known:
                ops_circle._insert(db, "feedback_submissions", {
                    "user_email": email,
                    "user_name": "",
                    "kind": "feedback",
                    "category": "moderation",
                    "task_id": ref,
                    "title": f"İçerik Bildirimi ({target_type} #{target_id})",
                    "message": (reason or "Topluluk kural ihlali bildirimi")[:400],
                    "bonus_awarded": 0,
                })
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Moderation report not stored: {exc}") from exc
        ops_circle.after_report(db, target_type, str(target_id))
    ops_hq_v2.record_circle_telemetry("moderation_report", email, task_id=ref)
    return {"success": True, "message": "Bildiriminiz moderasyon ekibine iletildi."}


# ─────────────────────────────────────────────
# REKLAM GİDERLERİ (META LIVE GRAPH API, GOOGLE, ORGANİK)
# ─────────────────────────────────────────────

class AdEntryRequest(BaseModel):
    channel: str = "meta"
    campaign_name: str
    spend: float = 0.0
    revenue: float = 0.0
    clicks: int = 0
    impressions: int = 0
    currency: str = "USD"
    period_date: Optional[str] = ""


class MetaConnectRequest(BaseModel):
    ad_account_id: str
    access_token: str
    days: int = 30
    date_preset: Optional[str] = "last_30d"


def _build_ads_overview(rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    total_spend = 0.0
    total_rev = 0.0
    total_clicks = 0
    total_impr = 0
    by_channel: Dict[str, Dict[str, Any]] = {}
    for ch in ("meta", "google", "tiktok", "organic", "influencer", "other"):
        by_channel[ch] = {"channel": ch, "spend": 0.0, "revenue": 0.0, "clicks": 0, "impressions": 0, "roas": None, "cpc": 0.0}

    # Totals need one currency: the one most spend is in. Other rows are converted at the rate of their day.
    spent: Dict[str, float] = {}
    for r in rows:
        cur = str(r.get("currency") or "USD").upper()
        spent[cur] = spent.get(cur, 0.0) + float(r.get("spend") or 0.0)
    currency = max(spent, key=lambda c: spent[c]) if spent else ""
    without_rate = set()
    for r in rows:
        ch = (r.get("channel") or "other").lower()
        if ch not in by_channel:
            ch = "other"
        cur = str(r.get("currency") or "USD").upper()
        factor = 1.0 if cur == currency else fx_rates.rate(cur, currency, _iso_day(r.get("period_date")) or datetime.utcnow().date())
        if factor is None:
            without_rate.add(cur)
            continue
        sp = float(r.get("spend") or 0.0) * factor
        rv = float(r.get("revenue") or 0.0) * factor
        cl = int(r.get("clicks") or 0)
        im = int(r.get("impressions") or 0)
        total_spend += sp
        total_rev += rv
        total_clicks += cl
        total_impr += im
        by_channel[ch]["spend"] += sp
        by_channel[ch]["revenue"] += rv
        by_channel[ch]["clicks"] += cl
        by_channel[ch]["impressions"] += im

    for ch, item in by_channel.items():
        item["spend"] = round(item["spend"], 2)
        item["revenue"] = round(item["revenue"], 2)
        item["roas"] = round(item["revenue"] / item["spend"], 2) if item["spend"] > 0 else None  # no spend, no return to speak of
        item["cpc"] = round(item["spend"] / item["clicks"], 2) if item["clicks"] > 0 else 0.0

    return {
        "campaigns": rows,
        "channels": list(by_channel.values()),
        "summary": {
            "total_spend": round(total_spend, 2),
            "total_revenue": round(total_rev, 2),
            "total_clicks": total_clicks,
            "total_impressions": total_impr,
            "roas": round(total_rev / total_spend, 2) if total_spend > 0 else None,
            "cpc": round(total_spend / total_clicks, 2) if total_clicks > 0 else 0.0,
            "ctr": round((total_clicks / total_impr) * 100.0, 2) if total_impr > 0 else 0.0,
            "currency": currency,
            "converted": len(spent) > 1,
            "currencies_without_rate": sorted(without_rate),
            "has_live_meta": any(r.get("source") == "meta_live" for r in rows),
        },
    }


@app.get("/ads/overview")
def get_ads_overview(payload: dict = Depends(verify_module_access("ads", write=False))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    rows: List[Dict[str, Any]] = []
    try:
        res = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
        rows = res.data or []
    except Exception:
        rows = []
    return _build_ads_overview(rows)


@app.post("/ads/entry")
def add_ad_entry(req: AdEntryRequest, payload: dict = Depends(verify_module_access("ads", write=True))):
    email = payload["sub"].lower().strip()
    channel = (req.channel or "other").strip().lower()
    if channel not in ("meta", "google", "tiktok", "organic", "influencer", "other"):
        channel = "other"
    name = (req.campaign_name or "").strip()[:120]
    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Kampanya veya gider adı en az 2 karakter olmalıdır.")
    spend = max(0.0, float(req.spend or 0.0))
    revenue = max(0.0, float(req.revenue or 0.0))
    clicks = max(0, int(req.clicks or 0))
    impr = max(0, int(req.impressions or 0))
    cpc = round(spend / clicks, 2) if clicks > 0 else 0.0
    roas = round(revenue / spend, 2) if spend > 0 else 0.0
    ctr = round((clicks / impr) * 100.0, 2) if impr > 0 else 0.0

    db = get_supabase()
    row_data = {
        "user_email": email,
        "channel": channel,
        "campaign_name": name,
        "spend": round(spend, 2),
        "revenue": round(revenue, 2),
        "clicks": clicks,
        "impressions": impr,
        "cpc": cpc,
        "roas": roas,
        "ctr": ctr,
        "currency": (req.currency or "USD").strip().upper()[:6],
        "source": "manual",
        "period_date": (req.period_date or datetime.utcnow().strftime("%Y-%m-%d"))[:20],
    }
    ins = db.table("ad_campaigns_expenses").insert(row_data).execute()
    res = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
    out = _build_ads_overview(res.data or [])
    out["success"] = True
    out["created"] = ins.data[0] if ins.data else row_data
    return out


@app.delete("/ads/entry/{entry_id}")
def delete_ad_entry(entry_id: int, payload: dict = Depends(verify_module_access("ads", write=True))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    db.table("ad_campaigns_expenses").delete().eq("id", entry_id).eq("user_email", email).execute()
    return {"success": True}


def _extract_meta_purchase_revenue(action_values: Any) -> float:
    if not isinstance(action_values, list):
        return 0.0
    for av in action_values:
        if not isinstance(av, dict):
            continue
        at = str(av.get("action_type") or "").lower()
        if at in ("purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"):
            try:
                return float(av.get("value") or 0.0)
            except Exception:
                pass
    return 0.0


def _fetch_live_meta_insights(ad_account_id: str, access_token: str, days: int = 30, date_preset: Optional[str] = None) -> List[Dict[str, Any]]:
    import requests as req_lib
    act = ad_account_id.strip()
    if not act.startswith("act_"):
        act = f"act_{act}"
    url = f"https://graph.facebook.com/{ad_daily.META_VERSION}/{act}/insights"

    preset = (date_preset or "").strip().lower()
    if preset not in ("last_7d", "last_30d", "last_90d", "maximum"):
        preset = "last_7d" if days <= 7 else ("last_90d" if days >= 90 else "last_30d")

    def _query(use_preset: str) -> List[Dict[str, Any]]:
        resp = req_lib.get(
            url,
            params={
                "access_token": access_token.strip(),
                "level": "campaign",
                "fields": "campaign_name,spend,impressions,clicks,cpc,ctr,action_values",
                "date_preset": use_preset,
                "limit": 50,
            },
            timeout=15,
        )
        if resp.status_code != 200:
            err_msg = "Meta Ads bağlantısı doğrulanamadı."
            try:
                err_msg = ((resp.json() or {}).get("error") or {}).get("message") or err_msg
            except Exception:
                pass
            raise HTTPException(status_code=400 if resp.status_code < 500 else 502, detail=f"Meta API: {err_msg}")
        d = (resp.json() or {}).get("data") or []
        return d if isinstance(d, list) else []

    data = _query(preset)
    if not data and preset in ("last_7d", "last_30d"):
        data = _query("maximum")
    return data


async def _sync_meta_campaigns_for_user(db, email: str, act: str, tok: str, days: int = 30, currency: str = "USD", date_preset: Optional[str] = None) -> int:
    raw_rows = await run_in_threadpool(_fetch_live_meta_insights, act, tok, days, date_preset)
    try:
        db.table("ad_campaigns_expenses").delete().eq("user_email", email).eq("source", "meta_live").execute()
    except Exception:
        pass
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    inserted = 0
    for row in raw_rows:
        sp = round(float(row.get("spend") or 0.0), 2)
        im = int(float(row.get("impressions") or 0))
        cl = int(float(row.get("clicks") or 0))
        rv = round(_extract_meta_purchase_revenue(row.get("action_values")), 2)
        cpc = round(float(row.get("cpc") or (sp / cl if cl > 0 else 0.0)), 2)
        ctr = round(float(row.get("ctr") or ((cl / im) * 100.0 if im > 0 else 0.0)), 2)
        roas = round(rv / sp, 2) if sp > 0 else 0.0
        db.table("ad_campaigns_expenses").insert({
            "user_email": email,
            "channel": "meta",
            "campaign_name": str(row.get("campaign_name") or "Meta Campaign")[:120],
            "spend": sp,
            "revenue": rv,
            "clicks": cl,
            "impressions": im,
            "cpc": cpc,
            "roas": roas,
            "ctr": ctr,
            "currency": currency[:6],
            "source": "meta_live",
            "period_date": today_str,
        }).execute()
        inserted += 1
    await run_in_threadpool(_sync_ad_daily, db, email, "meta", act, tok)
    return inserted


def _ad_account_info(channel: str, account: str, token: str, developer_token: str = "") -> Dict[str, str]:
    if channel == "meta":
        return ad_daily.account_meta(account, token)
    return ad_daily.account_google(account, token, developer_token) if channel == "google" else ad_daily.account_tiktok(account, token)


def _ad_account_currency(channel: str, account: str, token: str, developer_token: str = "") -> str:
    """The currency the platform bills in. Connecting stops without it: a guessed one would change every total."""
    try:
        currency = fx_rates.code(_ad_account_info(channel, account, token, developer_token).get("currency"))
    except Exception:
        currency = ""
    if not currency:
        raise HTTPException(status_code=502, detail="Reklam hesabının para birimi okunamadı. Lütfen biraz sonra tekrar deneyin.")
    return currency


def _sync_ad_daily(db: Any, email: str, channel: str, account: str, token: str, developer_token: str = "") -> bool:
    fetchers = {
        "meta": lambda a, b: ad_daily.fetch_meta(account, token, a, b, _extract_meta_purchase_revenue),
        "google": lambda a, b: ad_daily.fetch_google(account, token, developer_token, a, b),
        "tiktok": lambda a, b: ad_daily.fetch_tiktok(account, token, a, b),
    }
    return ad_daily.sync(db, email, channel, account, fetchers[channel], lambda: _ad_account_info(channel, account, token, developer_token))


def _google_ads_fresh_token(refresh_token: str) -> str:
    """Google access tokens live one hour."""
    cid, csec, _, _ = _google_ads_oauth_cfg()
    r = req_lib.post(
        "https://oauth2.googleapis.com/token",
        data={"client_id": cid, "client_secret": csec, "refresh_token": refresh_token, "grant_type": "refresh_token"}, timeout=15,
    )
    return str((r.json() or {}).get("access_token") or "") if r.status_code == 200 else ""


def _refresh_ad_daily(db: Any, email: str, state: Dict[str, Dict[str, Any]]) -> None:
    """Bring connected ad accounts up to yesterday. Runs beside the request, so a slow platform delays no page."""
    try:
        jobs = [("meta", c.get("ad_account_id"), c) for c in db.table("meta_connections").select("*").eq("user_email", email).limit(1).execute().data or []]
        jobs += [(c.get("channel"), c.get("account_id"), c) for c in db.table("ad_channel_connections").select("*").eq("user_email", email).execute().data or []]
    except Exception:
        return
    for channel, account, conn in jobs:
        token = str(conn.get("access_token") or "")
        if channel not in ad_daily.CHANNELS or not account or not token or not ad_daily.due(email, channel, state.get(channel)):
            continue
        try:
            if channel == "google" and conn.get("refresh_token"):
                token = _google_ads_fresh_token(str(conn["refresh_token"])) or token
            _sync_ad_daily(db, email, channel, str(account), token, _google_ads_oauth_cfg()[2])
        except Exception as exc:
            print(f"[ad_daily] {channel} refresh failed: {type(exc).__name__}")


def _inspect_meta_token_accounts(act: str, access_token: str) -> tuple[str, str, List[Dict[str, Any]]]:
    import requests as req_lib
    norm_act = act if act.startswith("act_") else f"act_{act}"
    acct_name = norm_act
    acct_currency = "USD"
    accounts: List[Dict[str, Any]] = []
    try:
        r_single = req_lib.get(
            f"https://graph.facebook.com/{ad_daily.META_VERSION}/{norm_act}",
            params={"access_token": access_token.strip(), "fields": "id,name,currency,account_status"},
            timeout=10,
        )
        if r_single.status_code == 200:
            jd = r_single.json() or {}
            if jd.get("id"):
                acct_name = str(jd.get("name") or norm_act)[:120]
                acct_currency = str(jd.get("currency") or "USD")[:6]
                accounts.append({
                    "id": str(jd.get("id") or norm_act),
                    "name": acct_name,
                    "currency": acct_currency,
                    "status": jd.get("account_status", 1),
                })
    except Exception:
        pass
    try:
        r_list = req_lib.get(
            f"https://graph.facebook.com/{ad_daily.META_VERSION}/me/adaccounts",
            params={"access_token": access_token.strip(), "fields": "id,name,currency,account_status", "limit": 25},
            timeout=10,
        )
        if r_list.status_code == 200:
            for item in (r_list.json() or {}).get("data") or []:
                aid = str(item.get("id") or "").strip()
                if not aid:
                    continue
                if not any(a["id"] == aid for a in accounts):
                    accounts.append({
                        "id": aid,
                        "name": str(item.get("name") or aid)[:120],
                        "currency": str(item.get("currency") or "USD")[:6],
                        "status": item.get("account_status", 1),
                    })
    except Exception:
        pass
    if not accounts:
        accounts.append({"id": norm_act, "name": acct_name, "currency": acct_currency, "status": 1})
    return acct_name, acct_currency, accounts


@app.post("/ads/meta/connect")
async def connect_live_meta_ads(req: MetaConnectRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    act = (req.ad_account_id or "").strip()
    tok = (req.access_token or "").strip()
    if not act or len(tok) < 12:
        raise HTTPException(status_code=400, detail="Geçerli bir Meta Reklam Hesabı ID (act_...) ve Access Token girin.")
    if not act.startswith("act_"):
        act = f"act_{act}"

    db = get_supabase()
    acct_name, acct_currency, accounts = await run_in_threadpool(_inspect_meta_token_accounts, act, tok)
    inserted = await _sync_meta_campaigns_for_user(db, email, act, tok, req.days, currency=acct_currency, date_preset=req.date_preset)

    try:
        now_iso = datetime.utcnow().isoformat() + "Z"
        existing = db.table("meta_connections").select("id").eq("user_email", email).limit(1).execute()
        conn_row = {
            "user_email": email,
            "ad_account_id": act,
            "ad_account_name": acct_name,
            "access_token": tok,
            "available_accounts": accounts,
            "last_synced_at": now_iso,
            "updated_at": now_iso,
        }
        if existing.data:
            db.table("meta_connections").update(conn_row).eq("user_email", email).execute()
        else:
            db.table("meta_connections").insert(conn_row).execute()
    except Exception:
        pass

    all_rows = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
    out = _build_ads_overview(all_rows.data or [])
    out["success"] = True
    out["synced_campaigns"] = inserted
    return out


def _meta_oauth_config() -> tuple[str, str, str]:
    app_id = os.environ.get("META_APP_ID", "").strip()
    app_secret = os.environ.get("META_APP_SECRET", "").strip()
    redirect_uri = os.environ.get("META_OAUTH_REDIRECT_URI", f"{BACKEND_PUBLIC_URL}/ads/meta/callback").strip()
    return app_id, app_secret, redirect_uri


class MetaSyncRequest(BaseModel):
    ad_account_id: Optional[str] = None
    days: int = 30
    date_preset: Optional[str] = "last_30d"


@app.get("/ads/meta/oauth-status")
def meta_oauth_status(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    app_id, app_secret, _ = _meta_oauth_config()
    configured = bool(app_id and app_secret)
    db = get_supabase()
    conn = None
    try:
        res = db.table("meta_connections").select("ad_account_id,ad_account_name,available_accounts,last_synced_at").eq("user_email", email).limit(1).execute()
        conn = res.data[0] if res.data else None
    except Exception:
        conn = None
    return {
        "configured": configured,
        "connected": bool(conn and conn.get("ad_account_id")),
        "ad_account_id": (conn or {}).get("ad_account_id", ""),
        "ad_account_name": (conn or {}).get("ad_account_name", ""),
        "available_accounts": (conn or {}).get("available_accounts") or [],
        "last_synced_at": (conn or {}).get("last_synced_at"),
    }


@app.get("/ads/meta/login")
def meta_oauth_login(payload: dict = Depends(verify_token)):
    app_id, app_secret, redirect_uri = _meta_oauth_config()
    if not app_id or not app_secret:
        raise HTTPException(
            status_code=503,
            detail="Meta OAuth henüz aktif değil. Railway değişkenlerine META_APP_ID ve META_APP_SECRET eklendiğinde tek tıkla Meta bağlantısı otomatik çalışacaktır.",
        )
    from urllib.parse import urlencode
    state_tok = jwt.encode(
        {"sub": payload["sub"].lower().strip(), "purpose": "meta_oauth", "exp": datetime.utcnow() + timedelta(minutes=20)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    qs = urlencode({
        "client_id": app_id,
        "redirect_uri": redirect_uri,
        "state": state_tok,
        "scope": "ads_read",
        "response_type": "code",
    })
    return {"success": True, "auth_url": f"https://www.facebook.com/{ad_daily.META_VERSION}/dialog/oauth?{qs}"}


def _exchange_meta_oauth_code(app_id: str, app_secret: str, redirect_uri: str, code: str) -> tuple[str, List[Dict[str, Any]]]:
    import requests as req_lib
    r1 = req_lib.get(
        f"https://graph.facebook.com/{ad_daily.META_VERSION}/oauth/access_token",
        params={"client_id": app_id, "redirect_uri": redirect_uri, "client_secret": app_secret, "code": code},
        timeout=15,
    )
    if r1.status_code != 200 or not (r1.json() or {}).get("access_token"):
        raise HTTPException(status_code=400, detail="Meta authorization token exchange failed.")
    tok = r1.json()["access_token"]

    # Upgrade to long-lived 60-day token when supported
    try:
        r_long = req_lib.get(
            f"https://graph.facebook.com/{ad_daily.META_VERSION}/oauth/access_token",
            params={"grant_type": "fb_exchange_token", "client_id": app_id, "client_secret": app_secret, "fb_exchange_token": tok},
            timeout=12,
        )
        if r_long.status_code == 200 and (r_long.json() or {}).get("access_token"):
            tok = r_long.json()["access_token"]
    except Exception:
        pass

    r_acct = req_lib.get(
        f"https://graph.facebook.com/{ad_daily.META_VERSION}/me/adaccounts",
        params={"access_token": tok, "fields": "id,name,currency,account_status", "limit": 25},
        timeout=15,
    )
    accounts: List[Dict[str, Any]] = []
    if r_acct.status_code == 200:
        for a in ((r_acct.json() or {}).get("data") or []):
            if a.get("id"):
                accounts.append({
                    "id": a["id"],
                    "name": a.get("name") or a["id"],
                    "currency": a.get("currency") or "USD",
                    "status": a.get("account_status"),
                })
    return tok, accounts


@app.get("/ads/meta/callback")
async def meta_oauth_callback(code: Optional[str] = None, state: Optional[str] = None, error: Optional[str] = None):
    from urllib.parse import quote
    if error or not code or not state:
        msg = quote((error or "Meta bağlantısı iptal edildi.")[:140])
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_error={msg}")

    try:
        st_payload = jwt.decode(state, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if st_payload.get("purpose") != "meta_oauth":
            raise ValueError("Invalid purpose")
        email = st_payload["sub"].lower().strip()
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_error={quote('Oturum süresi doldu, tekrar deneyin.')}")

    app_id, app_secret, redirect_uri = _meta_oauth_config()
    if not app_id or not app_secret:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_error={quote('Meta OAuth yapılandırılmadı.')}")

    try:
        tok, accounts = await run_in_threadpool(_exchange_meta_oauth_code, app_id, app_secret, redirect_uri, code)
        if not accounts:
            return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_error={quote('Bu Facebook hesabında aktif Meta Reklam Hesabı bulunamadı.')}")
        primary = next((a for a in accounts if int(a.get("status") or 0) == 1), accounts[0])
        now_iso = datetime.utcnow().isoformat() + "Z"
        db = get_supabase()
        existing = db.table("meta_connections").select("id").eq("user_email", email).limit(1).execute()
        conn_row = {
            "user_email": email,
            "ad_account_id": primary["id"],
            "ad_account_name": primary["name"],
            "access_token": tok,
            "available_accounts": accounts,
            "last_synced_at": now_iso,
            "updated_at": now_iso,
        }
        if existing.data:
            db.table("meta_connections").update(conn_row).eq("user_email", email).execute()
        else:
            db.table("meta_connections").insert(conn_row).execute()

        await _sync_meta_campaigns_for_user(db, email, primary["id"], tok, days=30, currency=primary.get("currency", "USD"))
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_connected=1")
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#meta_error={quote('Meta verileri çekilirken hata oluştu.')}")


@app.post("/ads/meta/sync")
async def sync_connected_meta_ads(req: MetaSyncRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    res = db.table("meta_connections").select("*").eq("user_email", email).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Bağlı Meta Ads hesabı bulunamadı. Önce Meta ile Bağlan butonunu kullanın.")
    conn = res.data[0]
    tok = conn.get("access_token") or ""
    if not tok:
        raise HTTPException(status_code=401, detail="Meta oturum anahtarı eksik; lütfen yeniden bağlanın.")

    accounts = conn.get("available_accounts") or []
    target_id = (req.ad_account_id or conn.get("ad_account_id") or "").strip()
    chosen = next((a for a in accounts if a.get("id") == target_id), None)
    cur = (chosen or {}).get("currency") or "USD"
    chosen_name = (chosen or {}).get("name") or conn.get("ad_account_name") or target_id

    inserted = await _sync_meta_campaigns_for_user(db, email, target_id, tok, days=req.days, currency=cur, date_preset=req.date_preset)
    now_iso = datetime.utcnow().isoformat() + "Z"
    db.table("meta_connections").update({"ad_account_id": target_id, "ad_account_name": chosen_name, "last_synced_at": now_iso, "updated_at": now_iso}).eq("user_email", email).execute()

    all_rows = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
    out = _build_ads_overview(all_rows.data or [])
    out["success"] = True
    out["synced_campaigns"] = inserted
    return out


@app.post("/ads/meta/disconnect")
def disconnect_meta_ads(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        db.table("meta_connections").delete().eq("user_email", email).execute()
    except Exception:
        pass
    return {"success": True, "connected": False}


# ─────────────────────────────────────────────
# VERGİLENDİRME, EŞİK TAKİBİ & MUHASEBE KASASI (ACCOUNTANT)
# ─────────────────────────────────────────────

class TaxProfileRequest(BaseModel):
    country: str = "TR"
    business_type: str = "sole"
    revenue_ytd: float = 0.0
    expenses_ytd: float = 0.0
    reserve_saved: Optional[float] = None
    reserve_delta: Optional[float] = None
    currency: Optional[str] = None
    # None keeps the stored answer.
    tax_year: Optional[int] = None
    young_founder_confirmed: Optional[bool] = None
    filing_status: Optional[str] = None
    trade_tax_multiplier: Optional[float] = None


_TAX_ANSWERS = ("tax_year", "young_founder_confirmed", "filing_status", "trade_tax_multiplier")


def _load_tax_profile(db: Any, email: str) -> Dict[str, Any]:
    """The saved figures with the answers that decide which rules apply. Empty when nothing was saved."""
    rows = db.table("tax_profiles").select("*").eq("user_email", email).limit(1).execute().data or []
    if not rows:
        return {}
    return {**(ops_hq_v2.state_get(db, email, "tax_answers") or {}), **rows[0]}


@app.post("/tax/preview")
def preview_tax_profile(req: TaxProfileRequest, lang: str = "tr"):
    """Same estimate as the saved profile, for figures not saved yet. Reads and stores nothing."""
    profile = req.model_dump()
    profile["currency"] = None  # the country decides; an unsaved form can still carry the old one
    return _compute_tax_summary(profile, lang)


class TaxScenarioRequest(TaxProfileRequest):
    sales_change_pct: float = 0.0
    cost_change_pct: float = 0.0
    fx_change_pct: float = 0.0
    foreign_cost_share_pct: float = 0.0


@app.post("/tax/scenarios")
def tax_scenarios(req: TaxScenarioRequest):
    """What the tax reserve would have to be under the reader's own assumptions. Reads and stores nothing."""
    profile = {**req.model_dump(), "currency": None}
    return make_json_safe(tax_model.compute_tax_scenarios(profile, req.model_dump(), rate=fx_rates.rate))


@app.get("/tax/overview")
def get_tax_overview(lang: str = "tr", payload: dict = Depends(verify_module_access("tax", write=False))):
    email = payload["sub"].lower().strip()
    return _compute_tax_summary(_load_tax_profile(get_supabase(), email), lang)


@app.post("/tax/profile")
def upsert_tax_profile(req: TaxProfileRequest, lang: str = "tr", payload: dict = Depends(verify_module_access("tax", write=True))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    country, business_type = tax_model.normalize_profile({"country": (req.country or "TR").strip(), "business_type": (req.business_type or "sole").strip()})
    currency = tax_model.currency_of(country)
    sent = (req.currency or currency).strip().upper()
    if sent != currency:
        raise HTTPException(status_code=422, detail={
            "en": f"Tax for this country is calculated in {currency}, but the amounts were sent in {sent}.",
            "de": f"Die Steuer dieses Landes wird in {currency} berechnet, die Beträge sind aber in {sent}.",
        }.get(lang, f"Bu ülkenin vergisi {currency} ile hesaplanır, tutarlar ise {sent} olarak gönderildi."))
    # A failed read must not look like "nothing saved": that would write a reserve of zero over the real one.
    old = _load_tax_profile(db, email)
    answers = ops_hq_v2.state_get(db, email, "tax_answers") or {}
    old_currency = str(old.get("currency") or currency).upper()
    old_saved = float(old.get("reserve_saved") or 0.0)
    reserves = dict(answers.get("reserves") or {})
    if old and old_currency != currency:
        reserves[old_currency] = old_saved  # money set aside in another currency waits until that country is chosen again
        old_saved = float(reserves.pop(currency, 0.0) or 0.0)
    if req.reserve_saved is not None:
        next_saved = max(0.0, float(req.reserve_saved))
    elif req.reserve_delta is not None:
        next_saved = max(0.0, old_saved + float(req.reserve_delta))
    else:
        next_saved = old_saved

    row_data = {
        "user_email": email,
        "country": country,
        "business_type": business_type,
        "revenue_ytd": max(0.0, float(req.revenue_ytd or 0.0)),
        "expenses_ytd": max(0.0, float(req.expenses_ytd or 0.0)),
        "reserve_saved": round(next_saved, 2),
        "currency": currency,
        "updated_at": datetime.utcnow().isoformat() + "Z",
    }
    given = {k: getattr(req, k) for k in _TAX_ANSWERS if getattr(req, k) is not None}
    answers = {"tax_year": tax_model.tax_year_for(country), **answers, **given, "reserves": reserves}
    ops_hq_v2.state_put(db, email, "tax_answers", answers)
    if old:
        db.table("tax_profiles").update(row_data).eq("user_email", email).execute()
    else:
        db.table("tax_profiles").insert(row_data).execute()

    out = _compute_tax_summary({**answers, **row_data}, lang)
    out["success"] = True
    return out


# ─────────────────────────────────────────────
# SKU KÂRLILIK (COGS), COHORT/LTV, ÇOKLU REKLAM & GÜNLÜK ÖZET MAİLİ
# ─────────────────────────────────────────────

_LIVE_SHOPIFY_PROFIT_CACHE: Dict[str, tuple[float, dict]] = {}
_LIVE_MARKETPLACE_CACHE: Dict[str, tuple[float, dict]] = {}


class ProfitDefaultsRequest(BaseModel):
    shop_domain: Optional[str] = ""
    default_cogs_pct: float = 35.0
    shipping_per_order: float = 0.0
    gateway_fee_pct: float = 2.9
    gateway_fee_fixed: float = 0.30
    currency: str = "USD"
    view: Optional[str] = None  # what the screen shows: one store's key, "" for all stores


class ProfitSkuCostRequest(BaseModel):
    shop_domain: Optional[str] = ""
    sku_key: str
    product_title: Optional[str] = ""
    unit_cost: float
    currency: Optional[str] = ""
    view: Optional[str] = None


class ProfitBulkSkuItem(BaseModel):
    sku_key: str
    product_title: Optional[str] = ""
    unit_cost: float


class ProfitBulkSkuRequest(BaseModel):
    shop_domain: Optional[str] = ""
    items: List[ProfitBulkSkuItem]
    currency: Optional[str] = ""
    view: Optional[str] = None


class GoogleAdsConnectRequest(BaseModel):
    customer_id: str
    access_token: str
    developer_token: Optional[str] = ""
    days: int = 30
    currency: str = "USD"


class TikTokAdsConnectRequest(BaseModel):
    advertiser_id: str
    access_token: str
    days: int = 30
    currency: str = "USD"


class DailyDigestSettingsRequest(BaseModel):
    enabled: bool = True
    recipient_email: Optional[str] = ""
    send_hour_utc: int = 6
    shop_domain: Optional[str] = ""
    channel_email: bool = True
    channel_telegram: bool = False
    channel_slack: bool = False
    telegram_bot_token: Optional[str] = ""
    telegram_chat_id: Optional[str] = ""
    slack_webhook_url: Optional[str] = ""


_store_downloads = read_pool.SingleFlight()


def _shopify_domains(db, email: str) -> List[str]:
    if db is None:
        return []
    rows = db.table("users").select("stores").eq("email", email).limit(1).execute().data or []
    return [s["domain"] for s in connected_shopify_stores((rows[0] if rows else {}).get("stores")) if s.get("domain") and s.get("access_token")]


def _cost_scope(shop_domain: Optional[str]) -> str:
    """Which store a cost is saved for: the one on screen, or all of them when several are."""
    shop = str(shop_domain or "").strip()
    return shop if store_view.is_store_name(shop) else (store_view.ALL_STORES if shop else "")


def _keep_profit_row(db, email: str, row: Dict[str, Any], known: List[Dict[str, Any]]) -> None:
    """Two stores may sell the same code at different costs, so one store's cost never replaces the other's."""
    same = [r for r in known if r.get("sku_key") == row["sku_key"]]
    old = next((r for r in same if str(r.get("shop_domain") or "") == row["shop_domain"]), None)
    if old is None and row["shop_domain"] != store_view.ALL_STORES:
        old = next((r for r in same if str(r.get("shop_domain") or "") != store_view.ALL_STORES and not store_view.is_store_name(r.get("shop_domain"))), None)
    if old:
        db.table("profit_sku_configs").update(row).eq("user_email", email).eq("sku_key", row["sku_key"]).eq("shop_domain", str(old.get("shop_domain") or "")).execute()
        old["shop_domain"] = row["shop_domain"]
    else:
        db.table("profit_sku_configs").insert(row).execute()
        known.append(row)


def _get_live_shopify_dfs(email: str, shop_domain: str, access_token: str, force_refresh: bool = False) -> tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], str]:
    if ops_demo.is_demo_email(email):
        return (*ops_demo.sample_frames("shopify"), "")
    _prune_expired_shopify_cache(45.0)
    cache_key = f"{email}::{shop_domain}"
    now_ts = time.time()
    if not force_refresh and cache_key in _LIVE_SHOPIFY_PROFIT_CACHE:
        ts, cached_report = _LIVE_SHOPIFY_PROFIT_CACHE[cache_key]
        if now_ts - ts < 45:
            return cached_report.get("orders_df"), cached_report.get("products_df"), ""

    def download():
        return _download_shopify_dfs(cache_key, shop_domain, access_token)

    # One screen asks for these figures several times at once. A refresh the merchant asked for starts its own.
    return download() if force_refresh else _store_downloads.run((cache_key, access_token), download)


def _download_shopify_dfs(cache_key: str, shop_domain: str, access_token: str) -> tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], str]:
    now_ts = time.time()
    try:
        report = run_shopify_live_pipeline(
            ShopifyConfig(
                shop_domain=shop_domain,
                access_token=access_token,
                api_version=SHOPIFY_API_VERSION,
                use_mock=False,
                mock_order_count=200,
            ),
            allow_partial=True,
        )
        o_df = report.get("orders_df")
        p_df = report.get("products_df")
        if isinstance(o_df, pd.DataFrame) and not o_df.empty and "channel" not in o_df.columns:
            o_df = o_df.copy()
            o_df["channel"] = "shopify"
            report["orders_df"] = o_df
        if isinstance(p_df, pd.DataFrame) and not p_df.empty and "channel" not in p_df.columns:
            p_df = p_df.copy()
            p_df["channel"] = "shopify"
            report["products_df"] = p_df
        _LIVE_SHOPIFY_PROFIT_CACHE[cache_key] = (now_ts, report)
        logger.info("SHOPIFY_CUSTOMERS_READ shop=%s outcome=%s records=%d", shop_domain, report.get("customers_read") or "unknown", len(report.get("raw_customers") or []))
        return report.get("orders_df"), report.get("products_df"), ""
    except Exception as exc:
        return None, None, str(exc)


def _get_live_marketplace_dfs(email: str, conn_row: dict, force_refresh: bool = False) -> tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], str]:
    ch = str(conn_row.get("channel") or "").lower()
    if ops_demo.is_demo_email(email):
        return (*ops_demo.sample_frames(ch), "")
    sid = str(conn_row.get("store_identifier") or "")
    cache_key = f"{email}::{ch}::{sid}"
    now_ts = time.time()
    if not force_refresh and cache_key in _LIVE_MARKETPLACE_CACHE:
        ts, cached = _LIVE_MARKETPLACE_CACHE[cache_key]
        if now_ts - ts < 300:
            return cached.get("orders_df"), cached.get("products_df"), ""

    def download():
        return _download_marketplace_dfs(cache_key, ch, sid, conn_row)

    # The credentials are part of the key: a reconnected store must not get the answer to its old ones.
    flight = (cache_key, json.dumps(conn_row.get("credentials_json") or {}, sort_keys=True, default=str))
    return download() if force_refresh else _store_downloads.run(flight, download)


def _download_marketplace_dfs(cache_key: str, ch: str, sid: str, conn_row: dict) -> tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], str]:
    now_ts = time.time()
    try:
        creds = conn_row.get("credentials_json") or {}
        report = run_marketplace_pipeline(
            channel=ch,
            store_identifier=sid,
            creds=creds,
            region=str(conn_row.get("region") or "TR"),
            currency=str(conn_row.get("currency") or "TRY"),
        )
        _LIVE_MARKETPLACE_CACHE[cache_key] = (now_ts, report)
        return report.get("orders_df"), report.get("products_df"), ""
    except Exception as exc:
        return None, None, str(exc)


def _compute_user_live_profit_sync(db, email: str, shop: Optional[str] = None, force_refresh: bool = False, order_rows: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
    """The store's figures as far as the account's package shows them. Every screen, e-mail and answer reads them here."""
    if _rights(email).has("history"):
        return _full_live_profit(db, email, shop, force_refresh, order_rows)
    full = _full_live_profit(db, email, shop, force_refresh, recent=True)
    return plan_rights.basic_view(full) if full.get("connected") else full


def _full_live_profit(db, email: str, shop: Optional[str] = None, force_refresh: bool = False, order_rows: Optional[List[Dict[str, Any]]] = None, recent: bool = False) -> Dict[str, Any]:
    req_filter = (shop or "").strip()
    if req_filter[:3] != "mp:" and not store_view.is_store_name(req_filter):
        req_filter = ""  # a joined label of several stores means all of them
    filter_mp_id = req_filter[3:] if req_filter.startswith("mp:") else ""
    filter_shopify = req_filter[8:] if req_filter.startswith("shopify:") else ("" if filter_mp_id else req_filter)

    def rows_of(table: str, order: str = "", limit: int = 0) -> List[Dict[str, Any]]:
        try:
            query = db.table(table).select("*").eq("user_email", email)
            if order:
                query = query.order(order, desc=True)
            if limit:
                query = query.limit(limit)
            return query.execute().data or []
        except Exception:
            return []

    # Independent reads, so they travel to the database together.
    sku_read = read_pool.submit(rows_of, "profit_sku_configs", "", 300)
    ads_read = read_pool.submit(rows_of, "ad_campaigns_expenses", "created_at", 200)
    daily_read = read_pool.submit(ad_daily.load, db, email)
    supply_read = read_pool.submit(supply_plan.load, db, email)
    mp_read = read_pool.submit(rows_of, "marketplace_connections", "created_at")
    domains = _shopify_domains(db, email)
    sync_errors: List[str] = []
    stores: List[Dict[str, Any]] = []
    if len(domains) < 2:
        first_store = get_connected_shop(email, None)
        only = None if filter_mp_id else first_store if first_store and filter_shopify in ("", first_store["domain"]) else (get_connected_shop(email, filter_shopify) if filter_shopify else first_store)
        stores = [only] if only else []
        domains = [first_store["domain"]] if first_store else []
    elif not filter_mp_id:
        for domain in ([filter_shopify] if filter_shopify else domains):
            try:
                found = get_connected_shop(email, domain)
            except HTTPException as exc:
                if filter_shopify:
                    raise
                sync_errors.append(f"Shopify: {domain}: {exc.detail}")  # the other stores still open
                continue
            stores += [found] if found else []
    store = stores[0] if stores else None
    sku_cfg_rows, ad_rows, daily, mp_rows = sku_read.result(), ads_read.result(), daily_read.result(), mp_read.result()
    if not ops_demo.is_demo_email(email) and ad_daily.due(email, "any", None):
        threading.Thread(target=_refresh_ad_daily, args=(db, email, daily), daemon=True).start()

    connected_channels: List[Dict[str, str]] = []
    for domain in domains:
        connected_channels.append({"key": f"shopify:{domain}", "channel": "shopify", "label": f"Shopify · {domain}"})
    for mr in mp_rows:
        m_ch = str(mr.get("channel") or "").lower()
        m_lbl = str(mr.get("store_label") or mr.get("store_identifier") or m_ch.title())
        connected_channels.append({"key": f"mp:{mr.get('id')}", "channel": m_ch, "label": f"{m_ch.title()} · {m_lbl}"})

    orders_frames: List[pd.DataFrame] = []
    products_frames: List[pd.DataFrame] = []
    shopify_raw_customers: List[Dict[str, Any]] = []
    shopify_cust_auth_ok = True
    shopify_cust_auth_error = ""
    shopify_read: Optional[Dict[str, Any]] = None
    source_labels: List[str] = []
    active_shop_dom = ""
    base_currency, time_zone = "", ""
    channel_currencies: Dict[str, str] = {}
    notes: List[Dict[str, str]] = []

    shop_products: Dict[str, Optional[pd.DataFrame]] = {}
    shop_currencies: Dict[str, str] = {}
    customers_known: List[bool] = []

    def read_store(one: Dict[str, Any]):
        return _get_live_shopify_dfs(email, one["domain"], one["access_token"], force_refresh=force_refresh)

    if len(stores) > 1:
        with ThreadPoolExecutor(max_workers=min(4, len(stores))) as pool:
            answers = list(pool.map(read_store, stores))
    else:
        answers = [read_store(one) for one in stores]
    for one, (s_ord, s_prod, s_err) in zip(stores, answers):
        shop_dom = one["domain"]
        active_shop_dom = active_shop_dom or shop_dom
        cached_entry = _LIVE_SHOPIFY_PROFIT_CACHE.get(f"{email}::{shop_dom}")
        read = cached_entry[1] if cached_entry and isinstance(cached_entry[1], dict) else {}
        if not s_err and any(w.get("resource") == "orders" for w in (read.get("sync_status") or {}).get("warnings") or []):
            s_err = "access denied, read_orders"  # orders that could not be read are unknown sales, not zero sales
        if s_err:
            sync_errors.append(f"Shopify: {shop_dom + ': ' if len(stores) > 1 else ''}{s_err}")
            continue
        source_labels.append(shop_dom)
        customers: List[Dict[str, Any]] = []
        if read:
            shop_info = read.get("shop") or {}
            currency, zone = fx_rates.code(shop_info.get("currency")), str(shop_info.get("time_zone") or "")
            customers, auth_ok = list(read.get("raw_customers") or []), bool(read.get("customers_auth_ok", True))
            customers_known.append(auth_ok)
            if not auth_ok:
                shopify_cust_auth_error = shopify_cust_auth_error or str(read.get("customers_auth_error") or "")
                if len(stores) > 1:
                    notes.append(data_note("store_customers_unread", channel=shop_dom))
            if shopify_read is None:
                shopify_read = {
                    "domain": shop_dom,
                    "at": datetime.utcfromtimestamp(cached_entry[0]).isoformat() + "Z",
                    "customers": read.get("customers_read") or "unknown",
                    "customers_count": len(customers) if auth_ok else None,
                }
            notes += [data_note(f"{cut}_cut", count=len(customers) if cut == "customers" else len(s_ord) if s_ord is not None else 0) for cut in (read.get("sync_status") or {}).get("cut_short") or []]
            if "read_all_orders" not in str(one.get("scope") or "") and not any(n["code"] == "sixty_days" for n in notes):
                notes.append(data_note("sixty_days"))
            base_currency, time_zone = base_currency or currency, time_zone or zone
            shop_currencies[shop_dom] = currency
            if currency and currency != base_currency:
                total = len(s_ord) if s_ord is not None else 0
                s_ord, s_prod, customers, left_out = store_view.in_currency(s_ord, s_prod, customers, currency, base_currency)
                if left_out < total:
                    notes.append(data_note("orders_converted", channel=shop_dom, have=currency, need=base_currency))
                if left_out:
                    notes.append(data_note("orders_left_out", count=left_out, channel=shop_dom, have=currency))
        shopify_raw_customers += customers
        shop_products[shop_dom] = s_prod
        if s_ord is not None and not s_ord.empty:
            orders_frames.append(s_ord.assign(store_key=f"shopify:{shop_dom}"))
    if customers_known:
        shopify_cust_auth_ok = any(customers_known)
    if len(shop_products) > 1:
        shop_products = store_view.tell_apart(shop_products)
    products_frames += [f for f in shop_products.values() if f is not None and not f.empty]

    target_mps = [r for r in mp_rows if str(r.get("id")) == filter_mp_id] if filter_mp_id else ([] if filter_shopify else mp_rows)
    for mr in target_mps:
        m_ord, m_prod, m_err = _get_live_marketplace_dfs(email, mr, force_refresh=force_refresh)
        ch_name = str(mr.get("channel") or "").title()
        if m_err:
            sync_errors.append(f"{ch_name}: {m_err}")
        else:
            lbl = str(mr.get("store_label") or mr.get("store_identifier") or ch_name)
            source_labels.append(f"{ch_name} ({lbl})" if ch_name.lower() not in lbl.lower() else lbl)
            if not active_shop_dom:
                active_shop_dom = str(mr.get("store_identifier") or "")
            m_cur = "" if ops_demo.is_demo_email(email) else fx_rates.code(mr.get("currency"))
            if not base_currency and not store:
                base_currency = m_cur
            if not time_zone and not store and str(mr.get("region") or "").upper() == "TR":
                time_zone = "Europe/Istanbul"
            if m_cur and base_currency and m_cur != base_currency:
                channel_currencies[ch_name.lower()] = m_cur
                m_prod = fx_rates.convert_products(m_prod, m_cur, base_currency) if m_prod is not None and not m_prod.empty else m_prod
                if m_ord is not None and not m_ord.empty:
                    total = len(m_ord)
                    m_ord, left_out = fx_rates.convert_orders(m_ord, m_cur, base_currency)
                    if left_out < total:
                        notes.append(data_note("orders_converted", channel=ch_name, have=m_cur, need=base_currency))
                    if left_out:
                        notes.append(data_note("orders_left_out", count=left_out, channel=ch_name, have=m_cur))
            if m_ord is not None and not m_ord.empty:
                orders_frames.append(m_ord.assign(store_key=f"mp:{mr.get('id')}"))
            if m_prod is not None and not m_prod.empty:
                products_frames.append(m_prod)

    try:
        supply = supply_read.result()
    except Exception as exc:  # the profit figures do not depend on it
        logger.warning("Supplier read failed: %s", type(exc).__name__)
        supply = None
        notes.append(data_note("suppliers_unread"))
    now_iso = datetime.utcnow().isoformat() + "Z"
    if not store and not target_mps:
        payload = compute_live_profit_and_cohorts(None, None, sku_cfg_rows, ad_rows, shop_domain="", customers_auth_ok=False)
        payload["connected"] = False
        payload["data_source"] = "unavailable"
        payload["freshness_at"] = now_iso
        payload["customers_auth_ok"] = False
        payload["customers_auth_error"] = ""
        payload["connected_channels"] = connected_channels
        payload["sync_error"] = " · ".join(sync_errors)
        return payload

    merged_orders = pd.concat(orders_frames, ignore_index=True) if orders_frames else None
    if recent:
        merged_orders = plan_rights.recent_orders(merged_orders, time_zone)
    merged_products = pd.concat(products_frames, ignore_index=True) if products_frames else None
    if req_filter and len(connected_channels) > 1 and (ad_rows or daily):
        notes.append(data_note("ads_all_stores"))
    if not shop_products and active_shop_dom:
        shop_products, shop_currencies = {active_shop_dom: None}, {active_shop_dom: base_currency}  # a marketplace, or a store that did not answer
    filtered_cfg = store_view.costs(sku_cfg_rows, shop_products, shop_currencies, base_currency) if shop_products else sku_cfg_rows
    display_dom = " + ".join(source_labels) if source_labels else active_shop_dom
    payload = compute_live_profit_and_cohorts(
        merged_orders,
        merged_products,
        filtered_cfg,
        ad_rows,
        shop_domain=display_dom,
        raw_customers=shopify_raw_customers or None,
        customers_auth_ok=shopify_cust_auth_ok,
        ad_daily_state=daily,
        currency=base_currency,
        time_zone=time_zone,
        channel_currencies=channel_currencies,
        notes=notes,
        supply=supply,
        order_rows=order_rows,
    )
    names = {c["key"]: c["label"] for c in connected_channels}
    payload["store_breakdown"] = [{**b, "label": names.get(b["key"], b["key"])} for b in payload.get("store_breakdown") or []] if len(connected_channels) > 1 else []
    if source_labels:
        _audit_pii_access(email, display_dom, "live_profit_customers_sync", len(payload.get("customers") or []))
    payload["connected"] = len(source_labels) > 0
    payload["data_source"] = "live_sync" if payload["connected"] else "unavailable"
    if payload["connected"] and ops_demo.is_demo_email(email):
        payload["data_source"], payload["demo"] = "demo", True
    payload["freshness_at"] = now_iso
    payload["customers_auth_ok"] = bool(shopify_cust_auth_ok)
    payload["customers_auth_error"] = shopify_cust_auth_error
    payload["shopify_read"] = shopify_read  # the last real read, not the permission that was granted
    payload["connected_channels"] = connected_channels
    payload["sync_error"] = " · ".join(sync_errors)
    return payload


@app.get("/profit/overview")
async def get_profit_overview(shop: Optional[str] = None, refresh: int = 0, payload: dict = Depends(verify_module_access("profit", write=False))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    res = await run_in_threadpool(_compute_user_live_profit_sync, db, email, shop, bool(refresh))
    return make_json_safe(res)


class ChannelFeeProfileRequest(BaseModel):
    channel: str
    commission_pct: float = 15.0
    withholding_pct: float = 0.0
    fixed_fee: float = 0.0
    shipping_per_order: float = 0.0


@app.post("/profit/channel-profile")
async def save_channel_fee_profile(req: ChannelFeeProfileRequest, payload: dict = Depends(verify_module_access("profit", write=True))):
    email = payload["sub"].lower().strip()
    ch = str(req.channel or "").strip().lower()
    if ch not in ("shopify", "trendyol", "amazon", "etsy", "hepsiburada", "woocommerce"):
        raise HTTPException(status_code=400, detail="Desteklenmeyen kanal.")
    db = get_supabase()
    now_iso = datetime.utcnow().isoformat() + "Z"
    s_key = f"__CH_PROFILE__{ch}"
    row_data = {
        "user_email": email,
        "shop_domain": "",
        "sku_key": s_key,
        "product_title": f"Channel Profile ({ch})",
        "unit_cost": 0.0,
        "default_cogs_pct": max(0.0, min(15.0, float(req.withholding_pct or 0.0))),
        "shipping_per_order": max(0.0, float(req.shipping_per_order or 0.0)),
        "gateway_fee_pct": max(0.0, min(50.0, float(req.commission_pct or 0.0))),
        "gateway_fee_fixed": max(0.0, float(req.fixed_fee or 0.0)),
        "currency": "TRY",
        "updated_at": now_iso,
    }
    try:
        ex = db.table("profit_sku_configs").select("id").eq("user_email", email).eq("sku_key", s_key).limit(1).execute().data or []
        if ex:
            db.table("profit_sku_configs").update(row_data).eq("user_email", email).eq("sku_key", s_key).execute()
        else:
            db.table("profit_sku_configs").insert(row_data).execute()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Kanal komisyon profili kaydedilemedi: {exc}")

    out = await run_in_threadpool(_compute_user_live_profit_sync, db, email, None, False)
    out["success"] = True
    return make_json_safe(out)


class TeamInviteRequest(BaseModel):
    member_email: str
    member_name: Optional[str] = ""
    role: str = "accountant"
    access_mode: str = "read_only"
    permissions: Optional[List[str]] = None
    send_email: bool = True


def _serialize_team_row(row: dict) -> Dict[str, Any]:
    raw_key = str(row.get("sku_key") or "")
    mem_email = raw_key[len("__TEAM__"):] if raw_key.startswith("__TEAM__") else raw_key
    meta = _parse_team_meta(row.get("shop_domain"))
    return {
        "member_email": mem_email,
        "member_name": row.get("product_title") or mem_email,
        "role": meta["role"],
        "access_mode": meta["access_mode"],
        "permissions": meta["perms"],
        "updated_at": row.get("updated_at") or "",
    }


@app.get("/team/members")
def list_team_members(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    u_row = (db.table("users").select("plan").eq("email", email).limit(1).execute().data or [{}])[0]
    plan_key = normalize_plan_key(u_row.get("plan", "free"))
    plan_info = PLANS.get(plan_key, PLANS["free"])
    can_invite = bool(plan_info.get("team_access")) or (email in get_admin_emails())
    try:
        rows = db.table("profit_sku_configs").select("*").eq("user_email", email).limit(300).execute().data or []
    except Exception:
        rows = []
    members = [_serialize_team_row(r) for r in rows if str(r.get("sku_key") or "").startswith("__TEAM__")]
    return {"members": members, "can_invite": can_invite, "plan": plan_key, "max_members": 10 if can_invite else 0}


@app.post("/team/invite")
async def invite_team_member(req: TeamInviteRequest, payload: dict = Depends(verify_token)):
    owner_email = payload["sub"].lower().strip()
    mem_email = (req.member_email or "").lower().strip()
    if not mem_email or "@" not in mem_email or len(mem_email) > 120:
        raise HTTPException(status_code=400, detail="Geçerli bir çalışan veya muhasebeci e-posta adresi girin.")
    if mem_email == owner_email:
        raise HTTPException(status_code=400, detail="Kendi e-posta adresinizi davet edemezsiniz.")

    db = get_supabase()
    u_row = (db.table("users").select("plan,name").eq("email", owner_email).limit(1).execute().data or [{}])[0]
    plan_key = normalize_plan_key(u_row.get("plan", "free"))
    plan_info = PLANS.get(plan_key, PLANS["free"])
    if not plan_info.get("team_access") and owner_email not in get_admin_emails():
        raise HTTPException(status_code=402, detail="Çalışan ve muhasebeci özel yetki erişimi Scale paketinde açılır.")

    raw_role = (req.role or "accountant").strip().lower()
    role = raw_role if raw_role in TEAM_ROLE_DEFAULTS else "custom"
    role_defaults = TEAM_ROLE_DEFAULTS[role]
    access_mode = "editor" if (req.access_mode or role_defaults["access_mode"]).strip().lower() == "editor" else "read_only"
    req_perms = [str(p).strip().lower() for p in (req.permissions or []) if str(p).strip().lower() in VALID_TEAM_MODULES]
    perms = req_perms if req_perms else list(role_defaults["perms"])

    mem_name = (req.member_name or mem_email.split("@")[0]).strip()[:100]
    existing_all = db.table("profit_sku_configs").select("*").eq("user_email", owner_email).limit(300).execute().data or []
    team_rows = [r for r in existing_all if str(r.get("sku_key") or "").startswith("__TEAM__")]
    s_key = f"__TEAM__{mem_email}"
    cur_match = next((r for r in team_rows if r.get("sku_key") == s_key), None)
    if not cur_match and len(team_rows) >= 10:
        raise HTTPException(status_code=400, detail="En fazla 10 çalışan / ekip üyesi davet edebilirsiniz.")

    invite_code = secrets.token_hex(12)
    now_iso = datetime.utcnow().isoformat() + "Z"
    meta_json = json.dumps({"role": role, "mode": access_mode, "perms": perms}, ensure_ascii=False)
    row_data = {
        "user_email": owner_email,
        "shop_domain": meta_json,
        "sku_key": s_key,
        "product_title": mem_name,
        "unit_cost": 0.0,
        "currency": invite_code,
        "updated_at": now_iso,
    }
    if cur_match:
        db.table("profit_sku_configs").update(row_data).eq("user_email", owner_email).eq("sku_key", s_key).execute()
    else:
        db.table("profit_sku_configs").insert(row_data).execute()

    token = create_team_access_token(owner_email, mem_email, role, invite_code, access_mode=access_mode, perms=perms)
    invite_link = f"{FRONTEND_PUBLIC_URL}/app.html?team_token={quote(token)}"

    emailed = False
    if req.send_email:
        owner_name = str(u_row.get("name") or owner_email)
        import html as _html
        mode_lbl = "Modül Düzenleme Yetkili" if access_mode == "editor" else "Salt-Okunur (Görüntüleme)"
        perms_lbl = ", ".join(perms)
        html_body = (
            f"<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e6dfd2;border-radius:14px'>"
            f"<div style='font-size:12px;color:#9a702a;font-weight:700;letter-spacing:1.2px;margin-bottom:8px'>OPS INTELLIGENCE · EKİP &amp; ÇALIŞAN ERİŞİMİ</div>"
            f"<h2 style='margin:0 0 12px;color:#171510'>{_html.escape(owner_name)} sizi çalışma alanına davet etti</h2>"
            f"<p style='font-size:14px;color:#3d382e;line-height:1.6'>Yetki Düzeyi: <strong>{_html.escape(mode_lbl)}</strong><br>Açık Modüller: <strong>{_html.escape(perms_lbl)}</strong> (30 gün geçerlidir).</p>"
            f"<p style='margin:18px 0'><a href='{invite_link}' style='background:#171510;color:#fff;padding:11px 18px;border-radius:9px;text-decoration:none;font-weight:700'>Çalışma Alanını Aç →</a></p>"
            f"</div>"
        )
        try:
            emailed = await send_email(mem_email, f"{owner_name} — OPS Intelligence Ekip Erişim Linki", html_body)
        except Exception:
            emailed = False

    return {"success": True, "member": _serialize_team_row(row_data), "invite_link": invite_link, "emailed": emailed}


@app.delete("/team/members")
def revoke_team_member(member_email: str, payload: dict = Depends(verify_token)):
    owner_email = payload["sub"].lower().strip()
    mem = (member_email or "").lower().strip()
    if not mem:
        raise HTTPException(status_code=400, detail="Silinecek üye e-postası zorunludur.")
    db = get_supabase()
    db.table("profit_sku_configs").delete().eq("user_email", owner_email).eq("sku_key", f"__TEAM__{mem}").execute()
    return {"success": True, "revoked_email": mem}


@app.post("/profit/config")
async def save_profit_defaults(req: ProfitDefaultsRequest, payload: dict = Depends(verify_module_access("profit", write=True))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    # One set of defaults per workspace: with several stores it counts for all of them, whichever store is on screen.
    shop_dom = store_view.ALL_STORES if len(_shopify_domains(db, email)) > 1 else _cost_scope(req.shop_domain)
    now_iso = datetime.utcnow().isoformat() + "Z"
    row_data = {
        "user_email": email,
        "shop_domain": shop_dom,
        "sku_key": "__STORE_DEFAULTS__",
        "product_title": "Store Profit Defaults",
        "unit_cost": 0.0,
        "default_cogs_pct": max(0.0, min(100.0, float(req.default_cogs_pct))),
        "shipping_per_order": max(0.0, float(req.shipping_per_order)),
        "gateway_fee_pct": max(0.0, min(30.0, float(req.gateway_fee_pct))),
        "gateway_fee_fixed": max(0.0, float(req.gateway_fee_fixed)),
        "currency": (req.currency or "USD").strip().upper()[:6],
        "updated_at": now_iso,
    }
    try:
        existing = db.table("profit_sku_configs").select("id").eq("user_email", email).eq("sku_key", "__STORE_DEFAULTS__").limit(1).execute().data or []
        if existing:
            db.table("profit_sku_configs").update(row_data).eq("user_email", email).eq("sku_key", "__STORE_DEFAULTS__").execute()
        else:
            db.table("profit_sku_configs").insert(row_data).execute()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Kâr ayarları kaydedilemedi: {exc}")
    out = await run_in_threadpool(_compute_user_live_profit_sync, db, email, req.shop_domain if req.view is None else req.view, False)
    out["success"] = True
    return make_json_safe(out)


@app.post("/profit/sku/bulk")
async def save_profit_sku_bulk(req: ProfitBulkSkuRequest, payload: dict = Depends(verify_module_access("profit", write=True))):
    email = payload["sub"].lower().strip()
    if not req.items:
        raise HTTPException(status_code=400, detail="Yüklenecek geçerli SKU maliyeti satırı bulunamadı.")
    db = get_supabase()
    shop_dom = _cost_scope(req.shop_domain)
    now_iso = datetime.utcnow().isoformat() + "Z"
    updated_count = 0
    try:
        existing_rows = db.table("profit_sku_configs").select("sku_key,shop_domain").eq("user_email", email).limit(500).execute().data or []
        for item in req.items[:500]:
            s_key = (item.sku_key or "").strip()[:120]
            if not s_key or s_key == "__STORE_DEFAULTS__":
                continue
            row_data = {
                "user_email": email,
                "shop_domain": shop_dom,
                "sku_key": s_key,
                "product_title": (item.product_title or s_key).strip()[:160],
                "unit_cost": max(0.0, round(float(item.unit_cost), 2)),
                "updated_at": now_iso,
            }
            if shop_dom == store_view.ALL_STORES:
                row_data["currency"] = fx_rates.code(req.currency)
            _keep_profit_row(db, email, row_data, existing_rows)
            updated_count += 1
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Toplu COGS yüklenemedi: {exc}")
    out = await run_in_threadpool(_compute_user_live_profit_sync, db, email, req.shop_domain if req.view is None else req.view, False)
    out["success"] = True
    out["updated_count"] = updated_count
    return make_json_safe(out)


@app.post("/profit/sku")
async def save_profit_sku_cost(req: ProfitSkuCostRequest, payload: dict = Depends(verify_module_access("profit", write=True))):
    email = payload["sub"].lower().strip()
    s_key = (req.sku_key or "").strip()[:120]
    if not s_key or s_key == "__STORE_DEFAULTS__":
        raise HTTPException(status_code=400, detail="Geçerli bir SKU anahtarı girin.")
    db = get_supabase()
    shop_dom = _cost_scope(req.shop_domain)
    now_iso = datetime.utcnow().isoformat() + "Z"
    row_data = {
        "user_email": email,
        "shop_domain": shop_dom,
        "sku_key": s_key,
        "product_title": (req.product_title or s_key).strip()[:160],
        "unit_cost": max(0.0, round(float(req.unit_cost), 2)),
        "updated_at": now_iso,
    }
    try:
        if shop_dom == store_view.ALL_STORES:
            row_data["currency"] = fx_rates.code(req.currency)
        _keep_profit_row(db, email, row_data, db.table("profit_sku_configs").select("sku_key,shop_domain").eq("user_email", email).eq("sku_key", s_key).execute().data or [])
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"SKU maliyeti kaydedilemedi: {exc}")
    out = await run_in_threadpool(_compute_user_live_profit_sync, db, email, req.shop_domain if req.view is None else req.view, False)
    out["success"] = True
    return make_json_safe(out)


@app.post("/profit/sku/bulk")
async def save_profit_sku_bulk(req: ProfitBulkSkuRequest, payload: dict = Depends(verify_module_access("profit", write=True))):
    email = payload["sub"].lower().strip()
    if not req.items:
        raise HTTPException(status_code=400, detail="Yüklenecek geçerli SKU maliyeti satırı bulunamadı.")
    db = get_supabase()
    shop_dom = _cost_scope(req.shop_domain)
    now_iso = datetime.utcnow().isoformat() + "Z"
    updated_count = 0
    try:
        existing_rows = db.table("profit_sku_configs").select("sku_key,shop_domain").eq("user_email", email).limit(500).execute().data or []
        for item in req.items[:500]:
            s_key = (item.sku_key or "").strip()[:120]
            if not s_key or s_key == "__STORE_DEFAULTS__":
                continue
            row_data = {
                "user_email": email,
                "shop_domain": shop_dom,
                "sku_key": s_key,
                "product_title": (item.product_title or s_key).strip()[:160],
                "unit_cost": max(0.0, round(float(item.unit_cost), 2)),
                "updated_at": now_iso,
            }
            if shop_dom == store_view.ALL_STORES:
                row_data["currency"] = fx_rates.code(req.currency)
            _keep_profit_row(db, email, row_data, existing_rows)
            updated_count += 1
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Toplu COGS yüklenemedi: {exc}")
    out = await run_in_threadpool(_compute_user_live_profit_sync, db, email, req.shop_domain if req.view is None else req.view, False)
    out["success"] = True
    out["updated_count"] = updated_count
    return make_json_safe(out)


def _google_ads_oauth_cfg() -> tuple[str, str, str, str]:
    cid = os.environ.get("GOOGLE_ADS_CLIENT_ID", "").strip()
    csec = os.environ.get("GOOGLE_ADS_CLIENT_SECRET", "").strip()
    dev_tok = os.environ.get("GOOGLE_ADS_DEVELOPER_TOKEN", "").strip()
    redir = os.environ.get("GOOGLE_ADS_REDIRECT_URI", f"{BACKEND_PUBLIC_URL}/ads/google/callback").strip()
    return cid, csec, dev_tok, redir


def _tiktok_ads_oauth_cfg() -> tuple[str, str, str]:
    aid = os.environ.get("TIKTOK_APP_ID", "").strip()
    asec = os.environ.get("TIKTOK_APP_SECRET", "").strip()
    redir = os.environ.get("TIKTOK_OAUTH_REDIRECT_URI", f"{BACKEND_PUBLIC_URL}/ads/tiktok/callback").strip()
    return aid, asec, redir


@app.get("/ads/channels/status")
def get_all_ad_channels_status(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    meta_id, meta_sec, _ = _meta_oauth_config()
    g_cid, g_sec, g_dev, _ = _google_ads_oauth_cfg()
    t_aid, t_sec, _ = _tiktok_ads_oauth_cfg()

    meta_conn = None
    ch_conns: Dict[str, dict] = {}
    try:
        m_res = db.table("meta_connections").select("ad_account_id,ad_account_name,last_synced_at").eq("user_email", email).limit(1).execute()
        meta_conn = m_res.data[0] if m_res.data else None
    except Exception:
        pass
    try:
        c_res = db.table("ad_channel_connections").select("channel,account_id,account_name,currency,last_synced_at").eq("user_email", email).execute()
        for r in (c_res.data or []):
            ch_conns[str(r.get("channel") or "").lower()] = r
    except Exception:
        pass

    g_row = ch_conns.get("google") or {}
    t_row = ch_conns.get("tiktok") or {}
    return {
        "meta": {
            "oauth_configured": bool(meta_id and meta_sec),
            "connected": bool(meta_conn and meta_conn.get("ad_account_id")),
            "account_id": (meta_conn or {}).get("ad_account_id", ""),
            "account_name": (meta_conn or {}).get("ad_account_name", ""),
        },
        "google": {
            "oauth_configured": bool(g_cid and g_sec and g_dev),
            "connected": bool(g_row.get("account_id")),
            "account_id": g_row.get("account_id", ""),
            "account_name": g_row.get("account_name", ""),
            "currency": g_row.get("currency", "USD"),
            "last_synced_at": g_row.get("last_synced_at"),
        },
        "tiktok": {
            "oauth_configured": bool(t_aid and t_sec),
            "connected": bool(t_row.get("account_id")),
            "account_id": t_row.get("account_id", ""),
            "account_name": t_row.get("account_name", ""),
            "currency": t_row.get("currency", "USD"),
            "last_synced_at": t_row.get("last_synced_at"),
        },
    }


def _upsert_ad_channel_conn(db, email: str, channel: str, account_id: str, account_name: str, access_token: str, currency: str = "USD", refresh_token: str = "") -> None:
    now_iso = datetime.utcnow().isoformat() + "Z"
    row_data = {
        "user_email": email,
        "channel": channel,
        "account_id": account_id,
        "account_name": account_name or account_id,
        "access_token": access_token,
        "refresh_token": refresh_token,
        "currency": currency[:6],
        "last_synced_at": now_iso,
        "updated_at": now_iso,
    }
    try:
        ex = db.table("ad_channel_connections").select("id").eq("user_email", email).eq("channel", channel).limit(1).execute().data or []
        if ex:
            db.table("ad_channel_connections").update(row_data).eq("user_email", email).eq("channel", channel).execute()
        else:
            db.table("ad_channel_connections").insert(row_data).execute()
    except Exception:
        pass


def _replace_channel_live_rows(db, email: str, channel: str, source_tag: str, rows: List[Dict[str, Any]], currency: str = "USD") -> int:
    try:
        db.table("ad_campaigns_expenses").delete().eq("user_email", email).eq("channel", channel).eq("source", source_tag).execute()
    except Exception:
        pass
    today_str = datetime.utcnow().strftime("%Y-%m-%d")
    inserted = 0
    for r in rows:
        sp = round(float(r.get("spend") or 0.0), 2)
        rv = round(float(r.get("revenue") or 0.0), 2)
        cl = int(r.get("clicks") or 0)
        im = int(r.get("impressions") or 0)
        cpc = round(float(r.get("cpc") or (sp / cl if cl > 0 else 0.0)), 2)
        ctr = round(float(r.get("ctr") or ((cl / im) * 100.0 if im > 0 else 0.0)), 2)
        roas = round(rv / sp, 2) if sp > 0 else 0.0
        db.table("ad_campaigns_expenses").insert({
            "user_email": email,
            "channel": channel,
            "campaign_name": str(r.get("campaign_name") or f"{channel.title()} Campaign")[:120],
            "spend": sp,
            "revenue": rv,
            "clicks": cl,
            "impressions": im,
            "cpc": cpc,
            "roas": roas,
            "ctr": ctr,
            "currency": currency[:6],
            "source": source_tag,
            "period_date": today_str,
        }).execute()
        inserted += 1
    return inserted


@app.get("/ads/google/login")
def google_ads_oauth_login(payload: dict = Depends(verify_token)):
    cid, csec, dev_tok, redir = _google_ads_oauth_cfg()
    if not cid or not csec or not dev_tok:
        raise HTTPException(
            status_code=503,
            detail="Google Ads OAuth için GOOGLE_ADS_CLIENT_ID, GOOGLE_ADS_CLIENT_SECRET ve GOOGLE_ADS_DEVELOPER_TOKEN env değişkenleri tanımlanmalıdır.",
        )
    state = jwt.encode(
        {"sub": payload["sub"].lower().strip(), "purpose": "google_ads_oauth", "exp": datetime.utcnow() + timedelta(minutes=20)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    qs = urlencode({
        "client_id": cid,
        "redirect_uri": redir,
        "response_type": "code",
        "scope": "https://www.googleapis.com/auth/adwords",
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    })
    return {"auth_url": f"https://accounts.google.com/o/oauth2/v2/auth?{qs}"}


@app.get("/ads/google/callback")
async def google_ads_oauth_callback(code: Optional[str] = None, state: Optional[str] = None, error: Optional[str] = None):
    if error or not code or not state:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote((error or 'Google Ads bağlantısı iptal edildi.')[:120])}")
    try:
        st_payload = jwt.decode(state, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if st_payload.get("purpose") != "google_ads_oauth":
            raise ValueError("Invalid purpose")
        email = st_payload["sub"].lower().strip()
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('Oturum süresi doldu.')}")

    cid, csec, dev_tok, redir = _google_ads_oauth_cfg()
    try:
        tok_r = req_lib.post(
            "https://oauth2.googleapis.com/token",
            data={"code": code, "client_id": cid, "client_secret": csec, "redirect_uri": redir, "grant_type": "authorization_code"},
            timeout=15,
        )
        tok_j = tok_r.json() if tok_r.status_code == 200 else {}
        access_tok = tok_j.get("access_token", "")
        if not access_tok:
            return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('Google OAuth token alınamadı.')}")
        cust_r = req_lib.get(
            f"https://googleads.googleapis.com/{ad_daily.GOOGLE_ADS_VERSION}/customers:listAccessibleCustomers",
            headers={"Authorization": f"Bearer {access_tok}", "developer-token": dev_tok},
            timeout=15,
        )
        res_names = (cust_r.json() or {}).get("resourceNames") or [] if cust_r.status_code == 200 else []
        first_cid = str(res_names[0]).split("/")[-1] if res_names else ""
        db = get_supabase()
        currency = await run_in_threadpool(_ad_account_currency, "google", first_cid, access_tok, dev_tok) if first_cid else ""
        _upsert_ad_channel_conn(db, email, "google", first_cid, f"Google Ads {first_cid}" if first_cid else "Google Ads", access_tok, currency, tok_j.get("refresh_token", ""))
        if first_cid:
            rows = await run_in_threadpool(fetch_google_ads_insights, first_cid, access_tok, dev_tok, 30)
            _replace_channel_live_rows(db, email, "google", "google_live", rows, currency)
            await run_in_threadpool(_sync_ad_daily, db, email, "google", first_cid, access_tok, dev_tok)
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#google_connected=1")
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('Google Ads verisi alınırken hata oluştu.')}")


@app.post("/ads/google/connect")
async def connect_google_ads(req: GoogleAdsConnectRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    dev_tok = (req.developer_token or "").strip() or os.environ.get("GOOGLE_ADS_DEVELOPER_TOKEN", "").strip()
    rows = await run_in_threadpool(fetch_google_ads_insights, req.customer_id, req.access_token, dev_tok, req.days)
    db = get_supabase()
    cid = "".join(ch for ch in req.customer_id if ch.isdigit())
    currency = await run_in_threadpool(_ad_account_currency, "google", cid, req.access_token.strip(), dev_tok)
    _upsert_ad_channel_conn(db, email, "google", cid, f"Google Ads {cid}", req.access_token.strip(), currency)
    inserted = _replace_channel_live_rows(db, email, "google", "google_live", rows, currency)
    await run_in_threadpool(_sync_ad_daily, db, email, "google", cid, req.access_token.strip(), dev_tok)
    all_rows = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
    out = _build_ads_overview(all_rows.data or [])
    out["success"] = True
    out["synced_campaigns"] = inserted
    return out


@app.post("/ads/google/disconnect")
def disconnect_google_ads(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        db.table("ad_channel_connections").delete().eq("user_email", email).eq("channel", "google").execute()
    except Exception:
        pass
    return {"success": True}


@app.get("/ads/tiktok/login")
def tiktok_ads_oauth_login(payload: dict = Depends(verify_token)):
    aid, asec, redir = _tiktok_ads_oauth_cfg()
    if not aid or not asec:
        raise HTTPException(
            status_code=503,
            detail="TikTok Ads OAuth için TIKTOK_APP_ID ve TIKTOK_APP_SECRET env değişkenleri tanımlanmalıdır.",
        )
    state = jwt.encode(
        {"sub": payload["sub"].lower().strip(), "purpose": "tiktok_ads_oauth", "exp": datetime.utcnow() + timedelta(minutes=20)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )
    qs = urlencode({"app_id": aid, "redirect_uri": redir, "state": state})
    return {"auth_url": f"https://business-api.tiktok.com/portal/auth?{qs}"}


@app.get("/ads/tiktok/callback")
async def tiktok_ads_oauth_callback(auth_code: Optional[str] = None, state: Optional[str] = None):
    if not auth_code or not state:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('TikTok Ads bağlantısı iptal edildi.')}")
    try:
        st_payload = jwt.decode(state, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if st_payload.get("purpose") != "tiktok_ads_oauth":
            raise ValueError("Invalid purpose")
        email = st_payload["sub"].lower().strip()
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('Oturum süresi doldu.')}")

    aid, asec, _ = _tiktok_ads_oauth_cfg()
    try:
        tr = req_lib.post(
            "https://business-api.tiktok.com/open_api/v1.3/oauth2/access_token/",
            json={"app_id": aid, "secret": asec, "auth_code": auth_code},
            timeout=15,
        )
        tj = (tr.json() or {}).get("data") or {}
        tok = tj.get("access_token", "")
        advs = tj.get("advertiser_ids") or []
        adv_id = str(advs[0]) if advs else ""
        if not tok or not adv_id:
            return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('TikTok Advertiser ID veya Token alınamadı.')}")
        db = get_supabase()
        currency = await run_in_threadpool(_ad_account_currency, "tiktok", adv_id, tok)
        _upsert_ad_channel_conn(db, email, "tiktok", adv_id, f"TikTok {adv_id}", tok, currency)
        rows = await run_in_threadpool(fetch_tiktok_ads_insights, adv_id, tok, 30)
        _replace_channel_live_rows(db, email, "tiktok", "tiktok_live", rows, currency)
        await run_in_threadpool(_sync_ad_daily, db, email, "tiktok", adv_id, tok)
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#tiktok_connected=1")
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_PUBLIC_URL}/app.html#ads_error={quote('TikTok verileri çekilirken hata oluştu.')}")


@app.post("/ads/tiktok/connect")
async def connect_tiktok_ads(req: TikTokAdsConnectRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    rows = await run_in_threadpool(fetch_tiktok_ads_insights, req.advertiser_id, req.access_token, req.days)
    db = get_supabase()
    adv_id = req.advertiser_id.strip()
    currency = await run_in_threadpool(_ad_account_currency, "tiktok", adv_id, req.access_token.strip())
    _upsert_ad_channel_conn(db, email, "tiktok", adv_id, f"TikTok {adv_id}", req.access_token.strip(), currency)
    inserted = _replace_channel_live_rows(db, email, "tiktok", "tiktok_live", rows, currency)
    await run_in_threadpool(_sync_ad_daily, db, email, "tiktok", adv_id, req.access_token.strip())
    all_rows = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute()
    out = _build_ads_overview(all_rows.data or [])
    out["success"] = True
    out["synced_campaigns"] = inserted
    return out


@app.post("/ads/tiktok/disconnect")
def disconnect_tiktok_ads(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        db.table("ad_channel_connections").delete().eq("user_email", email).eq("channel", "tiktok").execute()
    except Exception:
        pass
    return {"success": True}


@app.get("/digest/settings")
def get_daily_digest_settings(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    row = None
    try:
        res = db.table("daily_digest_settings").select("*").eq("user_email", email).limit(1).execute()
        row = res.data[0] if res.data else None
    except Exception:
        row = None
    tg_tok = str((row or {}).get("telegram_bot_token") or "")
    sl_hook = str((row or {}).get("slack_webhook_url") or "")
    return {
        "enabled": bool((row or {}).get("enabled", False)),
        "recipient_email": (row or {}).get("recipient_email") or email,
        "send_hour_utc": int((row or {}).get("send_hour_utc") if (row or {}).get("send_hour_utc") is not None else 6),
        "shop_domain": (row or {}).get("shop_domain", ""),
        "last_sent_date": (row or {}).get("last_sent_date", ""),
        "last_sent_at": (row or {}).get("last_sent_at"),
        "email_configured": bool(os.environ.get("RESEND_API_KEY", "").strip()),
        "channel_email": bool((row or {}).get("channel_email", True)),
        "channel_telegram": bool((row or {}).get("channel_telegram", False)),
        "channel_slack": bool((row or {}).get("channel_slack", False)),
        "telegram_chat_id": (row or {}).get("telegram_chat_id", ""),
        "telegram_configured": bool(tg_tok and (row or {}).get("telegram_chat_id")),
        "telegram_token_masked": (f"***{tg_tok[-4:]}" if len(tg_tok) >= 4 else ""),
        "slack_configured": bool(sl_hook.startswith("https://hooks.slack.com/")),
        "slack_webhook_masked": (f"***{sl_hook[-8:]}" if len(sl_hook) >= 8 else ""),
    }


@app.post("/digest/settings")
def save_daily_digest_settings(req: DailyDigestSettingsRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    recip = (req.recipient_email or email).strip().lower()
    if "@" not in recip:
        raise HTTPException(status_code=400, detail="Geçerli bir alıcı e-posta adresi girin.")
    if req.enabled and not _rights(email).has("daily_mail"):  # switching it off always works
        raise PlanRequired("daily_mail")
    hour_utc = max(0, min(23, int(req.send_hour_utc)))
    now_iso = datetime.utcnow().isoformat() + "Z"
    db = get_supabase()
    ex = []
    try:
        ex = db.table("daily_digest_settings").select("*").eq("user_email", email).limit(1).execute().data or []
    except Exception:
        ex = []
    prev = ex[0] if ex else {}
    tg_tok = (req.telegram_bot_token or "").strip()
    if not tg_tok or tg_tok.startswith("***"):
        tg_tok = str(prev.get("telegram_bot_token") or "")
    sl_hook = (req.slack_webhook_url or "").strip()
    if not sl_hook or sl_hook.startswith("***"):
        sl_hook = str(prev.get("slack_webhook_url") or "")
    if sl_hook and not sl_hook.startswith("https://hooks.slack.com/"):
        raise HTTPException(status_code=400, detail="Geçerli bir Slack Webhook URL'si (https://hooks.slack.com/...) girin.")

    row_data = {
        "user_email": email,
        "enabled": bool(req.enabled),
        "recipient_email": recip,
        "send_hour_utc": hour_utc,
        "shop_domain": (req.shop_domain or "").strip(),
        "channel_email": bool(req.channel_email),
        "channel_telegram": bool(req.channel_telegram),
        "channel_slack": bool(req.channel_slack),
        "telegram_bot_token": tg_tok,
        "telegram_chat_id": (req.telegram_chat_id or "").strip(),
        "slack_webhook_url": sl_hook,
        "updated_at": now_iso,
    }
    try:
        if ex:
            db.table("daily_digest_settings").update(row_data).eq("user_email", email).execute()
        else:
            db.table("daily_digest_settings").insert(row_data).execute()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Özet ayarları kaydedilemedi: {exc}")
    return {
        "success": True,
        "enabled": row_data["enabled"],
        "recipient_email": row_data["recipient_email"],
        "send_hour_utc": row_data["send_hour_utc"],
        "channel_email": row_data["channel_email"],
        "channel_telegram": row_data["channel_telegram"],
        "channel_slack": row_data["channel_slack"],
        "telegram_chat_id": row_data["telegram_chat_id"],
        "telegram_configured": bool(tg_tok and row_data["telegram_chat_id"]),
        "slack_configured": bool(sl_hook.startswith("https://hooks.slack.com/")),
    }


async def _send_digest_for_email(db, email: str, recipient_override: str = "", settings_row: Optional[dict] = None) -> Dict[str, Any]:
    u_rows = []
    try:
        u_rows = db.table("users").select("name,email").eq("email", email).limit(1).execute().data or []
    except Exception:
        pass
    if settings_row is None:
        try:
            s_res = db.table("daily_digest_settings").select("*").eq("user_email", email).limit(1).execute().data or []
            settings_row = s_res[0] if s_res else {}
        except Exception:
            settings_row = {}

    user_name = (u_rows[0].get("name") if u_rows else "") or email
    recip = (recipient_override or settings_row.get("recipient_email") or email).strip()
    profit_data = await run_in_threadpool(_compute_user_live_profit_sync, db, email, None, False)
    html = build_daily_digest_html(
        user_name=user_name,
        shop_domain=profit_data.get("shop_domain", ""),
        pnl=profit_data.get("pnl") or {},
        yesterday_pnl=profit_data.get("yesterday_pnl") or {},
        top_skus=profit_data.get("skus") or [],
        currency=profit_data.get("currency", "USD"),
        window_days=profit_data.get("sales_window_days"),
    )
    txt = build_daily_digest_text(
        shop_domain=profit_data.get("shop_domain", ""),
        pnl=profit_data.get("pnl") or {},
        yesterday_pnl=profit_data.get("yesterday_pnl") or {},
        top_skus=profit_data.get("skus") or [],
        currency=profit_data.get("currency", "USD"),
        window_days=profit_data.get("sales_window_days"),
    )
    y_pnl = profit_data.get("yesterday_pnl") or {}
    cur = profit_data.get("currency", "USD")
    y_label, y_profit, _ = _yesterday_line(y_pnl, cur)
    subj = f"OPS Günlük Özet ({y_pnl.get('date','')}) · {y_label}: {fmt_num(y_profit, 'tr')} {cur}"

    ch_email = bool(settings_row.get("channel_email", True))
    ch_tg = bool(settings_row.get("channel_telegram", False))
    ch_slack = bool(settings_row.get("channel_slack", False))

    email_sent = await send_email(recip, subj, html) if ch_email else False
    tg_sent = False
    if ch_tg and settings_row.get("telegram_bot_token") and settings_row.get("telegram_chat_id"):
        tg_sent = await run_in_threadpool(send_telegram_message, settings_row["telegram_bot_token"], settings_row["telegram_chat_id"], txt)
    slack_sent = False
    if ch_slack and settings_row.get("slack_webhook_url"):
        slack_sent = await run_in_threadpool(send_slack_message, settings_row["slack_webhook_url"], txt)

    if email_sent or tg_sent or slack_sent:
        try:
            today_str = datetime.utcnow().strftime("%Y-%m-%d")
            now_iso = datetime.utcnow().isoformat() + "Z"
            db.table("daily_digest_settings").update({"last_sent_date": today_str, "last_sent_at": now_iso}).eq("user_email", email).execute()
        except Exception:
            pass
    return {
        "success": True,
        "email_sent": bool(email_sent),
        "telegram_sent": bool(tg_sent),
        "slack_sent": bool(slack_sent),
        "recipient": recip,
        "subject": subj,
        "preview_html": html,
        "preview_text": txt,
        "yesterday_pnl": y_pnl,
    }


@app.post("/digest/send-now")
async def send_digest_now(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    if ops_demo.is_demo_email(email):
        raise HTTPException(status_code=403, detail="Demo çalışma alanında harici e-posta / mesaj gönderilemez.")
    db = get_supabase()
    settings_row = {}
    try:
        res = db.table("daily_digest_settings").select("*").eq("user_email", email).limit(1).execute()
        if res.data:
            settings_row = res.data[0]
    except Exception:
        pass
    return await _send_digest_for_email(db, email, recipient_override=str(settings_row.get("recipient_email") or email), settings_row=settings_row)


@app.post("/digest/run-daily")
async def run_due_daily_digests(request: Request):
    cron_secret = os.environ.get("CRON_SECRET", "").strip()
    hdr_secret = (request.headers.get("x-cron-secret") or "").strip()
    authorized = bool(cron_secret and hdr_secret and hmac.compare_digest(cron_secret, hdr_secret))
    if not authorized:
        auth_hdr = (request.headers.get("authorization") or "").strip()
        if auth_hdr.lower().startswith("bearer "):
            try:
                pl = jwt.decode(auth_hdr.split(" ", 1)[1].strip(), JWT_SECRET, algorithms=[JWT_ALGORITHM])
                if pl.get("sub", "").lower().strip() in get_admin_emails():
                    authorized = True
            except Exception:
                pass
    if not authorized:
        raise HTTPException(status_code=403, detail="Unauthorized digest run.")

    db = get_supabase()
    now_utc = datetime.utcnow()
    today_str = now_utc.strftime("%Y-%m-%d")
    due_rows = []
    try:
        due_rows = db.table("daily_digest_settings").select("*").eq("enabled", True).execute().data or []
    except Exception:
        due_rows = []

    sent_count = 0
    checked = 0
    for row in due_rows:
        if str(row.get("last_sent_date") or "") == today_str:
            continue
        if now_utc.hour < int(row.get("send_hour_utc") or 6):
            continue
        if not await run_in_threadpool(lambda: _rights(row.get("user_email")).has("daily_mail")):
            continue
        checked += 1
        res = await _send_digest_for_email(db, str(row.get("user_email") or ""), recipient_override=str(row.get("recipient_email") or ""), settings_row=row)
        if res.get("email_sent") or res.get("telegram_sent") or res.get("slack_sent"):
            sent_count += 1
    return {"success": True, "checked": checked, "sent": sent_count}


async def _daily_digest_scheduler_loop():
    while True:
        try:
            await asyncio.sleep(1800)
            db = get_supabase()
            now_utc = datetime.utcnow()
            today_str = now_utc.strftime("%Y-%m-%d")
            rows = db.table("daily_digest_settings").select("*").eq("enabled", True).execute().data or []
            for row in rows:
                if str(row.get("last_sent_date") or "") == today_str:
                    continue
                if now_utc.hour >= int(row.get("send_hour_utc") or 6) and await run_in_threadpool(lambda: _rights(row.get("user_email")).has("daily_mail")):
                    await _send_digest_for_email(db, str(row.get("user_email") or ""), recipient_override=str(row.get("recipient_email") or ""), settings_row=row)
        except asyncio.CancelledError:
            break
        except Exception:
            pass


@app.on_event("startup")
async def _start_digest_scheduler():
    if not os.environ.get("PYTEST_CURRENT_TEST"):
        asyncio.create_task(_daily_digest_scheduler_loop())


# ─────────────────────────────────────────────
# ÇOKLU PAZARYERİ BAĞLANTILARI (TRENDYOL, AMAZON, ETSY, HEPSİBURADA, WOOCOMMERCE)
# ─────────────────────────────────────────────

class MarketplaceConnectRequest(BaseModel):
    channel: str
    store_label: Optional[str] = ""
    store_identifier: Optional[str] = ""
    region: Optional[str] = "TR"
    currency: Optional[str] = ""
    credentials: Dict[str, Any] = {}


class MarketplaceAnalyzeRequest(BaseModel):
    language: str = "tr"
    fast_ai: bool = False
    request_id: str = ""


def _mask_secret(val: Any) -> str:
    s = str(val or "").strip()
    if len(s) <= 4:
        return "••••" if s else ""
    return f"••••{s[-4:]}"


def _mask_marketplace_row(row: dict) -> dict:
    creds = row.get("credentials_json") or {}
    ch = str(row.get("channel") or "").lower()
    hint = ""
    if ch == "trendyol":
        hint = f"Seller #{row.get('store_identifier')} · {_mask_secret(creds.get('api_key'))}"
    elif ch == "amazon":
        hint = f"{row.get('region') or 'EU'} · {row.get('store_identifier')} · {_mask_secret(creds.get('lwa_client_id'))}"
    elif ch == "etsy":
        hint = f"Shop #{row.get('store_identifier')} · {_mask_secret(creds.get('api_key'))}"
    elif ch == "hepsiburada":
        hint = f"Merchant #{row.get('store_identifier')} · {_mask_secret(creds.get('service_key'))}"
    elif ch == "woocommerce":
        hint = f"{row.get('store_identifier')} · {_mask_secret(creds.get('consumer_key'))}"
    return {
        "id": row.get("id"),
        "channel": ch,
        "channel_name": (SUPPORTED_MARKETPLACES.get(ch) or {}).get("name", ch.title()),
        "store_label": row.get("store_label") or row.get("store_identifier") or ch.title(),
        "store_identifier": row.get("store_identifier") or "",
        "region": row.get("region") or "TR",
        "currency": row.get("currency") or "TRY",
        "status": row.get("status") or "connected",
        "credential_hint": hint,
        "last_orders_count": int(row.get("last_orders_count") or 0),
        "last_products_count": int(row.get("last_products_count") or 0),
        "last_error": row.get("last_error") or "",
        "last_synced_at": row.get("last_synced_at"),
        "created_at": row.get("created_at"),
    }


def _validate_public_store_url(raw_url: str) -> str:
    norm = normalize_store_url(raw_url)
    host_part = norm.split("://", 1)[1].split("/", 1)[0].split(":", 1)[0].lower()
    if host_part in {"localhost", "127.0.0.1", "0.0.0.0"} or host_part.startswith(("10.", "192.168.", "169.254.", "172.16.", "172.17.", "172.18.", "172.19.")):
        raise HTTPException(status_code=400, detail="Geçerli ve herkese açık bir mağaza adresi girin.")
    return norm


def _get_channel_quota(db, email: str, user_row: Optional[dict] = None) -> Dict[str, Any]:
    clean = (email or "").lower().strip()
    if user_row is None:
        user_row = (db.table("users").select("plan,stores").eq("email", clean).limit(1).execute().data or [{}])[0]
    billing_state = _billing_state_fast(clean, user_row)
    plan_key = normalize_plan_key(billing_state.get("plan", user_row.get("plan", "free")))
    plan_cfg = PLANS.get(plan_key, PLANS["free"])
    max_stores = int(plan_cfg.get("max_stores", 1))
    stores = user_row.get("stores") if isinstance(user_row.get("stores"), list) else []
    shopify_cnt = connected_store_count(stores, "shopify")
    mp_cnt = connected_marketplace_count(db, clean)
    used = shopify_cnt + mp_cnt
    return {
        "plan": plan_key,
        "used": used,
        "shopify_count": shopify_cnt,
        "marketplace_count": mp_cnt,
        "max_stores": max_stores,
        "can_add_store": used < max_stores,
    }


@app.get("/marketplaces/status")
def get_marketplaces_status(payload: dict = Depends(verify_module_access("connections", write=False))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    try:
        rows = db.table("marketplace_connections").select("*").eq("user_email", email).order("created_at", desc=True).execute().data or []
    except Exception:
        rows = []
    quota = _get_channel_quota(db, email)
    return {
        "catalog": list(SUPPORTED_MARKETPLACES.values()),
        "stores": [_mask_marketplace_row(r) for r in rows],
        "quota": quota,
    }


@app.post("/marketplaces/connect")
async def connect_marketplace_store(req: MarketplaceConnectRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    ch = str(req.channel or "").strip().lower()
    if ch not in SUPPORTED_MARKETPLACES:
        raise HTTPException(status_code=400, detail=f"Desteklenmeyen pazaryeri: {req.channel}")

    raw_creds = dict(req.credentials or {})
    region = (req.region or SUPPORTED_MARKETPLACES[ch]["default_region"]).strip().upper()[:12]
    currency = (req.currency or SUPPORTED_MARKETPLACES[ch]["default_currency"]).strip().upper()[:8]
    store_identifier = str(req.store_identifier or "").strip()

    if ch == "trendyol":
        sid = str(raw_creds.get("seller_id") or store_identifier).strip()
        ak = str(raw_creds.get("api_key") or "").strip()
        asc = str(raw_creds.get("api_secret") or "").strip()
        if not sid or not ak or not asc:
            raise HTTPException(status_code=400, detail="Trendyol için Satıcı ID (Supplier ID), API Key ve API Secret zorunludur.")
        store_identifier = sid
        clean_creds = {"seller_id": sid, "api_key": ak, "api_secret": asc, "storefront_code": str(raw_creds.get("storefront_code") or region or "TR").strip().upper()}
    elif ch == "amazon":
        mp_id = str(raw_creds.get("marketplace_id") or store_identifier or "A33AVAJ2PDY3EV").strip()
        cid = str(raw_creds.get("lwa_client_id") or "").strip()
        csec = str(raw_creds.get("lwa_client_secret") or "").strip()
        rtok = str(raw_creds.get("lwa_refresh_token") or "").strip()
        atok = str(raw_creds.get("access_token") or "").strip()
        if not atok and (not cid or not csec or not rtok):
            raise HTTPException(status_code=400, detail="Amazon SP-API için LWA Client ID, Client Secret ve Refresh Token zorunludur.")
        store_identifier = str(raw_creds.get("seller_id") or mp_id).strip()
        clean_creds = {
            "seller_id": str(raw_creds.get("seller_id") or "").strip(),
            "marketplace_id": mp_id,
            "region": str(raw_creds.get("region") or region or "EU").strip().upper(),
            "lwa_client_id": cid,
            "lwa_client_secret": csec,
            "lwa_refresh_token": rtok,
            "access_token": atok,
        }
        region = clean_creds["region"]
    elif ch == "etsy":
        sh_id = str(raw_creds.get("shop_id") or store_identifier).strip()
        ak = str(raw_creds.get("api_key") or "").strip()
        ssec = str(raw_creds.get("shared_secret") or "").strip()
        atok = str(raw_creds.get("access_token") or "").strip()
        if not sh_id or not ak or not atok:
            raise HTTPException(status_code=400, detail="Etsy için Shop ID, API Keystring ve OAuth Access Token zorunludur.")
        store_identifier = sh_id
        clean_creds = {"shop_id": sh_id, "api_key": ak, "shared_secret": ssec, "access_token": atok}
    elif ch == "hepsiburada":
        mid = str(raw_creds.get("merchant_id") or store_identifier).strip()
        skey = str(raw_creds.get("service_key") or "").strip()
        env_mode = str(raw_creds.get("environment") or "production").strip().lower()
        if not mid or not skey:
            raise HTTPException(status_code=400, detail="Hepsiburada için Merchant ID ve Servis Anahtarı zorunludur.")
        store_identifier = mid
        clean_creds = {"merchant_id": mid, "service_key": skey, "environment": env_mode}
    else:  # woocommerce
        surl = _validate_public_store_url(str(raw_creds.get("store_url") or store_identifier))
        ck = str(raw_creds.get("consumer_key") or "").strip()
        cs = str(raw_creds.get("consumer_secret") or "").strip()
        if not ck or not cs:
            raise HTTPException(status_code=400, detail="WooCommerce için Consumer Key ve Consumer Secret zorunludur.")
        store_identifier = surl
        clean_creds = {"store_url": surl, "consumer_key": ck, "consumer_secret": cs}

    store_label = (req.store_label or "").strip()[:100] or f"{SUPPORTED_MARKETPLACES[ch]['name']} ({store_identifier})"
    db = get_supabase()
    try:
        ex_existing = db.table("marketplace_connections").select("id").eq("user_email", email).eq("channel", ch).eq("store_identifier", store_identifier).limit(1).execute().data or []
    except Exception:
        ex_existing = []
    if not ex_existing:
        quota = _get_channel_quota(db, email)
        if not quota["can_add_store"]:
            raise HTTPException(
                status_code=402,
                detail=(
                    f"Kanal / mağaza limiti doldu ({quota['used']}/{quota['max_stores']} · {quota['plan'].title()} plan). "
                    "Hangi pazaryerini bağlayacağınız tamamen özgürdür; aynı anda daha fazla mağaza bağlamak için Growth (3) veya Scale (10) paketine geçebilirsiniz."
                ),
            )

    try:
        report = await run_in_threadpool(run_marketplace_pipeline, ch, store_identifier, clean_creds, region, currency)
    except requests.exceptions.HTTPError as exc:
        sc = exc.response.status_code if exc.response is not None else 502
        if sc in (401, 403):
            raise HTTPException(status_code=400, detail=f"{SUPPORTED_MARKETPLACES[ch]['name']} API kimlik bilgileri reddedildi (HTTP {sc}). Key/Token ve izinleri kontrol edin.")
        raise HTTPException(status_code=400, detail=f"{SUPPORTED_MARKETPLACES[ch]['name']} API hatası: HTTP {sc}")
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail=f"{SUPPORTED_MARKETPLACES[ch]['name']} API zaman aşımına uğradı. Lütfen tekrar deneyin.")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"{SUPPORTED_MARKETPLACES[ch]['name']} bağlantısı kurulamadı: {exc}")

    # Said only now, after the credentials have proven whose store it is. An Amazon entry without a seller ID names a country, not a store.
    if not ex_existing and not (ch == "amazon" and not clean_creds["seller_id"]):
        twins = get_supabase().table("marketplace_connections").select("user_email").eq("channel", ch).eq("store_identifier", store_identifier).execute().data or []
        if any(str(r.get("user_email") or "").lower() != email for r in twins):
            raise HTTPException(status_code=409, detail=f"Bu {SUPPORTED_MARKETPLACES[ch]['name']} mağazası başka bir OPS hesabına bağlı. Bir mağaza tek hesapta durur. Önce diğer hesaptaki bağlantıyı kes, sonra burada yeniden bağla.")

    now_iso = datetime.utcnow().isoformat() + "Z"
    _LIVE_MARKETPLACE_CACHE[f"{email}::{ch}::{store_identifier}"] = (time.time(), report)
    db = get_supabase()
    row_data = {
        "user_email": email,
        "channel": ch,
        "store_label": store_label,
        "store_identifier": store_identifier,
        "region": region,
        "currency": currency,
        "credentials_json": clean_creds,
        "status": "connected",
        "last_orders_count": int(report.get("orders_count") or 0),
        "last_products_count": int(report.get("products_count") or 0),
        "last_error": "",
        "last_synced_at": now_iso,
        "updated_at": now_iso,
    }
    try:
        ex = db.table("marketplace_connections").select("id").eq("user_email", email).eq("channel", ch).eq("store_identifier", store_identifier).limit(1).execute().data or []
        if ex:
            saved = db.table("marketplace_connections").update(row_data).eq("id", ex[0]["id"]).execute().data[0]
        else:
            saved = db.table("marketplace_connections").insert(row_data).execute().data[0]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Pazaryeri bağlantısı kaydedilemedi: {exc}")

    return make_json_safe({
        "success": True,
        "store": _mask_marketplace_row(saved),
        "record_counts": {"orders": report.get("orders_count", 0), "products": report.get("products_count", 0)},
        "metrics": report.get("metrics", {}),
    })


@app.post("/marketplaces/{connection_id}/analyze")
async def analyze_marketplace_store(connection_id: str, req: MarketplaceAnalyzeRequest = MarketplaceAnalyzeRequest(), payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    rows = db.table("marketplace_connections").select("*").eq("id", connection_id).eq("user_email", email).limit(1).execute().data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Bağlı pazaryeri bulunamadı.")
    conn = rows[0]
    user_row = (db.table("users").select("plan").eq("email", email).limit(1).execute().data or [{}])[0]
    plan_key = user_row.get("plan") if user_row.get("plan") in PLANS else "free"
    plan = PLANS[plan_key]
    return await _with_analysis_right(db, email, plan_key, plan, "marketplace", req.request_id, req.language,
                                      lambda: _marketplace_analysis_work(db, email, conn, plan, req))


async def _marketplace_analysis_work(db: Any, email: str, conn: dict, plan: dict, req: "MarketplaceAnalyzeRequest") -> dict:
    connection_id = conn["id"]
    ch = str(conn.get("channel") or "").lower()
    sid = str(conn.get("store_identifier") or "")
    label = str(conn.get("store_label") or sid)

    try:
        report = await run_in_threadpool(
            run_marketplace_pipeline,
            ch,
            sid,
            conn.get("credentials_json") or {},
            str(conn.get("region") or "TR"),
            str(conn.get("currency") or "TRY"),
        )
    except requests.exceptions.HTTPError as exc:
        sc = exc.response.status_code if exc.response is not None else 502
        db.table("marketplace_connections").update({"last_error": f"HTTP {sc}", "updated_at": datetime.utcnow().isoformat() + "Z"}).eq("id", connection_id).execute()
        raise HTTPException(status_code=400, detail=f"{SUPPORTED_MARKETPLACES.get(ch, {}).get('name', ch)} API hatası: HTTP {sc}")
    except Exception as exc:
        db.table("marketplace_connections").update({"last_error": str(exc)[:240], "updated_at": datetime.utcnow().isoformat() + "Z"}).eq("id", connection_id).execute()
        raise HTTPException(status_code=400, detail=f"Pazaryeri analizi çalıştırılamadı: {exc}")

    now_iso = datetime.utcnow().isoformat() + "Z"
    _LIVE_MARKETPLACE_CACHE[f"{email}::{ch}::{sid}"] = (time.time(), report)
    db.table("marketplace_connections").update({
        "last_orders_count": int(report.get("orders_count") or 0),
        "last_products_count": int(report.get("products_count") or 0),
        "last_error": "",
        "last_synced_at": now_iso,
        "updated_at": now_iso,
    }).eq("id", connection_id).execute()

    ai_result, ai_failed = await _analyse_with_ai(report, plan, req.language, email, paid=not req.fast_ai)
    extended = await _timed("extra", run_extended_analysis, report)

    return make_json_safe({
        "success": True,
        **make_analysis_context(report, label, ch, ai_result.get("model", "ops-rules-real-data")),
        "analysis": ai_result.get("analysis", {}),
        "generated_at": ai_result.get("generated_at", now_iso),
        "metrics": build_metrics_payload(report),
        "extended": extended,
        "series": {"daily_revenue": build_daily_revenue_points(report)},
        "ai_failed": ai_failed,
    })


@app.delete("/marketplaces/{connection_id}")
def disconnect_marketplace_store(connection_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    rows = db.table("marketplace_connections").select("id,channel,store_identifier").eq("id", connection_id).eq("user_email", email).limit(1).execute().data or []
    if not rows:
        raise HTTPException(status_code=404, detail="Bağlı pazaryeri bulunamadı.")
    row = rows[0]
    db.table("marketplace_connections").delete().eq("id", connection_id).eq("user_email", email).execute()
    _LIVE_MARKETPLACE_CACHE.pop(f"{email}::{row.get('channel')}::{row.get('store_identifier')}", None)
    return {"success": True, "deleted_id": connection_id}


# ─────────────────────────────────────────────
# CANLI KÂR ERİMESİ / STOK ALARMI & AI FATURA TARAMA
# ─────────────────────────────────────────────

def _load_live_alerts_for_user(db, email: str, lang: str = "tr") -> Dict[str, Any]:
    min_roas = 2.5
    target_margin = 20.0
    try:
        pref_rows = db.table("profit_sku_configs").select("shop_domain").eq("user_email", email).eq("sku_key", "__PREFS__").limit(1).execute().data or []
        if pref_rows:
            pr = json.loads(str(pref_rows[0].get("shop_domain") or "{}"))
            min_roas = float(pr.get("minRoasThreshold") or 2.5)
            target_margin = float(pr.get("targetMarginPct") or 20.0)
    except Exception:
        pass

    try:
        profit_data = _compute_user_live_profit_sync(db, email, None, False)
    except Exception:
        profit_data = {}

    try:
        ad_rows = db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(50).execute().data or []
    except Exception:
        ad_rows = []

    tax_dates = []  # no tax profile: the country is unknown, so no date is claimed
    try:
        tx_rows = db.table("tax_profiles").select("country,business_type").eq("user_email", email).limit(1).execute().data or []
        if tx_rows and tx_rows[0].get("country"):
            tax_dates = _upcoming_tax_dates(str(tx_rows[0]["country"]).upper(), str(tx_rows[0].get("business_type") or "sole"), lang)
    except Exception:
        pass

    return oah.compute_live_alerts(
        profit_data,
        ad_rows,
        tax_dates=tax_dates,
        min_roas=min_roas,
        target_margin=target_margin,
        lang=lang,
        muted=(ops_hq_v2.get_my_ops(db, email) or {}).get("muted") or (),
    )


@app.get("/alerts/live")
def get_live_alerts(lang: str = "tr", payload: dict = Depends(verify_module_access("overview", write=False))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    return make_json_safe(_load_live_alerts_for_user(db, email, shopify_home.pick_lang(lang)))


@app.post("/alerts/dispatch")
async def dispatch_live_alerts(lang: str = "tr", payload: dict = Depends(verify_module_access("overview", write=True))):
    email = payload["sub"].lower().strip()
    db = get_supabase()
    lang = shopify_home.pick_lang(lang)
    alerts_data = await run_in_threadpool(_load_live_alerts_for_user, db, email, lang)
    summary_txt = oah.format_alerts_digest_text(alerts_data, lang)

    settings_row: Dict[str, Any] = {}
    try:
        res = db.table("daily_digest_settings").select("*").eq("user_email", email).limit(1).execute()
        if res.data:
            settings_row = res.data[0]
    except Exception:
        pass

    recip = str(settings_row.get("recipient_email") or email).strip()
    ch_email = bool(settings_row.get("channel_email", True))
    ch_tg = bool(settings_row.get("channel_telegram", False))
    ch_slack = bool(settings_row.get("channel_slack", False))

    html_alerts = "<pre style='font-family:Arial,sans-serif;white-space:pre-wrap;line-height:1.6'>" + summary_txt.replace("<", "&lt;") + "</pre>"
    email_sent = await send_email(recip, {"en": "OPS Intelligence: your alerts", "de": "OPS Intelligence: Ihre Hinweise"}.get(lang, "OPS Intelligence: uyarıların"), html_alerts) if ch_email else False
    tg_sent = False
    if ch_tg and settings_row.get("telegram_bot_token") and settings_row.get("telegram_chat_id"):
        tg_sent = await run_in_threadpool(send_telegram_message, settings_row["telegram_bot_token"], settings_row["telegram_chat_id"], summary_txt)
    slack_sent = False
    if ch_slack and settings_row.get("slack_webhook_url"):
        slack_sent = await run_in_threadpool(send_slack_message, settings_row["slack_webhook_url"], summary_txt)

    return {
        "success": True,
        "counts": alerts_data.get("counts", {}),
        "email_sent": bool(email_sent),
        "telegram_sent": bool(tg_sent),
        "slack_sent": bool(slack_sent),
        "preview_text": summary_txt,
    }


@app.post("/finance/scan-invoice")
async def scan_finance_invoice(
    request: Request,
    file: Optional[UploadFile] = File(None),
    raw_text: str = Form(""),
    payload: dict = Depends(verify_token),
):
    file_bytes = None
    filename = ""
    content_type = ""
    if file is not None:
        raw_b = await file.read()
        if len(raw_b) > 6 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Belge boyutu en fazla 6 MB olabilir.")
        file_bytes = raw_b
        filename = str(file.filename or "invoice")[:120]
        content_type = str(file.content_type or "")

    if not file_bytes and not (raw_text or "").strip():
        raise HTTPException(status_code=400, detail="Lütfen fatura/fiş dosyası yükleyin veya metin yapıştırın.")

    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if openai_key and await run_in_threadpool(_paid_ai_open, payload["sub"]):
        await run_in_threadpool(_guard_ai_usage, request, payload["sub"])
    else:
        openai_key = ""  # OPS reads what it can without AI
    extracted = await run_in_threadpool(
        oah.scan_invoice_document,
        file_bytes,
        filename,
        content_type,
        raw_text,
        openai_key,
    )
    return {"success": True, "invoice": extracted}


# ─────────────────────────────────────────────
# DURABLE LEDGER PERSISTENCE (P0 TRUST LAYER)
# ─────────────────────────────────────────────

_MEM_LEDGER_STORE: Dict[str, List[Dict[str, Any]]] = {}


class LedgerEntryRequest(BaseModel):
    description: str
    type: str
    amount: float
    currency: str = "TRY"
    date: Optional[str] = ""


@app.get("/ledger/items")
def get_ledger_items(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    if db is None:
        return {"success": True, "items": list(_MEM_LEDGER_STORE.get(email, [])), "persistence": "memory_fallback", "data_source": "manual"}
    try:
        rows = db.table("ledger_entries").select("*").eq("user_email", email).order("created_at", desc=True).limit(250).execute().data or []
    except Exception as exc:
        raise ops_hq_v2.DurablePersistenceError(f"Durable read failed for ledger_entries: {exc}") from exc
    items = [
        {
            "id": str(r.get("id")),
            "description": str(r.get("description") or ""),
            "type": str(r.get("entry_type") or "income"),
            "amount": float(r.get("amount") or 0),
            "currency": str(r.get("currency") or "TRY"),
            "date": str(r.get("entry_date") or ""),
            "source": str(r.get("source") or "manual"),
            "updated_at": str(r.get("updated_at") or r.get("created_at") or ""),
        }
        for r in rows
    ]
    return {"success": True, "items": items, "persistence": "supabase", "data_source": "manual"}


@app.post("/ledger/items")
def create_ledger_item(req: LedgerEntryRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    desc = str(req.description or "").strip()[:120]
    etype = str(req.type or "income").strip().lower()
    if etype not in ("income", "expense"):
        raise HTTPException(status_code=400, detail="type must be income or expense")
    amt = float(req.amount or 0)
    if amt <= 0:
        raise HTTPException(status_code=400, detail="amount must be positive")

    cur = str(req.currency or "TRY").upper()[:6]
    entry_date = str(req.date or "").strip()[:24] or datetime.utcnow().strftime("%d.%m.%Y")
    now_iso = datetime.utcnow().isoformat() + "Z"
    item_id = f"ldg_{secrets.token_hex(8)}"
    item = {
        "id": item_id,
        "description": desc or ("Gelir" if etype == "income" else "Gider"),
        "type": etype,
        "amount": round(amt, 2),
        "currency": cur,
        "date": entry_date,
        "source": "manual",
        "updated_at": now_iso,
    }
    db = _effective_db(email)
    if db is not None:
        try:
            db.table("ledger_entries").insert({
                "id": item_id,
                "user_email": email,
                "description": item["description"],
                "entry_type": etype,
                "amount": item["amount"],
                "currency": cur,
                "entry_date": entry_date,
                "source": "manual",
                "created_at": now_iso,
                "updated_at": now_iso,
            }).execute()
            return {"success": True, "item": item, "persistence": "supabase"}
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Durable write failed for ledger_entries: {exc}") from exc
    bucket = _MEM_LEDGER_STORE.setdefault(email, [])
    bucket.insert(0, item)
    return {"success": True, "item": item, "persistence": "memory_fallback"}


@app.delete("/ledger/items/{item_id}")
def delete_ledger_item(item_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    if db is not None:
        try:
            db.table("ledger_entries").delete().eq("id", item_id).eq("user_email", email).execute()
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Durable delete failed for ledger_entries: {exc}") from exc
    if email in _MEM_LEDGER_STORE:
        _MEM_LEDGER_STORE[email] = [x for x in _MEM_LEDGER_STORE[email] if x.get("id") != item_id]
    return {"success": True, "deleted": item_id}


# ─────────────────────────────────────────────
# V2.0 COO INTEGRATION & FOUNDER OPS HQ
# ─────────────────────────────────────────────

class V2ActionUpdateRequest(BaseModel):
    status: str
    actual_outcome: Optional[str] = ""
    measurement_source: Optional[str] = "self_reported"
    verified_measurement: Optional[str] = ""  # accepted for older clients, never trusted
    snoozed_until: Optional[str] = ""
    dismissal_reason: Optional[str] = ""
    lang: str = "tr"


class V2MemoryRequest(BaseModel):
    category: str = "business_profile"
    title: str
    value_text: str
    provenance: str = "merchant_provided"


class V2MemoryDecisionRequest(BaseModel):
    decision: str
    title: Optional[str] = ""
    value_text: Optional[str] = ""


class V2MemoryAutoLearnRequest(BaseModel):
    enabled: bool = True


class V2MacroScenarioRequest(BaseModel):
    base_revenue: float = 0.0
    base_cogs: float = 0.0
    base_fixed_costs: float = 0.0
    base_ad_spend: float = 0.0
    price_change_pct: float = 0.0
    volume_change_pct: float = 0.0
    cogs_inflation_pct: float = 0.0
    overhead_inflation_pct: float = 0.0
    fx_shift_pct: float = 0.0
    ad_budget_change_pct: float = 0.0
    currency: str = "TRY"


class V2MomentumRequest(BaseModel):
    goal_id: Optional[str] = None
    title: Optional[str] = ""
    status: str = "active"
    evidence_type: str = "self_reported"
    measurement_source: Optional[str] = "manual"


class V2HQTaskRequest(BaseModel):
    status: Optional[str] = None
    actor_role: str = "agent"
    feedback: Optional[str] = ""


@app.get("/v2/coo/state")
def get_v2_coo_state_endpoint(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    live_profit: Dict[str, Any] = {}
    shopify_stores: List[Dict[str, Any]] = []
    tax_summary: Dict[str, Any] = {}
    db = _effective_db(email)
    if db is not None:
        try:
            live_profit = _compute_user_live_profit_sync(db, email, None, False)
        except Exception:
            live_profit = {"connected": False}
        try:
            res = db.table("users").select("stores").eq("email", email).limit(1).execute()
            stores = ((res.data or [{}])[0].get("stores")) or []
            shopify_stores = [public_store(s) for s in stores if isinstance(s, dict) and s.get("platform") == "shopify"]
        except Exception:
            shopify_stores = []
        try:
            tprof = _load_tax_profile(db, email)
            if tprof:
                tax_summary = _compute_tax_summary(tprof)
        except Exception:
            tax_summary = {}
    with ops_hq_v2.read_ahead(db, email, ops_hq_v2.STATE_TABLES):
        state = ops_hq_v2.get_coo_v2_state(db, email, live_profit=live_profit, tax_summary=tax_summary, shopify_stores=shopify_stores)
    return make_json_safe({"success": True, **state})


def _measurement_context(email: str, status: str) -> Optional[Dict[str, Any]]:
    """Server-side figures for action baselines and verification (only loaded when the step needs them)."""
    if status in ops_hq_v2._BASELINE_STATUSES or status == "Verified":
        return _collect_exp2_context_sync(email)
    return None


@app.post("/v2/coo/actions/{action_id}")
def update_v2_coo_action_endpoint(action_id: str, req: V2ActionUpdateRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        act = ops_hq_v2.update_coo_action(
            email,
            action_id,
            req.status,
            req.actual_outcome or "",
            measurement_source=req.measurement_source or "self_reported",
            snoozed_until=req.snoozed_until or "",
            dismissal_reason=req.dismissal_reason or "",
            context=_measurement_context(email, req.status),
            lang=req.lang,
            db=db,
        )
        return {"success": True, "action": act}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError:
        raise HTTPException(status_code=404, detail="Action not found")


@app.post("/v2/coo/memory")
def create_v2_coo_memory_endpoint(req: V2MemoryRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        item = ops_hq_v2.upsert_coo_memory(email, req.category, req.title, req.value_text, req.provenance, db=db)
        return {"success": True, "item": item}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/v2/coo/memory/{memory_id}/decision")
def decide_v2_coo_memory_endpoint(memory_id: str, req: V2MemoryDecisionRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        item = ops_hq_v2.decide_coo_memory(
            email, memory_id, req.decision, title=req.title or "", value_text=req.value_text or "", db=db
        )
        return {"success": True, "item": item}
    except KeyError:
        raise HTTPException(status_code=404, detail="Memory record not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/v2/coo/memory/auto-learn")
def toggle_v2_coo_memory_autolearn_endpoint(req: V2MemoryAutoLearnRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    res = ops_hq_v2.set_auto_learn_enabled(db, email, req.enabled)
    return {"success": True, **res}


@app.post("/v2/coo/memory/sync")
def sync_v2_coo_memory_endpoint(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    live_profit: Dict[str, Any] = {}
    tax_summary: Dict[str, Any] = {}
    if db is not None:
        try:
            live_profit = _compute_user_live_profit_sync(db, email, None, False)
        except Exception:
            live_profit = {}
        try:
            tprof = _load_tax_profile(db, email)
            if tprof:
                tax_summary = _compute_tax_summary(tprof)
        except Exception:
            tax_summary = {}
    state = ops_hq_v2.get_coo_v2_state(db, email, live_profit=live_profit, tax_summary=tax_summary)
    return {"success": True, "living_memory": state.get("living_memory")}


@app.post("/v2/coo/scenario")
def run_v2_macro_scenario_endpoint(req: V2MacroScenarioRequest, payload: dict = Depends(verify_token)):
    res = analytics_ie_engine.compute_macro_operating_scenario(
        base_revenue=req.base_revenue,
        base_cogs=req.base_cogs,
        base_fixed_costs=req.base_fixed_costs,
        base_ad_spend=req.base_ad_spend,
        price_change_pct=req.price_change_pct,
        volume_change_pct=req.volume_change_pct,
        cogs_inflation_pct=req.cogs_inflation_pct,
        overhead_inflation_pct=req.overhead_inflation_pct,
        fx_shift_pct=req.fx_shift_pct,
        ad_budget_change_pct=req.ad_budget_change_pct,
        currency=req.currency,
    )
    return {"success": True, "scenario": res}


@app.get("/account/export")
def export_account_endpoint(payload: dict = Depends(verify_token)):
    """The owner's own records. Costs no analysis and is open on every plan."""
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    if db is None:
        raise HTTPException(status_code=503, detail="Kayıtlar şu anda okunamıyor.")
    if not ops_demo.is_demo_email(email) and not ops_hq_v2.take_usage_slots(_limits_db(), [(f"account-export:{email}", 10)]):
        raise HTTPException(status_code=429, detail="Bir saatte en fazla 10 kez indirebilirsin.")
    return JSONResponse(account_export.build(db, email), headers={"Cache-Control": "no-store"})


@app.delete("/v2/coo/memory/{memory_id}")
def delete_v2_coo_memory_endpoint(memory_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    ops_hq_v2.delete_coo_memory(email, memory_id, db=db)
    return {"success": True, "deleted": memory_id}


@app.post("/v2/coo/momentum")
def update_v2_coo_momentum_endpoint(req: V2MomentumRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        goal = ops_hq_v2.update_momentum_goal(
            email,
            req.goal_id,
            req.title or "",
            req.status,
            req.evidence_type,
            measurement_source=req.measurement_source or "manual",
            db=db,
        )
        return {"success": True, "goal": goal}
    except KeyError:
        raise HTTPException(status_code=404, detail="Goal not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


def _collect_circle_metrics(db: Any) -> Dict[str, Any]:
    """Circle figures from stored rows. In-process counters went back to zero at every deploy."""
    try:
        fb = db.table("feedback_submissions").select("user_email,kind,category,peer_status,task_id").execute().data or []
        answers = db.table("community_answers").select("author_email,is_accepted").execute().data or []
        posts = db.table("ops_circle_posts").select("user_email").execute().data or []
    except Exception as exc:
        logger.warning("Circle metrics unavailable: %s", type(exc).__name__)
        return {}
    missions = [r for r in fb if r.get("kind") == "task"]
    circle = {
        "submitted": len(missions),
        "approved": sum(1 for r in missions if r.get("peer_status") == "approved"),
        "reports": len({r.get("task_id") for r in fb if r.get("category") == "moderation" and (r.get("peer_status") or "pending") == "pending"}),
        "answers": len(answers),
        "accepted": sum(1 for r in answers if r.get("is_accepted")),
        "contributors": len({str(e).lower() for e in [r.get("user_email") for r in missions + posts] + [r.get("author_email") for r in answers] if e}),
    }
    try:
        paid = db.table("ops_reward_ledger").select("amount,status").eq("status", "applied").execute().data or []
        circle["credits"] = sum(int(r.get("amount") or 0) for r in paid)
    except Exception:
        pass  # tables arrive with migration 008
    try:
        states = db.table("ops_user_state").select("state_key,value_json").eq("state_key", "mission_claims").execute().data or []
        claims = [c for s in states for c in (s.get("value_json") or {}).values() if isinstance(c, dict)]
        circle["claimed"] = len(claims)
    except Exception:
        pass  # table arrives with migration 007
    return {"circle": circle}


def _collect_hq_real_metrics(db: Any) -> Dict[str, Any]:
    real_accounts = 0
    test_accounts = 0
    demo_accounts = 0
    connected_stores = 0
    paid_accounts = 0
    accounts_with_analysis = 0
    try:
        rows = db.table("users").select("email,name,plan,stores,analyses_this_month,last_analysis").execute().data or []
        for r in rows:
            seg = ops_hq_v2.classify_account_segment(r)
            if seg == "test":
                test_accounts += 1
            elif seg == "demo":
                demo_accounts += 1
            else:
                real_accounts += 1
            if str(r.get("plan") or "free").lower() in PAID_PLANS and seg == "real":
                paid_accounts += 1
            stores = r.get("stores") if isinstance(r.get("stores"), list) else []
            if any(isinstance(s, dict) and s.get("status") == "connected" for s in stores) and seg == "real":
                connected_stores += 1
            if seg == "real" and (r.get("last_analysis") or int(r.get("analyses_this_month") or 0) > 0):
                accounts_with_analysis += 1
    except Exception:
        return {
            "real_accounts": None,
            "test_accounts": None,
            "demo_accounts": None,
            "paid_accounts": None,
            "connected_shopify_stores": None,
            "accounts_with_analysis": None,
        }
    circle_opt_in_count = None
    try:
        bench_rows = db.table("store_benchmarks").select("id").execute().data or []
        circle_opt_in_count = len(bench_rows)
    except Exception:
        circle_opt_in_count = None
    return {
        **_collect_circle_metrics(db),
        "competitors": ops_hq_founder.COMPETITORS,
        "real_accounts": real_accounts,
        "test_accounts": test_accounts,
        "demo_accounts": demo_accounts,
        "paid_accounts": paid_accounts,
        "connected_shopify_stores": connected_stores,
        "accounts_with_analysis": accounts_with_analysis,
        "circle_opt_in_count": circle_opt_in_count,
        "d7_retention_pct": None,
        "d30_retention_pct": None,
    }


class FunnelEventRequest(BaseModel):
    event: str
    session_id: Optional[str] = "anon"


_FUNNEL_CALLS: Dict[str, List[float]] = {}


def _funnel_allowed(request: Request) -> bool:
    """Anyone can call this address, so one caller and all callers together have an hourly ceiling."""
    caller = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[0].strip()
    now = time.time()
    if len(_FUNNEL_CALLS) > 5000:
        for key in [k for k, v in _FUNNEL_CALLS.items() if not v or now - v[-1] >= 3600]:
            _FUNNEL_CALLS.pop(key, None)
    for key, cap in ((f"ip:{caller}", 300), ("everyone", 20_000)):
        recent = [t for t in _FUNNEL_CALLS.get(key, []) if now - t < 3600]
        if len(recent) >= cap:
            return False
        _FUNNEL_CALLS[key] = recent + [now]
    return True


@app.post("/telemetry/funnel")
def track_funnel_event(req: FunnelEventRequest, request: Request):
    try:
        if not _funnel_allowed(request):
            return {"success": True, "recorded": False}  # a counter must never disturb the visitor's page
        try:
            db = get_supabase()
        except Exception:
            db = None
        return {"success": True, **ops_hq_founder.record_funnel(db, req.event, req.session_id or "anon")}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/ops-hq/overview")
def get_ops_hq_overview(admin_payload: dict = Depends(require_admin)):
    try:
        db = get_supabase()
    except Exception:
        db = None
    rm = {**_collect_hq_real_metrics(db), "site_funnel": ops_hq_founder.read_funnel(db)}
    return make_json_safe({"success": True, "ops_hq": ops_hq_v2.build_ops_hq_v2_snapshot(rm, db=db)})


@app.get("/ops-hq/funnel")
def get_hq_funnel(days: int = 30, admin_payload: dict = Depends(require_admin)):
    if days not in (7, 30, 90, 365):
        raise HTTPException(status_code=400, detail="Bu dönem desteklenmiyor.")
    return {"success": True, "conversion_funnel": ops_hq_v2.build_conversion_funnel_metrics({"site_funnel": ops_hq_founder.read_funnel(get_supabase(), days)})}


@app.get("/ops-hq/circle/signals")
def get_hq_reward_signals(admin_payload: dict = Depends(require_admin)):
    db = get_supabase()
    people = db.table("users").select("email,created_at").execute().data or []
    return make_json_safe({"success": True, **ops_hq_founder.build_reward_signals(db, people, datetime.now(timezone.utc))})


class FounderInputsRequest(BaseModel):
    monthly_marketing_usd: Optional[float] = None
    monthly_fixed_cost_usd: Optional[float] = None
    cash_usd: Optional[float] = None
    monthly_service_cost_usd: Optional[float] = None


@app.post("/ops-hq/records/{kind}")
def save_founder_record(kind: str, req: Dict[str, Any], admin_payload: dict = Depends(require_admin)):
    """The founder's own notes: goal, risks, campaign trials and market size (ops_hq_records)."""
    db = _effective_db(str(admin_payload.get("sub") or ""))
    try:
        history = ops_hq_v2.state_get(db, ops_hq_v2.HQ_STATE_OWNER, ops_hq_founder.MRR_HISTORY_KEY, {}) if kind == "goal" else None
        return {"success": True, **ops_hq_records.save(db, kind, req, mrr_history=history)}
    except KeyError:
        raise HTTPException(status_code=404, detail="Bu kayıt bulunamadı.")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/ops-hq/inputs")
def save_founder_inputs(req: FounderInputsRequest, admin_payload: dict = Depends(require_admin)):
    """Spend and cash that no connected system knows; without them CAC and runway stay "Veri yok"."""
    try:
        values = ops_hq_founder.clean_inputs(req.model_dump(), datetime.now(timezone.utc))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    durable = ops_hq_v2.state_put(_effective_db(str(admin_payload.get("sub") or "")), ops_hq_v2.HQ_STATE_OWNER, ops_hq_founder.INPUTS_KEY, values)
    return {"success": True, "inputs": values, "durable": durable}


@app.post("/ops-hq/tasks/{task_id}")
def update_ops_hq_task(task_id: str, req: V2HQTaskRequest, admin_payload: dict = Depends(require_admin)):
    try:
        res = ops_hq_v2.approve_hq_task(task_id, req.actor_role, req.status or "", req.feedback or "", db=_effective_db(str(admin_payload.get("sub") or "")))
        return {"success": True, "task": res}
    except KeyError:
        raise HTTPException(status_code=404, detail="Unknown HQ task")
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))


@app.get("/ops-hq/export/review-package")
def export_ops_hq_review(admin_payload: dict = Depends(require_admin)):
    try:
        db = get_supabase()
    except Exception:
        db = None
    snap = ops_hq_v2.build_ops_hq_v2_snapshot(_collect_hq_real_metrics(db), db=db)
    return {"success": True, "markdown": ops_hq_v2.export_hq_review_markdown(snap), "snapshot": snap}


class OpsQaReportRequest(BaseModel):
    run_id: Optional[str] = None
    run_source: str = "github_actions"
    commit_sha: str = ""
    target_url: str = ""
    status: str = "passed"
    summary: Dict[str, Any] = {}
    defects: List[Dict[str, Any]] = []
    screenshots: List[Any] = []


class OpsQaDefectStatusRequest(BaseModel):
    status: str


def _authorize_qa_reader(request: Request) -> None:
    auth_hdr = str(request.headers.get("authorization") or "")
    bearer = auth_hdr[7:].strip() if auth_hdr.lower().startswith("bearer ") else ""
    ingest_key = os.environ.get("OPS_QA_INGEST_KEY", "").strip()
    if ingest_key and bearer and hmac.compare_digest(bearer, ingest_key):
        return
    if not bearer:
        raise HTTPException(status_code=401, detail="Authentication required.")
    try:
        payload = jwt.decode(bearer, JWT_SECRET, algorithms=["HS256"])
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token.")
    admin_emails = get_admin_emails()
    email = (payload.get("sub") or "").lower().strip()
    if not admin_emails or email not in admin_emails:
        raise HTTPException(status_code=403, detail="Admin or QA token authorization required.")


@app.get("/ops-hq/qa")
def get_ops_hq_qa(admin_payload: dict = Depends(require_admin)):
    try:
        db = get_supabase()
    except Exception:
        db = None
    return make_json_safe({"success": True, "qa": ops_hq_v2.list_qa_overview(db)})


@app.get("/ops-hq/qa/latest")
def get_ops_hq_qa_latest(request: Request):
    """Protected, machine-readable QA report & screenshot index for OPS HQ & authorized reviewers."""
    _authorize_qa_reader(request)
    try:
        db = get_supabase()
    except Exception:
        db = None
    overview = ops_hq_v2.list_qa_overview(db)
    latest_run = (overview.get("runs") or [None])[0]
    return make_json_safe({
        "success": True,
        "latest_run": latest_run,
        "open_defects": [d for d in (overview.get("defects") or []) if d.get("status") == "open"],
        "open_defects_count": overview.get("open_defects_count", 0),
    })


@app.post("/ops-hq/qa/report")
def post_ops_hq_qa_report(req: OpsQaReportRequest, request: Request):
    auth_hdr = str(request.headers.get("authorization") or "")
    bearer = auth_hdr[7:].strip() if auth_hdr.lower().startswith("bearer ") else ""
    ingest_key = os.environ.get("OPS_QA_INGEST_KEY", "").strip()
    is_ci = bool(ingest_key and bearer and hmac.compare_digest(bearer, ingest_key))
    if not is_ci:
        if not bearer:
            raise HTTPException(status_code=401, detail="Authentication required.")
        try:
            payload = jwt.decode(bearer, JWT_SECRET, algorithms=["HS256"])
        except Exception:
            raise HTTPException(status_code=401, detail="Invalid token.")
        admin_emails = get_admin_emails()
        email = (payload.get("sub") or "").lower().strip()
        if not admin_emails or email not in admin_emails:
            raise HTTPException(status_code=403, detail="Admin or QA ingest authorization required.")
    try:
        db = get_supabase()
    except Exception:
        db = None
    rec = ops_hq_v2.record_qa_run_and_defects(db, req.model_dump() if hasattr(req, "model_dump") else req.dict())
    return make_json_safe({"success": True, "run": rec})


@app.post("/ops-hq/qa/defects/{defect_id}")
def post_ops_hq_qa_defect(defect_id: str, req: OpsQaDefectStatusRequest, admin_payload: dict = Depends(require_admin)):
    try:
        db = get_supabase()
    except Exception:
        db = None
    try:
        d = ops_hq_v2.update_qa_defect_status(db, defect_id, req.status)
        return make_json_safe({"success": True, "defect": d})
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except KeyError:
        raise HTTPException(status_code=404, detail="Defect not found")


# ─────────────────────────────────────────────
# OPS EXPERIENCE 2.0 ENDPOINTS (UX-201 .. UX-220)
# ─────────────────────────────────────────────

class Exp2AskRequest(BaseModel):
    question: str
    conversation_id: Optional[str] = None
    period_days: int = 30
    lang: str = "en"


class Exp2ActionUpsertRequest(BaseModel):
    id: Optional[str] = None
    category: str = "Profit"
    title: str
    description: str = ""
    evidence_text: str = ""
    suggested_action: str = ""
    impact_score: float = 80
    urgency_score: float = 70
    confidence_score: float = 80
    ease_score: float = 75
    status: str = "New"
    owner: str = "Founder"
    due_date: str = ""
    estimated_impact: str = ""
    actual_outcome: str = ""
    measurement_plan: str = ""
    dismissal_reason: str = ""
    snoozed_until: str = ""
    target_page: str = "insights"
    client_request_id: str = ""
    measurement_source: str = "self_reported"
    verified_measurement: str = ""


class Exp2TimelineRequest(BaseModel):
    event_type: str = "decision"
    title: str
    summary: str = ""
    evidence_text: str = ""
    metric_before: str = ""
    metric_after: str = ""
    verification_status: str = "self_reported"
    event_date: Optional[str] = None


class Exp2PrefsRequest(BaseModel):
    brief_frequency: Optional[str] = None
    timezone_name: Optional[str] = None
    motivation_tone: Optional[str] = None
    onboarding_step: Optional[int] = None
    onboarding_completed: Optional[bool] = None
    pinned_modules_json: Optional[List[str]] = None
    preferred_language: Optional[str] = None
    preferred_theme: Optional[str] = None
    hot_corner_enabled: Optional[bool] = None
    my_ops: Optional[Dict[str, Any]] = None


def _collect_exp2_context_sync(email: str, lang: str = "tr", shop: Optional[str] = None) -> Dict[str, Any]:
    db = _effective_db(email)
    user_name = ""
    shopify_stores: List[Dict[str, Any]] = []
    live_profit: Dict[str, Any] = {"connected": False}
    tax_summary: Dict[str, Any] = {}
    upcoming_dates: List[Dict[str, Any]] = []
    ads_summary: Dict[str, Any] = {}
    ledger_items: List[Dict[str, Any]] = list(ops_hq_v2._MEM_MEMORY.get(f"__ledger::{email}", []))
    sync_error = ""
    if db is not None:
        # A failed read raises (503). Swallowing it told a connected merchant that they had no store, tax or ads.
        users_read = read_pool.submit(lambda: db.table("users").select("name,stores").eq("email", email).limit(1).execute())
        tax_read = read_pool.submit(_load_tax_profile, db, email)
        ads_read = read_pool.submit(lambda: db.table("ad_campaigns_expenses").select("*").eq("user_email", email).order("created_at", desc=True).limit(100).execute())
        ledger_read = read_pool.submit(lambda: db.table("ledger_entries").select("*").eq("user_email", email).order("created_at", desc=True).limit(200).execute())
        try:
            ures = users_read.result()
            urow = (ures.data or [{}])[0] if ures.data else {}
            user_name = str(urow.get("name") or "")
            stores = urow.get("stores") or []
            shopify_stores = [public_store(s) for s in stores if isinstance(s, dict) and s.get("platform") == "shopify"]
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Workspace read failed: {exc}") from exc
        try:
            live_profit = _compute_user_live_profit_sync(db, email, shop, False)
        except Exception as exc:
            logger.exception("Live profit failed: %s", type(exc).__name__)
            sync_error = "live_profit"
        try:
            tprof = tax_read.result()
            if tprof:
                tax_summary = _compute_tax_summary(tprof, lang)
                upcoming_dates = _upcoming_tax_dates(str(tprof.get("country") or "TR"), str(tprof.get("business_type") or "sole"), lang)
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Workspace read failed: {exc}") from exc
        try:
            ares = ads_read.result()
            if ares.data:
                ads_summary = _build_ads_overview(ares.data)
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Workspace read failed: {exc}") from exc
        try:
            lres = ledger_read.result()
            if lres.data is not None:
                ledger_items = [
                    {
                        "id": r.get("id"),
                        "description": r.get("description"),
                        "type": r.get("entry_type"),
                        "amount": float(r.get("amount") or 0),
                        "currency": r.get("currency") or "TRY",
                        "date": r.get("entry_date"),
                    }
                    for r in lres.data
                ]
        except Exception as exc:
            raise ops_hq_v2.DurablePersistenceError(f"Workspace read failed: {exc}") from exc
    return {
        "db": db,
        "user_name": user_name,
        "shopify_stores": shopify_stores,
        "live_profit": live_profit,
        "tax_summary": tax_summary,
        "upcoming_dates": upcoming_dates,
        "ads_summary": ads_summary,
        "ledger_items": ledger_items,
        "sync_error": sync_error,
    }


def _touch_activity(email: str) -> None:
    """Runs on the writer thread, so the answer does not wait for it."""
    if ops_demo.is_demo_email(email):
        return
    try:
        ops_hq_founder.touch_activity(get_supabase(), email)
    except Exception as exc:
        logger.warning("Activity day not stored: %s", type(exc).__name__)


# Plain `def`: these read the database while they build the answer, and FastAPI runs them in a worker thread. As
# `async def` they stopped the whole server, so one merchant's screen waited for another's.
@app.get("/exp2/bundle")
def get_exp2_bundle(lang: str = "en", shop: str = "", payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    _usage_writer.submit(_touch_activity, email)
    with ops_hq_v2.read_ahead(_effective_db(email), email, ops_hq_v2.BUNDLE_TABLES):
        full = _build_exp2_bundle(email, lang)
        if not shop:
            return full
        # One store on screen: its own sales figures. Goals, actions, notes and tax stay those of the whole business.
        one = _build_exp2_bundle(email, lang, shop=shop)
        return {**full, **{k: one[k] for k in ("connected", "currency", "kpis", "monthly_series", "business_mind", "sync_error", "top_product", "refunds", "missing_costs")}, "shop": shop,
                # The sentence above the figures must speak of the same store as the figures.
                "store_headline": ((one["daily_brief"].get("items") or [{}])[0].get("what_happened") or one["daily_brief"].get("headline") or "")}


def _store_facts(lp: Dict[str, Any]) -> Dict[str, Any]:
    """What OPS has read from the open store. A figure that was not read stays None, which the page shows as unknown."""
    if not lp.get("connected"):
        return {}
    low, out = lp.get("critical_stock_skus"), lp.get("out_of_stock_skus")
    return {
        "products": lp.get("catalogue_products"),  # counted like Shopify's own product list
        "cost_items": lp.get("cost_item_count"),
        "estimated_costs": lp.get("estimated_sku_count"),
        "stock_out": out,
        "stock_low": None if low is None or out is None else max(0, int(low) - int(out)),
        "stock_unknown": (lp.get("stock_watch") or {}).get("unknown"),
        "orders": (lp.get("pnl") or {}).get("total_orders", (lp.get("pnl") or {}).get("orders")),  # all that were read, as Shopify counts them
        "customers": (lp.get("ltv_summary") or {}).get("total_unique_customers") if lp.get("customers_auth_ok") else None,
        "read_at": lp.get("freshness_at"),
    }


def _refunds(lp: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    pnl = (lp or {}).get("pnl") or {}
    return {"amount": pnl.get("refunded_amount"), "orders": pnl.get("refunded_orders")} if (lp or {}).get("connected") else None


def _build_exp2_bundle(email: str, lang: str, shop: Optional[str] = None) -> Dict[str, Any]:
    """`shop` limits the sales figures to one store: Shopify Admin shows the store that is open, not the account's first one."""
    ctx = _collect_exp2_context_sync(email, lang, shop) if shop else _collect_exp2_context_sync(email, lang)
    bundle = ops_hq_v2.build_experience_2_bundle(
        ctx["db"],
        email=email,
        user_name=ctx["user_name"],
        live_profit=ctx["live_profit"],
        tax_summary=ctx["tax_summary"],
        ads_summary=ctx["ads_summary"],
        ledger_items=[] if shop else ctx["ledger_items"],  # hand-entered records belong to no store
        shopify_stores=ctx["shopify_stores"],
        upcoming_tax_dates=ctx["upcoming_dates"],
        lang=lang,
        learn=not shop,
    )
    return make_json_safe({"success": True, **bundle, "rights": _rights(email).public(), "top_product": (ctx["live_profit"] or {}).get("top_product"), "refunds": _refunds(ctx["live_profit"]), "missing_costs": (ctx["live_profit"] or {}).get("estimated_sku_count") if ctx["live_profit"].get("connected") else None, "own_ratios": ops_circle.own_ratios(ctx), "sync_error": ctx.get("sync_error", ""), **({"ads_summary": ctx["ads_summary"], "store_facts": _store_facts(ctx["live_profit"])} if shop else {})})


@app.post("/exp2/ask")
def post_exp2_ask(req: Exp2AskRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    q = (req.question or "").strip()
    if len(q) < 2:
        raise HTTPException(status_code=400, detail="Question is too short.")
    ctx = _collect_exp2_context_sync(email, req.lang)
    out = ops_hq_v2.run_ask_ops_turn(
        ctx["db"],
        email=email,
        question=q,
        conversation_id=req.conversation_id,
        period_days=req.period_days,
        live_profit=ctx["live_profit"],
        tax_summary=ctx["tax_summary"],
        ads_summary=ctx["ads_summary"],
        ledger_items=ctx["ledger_items"],
        shopify_stores=ctx["shopify_stores"],
        lang=req.lang,
    )
    return make_json_safe({"success": True, **out})


@app.get("/exp2/insights/{domain}")
def get_exp2_insight(domain: str, lang: str = "en", shop: Optional[str] = None, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    ctx = _collect_exp2_context_sync(email, lang, shop) if shop else _collect_exp2_context_sync(email, lang)
    res = analytics_ie_engine.build_domain_insight_interpretation(
        domain.strip().lower(),
        live_profit=ctx["live_profit"],
        tax_summary=ctx["tax_summary"],
        ads_summary=ctx["ads_summary"],
        ledger_items=ctx["ledger_items"],
        lang=lang,
    )
    return make_json_safe({"success": True, "insight": res})


class ProductPlanRequest(BaseModel):
    sku_key: str
    plan: Dict[str, Any] = {}
    name: str = ""
    id: str = ""


def _product_plan(email: str, req: ProductPlanRequest) -> Dict[str, Any]:
    """Today's side always comes from the account's own figures, never from the request."""
    ctx = _collect_exp2_context_sync(email)
    if ctx.get("sync_error"):
        raise HTTPException(status_code=503, detail="Store figures could not be read")
    lp = ctx["live_profit"] or {}
    sku = next((s for s in lp.get("skus") or [] if str(s.get("sku_key")) == req.sku_key), None)
    if sku is None:
        raise HTTPException(status_code=404, detail="Product not found")
    try:
        return analytics_ie_engine.compute_product_plan(sku, window_days=lp.get("sales_window_days") or 0, currency=lp.get("currency") or "", plan=req.plan)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/exp2/plan")
def post_exp2_plan(req: ProductPlanRequest, payload: dict = Depends(verify_token)):
    """Works a plan out. Nothing is stored, ordered or changed in the store."""
    return make_json_safe({"success": True, "result": _product_plan(payload["sub"].lower().strip(), req)})


@app.get("/exp2/scenarios")
def get_exp2_scenarios(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    items = ops_hq_v2.list_scenarios(_effective_db(email), email)
    if items:
        lp = _collect_exp2_context_sync(email)["live_profit"] or {}
        skus = {str(x.get("sku_key")): x for x in lp.get("skus") or []}
        try:
            today = datetime.now(ZoneInfo(lp.get("time_zone") or "UTC")).date()
        except (KeyError, ValueError):
            today = datetime.now(timezone.utc).date()
        items = [{**x, "outcome": analytics_ie_engine.plan_outcome(x, skus.get(str(x.get("sku_key"))), currency=lp.get("currency") or "", window_days=lp.get("sales_window_days") or 0, today=today)} for x in items]
    return make_json_safe({"success": True, "scenarios": items})


@app.post("/exp2/scenarios")
def post_exp2_scenario(req: ProductPlanRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    res = _product_plan(email, req)
    seen = {"currency": res["currency"], "today_profit": res["today"]["profit"], "planned_profit": res["planned"]["profit"], "planned_units": res["planned"]["units"], "profit_delta": res["profit_delta"]}
    try:
        item = ops_hq_v2.save_scenario(_effective_db(email), email, scenario_id=req.id, name=req.name, sku_key=req.sku_key, title=res["title"] or "", plan=res["plan"], seen=seen)
    except KeyError:
        raise HTTPException(status_code=404, detail="Scenario not found")
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
    return make_json_safe({"success": True, "scenario": item, "result": res})


@app.delete("/exp2/scenarios/{scenario_id}")
def delete_exp2_scenario(scenario_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    try:
        ops_hq_v2.delete_scenario(_effective_db(email), email, scenario_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Scenario not found")
    return {"success": True, "deleted": scenario_id}


class FixedCostRequest(BaseModel):
    name: str
    amount: float
    every: str = "month"
    id: str = ""


def _profit_statement(email: str) -> Dict[str, Any]:
    ctx = _collect_exp2_context_sync(email)
    if ctx.get("sync_error"):
        raise HTTPException(status_code=503, detail="Store figures could not be read")
    items = ops_hq_v2.list_fixed_costs(ctx["db"], email)
    return {"statement": analytics_ie_engine.build_profit_statement(ctx["live_profit"], items), "fixed_costs": items}


@app.get("/exp2/profit-statement")
def get_exp2_profit_statement(payload: dict = Depends(verify_token)):
    return make_json_safe({"success": True, **_profit_statement(payload["sub"].lower().strip())})


@app.get("/exp2/order-report")
def get_exp2_order_report(show: str = "all", page: int = 1, size: int = order_report.PAGE, payload: dict = Depends(verify_token)):
    """The orders behind the profit statement. Holds order numbers and amounts, nothing about a buyer."""
    email = payload["sub"].lower().strip()
    rows: List[Dict[str, Any]] = []
    try:
        live = _compute_user_live_profit_sync(_effective_db(email), email, None, False, order_rows=rows)
    except Exception as exc:
        logger.exception("Order report failed: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Store figures could not be read")
    return make_json_safe({"success": True, "report": order_report.build(rows, live, show=show, page=page, size=size)})


@app.post("/exp2/fixed-costs")
def post_exp2_fixed_cost(req: FixedCostRequest, payload: dict = Depends(verify_token)):
    """The amount is in the store's own currency, so the statement never mixes two."""
    email = payload["sub"].lower().strip()
    before = _profit_statement(email)["statement"]
    if not before["available"]:
        raise HTTPException(status_code=409, detail="Connect a store first")
    try:
        ops_hq_v2.save_fixed_cost(_effective_db(email), email, name=req.name, amount=req.amount, every=req.every, currency=before["currency"], cost_id=req.id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Fixed cost not found")
    except ValueError as e:
        raise HTTPException(status_code=409 if str(e) == "fixed_cost_limit" else 400, detail=str(e))
    return make_json_safe({"success": True, **_profit_statement(email)})


@app.delete("/exp2/fixed-costs/{cost_id}")
def delete_exp2_fixed_cost(cost_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    try:
        ops_hq_v2.delete_fixed_cost(_effective_db(email), email, cost_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Fixed cost not found")
    return make_json_safe({"success": True, **_profit_statement(email)})


def _supply(email: str) -> Dict[str, Any]:
    ctx = _collect_exp2_context_sync(email)
    if ctx.get("sync_error"):
        raise HTTPException(status_code=503, detail="Store figures could not be read")
    state = supply_plan.load(ctx["db"], email)
    return {"supply": state, "plan": supply_plan.build(ctx["live_profit"] or {}, state)}


def _supply_change(email: str, change: Callable[[Any, str], Any]) -> Dict[str, Any]:
    """Amounts are in the store's own currency, taken from its figures and never from the request."""
    lp = _collect_exp2_context_sync(email)["live_profit"] or {}
    if not lp.get("connected"):
        raise HTTPException(status_code=409, detail="Connect a store first")
    try:
        change(_effective_db(email), str(lp.get("currency") or ""))
    except KeyError:
        raise HTTPException(status_code=404, detail="Supplier not found")
    except ValueError as e:
        raise HTTPException(status_code=409 if str(e).endswith("_limit") else 400, detail=str(e))
    return make_json_safe({"success": True, **_supply(email)})


@app.get("/exp2/supply")
def get_exp2_supply(payload: dict = Depends(verify_token)):
    return make_json_safe({"success": True, **_supply(payload["sub"].lower().strip())})


@app.post("/exp2/supply/suppliers")
def post_exp2_supplier(req: Dict[str, Any], payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return _supply_change(email, lambda db, currency: supply_plan.save_supplier(db, email, req, currency))


@app.delete("/exp2/supply/suppliers/{supplier_id}")
def delete_exp2_supplier(supplier_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return _supply_change(email, lambda db, _: supply_plan.delete_supplier(db, email, supplier_id))


@app.post("/exp2/supply/products")
def post_exp2_supply_product(req: Dict[str, Any], payload: dict = Depends(verify_token)):
    email, key = payload["sub"].lower().strip(), str(req.get("sku_key") or "")
    lp = _collect_exp2_context_sync(email)["live_profit"] or {}
    if not any(str(s.get("sku_key")) == key for s in lp.get("skus") or []):
        raise HTTPException(status_code=404, detail="Product not found")
    return _supply_change(email, lambda db, _: supply_plan.save_product(db, email, key, req, datetime.now(timezone.utc).date()))


@app.post("/exp2/supply/settings")
def post_exp2_supply_settings(req: Dict[str, Any], payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return _supply_change(email, lambda db, currency: supply_plan.save_settings(db, email, req, currency))


@app.post("/exp2/actions")
def post_exp2_action(req: Exp2ActionUpsertRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        item = ops_hq_v2.upsert_action_item_extended(
            db, email, req.model_dump(exclude_unset=True), context=_measurement_context(email, req.status),
        )
        return make_json_safe({"success": True, "action": item})
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/exp2/timeline")
def get_exp2_timeline(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    ctx = _collect_exp2_context_sync(email)
    entries = ops_hq_v2.list_growth_timeline(ctx["db"], email, live_profit=ctx["live_profit"])
    return make_json_safe({"success": True, "entries": entries})


@app.post("/exp2/timeline")
def post_exp2_timeline(req: Exp2TimelineRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    entry = ops_hq_v2.add_growth_timeline_entry(db, email, req.model_dump() if hasattr(req, "model_dump") else req.dict())
    return make_json_safe({"success": True, "entry": entry})


@app.delete("/exp2/timeline/{entry_id}")
def delete_exp2_timeline(entry_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    ops_hq_v2.delete_growth_timeline_entry(db, email, entry_id)
    return {"success": True, "deleted": entry_id}


class LogoRequest(BaseModel):
    data: str = Field("", max_length=140_000)


@app.get("/exp2/logo")
def get_exp2_logo(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return ops_hq_v2.get_logo(_effective_db(email), email)


@app.put("/exp2/logo")
def put_exp2_logo(req: LogoRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    try:
        return {"success": True, "my_ops": ops_hq_v2.save_logo(_effective_db(email), email, req.data)}
    except ValueError as e:
        raise HTTPException(status_code=413 if str(e) == "logo_size" else 415, detail=str(e))


@app.delete("/exp2/logo")
def delete_exp2_logo(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    return {"success": True, "my_ops": ops_hq_v2.remove_logo(_effective_db(email), email)}


@app.post("/exp2/preferences")
def post_exp2_preferences(req: Exp2PrefsRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    updates = req.model_dump(exclude_none=True) if hasattr(req, "model_dump") else req.dict(exclude_none=True)
    layout = updates.pop("my_ops", None)
    # What the business is called and which notices are quiet belong to everybody; how the panel is arranged comes with a package.
    if (set(layout or {}) - {"name", "muted", "focus"} or "pinned_modules_json" in updates) and not _rights(email).has("layout"):
        raise PlanRequired("layout", req.preferred_language or "tr")
    mine = ops_hq_v2.update_my_ops(db, email, layout) if layout else ops_hq_v2.get_my_ops(db, email)
    prefs = ops_hq_v2.update_notification_prefs(db, email, updates) if updates or not layout else ops_hq_v2.get_notification_prefs(db, email)
    return make_json_safe({"success": True, "preferences": {**prefs, "my_ops": mine}})


# ─────────────────────────────────────────────
# SAĞLIK KONTROLÜ
# ─────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "service": "OPS Intelligence API", "version": "2.0.0"}


@lru_cache(maxsize=1)
def _read_release_manifest() -> Dict[str, Any]:
    """Built from the files this process runs, so it cannot describe another release."""
    from scripts.generate_release_manifest import build_manifest
    return build_manifest()


class V2JournalNoteRequest(BaseModel):
    id: Optional[str] = None
    title: Optional[str] = None
    body: Optional[str] = None
    category: Optional[str] = None
    target_date: Optional[str] = None
    target_time: Optional[str] = None
    timezone_name: Optional[str] = None
    reminder_at: Optional[str] = None
    recurrence: Optional[str] = None
    reminder_completed: Optional[bool] = None
    pinned: Optional[bool] = None
    allow_ai_context: Optional[bool] = None
    linked_entity_type: Optional[str] = None
    linked_entity_id: Optional[str] = None
    linked_entity_label: Optional[str] = None
    client_request_id: Optional[str] = None


class V2JournalCompleteRequest(BaseModel):
    completed: bool = True


class V2JournalPromoteRequest(BaseModel):
    target: str = "action"


@app.get("/v2/coo/journal")
def get_v2_coo_journal_endpoint(
    date_from: str = "",
    date_to: str = "",
    category: str = "",
    q: str = "",
    payload: dict = Depends(verify_token),
):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    notes = ops_hq_v2.list_journal_notes(db, email, date_from=date_from, date_to=date_to, category=category, q=q, limit=5000)
    rems = ops_hq_v2.get_journal_due_reminders(notes)
    comparisons = ops_hq_v2.compare_journal_decisions_with_outcomes(notes)
    if comparisons and db is not None:  # without a decision to compare, nobody needs the store's figures
        try:
            live_profit = _compute_user_live_profit_sync(db, email, None, False)
        except Exception:
            live_profit = {}
        comparisons = ops_hq_v2.compare_journal_decisions_with_outcomes(notes, live_profit=live_profit)
    return make_json_safe({"success": True, "notes": notes, "due_reminders": rems, "decision_comparisons": comparisons})


@app.post("/v2/coo/journal")
def upsert_v2_coo_journal_endpoint(req: V2JournalNoteRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        raw = req.model_dump(exclude_unset=True, exclude_none=True) if hasattr(req, "model_dump") else req.dict(exclude_unset=True, exclude_none=True)
        item = ops_hq_v2.upsert_journal_note(db, email, raw)
        return make_json_safe({"success": True, "note": item})
    except KeyError:
        raise HTTPException(status_code=404, detail="Journal note not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/v2/coo/journal/{note_id}")
def delete_v2_coo_journal_endpoint(note_id: str, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        ops_hq_v2.delete_journal_note(db, email, note_id)
        return {"success": True, "deleted": note_id}
    except KeyError:
        raise HTTPException(status_code=404, detail="Journal note not found")


@app.post("/v2/coo/journal/{note_id}/complete-reminder")
def complete_v2_coo_journal_reminder_endpoint(note_id: str, req: V2JournalCompleteRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        item = ops_hq_v2.complete_journal_reminder(db, email, note_id, completed=req.completed)
        return make_json_safe({"success": True, "note": item})
    except KeyError:
        raise HTTPException(status_code=404, detail="Journal note not found")


@app.post("/v2/coo/journal/{note_id}/promote")
def promote_v2_coo_journal_endpoint(note_id: str, req: V2JournalPromoteRequest, payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    db = _effective_db(email)
    try:
        res = ops_hq_v2.promote_journal_note(db, email, note_id, target=req.target)
        return make_json_safe({"success": True, **res})
    except KeyError:
        raise HTTPException(status_code=404, detail="Journal note not found")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


MAX_DEMO_STARTS_PER_HOUR = 20


@app.post("/demo/session")
def create_demo_session_endpoint(request: Request):
    """Start a demo. The visitor's own demo token resumes the same workspace; an address alone proves nothing."""
    demo_email = ops_demo.current_demo_email.get()
    resumed = bool(demo_email)
    if not resumed:
        caller = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[0].strip()
        if not ops_hq_v2.take_usage_slots(_limits_db(), [(f"demo:{caller}", MAX_DEMO_STARTS_PER_HOUR)]):
            raise HTTPException(status_code=429, detail="Kısa sürede çok fazla demo başlatıldı. Lütfen biraz sonra tekrar deneyin.", headers={"Retry-After": "600"})
        demo_email = ops_demo.new_demo_email()
        ops_demo.reader_language(demo_email, _request_lang(request.scope))
        ops_demo.flush(demo_email)
        _purge_expired_demos()
    name = ops_demo.db_for(demo_email).table("users").select("name").execute().data[0]["name"]
    if not resumed:
        name = ops_demo.in_reader_language(name, _request_lang(request.scope))  # the token that names the visitor comes with this answer
    return {
        "success": True, "demo": True, "resumed": resumed, "token": create_token(demo_email, "scale"),
        "user": {"email": demo_email, "name": name, "plan": "demo", "is_demo": True, "is_admin": False},
    }


@app.post("/demo/reset")
def reset_demo_session_endpoint(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    if not ops_demo.is_demo_email(email):
        raise HTTPException(status_code=403, detail="Reset is available only inside the isolated Demo workspace.")
    lang = ops_demo.reader_language(email)
    ops_demo.seed_demo_workspace(email, reset=True)
    ops_demo.reader_language(email, lang)
    return {"success": True, "demo": True, "reset": True, "demo_email": email}


@app.get("/demo/hq-preview")
def get_demo_hq_preview_endpoint(payload: dict = Depends(verify_token)):
    email = payload["sub"].lower().strip()
    is_admin = email in get_admin_emails()
    if not ops_demo.is_demo_email(email) and not is_admin:
        raise HTTPException(status_code=403, detail="HQ Demo preview is available in Demo or Admin sessions only.")
    snap = ops_hq_v2.build_ops_hq_v2_snapshot({
        "real_merchants_count": 1,
        "connected_stores_count": 1,
        "demo_workspace_isolated": True,
        "circle_active_contributors": 2,
        "circle_opt_in_count": 1,
    })
    return make_json_safe({"success": True, "is_demo": True, "notice": "Synthetic Demo HQ Preview — real merchant rows and secrets excluded.", "ops_hq": snap})


class CircleSlide(BaseModel):
    title: str = ""
    text: str = ""


class CirclePostCreateRequest(BaseModel):
    title: str = ""
    body: str = ""
    kind: str = ""
    sector: str = ""
    tag: str = "Genel"
    slides: List[CircleSlide] = []
    challenge_id: str = ""
    metric_badge: str = ""
    verified_key: str = ""
    hide_financials: Optional[bool] = None


class CirclePostReactRequest(BaseModel):
    action: str = "like"
    on: Optional[bool] = None


class CirclePostCommentRequest(BaseModel):
    body: str
    parent_id: str = ""


class CircleCommentReactRequest(BaseModel):
    on: Optional[bool] = None


class CircleAcceptRequest(BaseModel):
    comment_id: str


class CircleStepRequest(BaseModel):
    step: str
    text: str = ""


class CircleProfileUpdateRequest(BaseModel):
    display_name: Optional[str] = None
    sector: Optional[str] = None
    bio: Optional[str] = None
    hide_financials: Optional[bool] = None
    challenge_opt_in: Optional[bool] = None
    discoverable: Optional[bool] = None
    show_achievements: Optional[bool] = None
    toggle_follow: Optional[str] = None
    toggle_sector: Optional[str] = None
    toggle_challenge_id: Optional[str] = None


class CirclePostReportRequest(BaseModel):
    reason: str = ""


class CircleModerationRequest(BaseModel):
    target_type: str
    target_id: str
    decision: str
    note: str = ""


class CircleAppealDecisionRequest(BaseModel):
    appeal_id: str
    decision: str
    note: str = ""


class CircleReverseRequest(BaseModel):
    note: str = ""


def _circle_caller(payload: dict, lang: str) -> tuple:
    email = payload["sub"].lower().strip()
    return _effective_db(email), email, {"lang": lang, "is_demo": ops_demo.is_demo_email(email)}


def _circle_json(body: Dict[str, Any], opts: Dict[str, Any]) -> Any:
    return make_json_safe(ops_circle.in_language(body, opts["lang"], opts["is_demo"]))


@app.get("/v2/circle")
def get_v2_circle_endpoint(tab: str = "feed", sector: str = "", topic: str = "", before: str = "", lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, **ops_circle.get_circle_bundle(db, email, tab=tab, sector=sector, topic=topic, before=before[:40], **opts)}, opts)


@app.get("/v2/circle/wins")
def get_v2_circle_wins_endpoint(payload: dict = Depends(verify_token)):
    """Results OPS can verify for this member, shown to them alone until they choose to share one."""
    db, email, _ = _circle_caller(payload, "tr")
    context = _collect_exp2_context_sync(email)
    now = {c["id"]: ops_circle._challenge_figure(c, context) for c in ops_circle.CIRCLE_CHALLENGES}
    return make_json_safe({"success": True, "wins": ops_circle.verified_wins(db, email, context), "challenge_now": now})


@app.get("/v2/circle/compare")
def get_v2_circle_compare_endpoint(industry: Optional[str] = None, own: int = 1, payload: dict = Depends(verify_token)):
    """Sector comparison for one member. Looking stores nothing and shares nothing; only the consent call does.

    `own=0`: the page already holds this shop's ratios from /exp2/bundle, so the profit statement is not worked out again."""
    db, email, _ = _circle_caller(payload, "tr")
    bench = _build_benchmark_response(db, email, industry=industry, fallback_industry=ops_circle.industry_of(db, email))
    mine = ops_circle.own_ratios(_collect_exp2_context_sync(email) if own else None)
    mine["values"].update({k: v for k, v in bench["verified_metrics"].items() if k in mine["values"]})
    return make_json_safe({"success": True, "compare": ops_circle.compare_view(bench, mine)})


@app.get("/v2/circle/members/{handle}")
def get_v2_circle_member_endpoint(handle: str, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "member": ops_circle.get_member(db, email, handle, **opts)}, opts)


@app.get("/v2/circle/posts/{post_id}")
def get_v2_circle_post_endpoint(post_id: str, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "post": ops_circle.get_circle_post(db, email, post_id, **opts)}, opts)


@app.post("/v2/circle/posts")
def create_v2_circle_post_endpoint(req: CirclePostCreateRequest, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    post = ops_circle.create_circle_post(db, email, req.model_dump(), context=lambda: _collect_exp2_context_sync(email), **opts)
    return _circle_json({"success": True, "post": post}, opts)


@app.post("/v2/circle/posts/{post_id}/react")
def react_v2_circle_post_endpoint(post_id: str, req: CirclePostReactRequest, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "post": ops_circle.react_circle_post(db, email, post_id, req.action, on=req.on, **opts)}, opts)


@app.post("/v2/circle/posts/{post_id}/accept")
def accept_v2_circle_answer_endpoint(post_id: str, req: CircleAcceptRequest, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    result = ops_circle.accept_circle_answer(db, email, post_id, req.comment_id, **opts)
    ops_hq_v2.record_circle_telemetry("qa_accepted", email, task_id=post_id, credits=result["reward"])
    return _circle_json({"success": True, **result}, opts)


@app.post("/v2/circle/posts/{post_id}/report")
def report_v2_circle_post_endpoint(post_id: str, req: CirclePostReportRequest, payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    ops_circle.check_report(db, email, "post", post_id)
    return _store_moderation_report(email, "post", post_id, req.reason)


@app.delete("/v2/circle/posts/{post_id}")
def delete_v2_circle_post_endpoint(post_id: str, payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    ops_circle.delete_circle_post(db, email, post_id)
    return {"success": True}


@app.post("/v2/circle/posts/{post_id}/comment")
def comment_v2_circle_post_endpoint(post_id: str, req: CirclePostCommentRequest, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "post": ops_circle.comment_circle_post(db, email, post_id, req.body, parent_id=req.parent_id, **opts)}, opts)


@app.post("/v2/circle/comments/{comment_id}/helpful")
def helpful_v2_circle_comment_endpoint(comment_id: str, req: CircleCommentReactRequest, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "post": ops_circle.react_circle_comment(db, email, comment_id, on=req.on, **opts)}, opts)


@app.post("/v2/circle/comments/{comment_id}/report")
def report_v2_circle_comment_endpoint(comment_id: str, req: CirclePostReportRequest, payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    ops_circle.check_report(db, email, "comment", comment_id)
    return _store_moderation_report(email, "comment", comment_id, req.reason)


@app.delete("/v2/circle/comments/{comment_id}")
def delete_v2_circle_comment_endpoint(comment_id: str, lang: str = "tr", payload: dict = Depends(verify_token)):
    db, email, opts = _circle_caller(payload, lang)
    return _circle_json({"success": True, "post": ops_circle.delete_circle_comment(db, email, comment_id, **opts)}, opts)


@app.post("/v2/circle/profile")
def update_v2_circle_profile_endpoint(req: CircleProfileUpdateRequest, payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    prof = ops_circle.update_circle_profile(db, email, req.model_dump(exclude_none=True), context=lambda: _collect_exp2_context_sync(email))
    return make_json_safe({"success": True, "profile": prof})


@app.post("/v2/circle/challenges/{challenge_id}/step")
def step_v2_circle_challenge_endpoint(challenge_id: str, req: CircleStepRequest, payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    return make_json_safe({"success": True, "challenge": ops_circle.save_challenge_step(db, email, challenge_id, req.step, req.text)})


@app.post("/v2/circle/notifications/read")
def read_v2_circle_notifications_endpoint(payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    ops_circle.mark_notifications_read(db, email)
    return {"success": True}


@app.delete("/v2/circle/me")
def leave_v2_circle_endpoint(payload: dict = Depends(verify_token)):
    db, email, _ = _circle_caller(payload, "tr")
    ops_circle.leave_circle(db, email)
    return {"success": True}


@app.get("/ops-hq/circle/queue")
def hq_circle_queue_endpoint(admin_payload: dict = Depends(require_admin)):
    return make_json_safe({"success": True, **ops_circle.hq_queue(_effective_db(admin_payload["sub"]))})


@app.post("/ops-hq/circle/moderate")
def hq_circle_moderate_endpoint(req: CircleModerationRequest, admin_payload: dict = Depends(require_admin)):
    db = _effective_db(admin_payload["sub"])
    return {"success": True, **ops_circle.moderate(db, admin_payload["sub"], req.target_type, req.target_id, req.decision, req.note)}


@app.post("/ops-hq/circle/appeal")
def hq_circle_appeal_endpoint(req: CircleAppealDecisionRequest, admin_payload: dict = Depends(require_admin)):
    db = _effective_db(admin_payload["sub"])
    return {"success": True, **ops_circle.decide_appeal(db, admin_payload["sub"], req.appeal_id, req.decision, req.note)}


@app.post("/ops-hq/circle/rewards/{ledger_id}/reverse")
def hq_circle_reverse_endpoint(ledger_id: str, req: CircleReverseRequest, admin_payload: dict = Depends(require_admin)):
    db = _effective_db(admin_payload["sub"])
    return {"success": True, **ops_circle.reverse_reward(db, ledger_id, admin_payload["sub"], req.note)}


@app.get("/version")
def version():
    m = _read_release_manifest()
    return {
        "service": m.get("service", "ops-intelligence"),
        "release_version": m.get("release_version", "2.0.0"),
        "commit_sha": m.get("commit_sha", "unknown"),
        "short_sha": m.get("short_sha", "unknown"),
        "branch": m.get("branch", "unknown"),
        "rollback_target": m.get("rollback_target", "unknown"),
    }


@app.get("/release-manifest")
def release_manifest():
    return make_json_safe(_read_release_manifest())


@app.get("/health")
def health():
    v = version()
    return {"status": "healthy", "timestamp": datetime.now().isoformat(), "commit_sha": v["commit_sha"], "short_sha": v["short_sha"]}
