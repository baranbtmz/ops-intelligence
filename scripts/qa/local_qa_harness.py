"""
Isolated QA local test server for work-independent Playwright verification.
Supports realistic UI login (#ops-form-login) with an ephemeral non-production
reviewer account and synthetic commerce telemetry — zero real customer PII.
"""
import http.server
import os
import secrets
import socketserver
import sys
import threading

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
os.environ.setdefault("JWT_SECRET", "ops-qa-isolated-local-secret-minimum-32-bytes")
sys.path.insert(0, REPO_DIR)

import main
import ops_hq_v2
import uvicorn

QA_REVIEWER_EMAIL = os.environ.get("OPS_REVIEWER_EMAIL") or "qa-reviewer@ops-verify.local"
QA_REVIEWER_PASSWORD = os.environ.get("OPS_REVIEWER_PASSWORD") or "OpsQaLocalPass!2026"
QA_INGEST_KEY = os.environ.get("OPS_QA_INGEST_KEY") or "qa-local-ingest-key"
os.environ.setdefault("OPS_QA_INGEST_KEY", QA_INGEST_KEY)

SYNTH_LIVE_PROFIT = {
    "connected": True,
    "shop_domain": "qa-sandbox-store.myshopify.com",
    "currency": "TRY",
    "data_source": "live",
    "freshness_at": "2026-12-23T00:00:00Z",
    "customers_auth_ok": True,
    "pnl": {"orders": 142, "net_sales": 184250.0, "net_profit": 62410.0, "net_margin_pct": 33.9},
    "estimated_sku_count": 2,
    "critical_stock_skus": 2,
    "out_of_stock_skus": 1,
    "skus": [
        {"sku": "QA-SERUM-30", "title": "QA Serum 30ml", "net_sales": 82400, "revenue": 82400, "margin_pct": 44.5},
        {"sku": "QA-CREAM-50", "title": "QA Night Cream", "net_sales": 54100, "revenue": 54100, "margin_pct": 31.2},
        {"sku": "QA-TONER-100", "title": "QA Mist Toner", "net_sales": 47750, "revenue": 47750, "margin_pct": 21.8},
    ],
    "customers": [{"email": f"cust{i}@example.test", "orders_count": 2 if i % 2 == 0 else 1, "total_spent": 1200} for i in range(18)],
    "demand_forecast": {"daily_actuals": [{"date": f"2026-12-{d:02d}", "revenue": 5000 + d * 180} for d in range(1, 21)]},
}

main._collect_exp2_context_sync = lambda email: {
    "db": None,
    "user_name": "Reviewer",
    "shopify_stores": [{"platform": "shopify", "status": "connected", "domain": "qa-sandbox-store.myshopify.com", "needs_reauth": False, "connection_health_pct": 100}],
    "live_profit": SYNTH_LIVE_PROFIT,
    "tax_summary": {"profile": {"country": "TR", "currency": "TRY", "reserve_saved": 14000}, "calculations": {"estimated_tax_due": 22500, "reserve_gap": 8500}},
    "upcoming_dates": [{"title": "KDV-1 Beyannamesi", "kind": "vat", "due_date": "2026-12-28", "days_left": 5}],
    "ads_summary": {"total_spend": 31200, "roas": 3.4, "channels": [{"channel": "meta", "spend": 21000}, {"channel": "google", "spend": 10200}]},
    "ledger_items": [
        {"id": "qa-l1", "description": "QA Shipping Expense", "type": "expense", "amount": 9400, "currency": "TRY", "date": "2026-12-18"},
    ],
}

# Clean isolated non-Supabase stub so legacy endpoints (/profit/overview, /marketplaces/status, /tax/overview, etc.) return 200 OK
from types import SimpleNamespace


class _QaDbQuery:
    def __init__(self, table_name: str):
        self.table_name = table_name
        self._email = None

    def select(self, *a, **kw): return self
    def insert(self, *a, **kw): return self
    def upsert(self, *a, **kw): return self
    def update(self, *a, **kw): return self
    def delete(self, *a, **kw): return self
    def eq(self, col, val):
        if col in ("email", "user_email"):
            self._email = val
        return self
    def order(self, *a, **kw): return self
    def limit(self, *a, **kw): return self

    def execute(self):
        if self.table_name == "users":
            return SimpleNamespace(data=[{
                "email": QA_REVIEWER_EMAIL,
                "name": "QA Reviewer",
                "plan": "growth",
                "stores": [{"platform": "shopify", "status": "connected", "domain": "qa-sandbox-store.myshopify.com", "needs_reauth": False}],
            }])
        return SimpleNamespace(data=[])


class _QaDbStub:
    def table(self, name: str):
        return _QaDbQuery(name)


main.get_supabase = lambda: _QaDbStub()
main._compute_user_live_profit_sync = lambda *a, **kw: SYNTH_LIVE_PROFIT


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
    if body.email.strip().lower() != QA_REVIEWER_EMAIL.lower() or body.password != QA_REVIEWER_PASSWORD:
        from fastapi import HTTPException
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    tok = main.create_token(QA_REVIEWER_EMAIL, "growth")
    user = {"email": QA_REVIEWER_EMAIL, "name": "QA Reviewer", "plan": "growth", "is_admin": False, "stores": []}
    return {"token": tok, "user": user}

# Force our /auth/login handler to the front of routes
main.app.router.routes.insert(0, main.app.router.routes.pop())

@main.app.get("/auth/me")
def qa_isolated_me():
    user = {"email": QA_REVIEWER_EMAIL, "name": "QA Reviewer", "plan": "growth", "is_admin": False, "stores": [{"platform": "shopify", "status": "connected", "domain": "qa-sandbox-store.myshopify.com", "needs_reauth": False}]}
    return {"user": user, **user}

main.app.router.routes.insert(0, main.app.router.routes.pop())


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=REPO_DIR, **kwargs)

    def log_message(self, format, *args):
        pass


def start_static():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", 18441), QuietHandler) as httpd:
        httpd.serve_forever()


if __name__ == "__main__":
    t = threading.Thread(target=start_static, daemon=True)
    t.start()
    uvicorn.run(main.app, host="127.0.0.1", port=18442, log_level="warning")
