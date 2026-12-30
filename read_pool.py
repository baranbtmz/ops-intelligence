"""Threads for independent reads that one request needs together (database rows, store pages).

Submit only calls that end by themselves. A call that submits to this pool and waits for the result can block the
pool when every thread does the same."""
from __future__ import annotations

import threading
from concurrent.futures import Future, ThreadPoolExecutor
from contextvars import copy_context
from typing import Any, Callable, Dict, Hashable

# Below the database client's limit of 30 connections, so other requests still find one.
_POOL = ThreadPoolExecutor(max_workers=20, thread_name_prefix="read")


def submit(fn: Callable[..., Any], *args: Any) -> Future:
    """Run fn in the caller's context: a demo request must keep reading its own workspace."""
    return _POOL.submit(copy_context().run, fn, *args)


class SingleFlight:
    """Callers that ask for the same key while it is being fetched share one fetch, its result or its error."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._running: Dict[Hashable, Future] = {}

    def run(self, key: Hashable, fn: Callable[[], Any]) -> Any:
        with self._lock:
            running = self._running.get(key)
            if running is None:
                mine: Future = Future()
                self._running[key] = mine
        if running is not None:
            return running.result()
        try:
            result = fn()
        except BaseException as exc:
            self._done(key)
            mine.set_exception(exc)
            raise
        self._done(key)
        mine.set_result(result)
        return result

    def _done(self, key: Hashable) -> None:
        with self._lock:
            self._running.pop(key, None)
