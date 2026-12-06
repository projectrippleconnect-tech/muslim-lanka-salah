#!/usr/bin/env bash
# Run the v22 unit suites against the v23 app code to prove v23 preserves v22 behaviour.
set -euo pipefail
cd "$(dirname "$0")/.."
for t in test-live-v22.cjs test-gps-v22.cjs test-acju-v22.cjs test-nearby-v22.cjs; do
  tmp=".regression-$t"; sed 's/live-v22\.mjs/live-v23.mjs/g' "$t" > "$tmp"
  echo "== $t against v23"; node "$tmp"; rm -f "$tmp"
done
