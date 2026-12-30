"""2.4.2 package 04, the rest: alerts by topic and in the reader's language, and the owner's own logo."""
import base64
from datetime import date, timedelta

import main
import ops_automation_helpers as oah
import ops_hq_v2
from test_exp24_persistence import A, B, _hdr, _layout, _restart, _save, env  # noqa: F401

PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"synthetic" * 5).decode()
SKU = {"sku": "S1", "title": "Mug", "net_margin_pct": 40.0, "net_profit": 500.0, "return_rate_pct": 0.0, "inventory": 80, "units_sold": 10, "reorder_status": "ok"}


def alerts(skus=(), ads=(), **kw):
    return oah.compute_live_alerts({"currency": "EUR", "skus": list(skus), **kw.pop("data", {})}, list(ads), **kw)


def test_an_unknown_figure_raises_no_alert():
    unknown = {**SKU, "net_margin_pct": None, "net_profit": None, "inventory": None, "reorder_status": "unknown"}
    assert alerts([unknown], [{"channel": "meta", "spend": 900, "revenue": None, "clicks": 90}])["alerts"] == []
    assumed = {"title": "Mug", "sku": "S1", "mode": "simulated_cross", "best_channel": "etsy", "margin_gap_pct": 20.0}
    assert alerts(data={"channel_arbitrage": [assumed]})["alerts"] == []
    assert [a["kind"] for a in alerts(data={"channel_arbitrage": [{**assumed, "mode": "live_multi"}]})["alerts"]] == ["arbitrage"]


def test_every_kind_of_alert_speaks_the_readers_language():
    due = (date.today() + timedelta(days=1)).isoformat()
    skus = [{**SKU, "net_profit": -1250.0, "net_margin_pct": -12.5}, {**SKU, "sku": "S2", "return_rate_pct": 15.0}, {**SKU, "sku": "S3", "net_margin_pct": 9.5, "inventory": 0}, {**SKU, "sku": "S4", "inventory": 3, "days_of_stock_left": 4}]
    ads = [{"id": "1", "campaign_name": "Spring", "spend": 1000, "revenue": 500, "clicks": 50, "currency": "EUR"}, {"id": "2", "campaign_name": "Spring", "spend": 1000, "revenue": 400, "clicks": 50}]
    text = {}
    for lang in ("tr", "en", "de"):
        got = alerts(skus, ads, tax_dates=[{"due_date": due, "title": "VAT"}], lang=lang)
        assert sorted(a["kind"] for a in got["alerts"]) == ["high_returns", "low_margin", "low_roas", "profit_bleed", "stock_critical", "stock_critical", "tax_due"]
        assert [a["severity"] for a in got["alerts"]][:3] == ["critical"] * 3 and got["counts"]["total"] == 7
        text[lang] = oah.format_alerts_digest_text(got, lang)
    assert "%-12,5" in text["tr"] and "-1,250 EUR" in text["en"] and "-12.5%" in text["en"] and "-1.250 EUR" in text["de"] and "1 day left" in text["en"]
    for lang in ("en", "de"):
        assert not set("ğışİĞŞ") & set(text[lang]) and "stok" not in text[lang].lower()


def test_a_muted_topic_is_silent_but_counted(env, monkeypatch):
    client, db, _ = env
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", lambda *a, **k: {"currency": "EUR", "skus": [{**SKU, "net_profit": -5.0, "inventory": 2}]})
    live = lambda who: client.get("/alerts/live?lang=en", headers=_hdr(who)).json()
    assert {a["topic"] for a in live(A)["alerts"]} == {"profit", "stock"} and live(A)["hidden"] == 0
    assert _save(client, A, muted=["stock", "weather"]).status_code == 200
    _restart()
    assert _layout(client, A)["muted"] == ["stock"]
    assert [a["topic"] for a in live(A)["alerts"]] == ["profit"] and live(A)["hidden"] == 1 and live(A)["counts"]["total"] == 1
    assert live(B)["hidden"] == 0
    sent = client.post("/alerts/dispatch?lang=de", headers=_hdr(A), json={}).json()
    assert "Mug" in sent["preview_text"] and "Restbestand" not in sent["preview_text"] and "1 weitere" in sent["preview_text"]


def test_no_tax_profile_means_no_tax_date_is_claimed(env, monkeypatch):
    client, db, _ = env
    monkeypatch.setattr(main, "_compute_user_live_profit_sync", lambda *a, **k: {})
    monkeypatch.setattr(main, "_upcoming_tax_dates", lambda country, kind, lang: [{"due_date": date.today().isoformat(), "title": f"{country}-{kind}-{lang}"}])
    assert client.get("/alerts/live", headers=_hdr(A)).json()["alerts"] == []
    db.table("tax_profiles").insert({"user_email": A, "country": "DE", "business_type": "gmbh"}).execute()
    assert "DE-gmbh-de" in client.get("/alerts/live?lang=de", headers=_hdr(A)).json()["alerts"][0]["title"]


def test_the_logo_is_kept_for_its_owner_only_and_can_be_removed(env):
    client, _, _ = env
    assert client.put("/exp2/logo", json={"data": PNG}).status_code in (401, 403)
    _save(client, A, name="Atölye")
    mine = client.put("/exp2/logo", headers=_hdr(A), json={"data": PNG}).json()["my_ops"]
    _restart()
    got = client.get("/exp2/logo", headers=_hdr(A)).json()
    assert got == {"mark": mine["logo"], "data": PNG} and _layout(client, A)["logo"] == mine["logo"] and _layout(client, A)["name"] == "Atölye"
    assert client.get("/exp2/logo", headers=_hdr(B)).json() == {"mark": "", "data": ""}
    assert _save(client, A, reset=True).json()["preferences"]["my_ops"]["logo"] == mine["logo"]
    assert _save(client, A, logo="0" * 16).json()["preferences"]["my_ops"]["logo"] == mine["logo"]  # only a picture sets it
    assert client.delete("/exp2/logo", headers=_hdr(A)).json()["my_ops"]["logo"] == ""
    assert client.get("/exp2/logo", headers=_hdr(A)).json() == {"mark": "", "data": ""}


def test_only_a_small_real_picture_is_accepted(env):
    client, _, _ = env
    enc = lambda kind, raw: f"data:{kind};base64," + base64.b64encode(raw).decode()
    put = lambda data: client.put("/exp2/logo", headers=_hdr(A), json={"data": data}).status_code
    for bad in ("", "https://example.com/a.png", enc("image/svg+xml", b"<svg onload='x'/>"), enc("image/png", b"<script>"), enc("image/webp", b"RIFF0000WAVE"), PNG + '"onerror="x'):
        assert put(bad) == 415
    assert put(enc("image/png", b"\x89PNG\r\n\x1a\n" + b"0" * ops_hq_v2.LOGO_MAX)) == 413
    assert put("x" * 150_000) == 422
    assert client.get("/exp2/logo", headers=_hdr(A)).json()["data"] == ""
