"""Which step a running analysis has reached, so a wait of half a minute shows what is really happening.

Only names of steps are kept, in this process, for the account and the click that started it; nothing about the store.
A step is reported when its work has started, never by a clock. Unknown stays unknown."""
from __future__ import annotations

import contextlib
import contextvars
import threading
import time
from typing import Any, Dict, Iterator, Optional, Tuple

STEPS = {"shop_read": "read", "ai": "write", "extra": "finish"}
KEEP_SECONDS = 600
_running: Dict[Tuple[str, str], Tuple[str, float]] = {}
_lock = threading.Lock()
_mine: contextvars.ContextVar[Optional[Tuple[str, str]]] = contextvars.ContextVar("analysis_run", default=None)


@contextlib.contextmanager
def run(email: str, request_id: Optional[str]) -> Iterator[None]:
    """Everything timed inside belongs to this click. Without an id from the page nothing is kept."""
    key = (email.lower().strip(), str(request_id)[:80]) if request_id else None
    token = _mine.set(key)
    try:
        yield
    finally:
        _mine.reset(token)
        if key:
            with _lock:
                _running.pop(key, None)


def reached(stage: str) -> None:
    key = _mine.get()
    if not key or stage not in STEPS:
        return
    now = time.monotonic()
    with _lock:
        for old in [k for k, (_, at) in _running.items() if now - at > KEEP_SECONDS]:
            del _running[old]
        _running[key] = (STEPS[stage], now)


def of(email: str, request_id: str) -> Dict[str, Any]:
    with _lock:
        found = _running.get((email.lower().strip(), str(request_id)[:80]))
    return {"step": found[0] if found else None}
