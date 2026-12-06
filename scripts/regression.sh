#!/usr/bin/env bash
# Re-run earlier versions' unit suites against the newest app build (default: newest app/snapshots/live-vNN.mjs; APP_MJS takes a file name in app/snapshots/).
set -euo pipefail
cd "$(dirname "$0")/.."
APP="${APP_MJS:-live-v$(node -p "require('./app/src/build.json').version").mjs}"
# tests/unit/test-nearby-v22.cjs checks v22 wording of the mosque status line (count, "Update unavailable"), which v35 removed at
# the owner's request; it still runs on app/snapshots/live-v22.mjs in CI, and tests/unit/test-v35.mjs covers the same behaviour on the newest build.
for t in tests/unit/test-live-v22.cjs tests/unit/test-gps-v22.cjs tests/unit/test-acju-v22.cjs tests/unit/test-v23.mjs tests/unit/test-v24.mjs tests/unit/test-v25.mjs tests/unit/test-v26.mjs tests/unit/test-v27.mjs; do
  ext="${t##*.}"; tmp="tests/unit/.regression-$(basename "${t%.*}").$ext"
  sed -e "s/live-v22\.mjs/$APP/g" -e "s/live-v23\.mjs/$APP/g" -e "s/live-v24\.mjs/$APP/g" -e "s/live-v25\.mjs/$APP/g" -e "s/live-v26\.mjs/$APP/g" -e "s/live-v27\.mjs/$APP/g" "$t" > "$tmp"
  echo "== $t against $APP"; node "$tmp"; rm -f "$tmp"
done
