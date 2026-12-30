import hashlib
import json
import os
import re
import shutil
import subprocess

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


def test_manifest_hashes_are_those_of_the_shipped_files():
    m = TestClient(main.app).get("/release-manifest").json()
    for rel, entry in m["assets"].items():
        with open(os.path.join(os.path.dirname(os.path.abspath(main.__file__)), rel), "rb") as f:
            assert hashlib.sha256(f.read()).hexdigest() == entry["sha256"], rel


def test_public_site_ships_only_public_files(tmp_path):
    """Run the real Netlify build command on the tracked files and look at what it would publish."""
    repo = os.path.dirname(os.path.abspath(main.__file__))
    tracked = subprocess.check_output(["git", "ls-files"], cwd=repo, text=True).split("\n")
    for rel in tracked:
        if rel and os.path.isfile(os.path.join(repo, rel)) and not rel.startswith("tests/"):
            os.makedirs(os.path.dirname(os.path.join(tmp_path, rel)), exist_ok=True)
            shutil.copyfile(os.path.join(repo, rel), os.path.join(tmp_path, rel))
    with open(os.path.join(repo, "netlify.toml"), encoding="utf-8") as f:
        command = re.search(r'command = "(.*)"', f.read()).group(1)
    subprocess.run(["bash", "-c", command], cwd=tmp_path, check=True, env={**os.environ, "COMMIT_REF": "a" * 40}, capture_output=True)
    public = {p for p in os.listdir(tmp_path / "netlify-public")}
    assert {"index.html", "app.html", "manifest.json", "robots.txt", "sw.js", "_headers", "_redirects"} <= public
    assert not {p for p in public if p.endswith((".py", ".toml", ".sql"))} and not {"users.json", "package.json", "requirements.txt"} & public
    assert json.loads((tmp_path / "netlify-public" / "release-manifest.json").read_text())["commit_sha"] == "a" * 40


def test_a_release_names_the_exact_commit_to_roll_back_to(tmp_path):
    repo, out = tmp_path / "repo", tmp_path / "out"
    source = os.path.dirname(os.path.abspath(main.__file__))
    os.makedirs(repo / "scripts")
    for rel in ("scripts/release_site.sh", "scripts/generate_release_manifest.py", "netlify.toml"):
        shutil.copyfile(os.path.join(source, rel), repo / rel)
    git = ["git", "-c", "user.name=t", "-c", "user.email=t@example.test", "-c", "commit.gpgsign=false"]
    shas = []
    subprocess.run([*git, "init", "-q"], cwd=repo, check=True)
    for text in ("one", "two"):
        (repo / "index.html").write_text(text)
        subprocess.run([*git, "add", "-A"], cwd=repo, check=True)
        subprocess.run([*git, "commit", "-qm", text], cwd=repo, check=True)
        shas.append(subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=repo, text=True).strip())
    run = lambda target, folder: subprocess.run(["bash", "scripts/release_site.sh", "HEAD", str(folder)], cwd=repo, env={**os.environ, "OPS_ROLLBACK_TARGET": target}, capture_output=True, text=True)
    assert run(shas[0], out).returncode == 0
    exports = re.search(r'command = "(export [^;]*;)', (out / "netlify.toml").read_text()).group(1)
    subprocess.run(["bash", "-c", f"{exports} python3 scripts/generate_release_manifest.py"], cwd=out, check=True)
    made = json.loads((out / "release-manifest.json").read_text())
    assert (made["commit_sha"], made["rollback_target"]) == (shas[1], shas[0])
    assert run("0" * 40, tmp_path / "other").returncode != 0  # a commit that does not exist is no way back
    assert run(shas[0], out).returncode != 0  # never on top of an earlier copy
