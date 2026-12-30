"""Generate immutable commit-linked release-manifest.json for frontend/backend parity verification."""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
import os
import subprocess

REPO_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TRACKED_FILES = [
    "index.html",
    "app.html",
    "admin.html",
    "design-system.css",
    "ops-design.css",
    "ops-design.js",
    "visual-3d.js",
    "ops-exp2.js",
    "ops-trust-layer.js",
    "sw.js",
    "main.py",
    "ops_hq_v2.py",
    "analytics_ie_engine.py",
    "commerce_model.py",
]


def _git(cmd: list[str], fallback: str = "unknown") -> str:
    try:
        return subprocess.check_output(["git", *cmd], cwd=REPO_DIR, text=True).strip()
    except Exception:
        return fallback


def build_manifest() -> dict:
    commit_sha = os.environ.get("GITHUB_SHA") or os.environ.get("RAILWAY_GIT_COMMIT_SHA") or _git(["rev-parse", "HEAD"])
    branch = os.environ.get("GITHUB_REF_NAME") or os.environ.get("RAILWAY_GIT_BRANCH") or _git(["rev-parse", "--abbrev-ref", "HEAD"])
    assets = {}
    for rel in TRACKED_FILES:
        fp = os.path.join(REPO_DIR, rel)
        if os.path.isfile(fp):
            h = hashlib.sha256(open(fp, "rb").read()).hexdigest()
            assets[rel] = {"sha256": h, "bytes": os.path.getsize(fp)}
    return {
        "service": "ops-intelligence",
        "release_version": "2.0.0",
        "commit_sha": commit_sha,
        "short_sha": commit_sha[:7] if commit_sha != "unknown" else "unknown",
        "branch": branch,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "rollback_target": "checkpoint-v2.0-pre-experience2",
        "assets": assets,
    }


def main() -> None:
    manifest = build_manifest()
    out_path = os.path.join(REPO_DIR, "release-manifest.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print(f"Wrote {out_path} ({manifest['short_sha']} on {manifest['branch']})")


if __name__ == "__main__":
    main()
