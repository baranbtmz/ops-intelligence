import pytest

import ad_daily


@pytest.fixture(autouse=True)
def _no_live_ad_calls(monkeypatch):
    """Connect tests fake the campaign report only; the daily report must not reach the real platforms from a test."""
    import main

    monkeypatch.setattr(main, "_sync_ad_daily", lambda *a, **k: False)
    ad_daily._last_try.clear()
