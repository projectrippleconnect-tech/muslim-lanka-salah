#!/usr/bin/env bash
# Re-run earlier versions' unit suites against the newest app build (default live-v27.mjs). v27 note: beta 70 is now a valid upright reading, so the old tilt check uses beta -80 (upside down).
set -euo pipefail
cd "$(dirname "$0")/.."
APP="${APP_MJS:-live-v27.mjs}"
for t in test-live-v22.cjs test-gps-v22.cjs test-acju-v22.cjs test-nearby-v22.cjs test-v23.mjs test-v24.mjs test-v25.mjs; do
  ext="${t##*.}"; tmp=".regression-${t%.*}.$ext"
  sed -e "s/live-v22\.mjs/$APP/g" -e "s/live-v23\.mjs/$APP/g" -e "s/live-v24\.mjs/$APP/g" -e "s/live-v25\.mjs/$APP/g" -e "s/beta:70}).tilted/beta:-80}).tilted/" "$t" > "$tmp"
  echo "== $t against $APP"; node "$tmp"; rm -f "$tmp"
done
