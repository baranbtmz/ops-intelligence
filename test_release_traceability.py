import hashlib
import json
import os

from fastapi.testclient import TestClient

import main


def test_version_and_release_manifest_traceable():
    client = TestClient(main.app)
    r_ver = client.get("/version")
    assert r_ver.status_code == 200
    v = r_ver.json()
    assert v["service"] == "ops-intelligence"
    assert v["commit_sha"] and v["commit_sha"] != "unknown"
    assert v["short_sha"] == v["commit_sha"][:7]
    assert v["rollback_target"]

    r_man = client.get("/release-manifest")
    assert r_man.status_code == 200
    m = r_man.json()
    assert m["commit_sha"] == v["commit_sha"]
    assert isinstance(m.get("assets"), dict)
    assert "app.html" in m["assets"]
    assert "ops-exp2.js" in m["assets"]

    r_health = client.get("/health")
    assert r_health.status_code == 200
    h = r_health.json()
    assert h["commit_sha"] == v["commit_sha"]
    assert h["short_sha"] == v["short_sha"]


def test_release_manifest_file_matches_repo_head_structure():
    manifest_path = os.path.join(os.path.dirname(__file__), "release-manifest.json")
    assert os.path.isfile(manifest_path)
    with open(manifest_path, "r", encoding="utf-8") as f:
        m = json.load(f)
    assert "generated_at" in m
    assert "assets" in m
    for asset_rel, entry in m["assets"].items():
        if asset_rel in ("release-manifest.json",):
            continue
        p = os.path.join(os.path.dirname(__file__), asset_rel)
        assert os.path.isfile(p), f"Missing manifest asset: {asset_rel}"
        assert len(entry["sha256"]) == 64
        assert entry["bytes"] > 0
