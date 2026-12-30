from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import jwt
from fastapi.testclient import TestClient

import main


def _token(email: str) -> str:
    return jwt.encode(
        {"sub": email, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        main.JWT_SECRET,
        algorithm=main.JWT_ALGORITHM,
    )


class _MemTable:
    def __init__(self, rows):
        self._rows = rows
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col, val):
        self._filters.append((col, val))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def _matches(self, row):
        for c, v in self._filters:
            if row.get(c) != v and str(row.get(c)) != str(v):
                return False
        return True

    def execute(self):
        matched = [r for r in self._rows if self._matches(r)]
        if self._op == "insert":
            rec = dict(self._payload)
            rec.setdefault("id", len(self._rows) + 1)
            self._rows.append(rec)
            return SimpleNamespace(data=[rec])
        if self._op == "update":
            out = []
            for r in matched:
                r.update(self._payload)
                out.append(dict(r))
            return SimpleNamespace(data=out)
        return SimpleNamespace(data=[dict(r) for r in matched])


class _AdminFakeDB:
    def __init__(self):
        self.tables = {
            "users": [
                {
                    "id": 1,
                    "email": "founder@opsintelligence.org",
                    "name": "Baran",
                    "plan": "scale",
                    "is_active": True,
                    "analyses_this_month": 5,
                    "bonus_analyses": 10,
                    "stores": [],
                },
                {
                    "id": 2,
                    "email": "merchant@example.com",
                    "name": "Merchant Co",
                    "plan": "growth",
                    "is_active": True,
                    "analyses_this_month": 12,
                    "bonus_analyses": 3,
                    "stores": [
                        {
                            "platform": "shopify",
                            "status": "connected",
                            "shop_domain": "demo.myshopify.com",
                            "access_token": "shpat_secret_never_leak",
                        }
                    ],
                },
                {
                    "id": 3,
                    "email": "free@example.com",
                    "name": "Free User",
                    "plan": "free",
                    "is_active": True,
                    "analyses_this_month": 1,
                    "bonus_analyses": 0,
                    "stores": [],
                },
            ],
            "marketplace_connections": [
                {
                    "id": "mp-1",
                    "user_email": "merchant@example.com",
                    "channel": "trendyol",
                    "store_label": "Trendyol TR",
                    "store_identifier": "123456",
                    "region": "TR",
                    "currency": "TRY",
                    "status": "connected",
                    "last_orders_count": 42,
                    "last_products_count": 18,
                    "last_error": "",
                    "last_synced_at": "2026-12-13T10:00:00Z",
                    "created_at": "2026-12-01T10:00:00Z",
                }
            ],
            "daily_digest_settings": [
                {"user_email": "merchant@example.com", "recipient_email": "", "enabled": True}
            ],
            "refund_requests": [],
            "feedback_submissions": [
                {
                    "id": 9,
                    "user_email": "merchant@example.com",
                    "user_name": "Merchant Co",
                    "kind": "feedback",
                    "category": "feature",
                    "title": "Harika pazaryeri",
                    "message": "Trendyol çok hızlı çalışıyor",
                    "bonus_awarded": 0,
                    "created_at": "2026-12-12T08:00:00Z",
                }
            ],
        }

    def table(self, name):
        return _MemTable(self.tables.setdefault(name, []))


def test_admin_customers_requires_admin_and_returns_marketplaces_and_system(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-secret-key-must-not-leak")
    db = _AdminFakeDB()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    monkeypatch.setattr(main, "_fetch_stripe_subscriptions_by_email", lambda: {})

    client = TestClient(main.app)

    non_admin = client.get("/admin/customers", headers={"Authorization": f"Bearer {_token('merchant@example.com')}"})
    assert non_admin.status_code == 403

    res = client.get("/admin/customers", headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"})
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["connected_marketplaces"] == 1
    assert body["summary"]["marketplace_breakdown"]["trendyol"] == 1
    assert body["system"]["openai_configured"] is True
    assert body["system"]["active_digests"] == 1
    assert "sk-secret-key-must-not-leak" not in res.text
    assert "shpat_secret_never_leak" not in res.text
    merchant = next(c for c in body["customers"] if c["email"] == "merchant@example.com")
    assert merchant["bonus_analyses"] == 3
    assert len(merchant["marketplaces"]) == 1

    # @example.com accounts are test accounts: they are listed, but never counted as customers or revenue.
    pulse = body["founder_pulse"]
    assert pulse["accounts"] == {"real": 0, "test": 2, "demo": 0, "internal": 1}
    assert pulse["revenue"]["mrr_usd"] == 0
    assert pulse["forecast"]["ready"] is False and pulse["forecast"]["horizons"] == []
    assert len(pulse["levers"]) == 3


def test_admin_manage_bonus_delta_name_and_quota(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    db = _AdminFakeDB()
    monkeypatch.setattr(main, "get_supabase", lambda: db)

    client = TestClient(main.app)
    res = client.post(
        "/admin/customers/manage",
        headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"},
        json={"email": "merchant@example.com", "plan": "scale", "bonus_delta": 25, "name": "VIP Merchant", "reset_analyses": True},
    )
    assert res.status_code == 200
    updates = res.json()["updates"]
    assert updates["plan"] == "scale"
    assert updates["bonus_analyses"] == 28
    assert updates["name"] == "VIP Merchant"
    assert updates["analyses_this_month"] == 0
    for _ in range(2):
        twice = client.post("/admin/customers/manage", headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"}, json={"email": "merchant@example.com", "bonus_delta": 10, "request_id": "one-click"})
        assert twice.status_code == 200 and twice.json()["updates"]["bonus_analyses"] == 38


def test_admin_notify_escapes_html_and_targets_paid_segment(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    db = _AdminFakeDB()
    monkeypatch.setattr(main, "get_supabase", lambda: db)

    sent_emails = []

    async def fake_send_email(to_email, subject, html_body):
        sent_emails.append((to_email, subject, html_body))
        return True

    monkeypatch.setattr(main, "send_email", fake_send_email)

    client = TestClient(main.app)
    res = client.post(
        "/admin/customers/notify",
        headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"},
        json={
            "segment": "paid",
            "subject": "Duyuru <script>alert(1)</script>",
            "message": "Merhaba\n<img src=x onerror=alert(2)>",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["targeted"] == 2  # scale + growth, excludes free
    assert data["sent"] == 2
    assert all("<script>" not in item[2] and "&lt;script&gt;" in item[2] for item in sent_emails)
    assert all("<img src=x" not in item[2] and "&lt;img src=x" in item[2] for item in sent_emails)


def test_admin_feedback_award_and_digest_trigger(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "founder@opsintelligence.org")
    db = _AdminFakeDB()
    monkeypatch.setattr(main, "get_supabase", lambda: db)
    db.tables["feedback_submissions"] = [{"id": 9, "user_email": "merchant@example.com", "kind": "feedback"}]

    async def fake_digest(_db, user_email, recipient_override="", settings_row=None):
        return {"email_sent": True, "user_email": user_email}

    monkeypatch.setattr(main, "_send_digest_for_email", fake_digest)

    client = TestClient(main.app)

    unauth = client.post(
        "/admin/feedback/award",
        headers={"Authorization": f"Bearer {_token('merchant@example.com')}"},
        json={"feedback_id": 9, "email": "merchant@example.com", "bonus_amount": 5},
    )
    assert unauth.status_code == 403

    award = client.post(
        "/admin/feedback/award",
        headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"},
        json={"feedback_id": 9, "email": "merchant@example.com", "bonus_amount": 15},
    )
    assert award.status_code == 200
    assert award.json()["bonus_awarded"] == 15 and award.json()["total_bonus"] == 18
    founder = {"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"}
    again = client.post("/admin/feedback/award", headers=founder, json={"feedback_id": 9, "email": "merchant@example.com", "bonus_amount": 15})
    assert again.status_code == 409  # one gift per feedback, also after a double click
    wrong = client.post("/admin/feedback/award", headers=founder, json={"feedback_id": 9, "email": "free@example.com", "bonus_amount": 15})
    assert wrong.status_code == 404
    assert [u["bonus_analyses"] for u in db.tables["users"][1:]] == [18, 0]
    assert db.tables["feedback_submissions"][0]["bonus_awarded"] == 15

    dig = client.post(
        "/admin/digests/trigger",
        headers={"Authorization": f"Bearer {_token('founder@opsintelligence.org')}"},
    )
    assert dig.status_code == 200
    assert dig.json()["enabled_users"] == 1
    assert dig.json()["sent"] == 1
