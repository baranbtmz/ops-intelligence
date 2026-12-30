#!/usr/bin/env bash
# Prepare one release of the site: a clean copy of a commit that knows its own SHA and the exact commit to roll back to.
# usage: scripts/release_site.sh <commit> <empty folder>
# Then run the Netlify deploy command inside that folder, and scripts/release_site.sh --check <commit> afterwards.
set -euo pipefail
SITE=${OPS_SITE_URL:-https://opsintelligence.org}
API=${OPS_API_URL:-https://ops-intelligence-production.up.railway.app}
live_sha() { curl -fsS "$1" | python3 -c 'import json,sys; print(json.load(sys.stdin)["commit_sha"])'; }

if [ "${1:-}" = "--check" ]; then
  want=$(git rev-parse "$2"); site=$(live_sha "$SITE/release-manifest.json"); api=$(live_sha "$API/health")
  echo "wanted $want"; echo "site   $site"; echo "api    $api"
  [ "$want" = "$site" ] && [ "$want" = "$api" ]
  exit
fi

sha=$(git rev-parse "$1"); out=$2
[ -z "$(ls -A "$out" 2>/dev/null)" ] || { echo "$out is not empty" >&2; exit 1; }
rollback=${OPS_ROLLBACK_TARGET:-$(live_sha "$SITE/release-manifest.json")}
[ "$rollback" != "$sha" ] || rollback=$(git rev-parse "$sha^1")
git cat-file -e "$rollback^{commit}"  # a rollback target that is not in the history is no rollback target
mkdir -p "$out"
git archive "$sha" | tar x -C "$out"
python3 - "$out/netlify.toml" "$sha" "$rollback" <<'PY'
import re, sys
path, sha, rollback = sys.argv[1:]
text = open(path).read()
new, n = re.subn(r'(command\s*=\s*")', rf'\g<1>export COMMIT_REF={sha} OPS_ROLLBACK_TARGET={rollback} BRANCH=main; ', text, count=1)
assert n == 1, "no build command in netlify.toml"
open(path, "w").write(new)
PY
echo "release $sha"; echo "rollback $rollback"
