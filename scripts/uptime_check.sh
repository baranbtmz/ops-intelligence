#!/usr/bin/env bash
# Is the live product reachable? Prints one line per address; ends with 1 when one of them is still down at the third try.
# A paused Netlify project answers "Site not available", so the page itself is read, not only its status.
set -u
SITE="${OPS_SITE:-https://opsintelligence.org}"
API="${OPS_API:-https://ops-intelligence-production.up.railway.app}"
WAIT="${OPS_WAIT:-20}"
down=0
check() { # name, address, words the answer must hold
  local i body
  for i in 1 2 3; do
    if body=$(curl -fsS --max-time 20 "$2" 2>/dev/null) && grep -q "$3" <<<"$body"; then echo "up    $1"; return; fi
    [ "$i" -lt 3 ] && sleep "$WAIT"
  done
  echo "DOWN  $1"; down=1
}
check "web app" "$SITE/release-manifest.json" '"commit_sha"'
check "API" "$API/health" '"healthy"'
check "Shopify page" "$API/shopify/app" "OPS Intelligence"
exit $down
