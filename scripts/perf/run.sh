#!/usr/bin/env bash
# One full measurement of a checkout. scripts/perf/run.sh <folder> <label> <out-folder> <samples> [port-base]
# "live": API in California as on 2026-12-30 (180 ms per database trip, 170 ms to the visitor). "europe": API next to the database.
set -u
here=$(cd "$(dirname "$0")" && pwd); dir=$(cd "$1" && pwd); label=$2; out=$3; n=$4; base=${5:-19000}
mkdir -p "$out"
node "$here/static_server.mjs" "$dir" $((base+1)) "http://127.0.0.1:$((base+2))" & s=$!
trap 'kill $s $a 2>/dev/null' EXIT
for world in ${WORLDS:-live europe}; do
  if [ "$world" = live ]; then db=180; rtt=170; else db=15; rtt=40; fi
  (cd "$dir" && exec env OPS_QA_PERF=1 OPS_QA_DB_DELAY_MS=$db OPS_QA_RTT_MS=$rtt OPS_QA_STATIC_PORT=$((base+3)) OPS_QA_API_PORT=$((base+2)) python scripts/qa/local_qa_harness.py >"$out/$label-$world.log" 2>&1) & a=$!
  until curl -sf --noproxy '*' "http://127.0.0.1:$((base+2))/health" >/dev/null; do sleep 0.5; done
  for net in ${NETS:-desktop mobile4g}; do
    node "$here/measure.mjs" --label "$label-$world" --delays "db=$db rtt=$rtt shop=1200" --net $net --n "$n" --static $((base+1)) --api $((base+2)) --out "$out/$label-$world-$net.json"
  done
  kill $a; wait $a 2>/dev/null
done
