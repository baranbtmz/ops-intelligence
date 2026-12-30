"""Tiered, change-aware parallel test runner for OPS Intelligence.

Separates fast smoke/critical checks, targeted module tests, and nightly full visual regression
without ever skipping authentication, data-security/tenant isolation, billing, or durability checks.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import inspect
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import traceback
import types
from typing import Dict, List, Set

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if REPO_DIR not in sys.path:
    sys.path.insert(0, REPO_DIR)

# Mandatory critical safety gates: NEVER skipped in any tier
CRITICAL_PYTHON_SUITES = [
    "test_release_traceability.py",
    "test_shopify_review_billing.py",
    "test_audit_002_durability.py",
    "test_audit_002_action_goal_evidence.py",
    "test_v2_ops_trust_and_enhancements.py",
    "test_auth_config.py",
    "test_payment_safety.py",
    "test_cancellation.py",
]

ALL_PYTHON_SUITES = CRITICAL_PYTHON_SUITES + [
    "test_experience_2_0.py",
    "test_experience_2_3_living.py",
    "test_experience_2_4.py",
    "test_audit_002_ask_and_analytics.py",
    "test_ops_qa_integration.py",
    "test_phase_regression_restored.py",
    "test_admin_controls.py",
    "test_ops_hq_founder.py",
    "test_app_store_compliance.py",
]

MODULE_TEST_MAP = {
    "analytics_ie_engine.py": ["test_experience_2_0.py", "test_experience_2_3_living.py", "test_experience_2_4.py", "test_audit_002_ask_and_analytics.py"],
    "ops_demo.py": ["test_experience_2_4.py"],
    "ops_hq_v2.py": ["test_experience_2_0.py", "test_experience_2_3_living.py", "test_experience_2_4.py", "test_audit_002_ask_and_analytics.py", "test_ops_qa_integration.py", "test_phase_regression_restored.py"],
    "main.py": ["test_experience_2_0.py", "test_experience_2_3_living.py", "test_experience_2_4.py", "test_ops_qa_integration.py", "test_phase_regression_restored.py", "test_admin_controls.py", "test_app_store_compliance.py"],
    "ops_hq_founder.py": ["test_ops_hq_founder.py", "test_admin_controls.py"],
    "admin.html": ["test_ops_hq_founder.py", "test_ops_qa_integration.py", "test_phase_regression_restored.py", "test_admin_controls.py"],
    "app.html": ["test_phase_regression_restored.py", "test_app_store_compliance.py", "test_experience_2_4.py"],
    "ops_circle.py": ["test_ops_circle.py", "test_app_store_compliance.py", "test_exp24_demo.py"],
    "ops-plan.js": ["test_product_plan.py"],
    "ops-circle.js": ["test_ops_circle.py", "test_exp24_demo.py"],
    "index.html": ["test_phase_regression_restored.py", "test_experience_2_4.py", "test_shopify_review_billing.py", "test_v2_ops_trust_and_enhancements.py"],
    "marketing.js": ["test_shopify_review_billing.py"],
    "ops-exp2.js": ["test_phase_regression_restored.py", "test_experience_2_0.py", "test_experience_2_3_living.py", "test_experience_2_4.py"],
    "quick-note.js": ["test_experience_2_3_living.py", "test_experience_2_4.py"],
    "visual-3d.js": ["test_experience_2_3_living.py", "test_phase_regression_restored.py"],
    "design-system.css": ["test_phase_regression_restored.py"],
    "sw.js": ["test_experience_2_4.py"],
    "auth-gate.js": ["test_experience_2_4.py"],
}


def detect_changed_files(base_ref: str) -> List[str]:
    try:
        out = subprocess.check_output(["git", "diff", "--name-only", base_ref], cwd=REPO_DIR, text=True)
        files = [x.strip() for x in out.splitlines() if x.strip()]
        status = subprocess.check_output(["git", "status", "--porcelain"], cwd=REPO_DIR, text=True)
        for line in status.splitlines():
            p = line[3:].strip()
            if p and p not in files:
                files.append(p)
        return files
    except Exception:
        return []


def select_python_suites(tier: str, changed_files: List[str]) -> List[str]:
    if tier in ("full", "nightly"):
        return list(ALL_PYTHON_SUITES)
    selected: Set[str] = set(CRITICAL_PYTHON_SUITES)
    if tier == "targeted":
        if not changed_files:
            return list(ALL_PYTHON_SUITES)
        for f in changed_files:
            base = os.path.basename(f)
            for mod, tests in MODULE_TEST_MAP.items():
                if f == mod or base == mod:
                    selected.update(tests)
    return [t for t in ALL_PYTHON_SUITES if t in selected]


def select_playwright_specs(tier: str, changed_files: List[str]) -> List[str]:
    critical_specs = ["tests/qa/action_save_durability.spec.mjs"]
    if tier in ("full", "nightly"):
        return [
            "tests/qa/action_save_durability.spec.mjs",
            "tests/qa/ops-exp21-design-recovery.spec.mjs",
            "tests/qa/ops-qa.spec.mjs",
            "tests/qa/ops_hq.spec.mjs",
        ]
    if tier == "smoke":
        return critical_specs
    ui_touched = any(
        f.endswith((".html", ".css", ".js", ".mjs"))
        for f in changed_files
    ) or not changed_files
    if ui_touched:
        return [
            "tests/qa/action_save_durability.spec.mjs",
            "tests/qa/ops-exp21-design-recovery.spec.mjs",
            "tests/qa/ops-qa.spec.mjs",
            "tests/qa/ops_hq.spec.mjs",
        ]
    return critical_specs


def _install_minimal_pytest_shim() -> type:
    _UNSET = object()

    class MonkeyPatch:
        def __init__(self) -> None:
            self._undo = []

        def setattr(self, target, name, value=_UNSET):
            if isinstance(target, str):
                val = name if value is _UNSET else value
                parts = target.split(".")
                obj = __import__(parts[0])
                for p in parts[1:-1]:
                    obj = getattr(obj, p)
                name = parts[-1]
                target = obj
                value = val
            old = getattr(target, name, None)
            setattr(target, name, value)
            self._undo.append(("attr", target, name, old))

        def delattr(self, target, name, raising=True):
            if hasattr(target, name):
                old = getattr(target, name)
                delattr(target, name)
                self._undo.append(("attr", target, name, old))
            elif raising:
                raise AttributeError(name)

        def setenv(self, key: str, value: str):
            old = os.environ.get(key)
            os.environ[key] = str(value)
            self._undo.append(("env", key, old))

        def delenv(self, key: str, raising: bool = False):
            if raising and key not in os.environ:
                raise KeyError(key)
            old = os.environ.get(key)
            os.environ.pop(key, None)
            self._undo.append(("env", key, old))

        def undo(self) -> None:
            for item in reversed(self._undo):
                if item[0] == "env":
                    _, key, old = item
                    if old is None:
                        os.environ.pop(key, None)
                    else:
                        os.environ[key] = old
                else:
                    _, target, name, old = item
                    setattr(target, name, old)

    class _Skip(Exception):
        pass

    class _ExcInfo:
        def __init__(self) -> None:
            self.value = None

    def raises(exc, match=None):
        info = _ExcInfo()

        class Ctx:
            def __enter__(self):
                return info

            def __exit__(self, et, ev, tb):
                if et is None:
                    raise AssertionError(f"Expected exception {exc}")
                if not issubclass(et, exc):
                    return False
                info.value = ev
                if match and not re.search(match, str(ev)):
                    raise AssertionError(f"{ev!r} did not match {match!r}")
                return True

        return Ctx()

    class _Mark:
        def parametrize(self, argnames, argvalues):
            names = [x.strip() for x in argnames.split(",")] if isinstance(argnames, str) else list(argnames)

            def deco(fn):
                fn._params = getattr(fn, "_params", []) + [(names, argvalues)]
                return fn

            return deco

        def skip(self, reason=""):
            def deco(fn):
                fn._skip = reason or "skipped"
                return fn

            return deco

        def asyncio(self, fn):
            return fn

    def fixture(*args, **kwargs):
        if args and callable(args[0]) and len(args) == 1 and not kwargs:
            return args[0]

        def deco(fn):
            return fn

        return deco

    def skip(reason=""):
        raise _Skip(reason)

    m = types.ModuleType("pytest")
    m.raises = raises
    m.mark = _Mark()
    m.fixture = fixture
    m.skip = skip
    m.MonkeyPatch = MonkeyPatch
    sys.modules["pytest"] = m
    return MonkeyPatch, _Skip


def _run_worker_module(mod_file: str) -> int:
    os.environ.setdefault("JWT_SECRET", "ops-test-runner-local-secret-key-minimum-32-bytes-long")
    try:
        import pytest  # type: ignore  # noqa: F401
        rc = subprocess.run([sys.executable, "-m", "pytest", "-q", mod_file], cwd=REPO_DIR).returncode
        return rc
    except Exception:
        pass

    MonkeyPatch, _Skip = _install_minimal_pytest_shim()
    import main as app_main

    def resolve_fixture(name, mod, mp, cache, cleanups):
        if name in cache:
            return cache[name]
        if name == "monkeypatch":
            cache[name] = mp
            return mp
        if name == "tmp_path":
            td = Path(tempfile.mkdtemp(prefix="ops_test_"))
            cache[name] = td
            return td
        fn = getattr(mod, name, None)
        if fn is None or not callable(fn):
            raise KeyError(f"Fixture {name!r} missing in {mod.__name__}")
        sub_kw = {p: resolve_fixture(p, mod, mp, cache, cleanups) for p in inspect.signature(fn).parameters}
        res = fn(**sub_kw)
        if inspect.isgenerator(res):
            val = next(res)
            cleanups.append(res)
            res = val
        cache[name] = res
        return res

    mod = __import__(mod_file[:-3])
    passed = 0
    failed = 0
    for name, fn in inspect.getmembers(mod, inspect.isfunction):
        if not name.startswith("test_") or hasattr(fn, "_skip"):
            continue
        param_sets = list(reversed(getattr(fn, "_params", [])))
        combos = [{}]
        for pnames, pvals in param_sets:
            next_combos = []
            for base in combos:
                for val in pvals:
                    row = dict(base)
                    vals = val if (len(pnames) > 1 and isinstance(val, (tuple, list))) else [val]
                    for k, v in zip(pnames, vals):
                        row[k] = v
                    next_combos.append(row)
            combos = next_combos
        for idx, pkw in enumerate(combos):
            mp = MonkeyPatch()
            mp.setattr(app_main, "JWT_SECRET", "ops-test-runner-local-secret-key-minimum-32-bytes-long")
            cleanups = []
            try:
                sig = inspect.signature(fn)
                cache = {}
                kw = {p: (pkw[p] if p in pkw else resolve_fixture(p, mod, mp, cache, cleanups)) for p in sig.parameters}
                fn(**kw)
                passed += 1
            except _Skip:
                pass
            except Exception as exc:
                failed += 1
                print(f"FAIL {mod_file}::{name}[{idx}]: {exc}", file=sys.stderr)
                traceback.print_exc(limit=2)
            finally:
                for gen in reversed(cleanups):
                    try:
                        next(gen, None)
                    except Exception:
                        pass
                mp.undo()
    print(f"WORKER_SUMMARY:{json.dumps({'module': mod_file, 'passed': passed, 'failed': failed})}")
    return 1 if failed else 0


def run_python_suites_parallel(py_suites: List[str]) -> List[Dict]:
    procs = {}
    t_starts = {}
    for mod_file in py_suites:
        t_starts[mod_file] = time.perf_counter()
        procs[mod_file] = subprocess.Popen(
            [sys.executable, os.path.abspath(__file__), "--worker-module", mod_file],
            cwd=REPO_DIR,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
    results = []
    for mod_file, proc in procs.items():
        out, err = proc.communicate()
        dur_ms = int((time.perf_counter() - t_starts[mod_file]) * 1000)
        summary = {"module": mod_file, "passed": 0, "failed": 0}
        for line in out.splitlines():
            if line.startswith("WORKER_SUMMARY:"):
                try:
                    summary = json.loads(line.split(":", 1)[1])
                except Exception:
                    pass
        results.append({
            "module": mod_file,
            "duration_ms": dur_ms,
            "returncode": proc.returncode,
            "passed": summary.get("passed", 0),
            "failed": summary.get("failed", 0),
            "stderr": err.strip()[:400] if proc.returncode != 0 else "",
        })
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description="OPS Tiered & Change-Aware Parallel Test Runner")
    parser.add_argument("--tier", choices=["smoke", "targeted", "full", "nightly"], default="targeted")
    parser.add_argument("--base-ref", default="HEAD~1")
    parser.add_argument("--with-playwright", action="store_true")
    parser.add_argument("--worker-module", default="")
    args = parser.parse_args()

    if args.worker_module:
        return _run_worker_module(args.worker_module)

    t_all = time.perf_counter()
    changed = detect_changed_files(args.base_ref)
    py_suites = select_python_suites(args.tier, changed)
    pw_specs = select_playwright_specs(args.tier, changed)

    print(f"[OPS QA] tier={args.tier} changed={len(changed)} parallel_python={len(py_suites)} pw_specs={len(pw_specs)}")
    py_results = run_python_suites_parallel(py_suites)
    for r in py_results:
        tag = "FAIL" if r["returncode"] != 0 else "PASS"
        print(f"  [{tag}] {r['module']} ({r['duration_ms']}ms, passed={r['passed']}, failed={r['failed']})")
        if r["stderr"]:
            print(r["stderr"], file=sys.stderr)

    if any(r["returncode"] != 0 for r in py_results):
        return 1

    pw_duration_ms = 0
    if args.with_playwright:
        skip_shots = "0" if args.tier in ("full", "nightly") else "1"
        env = dict(os.environ)
        env["PATH"] = "/usr/local/bin:/opt/homebrew/bin:" + env.get("PATH", "")
        env["OPS_SKIP_VISUAL_SHOTS"] = skip_shots
        env["OPS_QA_TIER"] = args.tier
        t_pw = time.perf_counter()
        srv = subprocess.Popen(
            [sys.executable, os.path.join(REPO_DIR, "scripts", "qa", "local_qa_harness.py")],
            cwd=REPO_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            import urllib.request
            for _ in range(30):
                try:
                    if urllib.request.urlopen("http://127.0.0.1:18442/health", timeout=1).status == 200:
                        break
                except Exception:
                    time.sleep(0.2)
            cmd = ["npx", "playwright", "test", *pw_specs, "--reporter=list"]
            pw_proc = subprocess.run(cmd, cwd=REPO_DIR, env=env)
            pw_duration_ms = int((time.perf_counter() - t_pw) * 1000)
            if pw_proc.returncode != 0:
                return pw_proc.returncode
        finally:
            srv.terminate()
            try:
                srv.wait(timeout=5)
            except Exception:
                srv.kill()

    os.makedirs(os.path.join(REPO_DIR, "qa", "reports", "latest"), exist_ok=True)
    timing_out = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "tier": args.tier,
        "changed_files": changed[:40],
        "python_suites": py_results,
        "playwright_specs": pw_specs,
        "playwright_duration_ms": pw_duration_ms,
        "total_duration_ms": int((time.perf_counter() - t_all) * 1000),
    }
    with open(os.path.join(REPO_DIR, "qa", "reports", "latest", "test-timings.json"), "w", encoding="utf-8") as f:
        json.dump(timing_out, f, indent=2)
    print(f"[OPS QA] Tier '{args.tier}' complete in {timing_out['total_duration_ms']}ms")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
