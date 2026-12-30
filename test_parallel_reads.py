"""Speed must not change answers: shared downloads, reads that travel together, and tenant isolation (issues #15, #16)."""
import inspect
import threading
import time
from concurrent.futures import wait

import pandas as pd
import pytest

import main
import ops_demo
import ops_hq_v2
import read_pool


def _together(n, fn):
    out, threads = [None] * n, []

    def call(i):
        try:
            out[i] = fn(i)
        except Exception as exc:
            out[i] = exc

    for i in range(n):
        threads.append(threading.Thread(target=call, args=(i,)))
        threads[-1].start()
    for t in threads:
        t.join(10)
    return out


@pytest.fixture
def shop(monkeypatch):
    calls = []

    def pipeline(config, allow_partial=True):
        calls.append((config.shop_domain, config.access_token))
        time.sleep(0.15)
        if config.access_token == "bad":
            raise RuntimeError("refused")
        return {"orders_df": pd.DataFrame([{"order_id": config.access_token}]), "products_df": pd.DataFrame()}

    monkeypatch.setattr(main, "run_shopify_live_pipeline", pipeline)
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()
    yield calls
    main._LIVE_SHOPIFY_PROFIT_CACHE.clear()


def test_simultaneous_requests_share_one_store_download(shop):
    res = _together(5, lambda _i: main._get_live_shopify_dfs("a@example.com", "a.myshopify.com", "tok"))
    assert len(shop) == 1
    assert all(r[0]["order_id"][0] == "tok" for r in res)


def test_two_accounts_never_share_a_download(shop):
    res = _together(4, lambda i: main._get_live_shopify_dfs(f"user{i}@example.com", "same.myshopify.com", f"tok{i}"))
    assert len(shop) == 4
    assert [r[0]["order_id"][0] for r in res] == ["tok0", "tok1", "tok2", "tok3"]


def test_a_new_token_and_a_manual_refresh_start_their_own_download(shop):
    _together(3, lambda i: main._get_live_shopify_dfs("a@example.com", "a.myshopify.com", ["old", "new", "new"][i], force_refresh=i == 2))
    assert sorted(t for _, t in shop) == ["new", "new", "old"]


def test_a_failed_download_is_reported_to_everyone_and_not_kept(shop):
    res = _together(3, lambda _i: main._get_live_shopify_dfs("a@example.com", "a.myshopify.com", "bad"))
    assert len(shop) == 1 and all(r == (None, None, "refused") for r in res)
    main._get_live_shopify_dfs("a@example.com", "a.myshopify.com", "bad")
    assert len(shop) == 2


def test_single_flight_passes_the_error_on_and_recovers():
    flight = read_pool.SingleFlight()

    def fail():
        time.sleep(0.05)
        raise ValueError("x")

    assert all(isinstance(r, ValueError) for r in _together(3, lambda _i: flight.run("k", fail)))
    assert flight.run("k", lambda: 7) == 7


def test_pool_reads_keep_the_demo_workspace_of_the_request():
    token = ops_demo.current_demo_email.set("visitor@ops-demo.local")
    try:
        assert read_pool.submit(ops_demo.current_demo_email.get).result() == "visitor@ops-demo.local"
    finally:
        ops_demo.current_demo_email.reset(token)
    assert read_pool.submit(ops_demo.current_demo_email.get).result() == ""


class _SlowDb:
    """Counts reads and answers each table with one row that names the account that asked."""

    def __init__(self, delay=0.05, fail=""):
        self.delay, self.fail, self.reads = delay, fail, []

    def table(self, name):
        db = self

        class Query:
            def select(self, *_a): return self

            def eq(self, _c, value):
                self.email = value
                return self

            def execute(self):
                db.reads.append(name)
                time.sleep(db.delay)
                if name == db.fail:
                    raise RuntimeError("down")
                return type("R", (), {"data": [{"id": name, "user_email": self.email}]})()

        return Query()


def test_read_ahead_sends_the_reads_together_and_uses_each_once():
    db = _SlowDb(delay=0.1)
    started = time.perf_counter()
    with ops_hq_v2.read_ahead(db, "a@example.com", ops_hq_v2.BUNDLE_TABLES):
        for table in ops_hq_v2.BUNDLE_TABLES:
            assert ops_hq_v2._safe_db_select(db, table, "a@example.com")[0]["id"] == table
        assert time.perf_counter() - started < 0.4  # seven in a row take 0.7 s
        assert len(db.reads) == 7
        # After a write the row must come from the database again.
        ops_hq_v2._safe_db_select(db, "ops_actions", "a@example.com")
        assert len(db.reads) == 8


def test_read_ahead_never_answers_another_account_and_ends_with_the_request():
    db = _SlowDb(delay=0)
    with ops_hq_v2.read_ahead(db, "a@example.com", ["ops_actions"]):
        assert ops_hq_v2._safe_db_select(db, "ops_actions", "b@example.com")[0]["user_email"] == "b@example.com"
        # Nobody uses the read sent ahead for a@; let it land first, or a slow runner counts it as a later read.
        wait(ops_hq_v2._read_ahead.get().values(), timeout=5)
    reads = len(db.reads)
    assert reads == 2
    assert ops_hq_v2._safe_db_select(db, "ops_actions", "a@example.com")[0]["user_email"] == "a@example.com"
    assert len(db.reads) == reads + 1


def test_read_ahead_still_reports_a_failed_read():
    db = _SlowDb(delay=0, fail="ops_actions")
    with ops_hq_v2.read_ahead(db, "a@example.com", ["ops_actions"]):
        with pytest.raises(ops_hq_v2.DurablePersistenceError):
            ops_hq_v2._safe_db_select(db, "ops_actions", "a@example.com")


@pytest.mark.parametrize("name", [
    "get_exp2_bundle", "post_exp2_ask", "get_exp2_insight", "get_exp2_timeline", "get_v2_coo_state_endpoint", "get_v2_coo_journal_endpoint",
])
def test_endpoints_that_read_the_database_do_not_run_on_the_event_loop(name):
    assert not inspect.iscoroutinefunction(getattr(main, name))


def test_a_valid_store_token_is_not_read_again(monkeypatch):
    monkeypatch.setattr(main, "get_supabase", lambda: pytest.fail("read again"))
    store = {"domain": "a.myshopify.com", "access_token": "t", "token_expires_at": time.time() + 3600}
    assert main.refresh_shopify_store("a@example.com", store) is store
