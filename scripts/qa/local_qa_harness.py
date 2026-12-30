"""
Isolated QA local test server for work-independent Playwright verification.
Supports realistic UI login (#ops-form-login) with an ephemeral non-production
reviewer account and synthetic commerce telemetry — zero real customer PII.
"""
import asyncio
import http.server
import os
import secrets
import socketserver
import sys
import threading
import urllib.error
import urllib.request

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if not os.environ.get("JWT_SECRET"):
    os.environ["JWT_SECRET"] = "ops-qa-isolated-local-secret-minimum-32-bytes"
sys.path.insert(0, REPO_DIR)

import main
import ops_demo
import ops_hq_v2
import tempfile
import uvicorn
from scripts.qa import hq_seed
from scripts.qa.sqlite_supabase_db import SQLiteSupabaseDB

QA_REVIEWER_EMAIL = os.environ.get("OPS_REVIEWER_EMAIL") or "qa-reviewer@ops-verify.local"
QA_DURABILITY_EMAIL = "qa-durability@ops-verify.local"
QA_DESIGN_EMAIL = "qa-design@ops-verify.local"  # own account: the design spec switches the theme while others run
STATIC_PORT = int(os.environ.get("OPS_QA_STATIC_PORT") or 18441)
API_PORT = int(os.environ.get("OPS_QA_API_PORT") or 18442)
QA_SHOP = "qa-sandbox-store.myshopify.com"
QA_REVIEWER_PASSWORD = os.environ.get("OPS_REVIEWER_PASSWORD") or "OpsQaLocalPass!2026"
QA_INGEST_KEY = os.environ.get("OPS_QA_INGEST_KEY") or "qa-local-ingest-key"
# CI exports an empty string when the secret is absent; setdefault() would keep it and the API
# would answer 401 to the key the Playwright spec sends (root cause of #16).
os.environ["OPS_QA_INGEST_KEY"] = QA_INGEST_KEY

_QA_DB_FILE = os.path.join(tempfile.gettempdir(), f"ops_local_qa_harness{API_PORT if API_PORT != 18442 else ''}.sqlite3")
if os.path.exists(_QA_DB_FILE):
    try:
        os.remove(_QA_DB_FILE)
    except OSError:
        pass
QA_DB = SQLiteSupabaseDB(_QA_DB_FILE)
main._real_supabase = lambda: QA_DB

# Founder panel: what the server answers for a company with no customers and no Stripe key, taken before anything is seeded.
QA_FOUNDER_EMAIL = "qa-founder@ops-verify.local"
os.environ["ADMIN_EMAILS"] = QA_FOUNDER_EMAIL
HQ_EMPTY = asyncio.run(main.admin_list_customers({"sub": QA_FOUNDER_EMAIL}))

# Every spec is the same visitor here, so the hourly demo ceiling would refuse the last ones. test_exp24_demo.py tests the ceiling.
main.MAX_DEMO_STARTS_PER_HOUR = 1000

# The reviewer owns a connected store whose orders are generated. Everything after the Shopify download is
# the production code path: figures, field names and rounding are the product's own, not a hand-written fixture.
_REAL_SHOPIFY_FRAMES = main._get_live_shopify_dfs
main._get_live_shopify_dfs = lambda email, shop_domain, *a, **kw: (*ops_demo.sample_frames("shopify"), "") if shop_domain == QA_SHOP else _REAL_SHOPIFY_FRAMES(email, shop_domain, *a, **kw)

# The subscription check calls Shopify; the sandbox store does not exist there.
main.sync_user_shopify_billing = lambda email, user_row=None, force=False: user_row

# Opening OPS inside Shopify: session tokens are signed with this made-up secret and checked by the real code; only calls to Shopify are answered here.
main.SHOPIFY_API_KEY, main.SHOPIFY_API_SECRET = "qa-shopify-key", "qa-shopify-secret-not-a-real-one-32b"
main.refresh_shopify_store = lambda email, store: store
main.sync_shopify_active_subscription = lambda email, shop, token: "growth"


def _qa_token_exchange(shop, id_token):
    claims = main.verify_shopify_session_token(main.HTTPAuthorizationCredentials(scheme="Bearer", credentials=id_token))
    if claims["shop"] != shop:
        raise main.HTTPException(status_code=401, detail="Shopify session token shop mismatch.")
    return {"email": QA_REVIEWER_EMAIL.lower()}


main.exchange_shopify_id_token = _qa_token_exchange

for _qa_mail, _qa_name in ((QA_REVIEWER_EMAIL, "QA Reviewer"), (QA_DURABILITY_EMAIL, "QA Durability"), (QA_DESIGN_EMAIL, "QA Design")):
    _qa_mail = _qa_mail.lower()
    _seed = ops_demo._seed_tables(_qa_mail)
    QA_DB.table("users").insert({
        "email": _qa_mail, "name": _qa_name, "plan": "growth",
        "stores": [{**_seed["users"][0]["stores"][0], "domain": QA_SHOP, "is_demo": False, "scope": main.SHOPIFY_SCOPES}],
    }).execute()
    for _table in ("profit_sku_configs", "ad_campaigns_expenses", "tax_profiles", "ledger_entries"):
        for _row in _seed[_table]:
            _row = {k: v for k, v in _row.items() if k != "id"} if _table != "ledger_entries" else {**_row, "id": f"{_qa_name}-{_row['id']}"}
            QA_DB.table(_table).insert(_row).execute()


main._fetch_stripe_subscriptions_by_email = hq_seed.seed(QA_DB, QA_FOUNDER_EMAIL)


@main.app.get("/qa/hq-empty")
def qa_hq_empty():
    return HQ_EMPTY


@main.app.get("/api/fx")
def qa_fx_rates():
    return {"base": "TRY", "rates": {"TRY": 1.0, "USD": 0.0285, "EUR": 0.0265}, "source": "qa_harness"}


# Clean isolated reviewer login & profile override (does not touch Supabase)
from pydantic import BaseModel

class _LoginBody(BaseModel):
    email: str
    password: str

# Replace existing route handlers safely via FastAPI middleware / priority route registration
@main.app.post("/auth/login")
def qa_isolated_login(body: _LoginBody):
    em = body.email.strip().lower()
    if em not in (QA_REVIEWER_EMAIL.lower(), QA_DURABILITY_EMAIL, QA_DESIGN_EMAIL, QA_FOUNDER_EMAIL) or body.password != QA_REVIEWER_PASSWORD:
        from fastapi import HTTPException
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    tok = main.create_token(em, "growth")
    user = {"email": em, "name": "QA Reviewer", "plan": "growth", "is_admin": False, "stores": []}
    return {"token": tok, "user": user}

# Force our /auth/login handler to the front of routes
main.app.router.routes.insert(0, main.app.router.routes.pop())

_ORIG_AUTH_ME = main.me


@main.app.get("/auth/me")
def qa_isolated_me(payload: dict = main.Depends(main.verify_read_or_owner_token)):
    # Answer for the identity in the token: a fixed reviewer here hid demo/tenant mix-ups.
    em = str(payload.get("sub") or "").lower()
    if em not in (QA_REVIEWER_EMAIL.lower(), QA_DURABILITY_EMAIL, QA_DESIGN_EMAIL):
        return _ORIG_AUTH_ME(payload)
    user = {"email": em, "name": "QA Reviewer", "plan": "growth", "is_admin": False, "stores": [{"platform": "shopify", "status": "connected", "domain": "qa-sandbox-store.myshopify.com", "needs_reauth": False}]}
    return {"user": user, **user}

main.app.router.routes.insert(0, main.app.router.routes.pop())

if os.environ.get("OPS_QA_PERF"):
    from scripts.perf import slow_world
    slow_world.install(main, ops_demo, QA_DB, QA_SHOP, QA_REVIEWER_EMAIL.lower(), QA_REVIEWER_PASSWORD, _REAL_SHOPIFY_FRAMES, (qa_isolated_login, qa_isolated_me))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_DIR, **kwargs)

    def log_message(self, format, *args):
        pass

    # Same rule as _redirects on the live site: /api/* goes to the API.
    def _proxy_api(self):
        size = int(self.headers.get("Content-Length") or 0)
        headers = {k: v for k, v in self.headers.items() if k.lower() in ("authorization", "content-type", "accept")}
        req = urllib.request.Request(f"http://127.0.0.1:{API_PORT}" + self.path, method=self.command, headers=headers,
                                     data=self.rfile.read(size) if size else None)
        try:
            res = urllib.request.urlopen(req, timeout=30)
        except urllib.error.HTTPError as err:
            res = err
        body = res.read()
        self.send_response(res.status if hasattr(res, "status") else res.code)
        self.send_header("Content-Type", res.headers.get("Content-Type", "application/json"))
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        return self._proxy_api() if self.path.startswith("/api/") else super().do_GET()

    def do_POST(self):
        return self._proxy_api() if self.path.startswith("/api/") else self.send_error(405)


def start_static():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    socketserver.ThreadingTCPServer.daemon_threads = True
    with socketserver.ThreadingTCPServer(("127.0.0.1", STATIC_PORT), QuietHandler) as httpd:
        httpd.serve_forever()


if __name__ == "__main__":
    from scripts.generate_release_manifest import main as write_release_manifest
    write_release_manifest()
    t = threading.Thread(target=start_static, daemon=True)
    t.start()
    # The default closes an idle connection after 5 s, sometimes just as a test reuses it (ECONNRESET).
    uvicorn.run(main.app, host="127.0.0.1", port=API_PORT, log_level="warning", timeout_keep_alive=75)
