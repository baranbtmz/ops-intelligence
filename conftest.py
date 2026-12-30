import pytest

import ad_daily
import fx_rates


@pytest.fixture(autouse=True)
def _no_live_ad_calls(monkeypatch):
    """Connect tests fake the campaign report only; the daily report must not reach the real platforms from a test."""
    import main

    monkeypatch.setattr(main, "_sync_ad_daily", lambda *a, **k: False)
    monkeypatch.setattr(main, "_ad_account_info", lambda *a, **k: {"currency": "USD", "time_zone": "UTC"})
    ad_daily._last_try.clear()


@pytest.fixture(autouse=True)
def _no_live_rates(monkeypatch):
    def offline(*a):
        raise RuntimeError("no network in tests")

    monkeypatch.setattr(fx_rates, "_fetch", offline)
    fx_rates._series.clear()
