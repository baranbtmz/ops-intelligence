"""Automated tests for OPS HQ Quality Control endpoints & secret redaction."""
from fastapi.testclient import TestClient
import main
import ops_hq_v2


def test_qa_endpoints_enforce_auth_and_redact_pii(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"admin@example.com"})
    monkeypatch.setenv("OPS_QA_INGEST_KEY", "test-ci-ingest-secret")
    ops_hq_v2._MEM_QA_RUNS.clear()
    ops_hq_v2._MEM_QA_DEFECTS.clear()

    c = TestClient(main.app)

    # Unauthenticated access rejected
    assert c.get("/ops-hq/qa").status_code in (401, 403)
    assert c.post("/ops-hq/qa/report", json={"status": "passed"}).status_code in (401, 403)

    # Wrong bearer rejected
    assert c.post("/ops-hq/qa/report", headers={"Authorization": "Bearer wrong"}, json={"status": "passed"}).status_code in (401, 403)

    # Valid CI ingest key persists sanitized defect without leaking email or JWT
    r = c.post(
        "/ops-hq/qa/report",
        headers={"Authorization": "Bearer test-ci-ingest-secret"},
        json={
            "run_source": "github_actions",
            "commit_sha": "abc1234",
            "target_url": "https://opsintelligence.org",
            "status": "failed",
            "summary": {"screens_checked": 20},
            "defects": [
                {
                    "defect_key": "overflow_mobile",
                    "category": "responsive",
                    "severity": "high",
                    "title": "Mobile overflow for user@secret.com",
                    "detail": "Token Bearer eyJhbGciOiJIUzI1NiJ9.abc.def leaked",
                    "screen_id": "UX-201",
                }
            ],
            "screenshots": ["00_public_index.png", "UX-201_overview.png"],
        },
    )
    assert r.status_code == 200

    # Protected ChatGPT/CI latest QA summary endpoint works with CI key or Admin JWT (rejected without)
    assert c.get("/ops-hq/qa/latest").status_code in (401, 403)
    latest_ci = c.get("/ops-hq/qa/latest", headers={"Authorization": "Bearer test-ci-ingest-secret"})
    assert latest_ci.status_code == 200
    assert latest_ci.json()["latest_run"]["screenshots"] == ["00_public_index.png", "UX-201_overview.png"]

    # Admin reads OPS HQ QA report cleanly with secrets/PII scrubbed
    adm_tok = main.create_token("admin@example.com", "scale")
    qa = c.get("/ops-hq/qa", headers={"Authorization": f"Bearer {adm_tok}"})
    assert qa.status_code == 200
    body = qa.json()["qa"]
    assert body["open_defects_count"] == 1
    d = body["defects"][0]
    assert "user@secret.com" not in str(d)
    assert "eyJhbGciOiJIUzI1NiJ9" not in str(d)
    assert "[EMAIL_REDACTED]" in d["title"]
    assert "[JWT_REDACTED]" in d["detail"] or "[REDACTED]" in d["detail"]

    # Admin can mark defect resolved
    res = c.post(
        f"/ops-hq/qa/defects/{d['id']}",
        headers={"Authorization": f"Bearer {adm_tok}"},
        json={"status": "resolved"},
    )
    assert res.status_code == 200
    assert res.json()["defect"]["status"] == "resolved"


def test_conversion_funnel_telemetry_and_hq_rates(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: None)
    monkeypatch.setattr(main, "get_admin_emails", lambda: {"admin@example.com"})
    for bucket in ops_hq_v2._MEM_FUNNEL_SESSIONS.values():
        bucket.clear()

    c = TestClient(main.app)
    assert c.post("/telemetry/funnel", json={"event": "invalid_event", "session_id": "s1"}).status_code == 400

    # Deduplicate same session id cleanly
    for _ in range(2):
        assert c.post("/telemetry/funnel", json={"event": "homepage_visit", "session_id": "s1"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "homepage_visit", "session_id": "s2"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "demo_interaction", "session_id": "s1"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "pricing_view", "session_id": "s1"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "homepage_to_register_click", "session_id": "s1"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "auth_register_view", "session_id": "s1"}).status_code == 200
    assert c.post("/telemetry/funnel", json={"event": "register_completed", "session_id": "s1"}).status_code == 200

    adm_tok = main.create_token("admin@example.com", "scale")
    ov = c.get("/ops-hq/overview", headers={"Authorization": f"Bearer {adm_tok}"})
    assert ov.status_code == 200
    funnel = ov.json()["ops_hq"]["conversion_funnel"]
    rates = funnel["rates_pct"]
    assert rates["homepage_to_register"] == 50.0
    assert rates["demo_interaction"] == 50.0
    assert rates["pricing_view"] == 50.0
    assert rates["register_completion"] == 100.0
    # Real account denominator unavailable when no DB -> null, never fabricated
    assert rates["paid_conversion"] is None
